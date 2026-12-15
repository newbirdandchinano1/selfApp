/**
 * TipTap JSON ↔ RichDoc（App 编辑器专用；不进桌面镜像）。
 * 落库仍只经 serializeRichDoc；本文件不写 HTML。
 */
import {
  emptyRichDoc,
  RICH_DOC_FORMAT,
  RICH_DOC_VERSION,
  sortMarks,
  type ListItem,
  type MemoRichDoc,
  type RichBlock,
  type RichMark,
  type RichTextRun,
} from '@/lib/memo-richdoc';

/** TipTap JSON 最小子集（与 10tap getJSON / setContent 对齐） */
export type TipTapMark = { type: string; attrs?: Record<string, unknown> };

export type TipTapNode = {
  type: string;
  attrs?: Record<string, unknown>;
  marks?: TipTapMark[];
  text?: string;
  content?: TipTapNode[];
};

export type TipTapDoc = {
  type: 'doc';
  content?: TipTapNode[];
};

const MARK_MAP: Record<string, RichMark> = {
  bold: 'bold',
  italic: 'italic',
  strike: 'strike',
};

function marksFromTipTap(marks: TipTapMark[] | undefined): RichMark[] {
  if (!marks?.length) return [];
  const out: RichMark[] = [];
  for (const m of marks) {
    const mapped = MARK_MAP[m.type];
    if (mapped) out.push(mapped);
  }
  return sortMarks(out);
}

function tipTapMarks(marks: RichMark[]): TipTapMark[] | undefined {
  if (!marks.length) return undefined;
  return marks.map((m) => ({ type: m }));
}

function runsFromInline(nodes: TipTapNode[] | undefined): RichTextRun[] {
  if (!nodes?.length) return [{ text: '', marks: [] }];
  const runs: RichTextRun[] = [];
  const push = (text: string, marks: RichMark[]) => {
    if (!text && runs.length) return;
    const sorted = sortMarks(marks);
    const last = runs[runs.length - 1];
    if (last && last.marks.join('+') === sorted.join('+')) {
      last.text += text;
      return;
    }
    runs.push({ text, marks: sorted });
  };

  const walk = (n: TipTapNode) => {
    if (n.type === 'text') {
      push(n.text ?? '', marksFromTipTap(n.marks));
      return;
    }
    if (n.type === 'hardBreak') {
      push('\n', []);
      return;
    }
    // 忽略行内 code / link 等未进 RichDoc 的包装，展开子文本
    if (n.content) n.content.forEach(walk);
  };

  nodes.forEach(walk);
  return runs.length ? runs : [{ text: '', marks: [] }];
}

function inlineFromRuns(runs: RichTextRun[]): TipTapNode[] {
  const out: TipTapNode[] = [];
  for (const r of runs) {
    if (!r.text) continue;
    const parts = r.text.split('\n');
    parts.forEach((part, i) => {
      if (i > 0) out.push({ type: 'hardBreak' });
      if (!part) return;
      const marks = tipTapMarks(r.marks);
      out.push(marks ? { type: 'text', text: part, marks } : { type: 'text', text: part });
    });
  }
  return out;
}

function paragraphNode(runs: RichTextRun[]): TipTapNode {
  const content = inlineFromRuns(runs);
  return content.length ? { type: 'paragraph', content } : { type: 'paragraph' };
}

function listItemDepth(node: TipTapNode, depth: number): { indent: number; runs: RichTextRun[] }[] {
  const out: { indent: number; runs: RichTextRun[] }[] = [];
  const children = node.content ?? [];
  let runs: RichTextRun[] = [{ text: '', marks: [] }];
  for (const child of children) {
    if (child.type === 'paragraph') {
      runs = runsFromInline(child.content);
    } else if (child.type === 'bulletList' || child.type === 'orderedList') {
      for (const nested of child.content ?? []) {
        if (nested.type === 'listItem') out.push(...listItemDepth(nested, depth + 1));
      }
    }
  }
  out.unshift({ indent: depth, runs });
  return out;
}

