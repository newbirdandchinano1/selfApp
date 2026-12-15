/**
 * TipTap JSON ↔ RichDoc 往返单测
 * 运行：npx --yes tsx scripts/test-memo-tiptap-bridge.ts
 */
import { serializeRichDoc, type MemoRichDoc } from '../lib/memo-richdoc';
import {
  canonicalMemoImageUri,
  richDocToTiptapJSON,
  tiptapJSONToRichDoc,
} from '../lib/memo/tiptap-richdoc';

let passed = 0;
let failed = 0;

function check(name: string, cond: boolean, detail = ''): void {
  if (cond) {
    passed += 1;
    console.log(`✓ ${name}`);
  } else {
    failed += 1;
    console.log(`✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function roundTrip(doc: MemoRichDoc): MemoRichDoc {
  return tiptapJSONToRichDoc(richDocToTiptapJSON(doc));
}

function main() {
  console.log('=== TipTap ↔ RichDoc bridge ===\n');

  const empty: MemoRichDoc = {
    v: 1,
    format: 'selfapp-richdoc',
    doc: { blocks: [{ type: 'paragraph', runs: [{ text: '', marks: [] }] }] },
  };
  check('empty roundtrip', serializeRichDoc(roundTrip(empty)) === serializeRichDoc(empty));

  const sample: MemoRichDoc = {
    v: 1,
    format: 'selfapp-richdoc',
    doc: {
      blocks: [
        { type: 'heading', level: 1, runs: [{ text: '标题', marks: ['bold'] }] },
        {
          type: 'paragraph',
          runs: [
            { text: '正文', marks: [] },
            { text: '强调', marks: ['italic', 'strike'] },
          ],
        },
        {
          type: 'bullet_list',
          items: [
            { indent: 0, runs: [{ text: '一条', marks: [] }] },
            { indent: 1, runs: [{ text: '子项', marks: ['bold'] }] },
            { indent: 0, runs: [{ text: '二条', marks: [] }] },
          ],
        },
        {
          type: 'ordered_list',
          items: [{ indent: 0, runs: [{ text: '序号', marks: [] }] }],
        },
        { type: 'todo', checked: false, indent: 0, runs: [{ text: '待办A', marks: [] }] },
        { type: 'todo', checked: true, indent: 0, runs: [{ text: '待办B', marks: ['strike'] }] },
        { type: 'quote', runs: [{ text: '引用', marks: ['italic'] }] },
        { type: 'code', language: 'ts', text: 'const a = 1;' },
        { type: 'divider' },
        { type: 'image', uri: '/uploads/x.png', width: 0, height: 0 },
      ],
    },
  };

  const back = roundTrip(sample);
  check(
    'sample serialize equal',
    serializeRichDoc(back) === serializeRichDoc(sample),
    `got=${serializeRichDoc(back).slice(0, 200)}`,
  );

  const heading = back.doc.blocks.find((b) => b.type === 'heading');
  check('heading level', heading?.type === 'heading' && heading.level === 1);
  check(
    'heading bold',
    heading?.type === 'heading' && heading.runs.some((r) => r.marks.includes('bold')),
  );

  const todos = back.doc.blocks.filter((b) => b.type === 'todo');
  check('todo count', todos.length === 2);
  check(
    'todo checked',
    todos[1]?.type === 'todo' && todos[1].checked === true,
  );

  const bullets = back.doc.blocks.find((b) => b.type === 'bullet_list');
  check(
    'bullet indent preserved',
    bullets?.type === 'bullet_list' &&
      bullets.items.length === 3 &&
      bullets.items[1]?.indent === 1,
  );

  const code = back.doc.blocks.find((b) => b.type === 'code');
  check(
    'code block',
    code?.type === 'code' && code.language === 'ts' && code.text.includes('const a'),
  );

  const img = back.doc.blocks.find((b) => b.type === 'image');
  check('image uri', img?.type === 'image' && img.uri === '/uploads/x.png');

  check(
    'canonical strips origin',
    canonicalMemoImageUri('https://api.example.com/uploads/images/a/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg') ===
      '/uploads/images/a/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg',
  );
  check(
    'canonical keeps path',
    canonicalMemoImageUri('/uploads/images/a/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg') ===
      '/uploads/images/a/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.jpg',
  );
  check(
    'absolute image src roundtrips to path',
    (() => {
      const doc = tiptapJSONToRichDoc({
        type: 'doc',
        content: [
          {
            type: 'image',
            attrs: {
              src: 'http://127.0.0.1:8080/uploads/images/memo/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.png',
            },
          },
        ],
      });
      const block = doc.doc.blocks[0];
      return (
        block?.type === 'image' &&
        block.uri === '/uploads/images/memo/aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee.png'
      );
    })(),
  );

  const tipTap = richDocToTiptapJSON(sample);
  check('tiptap root', tipTap.type === 'doc' && Array.isArray(tipTap.content));
  check(
    'todos merged to one taskList',
    (tipTap.content ?? []).filter((n) => n.type === 'taskList').length === 1,
  );

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed) process.exit(1);
}

main();
