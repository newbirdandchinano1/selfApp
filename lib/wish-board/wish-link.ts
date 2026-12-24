/**
 * 心愿板购买 / 外链：存在 extra_data.link_url，不改表结构。
 * 支持 https 网站与常见购物 App scheme（淘宝 / 京东等）。
 */
import { Linking } from 'react-native';

export const WISH_LINK_URL_KEY = 'link_url';
export const WISH_LINK_URL_MAX = 2048;

function parseExtraObject(extraData: string | null | undefined): Record<string, unknown> {
  if (!extraData?.trim()) return {};
  try {
    const parsed = JSON.parse(extraData) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    /* ignore */
  }
  return {};
}

/** 去掉首尾空白；空串 → null */
export function normalizeWishBoardLinkUrl(raw: unknown): string | null {
  if (raw == null) return null;
  const trimmed = String(raw).trim();
  if (!trimmed) return null;
  if ([...trimmed].length > WISH_LINK_URL_MAX) {
    throw new Error(`链接最多 ${WISH_LINK_URL_MAX} 字`);
  }
  // 已有协议（http / https / 购物 App scheme）
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) {
    return trimmed;
  }
  // 裸域名 / 路径 → 默认 https
  if (/^[\w.-]+\.[a-z]{2,}([/:?#].*)?$/i.test(trimmed) || trimmed.startsWith('www.')) {
    return `https://${trimmed}`;
  }
  throw new Error('请输入有效链接（网站或购物 App）');
}

export function parseWishBoardLinkUrl(extraData: string | null | undefined): string | null {
  const base = parseExtraObject(extraData);
  const raw = base[WISH_LINK_URL_KEY];
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  return trimmed || null;
}

export function mergeWishBoardLinkUrl(
  extraData: string | null | undefined,
  linkUrl: string | null | undefined,
): string | null {
  const base = parseExtraObject(extraData);
  if (linkUrl === undefined) {
    return Object.keys(base).length > 0 ? JSON.stringify(base) : null;
  }
  const normalized = linkUrl === null ? null : normalizeWishBoardLinkUrl(linkUrl);
  if (normalized) {
    base[WISH_LINK_URL_KEY] = normalized;
  } else {
    delete base[WISH_LINK_URL_KEY];
  }
  return Object.keys(base).length > 0 ? JSON.stringify(base) : null;
}

/** 详情展示用短文案 */
export function formatWishBoardLinkLabel(url: string): string {
  const raw = url.trim();
  if (!raw) return '打开链接';
  try {
    if (/^https?:\/\//i.test(raw)) {
      const host = new URL(raw).host.replace(/^www\./i, '');
      return host || '打开网站';
    }
  } catch {
    /* fall through */
  }
  const scheme = raw.match(/^([a-z][a-z0-9+.-]*):/i)?.[1]?.toLowerCase();
  if (scheme && scheme !== 'http' && scheme !== 'https') {
    if (/taobao|tmall|tbopen/i.test(scheme)) return '打开淘宝';
    if (/jd|jdmobile|openapp\.jdmobile/i.test(scheme)) return '打开京东';
    if (/pinduoduo|pdd/i.test(scheme)) return '打开拼多多';
    if (/meituan|dianping/i.test(scheme)) return '打开美团';
    return '打开购物 App';
  }
  return '打开链接';
}

export async function openWishBoardLink(url: string): Promise<void> {
  const href = normalizeWishBoardLinkUrl(url);
  if (!href) throw new Error('链接无效');
  try {
    const can = await Linking.canOpenURL(href);
    if (!can) {
      // iOS 未声明的自定义 scheme 常返回 false，仍尝试打开
      if (!/^https?:\/\//i.test(href)) {
        await Linking.openURL(href);
        return;
      }
      throw new Error('无法打开该链接');
    }
    await Linking.openURL(href);
  } catch (e) {
    if (e instanceof Error && /无法打开|链接无效|链接最多|请输入有效/.test(e.message)) {
      throw e;
    }
    throw new Error('打开链接失败');
  }
}