function flattenList(listNode: TipTapNode): ListItem[] {
  const items: ListItem[] = [];
  for (const li of listNode.content ?? []) {
    if (li.type !== 'listItem') continue;
    for (const row of listItemDepth(li, 0)) {
      items.push({ indent: row.indent, runs: row.runs });
    }
  }
  return items.length ? items : [{ indent: 0, runs: [{ text: '', marks: [] }] }];
}

function nestListItems(items: ListItem[], listType: 'bulletList' | 'orderedList'): TipTapNode {
  type Frame = { indent: number; kids: TipTapNode[] };
  const root: Frame = { indent: -1, kids: [] };
  const stack: Frame[] = [root];

  const attachNested = (childFrame: Frame, parentFrame: Frame) => {
    if (!childFrame.kids.length) return;
    const parentLi = parentFrame.kids[parentFrame.kids.length - 1];
    if (!parentLi) return;
    parentLi.content = [
      ...(parentLi.content ?? []),
      { type: listType, content: childFrame.kids },
    ];
  };

  for (const it of items) {
    while (stack.length > 1 && stack[stack.length - 1]!.indent >= it.indent) {
      const childFrame = stack.pop()!;
      attachNested(childFrame, stack[stack.length - 1]!);
    }
    stack[stack.length - 1]!.kids.push({
      type: 'listItem',
      content: [paragraphNode(it.runs)],
    });
    stack.push({ indent: it.indent, kids: [] });
  }

  while (stack.length > 1) {
    const childFrame = stack.pop()!;
    attachNested(childFrame, stack[stack.length - 1]!);
  }

  return {
    type: listType,
    content: root.kids.length
      ? root.kids
      : [{ type: 'listItem', content: [{ type: 'paragraph' }] }],
  };
}

function blockToTipTap(block: RichBlock): TipTapNode | TipTapNode[] {
  switch (block.type) {
    case 'heading':
      return {
        type: 'heading',
        attrs: { level: block.level },
        content: inlineFromRuns(block.runs),
      };
    case 'paragraph':
      return paragraphNode(block.runs);
    case 'bullet_list':
      return nestListItems(block.items, 'bulletList');
    case 'ordered_list':
      return nestListItems(block.items, 'orderedList');
    case 'todo':
      return {
        type: 'taskList',
        content: [
          {
            type: 'taskItem',
            attrs: { checked: block.checked },
            content: [paragraphNode(block.runs)],
          },
        ],
      };
    case 'quote':
      return {
        type: 'blockquote',
        content: [paragraphNode(block.runs)],
      };
    case 'code': {
      // 预置 10tap schema 无 codeBlock：用带 code mark 的段落 + 可选语言首行约定
      const content: TipTapNode[] = [];
      if (block.language) {
        content.push({
          type: 'text',
          text: `\`\`\`${block.language}`,
          marks: [{ type: 'code' }],
        });
        content.push({ type: 'hardBreak' });
      }
      const lines = block.text.split('\n');
      lines.forEach((line, i) => {
        if (i > 0) content.push({ type: 'hardBreak' });
        if (line) {
          content.push({
            type: 'text',
            text: line,
            marks: [{ type: 'code' }],
          });
        }
      });
      return content.length ? { type: 'paragraph', content } : { type: 'paragraph' };
    }
    case 'divider':
      // 预置 schema 无 horizontalRule：用纯文本 --- 段落，回读时还原
      return {
        type: 'paragraph',
        content: [{ type: 'text', text: '---' }],
      };
    case 'image':
      return {
        type: 'image',
        attrs: { src: block.uri, alt: '' },
      };
    default:
      return { type: 'paragraph' };
  }
}

/** 连续 todo 合并为一个 taskList，避免每条都套一层 */
function richBlocksToTipTapContent(blocks: RichBlock[]): TipTapNode[] {
  const out: TipTapNode[] = [];
  let todoBuf: TipTapNode[] = [];

  const flushTodos = () => {
    if (!todoBuf.length) return;
    out.push({ type: 'taskList', content: todoBuf });
    todoBuf = [];
  };

  for (const b of blocks) {
    if (b.type === 'todo') {
      todoBuf.push({
        type: 'taskItem',
        attrs: { checked: b.checked },
        content: [paragraphNode(b.runs)],
      });
      continue;
    }
    flushTodos();
    const node = blockToTipTap(b);
    if (Array.isArray(node)) out.push(...node);
    else out.push(node);
  }
  flushTodos();
  return out.length ? out : [{ type: 'paragraph' }];
}

