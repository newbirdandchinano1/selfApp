/** Toast 等短反馈默认上限；聊天气泡可传更大 maxLen 以免截断原因 */
const MAX_FRIENDLY_LEN = 96;
/** 聊天内错误气泡：允许更长中文业务原因完整展示 */
export const CHAT_FRIENDLY_LEN = 480;

function extractRawMessage(err: unknown): string {
  if (typeof err === 'string') return err.trim();
  if (err instanceof Error) return err.message.trim();
  if (err == null) return '';
  return String(err).trim();
}

function getHttpStatus(err: unknown): number | undefined {
  if (!err || typeof err !== 'object') return undefined;
  const status = (err as { httpStatus?: unknown }).httpStatus;
  return typeof status === 'number' ? status : undefined;
}

function truncate(message: string, maxLen: number): string {
  if (message.length <= maxLen) return message;
  return `${message.slice(0, Math.max(1, maxLen - 1))}…`;
}

function hasChinese(text: string): boolean {
  return /[\u4e00-\u9fff]/.test(text);
}

function looksLikeNativeLeak(message: string): boolean {
  if (/\bat\s+\S+/.test(message)) return true;
  if (/SQLITE_/i.test(message)) return true;
  if (/\bER_[A-Z0-9_]+\b/.test(message)) return true;
  if (/\bECONN|ENOTFOUND|ETIMEDOUT|EAI_AGAIN|ECONNRESET\b/i.test(message)) return true;
  if (/^\s*</.test(message)) return true;
  // 长英文驱动原文
  if (message.length > 100 && !hasChinese(message) && /^[\x09\x0A\x0D\x20-\x7E]+$/.test(message)) {
    return true;
  }
  return false;
}

function isAbortLike(err: unknown): boolean {
  if (typeof DOMException !== 'undefined' && err instanceof DOMException && err.name === 'AbortError') {
    return true;
  }
  return err instanceof Error && err.name === 'AbortError';
}

/**
 * 业务后端并发槽满 / 瞬时 503「服务器繁忙」类错误。
 * 场景 AI / 助手应静默重试，不要 Toast 连环轰炸。
 * 注意：勿匹配笼统「请稍后重试」兜底文案，以免吞掉真实业务失败。
 */
export function isServerBusyError(err: unknown): boolean {
  const status = getHttpStatus(err);
  if (status === 503) return true;
  const raw = extractRawMessage(err);
  return /服务器繁忙|同步繁忙/.test(raw);
}

/**
 * OCC / expected_rev / tombstone：策略为服务端永远最新，已在写路径 SERVER_WINS 对齐。
 * Toast / 加载壳 / runWithFeedback 一律静默，禁止弹「其他设备更新」。
 * 注意：勿用裸 HTTP 409（唯一约束也是 409）。
 */
export function isOccConflictFeedbackNoise(err: unknown): boolean {
  if (err && typeof err === 'object') {
    const name = (err as { name?: string }).name;
    if (name === 'OccServerWinsError' || name === 'OccServerWinsTombstoneError') return true;
    const apiCode = (err as { apiCode?: number }).apiCode;
    if (apiCode === 40902) return true;
    const data = (err as { data?: unknown }).data;
    if (data && typeof data === 'object' && (data as { conflict?: boolean }).conflict === true) {
      return true;
    }
    if (data && typeof data === 'object' && (data as { silentOcc?: boolean }).silentOcc === true) {
      return true;
    }
  }
  const raw = extractRawMessage(err);
  return /tombstone|expected_rev|版本冲突|已被其他设备|数据已被.*更新|OCC_SERVER_WINS/i.test(raw);
}

/** Toast 文案级抑制（部分路径只传 string） */
export function isOccConflictToastMessage(message: string): boolean {
  return /数据已被其他设备更新|版本冲突（expected_rev|记录已删除（tombstone）|OCC_SERVER_WINS/i.test(
    message,
  );
}

export type ToUserMessageOptions = {
  /** 友好中文原文最大长度；默认 96（Toast）；聊天气泡建议 CHAT_FRIENDLY_LEN */
  maxLen?: number;
};

/**
 * 将任意错误收敛为用户可读中文。展示层兜底；后端 message 友好时原样透出。
 */
export function toUserMessage(
  err: unknown,
  errorFallback = '操作失败，请稍后重试',
  opts?: ToUserMessageOptions,
): string {
  const maxLen =
    typeof opts?.maxLen === 'number' && opts.maxLen > 0 ? opts.maxLen : MAX_FRIENDLY_LEN;
  const raw = extractRawMessage(err);
  const status = getHttpStatus(err);
  const lower = raw.toLowerCase();

  if (err instanceof Error && err.name === 'ApiUnauthorizedError') {
    return '登录已失效，请重新登录';
  }
  // 全局助手走 X-API-Key，与业务登录 Token 区分文案
  if (/助手服务鉴权失败|Agent API Key|助手.*(鉴权|API Key)/i.test(raw)) {
    return '助手服务鉴权失败，请检查 Agent API Key';
  }
  if (status === 401 || /unauthorized|token.*expir|未登录|登录已失效|token 已过期/i.test(raw)) {
    return '登录已失效，请重新登录';
  }

  if (status === 429 || /too many requests|rate limit|请求过于频繁|操作过于频繁/i.test(raw)) {
    return '操作过于频繁，请稍后再试';
  }

  // OCC 已在写路径按服务端对齐；不再产出「其他设备」文案（反馈层也会静默）。
  if (isOccConflictFeedbackNoise(err)) {
    return '';
  }

  if (/unique|duplicate|已存在|唯一字段冲突|唯一约束/i.test(raw)) {
    return '记录已存在，请勿重复提交';
  }

  if (/foreign key|FOREIGN KEY|外键|关联.*不完整/i.test(raw)) {
    return '关联数据不完整，请先同步或检查依赖';
  }

  if (
    /非 json|html\/网关|json 解析失败|unexpected token|application\/json/i.test(lower) ||
    /^\s*</.test(raw)
  ) {
    return '服务暂时不可用，请稍后重试';
  }

  if (/timeout|timed?\s*out|超时|ETIMEDOUT/i.test(raw)) {
    return '请求超时，请重试';
  }

  if (
    isAbortLike(err) ||
    err instanceof TypeError ||
    /network request failed|failed to fetch|network error|网络异常|网络请求失败/i.test(lower)
  ) {
    return '网络异常，请检查连接后重试';
  }

  if (raw && hasChinese(raw) && !looksLikeNativeLeak(raw)) {
    return truncate(raw, maxLen);
  }

  if (looksLikeNativeLeak(raw) || !raw) {
    if (typeof __DEV__ !== 'undefined' && __DEV__ && raw) {
      console.warn('[toUserMessage] suppressed leaky error:', raw);
    }
    return errorFallback;
  }

  if (typeof __DEV__ !== 'undefined' && __DEV__) {
    console.warn('[toUserMessage] unmapped error:', raw);
  }
  return errorFallback;
}
