/**
 * 外部 Markdown 粘贴导入：纯函数，无 RN 依赖。
 * MD → RichDoc（legacyMarkup）→ TipTap content，供 insertContent 使用。
 */
import { legacyMarkupToRichDoc } from '@/lib/memo-richdoc';
import { richDocToTiptapJSON, type TipTapNode } from '@/lib/memo/tiptap-richdoc';

/** WebView → RN 自定义粘贴包标记（勿走 Tentap 协议 type） */
export const MEMO_MD_PASTE_FLAG = '__memoMdPaste' as const;

export type MemoMdPasteMessage = {
  [MEMO_MD_PASTE_FLAG]: 1;
  text: string;
  html?: string;
};

const SEMANTIC_HTML_RE =
  /<\s*(h[1-6]|ul|ol|li|blockquote|strong|b|em|i|s|strike|del|table|thead|tbody|tr|td|th|a)\b/i;

/** 仅外壳标签：VS Code / 系统常把纯文本包进 html/body/pre/div/span */
const SHELL_TAG_RE =
  /<\/?\s*(?:html|head|body|meta|pre|div|span|br|p|font|style|!DOCTYPE)[^>]*>/gi;

export function looksLikeMarkdown(text: string): boolean {
  const t = text.replace(/\r\n/g, '\n').trim();
  if (!t) return false;

  // 行内强调单独不够；需至少一块结构或足够 MD 信号
  let signals = 0;
  if (/^#{1,6}\s+\S/m.test(t)) signals += 2;
  if (/^>\s?\S/m.test(t)) signals += 2;
  if (/^```/m.test(t)) signals += 2;
  if (/^---+\s*$/m.test(t)) signals += 1;
  if (/^[-*+]\s+\[[ xX]\]\s+/m.test(t)) signals += 2;
  if (/^[-*+]\s+\S/m.test(t)) signals += 1;
  if (/^\d+[.)]\s+\S/m.test(t)) signals += 1;
  if (/\*\*[^*]+\*\*/.test(t) || /~~[^~]+~~/.test(t)) signals += 1;
  // 单行只有列表标记、多行文档更可信
  const lines = t.split('\n').filter((l) => l.trim());
  if (lines.length >= 2 && signals >= 1) return true;
  if (signals >= 2) return true;
  return false;
}

function htmlLooksLikeShellOnly(html: string): boolean {
  const stripped = html.replace(SHELL_TAG_RE, '').replace(/&nbsp;/gi, ' ').trim();
  // 去掉外壳后不应再有标签
  if (/<[a-zA-Z!/?]/.test(stripped)) return false;
  return true;
}

function htmlHasSemanticRich(html: string): boolean {
  if (!html) return false;
  if (/data-pm-slice/i.test(html)) return true;
  if (!SEMANTIC_HTML_RE.test(html)) return false;
  // 语义标签在外壳里：若去掉常见外壳后仍有语义，算真富文本
  return !htmlLooksLikeShellOnly(html);
}

/**
 * 是否把本次剪贴板当 Markdown 导入。
 * 宁可漏判，也不要把普通散文 / 真 HTML / 编辑器内复制误导入。
 */
export function shouldImportClipboardAsMarkdown(opts: {
  text: string;
  html?: string;
}): boolean {
  const text = (opts.text ?? '').replace(/\r\n/g, '\n');
  if (!text.trim()) return false;
  if (!looksLikeMarkdown(text)) return false;

  const html = opts.html ?? '';
  if (!html.trim()) return true;
  if (/data-pm-slice/i.test(html)) return false;
  if (htmlHasSemanticRich(html)) return false;
  // 有 HTML 但只是外壳 → 仍按 MD
  return true;
}

/** MD 纯文本 → TipTap insertContent 可用的 content 数组 */
export function markdownClipboardToTipTapContent(text: string): TipTapNode[] {
  const doc = legacyMarkupToRichDoc(text.replace(/\r\n/g, '\n'));
  const tip = richDocToTiptapJSON(doc);
  return tip.content?.length ? tip.content : [{ type: 'paragraph' }];
}

export function parseMemoMdPasteMessage(raw: unknown): MemoMdPasteMessage | null {
  if (!raw || typeof raw !== 'object') return null;
  const o = raw as Record<string, unknown>;
  if (o[MEMO_MD_PASTE_FLAG] !== 1) return null;
  if (typeof o.text !== 'string') return null;
  const msg: MemoMdPasteMessage = {
    [MEMO_MD_PASTE_FLAG]: 1,
    text: o.text,
  };
  if (typeof o.html === 'string') msg.html = o.html;
  return msg;
}

/**
 * 注入 WebView 的粘贴粗拦脚本（capture）。
 * 粗判像 MD 则 preventDefault 并 postMessage；精细分类在 RN 再跑一遍。
 */
export function buildMemoMdPasteInjectScript(): string {
  // 保持与 looksLikeMarkdown 同向、略宽，避免漏拦；RN 侧会再筛
  return `(function(){
  if(window.__memoMdPasteInstalled)return true;
  window.__memoMdPasteInstalled=1;
  function looks(t){
    if(!t||!String(t).trim())return false;
    t=String(t).replace(/\\r\\n/g,'\\n');
    var s=0;
    if(/^#{1,6}\\s+\\S/m.test(t))s+=2;
    if(/^>\\s?\\S/m.test(t))s+=2;
    if(/^\`\`\`/m.test(t))s+=2;
    if(/^---+\\s*$/m.test(t))s+=1;
    if(/^[-*+]\\s+\\[[ xX]\\]\\s+/m.test(t))s+=2;
    if(/^[-*+]\\s+\\S/m.test(t))s+=1;
    if(/^\\d+[.)]\\s+\\S/m.test(t))s+=1;
    if(/\\*\\*[^*]+\\*\\*/.test(t)||/~~[^~]+~~/.test(t))s+=1;
    var lines=t.split('\\n').filter(function(l){return l.trim();});
    if(lines.length>=2&&s>=1)return true;
    return s>=2;
  }
  document.addEventListener('paste',function(e){
    try{
      var cd=e.clipboardData;
      if(!cd)return;
      var text=cd.getData('text/plain')||'';
      var html=cd.getData('text/html')||'';
      if(html&&/data-pm-slice/i.test(html))return;
      if(!looks(text))return;
      e.preventDefault();
      e.stopPropagation();
      if(e.stopImmediatePropagation)e.stopImmediatePropagation();
      var payload={${MEMO_MD_PASTE_FLAG}:1,text:text,html:html};
      if(window.ReactNativeWebView&&window.ReactNativeWebView.postMessage){
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    }catch(_e){}
  },true);
  true;
})();`;
}