function textOfCodeBlock(node: TipTapNode): string {
  const parts: string[] = [];
  const walk = (n: TipTapNode) => {
    if (n.type === 'text') parts.push(n.text ?? '');
    else if (n.type === 'hardBreak') parts.push('\n');
    n.content?.forEach(walk);
  };
  walk(node);
  return parts.join('');
}

function quoteRuns(node: TipTapNode): RichTextRun[] {
  const paras = (node.content ?? []).filter((c) => c.type === 'paragraph');
  if (!paras.length) return runsFromInline(node.content);
  const chunks: RichTextRun[] = [];
  paras.forEach((p, i) => {
    if (i > 0) chunks.push({ text: '\n', marks: [] });
    chunks.push(...runsFromInline(p.content));
  });
  return chunks.length ? chunks : [{ text: '', marks: [] }];
}

function isDividerParagraph(runs: RichTextRun[]): boolean {
  return runs.length === 1 && runs[0]!.text.trim() === '---' && runs[0]!.marks.length === 0;
}

function inlinePlainText(nodes: TipTapNode[] | undefined): string {
  if (!nodes?.length) return '';
  const parts: string[] = [];
  const walk = (n: TipTapNode) => {
    if (n.type === 'text') parts.push(n.text ?? '');
    else if (n.type === 'hardBreak') parts.push('\n');
    else n.content?.forEach(walk);
  };
  nodes.forEach(walk);
  return parts.join('');
}

