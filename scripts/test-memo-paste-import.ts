/**
 * Markdown 粘贴导入单测
 * 运行：npx --yes tsx scripts/test-memo-paste-import.ts
 */
import {
  looksLikeMarkdown,
  markdownClipboardToTipTapContent,
  parseMemoMdPasteMessage,
  shouldImportClipboardAsMarkdown,
} from '../lib/memo/paste-import';
import type { TipTapNode } from '../lib/memo/tiptap-richdoc';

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

function collectTypes(nodes: TipTapNode[], out: string[] = []): string[] {
  for (const n of nodes) {
    out.push(n.type);
    if (n.content) collectTypes(n.content, out);
  }
  return out;
}

function hasMark(nodes: TipTapNode[], mark: string): boolean {
  for (const n of nodes) {
    if (n.marks?.some((m) => m.type === mark)) return true;
    if (n.content && hasMark(n.content, mark)) return true;
  }
  return false;
}

function main() {
  console.log('=== Memo paste-import ===\n');

  check(
    'looksLikeMarkdown: heading+list',
    looksLikeMarkdown('# Title\n\n- a\n- b'),
  );
  check(
    'looksLikeMarkdown: plain prose false',
    !looksLikeMarkdown('今天天气不错。\n明天继续。'),
  );
  check(
    'looksLikeMarkdown: single bullet false',
    !looksLikeMarkdown('- only one'),
  );
  check(
    'looksLikeMarkdown: todo+bold',
    looksLikeMarkdown('- [ ] task\n\n**bold** text here'),
  );

  check(
    'shouldImport: plain md text',
    shouldImportClipboardAsMarkdown({
      text: '## Hello\n\n> quote\n\n- item',
    }),
  );
  check(
    'shouldImport: data-pm-slice false',
    !shouldImportClipboardAsMarkdown({
      text: '## Hello\n\n- item',
      html: '<div data-pm-slice="1 1 []"><h2>Hello</h2></div>',
    }),
  );
  check(
    'shouldImport: semantic html false',
    !shouldImportClipboardAsMarkdown({
      text: '## Hello\n\n- item',
      html: '<h2>Hello</h2><ul><li>item</li></ul>',
    }),
  );
  check(
    'shouldImport: vscode shell + md true',
    shouldImportClipboardAsMarkdown({
      text: '# Title\n\n- a\n- b',
      html: '<html><body><pre style="font-family:monospace"># Title\n\n- a\n- b</pre></body></html>',
    }),
  );
  check(
    'shouldImport: plain prose false',
    !shouldImportClipboardAsMarkdown({
      text: '今天天气不错。\n明天继续。',
    }),
  );

  const sample = `# 标题

正文 **强调** 与 ~~删~~

- 一条
- 二条

> 引用行

- [ ] 待办
- [x] 完成

\`\`\`js
const x = 1
\`\`\`

---
`;
  const content = markdownClipboardToTipTapContent(sample);
  const types = collectTypes(content);
  check('toTipTap: has heading', types.includes('heading'));
  check('toTipTap: has bulletList', types.includes('bulletList'));
  check('toTipTap: has blockquote', types.includes('blockquote'));
  check('toTipTap: has taskList', types.includes('taskList'));
  check('toTipTap: bold mark', hasMark(content, 'bold'));
  check('toTipTap: strike mark', hasMark(content, 'strike'));

  const msg = parseMemoMdPasteMessage({
    __memoMdPaste: 1,
    text: '# a\n\n- b',
    html: '<pre># a</pre>',
  });
  check('parseMemoMdPasteMessage ok', msg?.text === '# a\n\n- b');
  check('parseMemoMdPasteMessage reject', parseMemoMdPasteMessage({ type: 'x' }) === null);

  console.log(`\n${passed} passed, ${failed} failed`);
  if (failed > 0) process.exit(1);
}

main();
