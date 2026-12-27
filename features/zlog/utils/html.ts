export type ContentBlockType = 'h1' | 'h2' | 'h3' | 'p' | 'quote' | 'img';

export type InlineSegment =
  | { type: 'text'; text: string }
  | { type: 'link'; text: string; href: string };

export interface ContentBlock {
  type: ContentBlockType;
  text: string;
  /** type === 'img' 时的图片地址（可能是相对路径） */
  src?: string;
  /** 段落 / 标题 / 引用内的可点链接片段；无则按纯 text 渲染 */
  segments?: InlineSegment[];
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

function stripTags(s: string): string {
  return decodeEntities(s.replace(/<[^>]+>/g, ''));
}

function extractImgSrc(tag: string): string | undefined {
  const m = tag.match(/\bsrc=["']([^"']+)["']/i);
  const src = m?.[1]?.trim();
  return src || undefined;
}

function extractHref(attrsOrTag: string): string | undefined {
  const m = attrsOrTag.match(/\bhref=["']([^"']+)["']/i);
  const href = m?.[1]?.trim();
  return href || undefined;
}

/** 只放行可外跳的 http(s)；拒绝 javascript: 等。 */
export function normalizeExternalHref(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^javascript:/i.test(trimmed) || /^data:/i.test(trimmed)) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^\/\//.test(trimmed)) return `https:${trimmed}`;
  if (/^[\w.-]+\.[a-z]{2,}([/:?#].*)?$/i.test(trimmed) || /^www\./i.test(trimmed)) {
    return `https://${trimmed}`;
  }
  return null;
}

function pushAutolinkedText(segments: InlineSegment[], plain: string) {
  if (!plain) return;
  const re = /https?:\/\/[^\s<>"'）】\]]+/gi;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(plain))) {
    if (match.index > last) {
      segments.push({ type: 'text', text: plain.slice(last, match.index) });
    }
    let url = match[0];
    // 去掉句尾常见标点，避免把句号吞进链接
    const trail = url.match(/[.,;:!?。，；：！？]+$/);
    if (trail) url = url.slice(0, -trail[0].length);
    const href = normalizeExternalHref(url);
    if (href) segments.push({ type: 'link', text: url, href });
    else segments.push({ type: 'text', text: match[0] });
    last = match.index + match[0].length;
  }
  if (last < plain.length) {
    segments.push({ type: 'text', text: plain.slice(last) });
  }
}

/** 把块内 HTML 拆成 text / link 片段（保留 <a>，并识别裸 http(s) URL）。 */
export function htmlToSegments(inner: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const re = /<a\b([^>]*)>([\s\S]*?)<\/a>/gi;
  let last = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(inner))) {
    if (match.index > last) {
      pushAutolinkedText(segments, stripTags(inner.slice(last, match.index)));
    }
    const label = stripTags(match[2]).trim();
    const href = normalizeExternalHref(extractHref(match[1]) || '');
    if (href && label) {
      segments.push({ type: 'link', text: label, href });
    } else if (label) {
      pushAutolinkedText(segments, label);
    }
    last = match.index + match[0].length;
  }
  if (last < inner.length) {
    pushAutolinkedText(segments, stripTags(inner.slice(last)));
  }
  return segments.filter((s) => s.text.length > 0);
}

function segmentsPlainText(segments: InlineSegment[]): string {
  return segments.map((s) => s.text).join('').trim();
}

function pushImgsFromHtml(html: string, blocks: ContentBlock[]) {
  const re = /<img\b[^>]*>/gi;
  let match: RegExpExecArray | null;
  while ((match = re.exec(html))) {
    const src = extractImgSrc(match[0]);
    if (src) blocks.push({ type: 'img', text: '', src });
  }
}

function pushTextBlock(
  blocks: ContentBlock[],
  type: Exclude<ContentBlockType, 'img'>,
  inner: string,
) {
  const segments = htmlToSegments(inner);
  const text = segmentsPlainText(segments);
  if (!text && !segments.some((s) => s.type === 'link')) return;
  const hasLink = segments.some((s) => s.type === 'link');
  blocks.push({
    type,
    text,
    ...(hasLink ? { segments } : {}),
  });
}

/**
 * 把接口返回的 contentHtml 转成简单的块级结构，避免引入
 * react-native-render-html。文档说明 App 可优先渲染 contentHtml。
 * 保留顺序：标题/段落/引用 + 正文内 <img>；内联 <a> / 裸 URL 进 segments。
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
      if (tag === 'h1' || tag === 'h2' || tag === 'h3') {
        pushTextBlock(blocks, tag, inner);
      } else if (tag === 'blockquote') {
        pushTextBlock(blocks, 'quote', inner);
      } else if (tag === 'li') {
        const segments = htmlToSegments(inner);
        const plain = segmentsPlainText(segments);
        if (plain || segments.some((s) => s.type === 'link')) {
          const hasLink = segments.some((s) => s.type === 'link');
          blocks.push({
            type: 'p',
            text: `• ${plain}`,
            ...(hasLink
              ? { segments: [{ type: 'text', text: '• ' }, ...segments] }
              : {}),
          });
        }
      } else {
        pushTextBlock(blocks, 'p', inner);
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
        if (!t) return;
        const segments = htmlToSegments(t);
        const hasLink = segments.some((s) => s.type === 'link');
        blocks.push({
          type: 'p',
          text: t,
          ...(hasLink ? { segments } : {}),
        });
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