/** 段落内每个 text 都带 code mark（允许硬换行）→ RichDoc code */
function codeBlockFromTipTapParagraph(content: TipTapNode[] | undefined): RichBlock | null {
  if (!content?.length) return null;
  let sawText = false;
  for (const n of content) {
    if (n.type === 'hardBreak') continue;
    if (n.type !== 'text') return null;
    sawText = true;
    const marks = n.marks ?? [];
    if (!marks.some((m) => m.type === 'code')) return null;
  }
  if (!sawText) return null;
  const joined = inlinePlainText(content);
  const lines = joined.split('\n');
  let language: string | null = null;
  let start = 0;
  const fence = lines[0]?.match(/^```([\w+-]*)$/);
  if (fence) {
    language = fence[1] ? fence[1] : null;
    start = 1;
  }
  return { type: 'code', language, text: lines.slice(start).join('\n') };
}

function tipTapNodeToBlocks(node: TipTapNode): RichBlock[] {
  switch (node.type) {
    case 'heading': {
      const levelRaw = Number(node.attrs?.level ?? 1);
      const level = (levelRaw === 2 ? 2 : levelRaw === 3 ? 3 : 1) as 1 | 2 | 3;
      return [{ type: 'heading', level, runs: runsFromInline(node.content) }];
    }
    case 'paragraph': {
      const asCode = codeBlockFromTipTapParagraph(node.content);
      if (asCode) return [asCode];
      const runs = runsFromInline(node.content);
      if (isDividerParagraph(runs)) return [{ type: 'divider' }];
      return [{ type: 'paragraph', runs }];
    }
    case 'bulletList':
      return [{ type: 'bullet_list', items: flattenList(node) }];
    case 'orderedList':
      return [{ type: 'ordered_list', items: flattenList(node) }];
    case 'taskList': {
      const blocks: RichBlock[] = [];
      for (const item of node.content ?? []) {
        if (item.type !== 'taskItem') continue;
        const checked = Boolean(item.attrs?.checked);
        const para = (item.content ?? []).find((c) => c.type === 'paragraph');
        blocks.push({
          type: 'todo',
          checked,
          indent: 0,
          runs: runsFromInline(para?.content),
        });
      }
      return blocks.length
        ? blocks
        : [{ type: 'todo', checked: false, indent: 0, runs: [{ text: '', marks: [] }] }];
    }
    case 'blockquote':
      return [{ type: 'quote', runs: quoteRuns(node) }];
    case 'codeBlock': {
      // 兼容旧 JSON（若曾写出）；预置编辑器不会再产生
      const language =
        typeof node.attrs?.language === 'string' && node.attrs.language
          ? node.attrs.language
          : null;
      return [{ type: 'code', language, text: textOfCodeBlock(node) }];
    }
    case 'horizontalRule':
      return [{ type: 'divider' }];
    case 'image': {
      const src = typeof node.attrs?.src === 'string' ? node.attrs.src.trim() : '';
      if (!src || /^data:/i.test(src)) {
        return [{ type: 'paragraph', runs: [{ text: '[图片]', marks: [] }] }];
      }
      // 编辑器里用绝对 URL 展示；落库压回 /uploads/... 契约路径
      return [{ type: 'image', uri: canonicalMemoImageUri(src), width: 0, height: 0 }];
    }
    default:
      if (node.content?.length) {
        return node.content.flatMap(tipTapNodeToBlocks);
      }
      return [{ type: 'paragraph', runs: [{ text: '', marks: [] }] }];
  }
}

export function richDocToTiptapJSON(doc: MemoRichDoc): TipTapDoc {
  const blocks = doc.doc.blocks?.length
    ? doc.doc.blocks
    : ([{ type: 'paragraph', runs: [{ text: '', marks: [] }] }] as RichBlock[]);
  return {
    type: 'doc',
    content: richBlocksToTipTapContent(blocks),
  };
}

export function tiptapJSONToRichDoc(json: unknown): MemoRichDoc {
  if (!json || typeof json !== 'object') return emptyRichDoc();
  const root = json as TipTapDoc;
  const content = Array.isArray(root.content) ? root.content : [];
  if (!content.length) return emptyRichDoc();
  const blocks = content.flatMap(tipTapNodeToBlocks);
  return {
    v: RICH_DOC_VERSION,
    format: RICH_DOC_FORMAT,
    doc: {
      blocks: blocks.length
        ? blocks
        : [{ type: 'paragraph', runs: [{ text: '', marks: [] }] }],
    },
  };
}

export function emptyTipTapDoc(): TipTapDoc {
  return { type: 'doc', content: [{ type: 'paragraph' }] };
}

/** 稳定串，用于跳过编辑器回声 */
export function tipTapDocKey(json: unknown): string {
  try {
    return JSON.stringify(json ?? null);
  } catch {
    return '';
  }
}

/**
 * 编辑器展示用绝对地址 → 落库路径。
 * `https://host/uploads/images/...` → `/uploads/images/...`
 */
export function canonicalMemoImageUri(src: string): string {
  const raw = src.trim();
  if (!raw) return raw;
  const uploadsIdx = raw.indexOf('/uploads/');
  if (uploadsIdx >= 0) {
    const path = raw.slice(uploadsIdx).split(/[?#]/)[0] ?? '';
    if (path.startsWith('/uploads/')) return path;
  }
  return raw;
}

/** 深拷贝 TipTap doc，把每个 image.src 交给 mapper（用于灌入编辑器前解析展示 URL） */
export async function mapTipTapImageSrcs(
  doc: TipTapDoc,
  mapper: (src: string) => Promise<string>,
): Promise<TipTapDoc> {
  const walk = async (node: TipTapNode): Promise<TipTapNode> => {
    const next: TipTapNode = { ...node };
    if (node.type === 'image') {
      const src = typeof node.attrs?.src === 'string' ? node.attrs.src.trim() : '';
      if (src) {
        const mapped = await mapper(src);
        next.attrs = { ...(node.attrs ?? {}), src: mapped || src };
      }
    }
    if (node.content?.length) {
      next.content = [];
      for (const child of node.content) {
        next.content.push(await walk(child));
      }
    }
    return next;
  };

  const content: TipTapNode[] = [];
  for (const child of doc.content ?? []) {
    content.push(await walk(child));
  }
  return { type: 'doc', content: content.length ? content : [{ type: 'paragraph' }] };
}
