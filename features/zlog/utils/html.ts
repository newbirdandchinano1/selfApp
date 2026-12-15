export type ContentBlockType = 'h1' | 'h2' | 'h3' | 'p' | 'quote' | 'img';

export interface ContentBlock {
  type: ContentBlockType;
  text: string;
  /** type === 'img' 时的图片地址（可能是相对路径） */
  src?: string;
}

function decodeEntities(s: string): string {
  return s
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&mdash;/g, '—')
    .replace(/&hellip;/g, '…');
}

function extractImgSrc(tag: string): string | undefined {
  const m = tag.match(/\bsrc=["']([^"']+)["']/i);
  const src = m?.[1]?.trim();
  return src || undefined;
}

function pushImgsFromHtml(html: string, blocks: ContentBlock[]) {
  const re = /<img\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const src = extractImgSrc(match[0]);
    if (src) blocks.push({ type: 'img', text: '', src });
  }
}

/**
 * 把接口返回的 contentHtml 转成简单的块级结构，避免引入
 * react-native-render-html。文档说明 App 可优先渲染 contentHtml。
 * 保留顺序：标题/段落/引用 + 正文内 <img>。
 */
export function htmlToBlocks(html?: string, fallback?: string): ContentBlock[] {
  const src = html || '';
  const blocks: ContentBlock[] = [];

  if (src.trim()) {
    const re =
      /<(h[1-3]|p|blockquote|li)[^>]*>([\s\S]*?)<\/\1>|<img\b[^>]*>/gi;
    let match: RegExpExecArray | null;
    while ((match = re.exec(src))) {
      if (!match[1]) {
        const imgSrc = extractImgSrc(match[0]);
        if (imgSrc) blocks.push({ type: 'img', text: '', src: imgSrc });
        continue;
      }

      const tag = match[1].toLowerCase();
      const inner = match[2];
      const text = decodeEntities(inner.replace(/<[^>]+>/g, '')).trim();
      if (text) {
        if (tag === 'h1') blocks.push({ type: 'h1', text });
        else if (tag === 'h2') blocks.push({ type: 'h2', text });
        else if (tag === 'h3') blocks.push({ type: 'h3', text });
        else if (tag === 'blockquote') blocks.push({ type: 'quote', text });
        else if (tag === 'li') blocks.push({ type: 'p', text: `• ${text}` });
        else blocks.push({ type: 'p', text });
      }
      pushImgsFromHtml(inner, blocks);
    }
  }

  if (!blocks.length) {
    const plain = decodeEntities(
      (fallback || src).replace(/<[^>]+>/g, '\n')
    ).trim();
    if (plain) {
      plain.split(/\n+/).forEach((line) => {
        const t = line.trim();
        if (t) blocks.push({ type: 'p', text: t });
      });
    }
  }

  return blocks;
}

/** 纯文本 → 最简 HTML（发布博客时用） */
export function textToHtml(text: string): string {
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
  const paragraphs = escaped
    .split(/\n{2,}/)
    .map((p) => `<p>${p.replace(/\n/g, '<br/>')}</p>`)
    .join('');
  return paragraphs || '<p></p>';
}
