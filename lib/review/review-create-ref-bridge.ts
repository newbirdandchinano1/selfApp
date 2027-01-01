/**
 * 复盘「落到执行」→ 新建页旁挂参考正文。
 * 经模块 pending 传递，避免长文塞进路由 params。
 *
 * Strict Mode 会二次挂载：用 retain/release + 微延迟清理，避免中间 unmount 丢正文。
 */

export type ReviewCreateRefPayload = {
  /** 复盘栏纯文本 */
  text: string;
  /** 弹窗标题，默认「复盘参考」 */
  title?: string;
  /** 副标题，如周期标签 */
  subtitle?: string;
};

let pending: ReviewCreateRefPayload | null = null;
/** 已交给新建页、可重复 take */
let held: ReviewCreateRefPayload | null = null;
let retainCount = 0;
let clearTimer: ReturnType<typeof setTimeout> | null = null;

function normalize(payload: ReviewCreateRefPayload): ReviewCreateRefPayload | null {
  const text = (payload.text || '').trim();
  if (!text) return null;
  return {
    text,
    title: payload.title?.trim() || undefined,
    subtitle: payload.subtitle?.trim() || undefined,
  };
}

function cancelScheduledClear() {
  if (clearTimer != null) {
    clearTimeout(clearTimer);
    clearTimer = null;
  }
}

export function setPendingReviewCreateRef(payload: ReviewCreateRefPayload) {
  cancelScheduledClear();
  const next = normalize(payload);
  pending = next;
  // 新一次跳转覆盖旧 held，避免串页
  held = null;
  retainCount = 0;
}

export function peekPendingReviewCreateRef(): ReviewCreateRefPayload | null {
  return pending ?? held;
}

/**
 * 新建页挂载时调用：pending → held；重复调用仍返回 held。
 * 配对 {@link releaseReviewCreateRef}。
 */
export function consumePendingReviewCreateRef(): ReviewCreateRefPayload | null {
  cancelScheduledClear();
  if (pending) {
    held = pending;
    pending = null;
  }
  if (held) retainCount += 1;
  return held;
}

/** 新建页卸载时调用；Strict Mode 中间卸载不会立刻清掉 held */
export function releaseReviewCreateRef() {
  retainCount = Math.max(0, retainCount - 1);
  if (retainCount > 0) return;
  cancelScheduledClear();
  clearTimer = setTimeout(() => {
    clearTimer = null;
    if (retainCount === 0) {
      held = null;
      pending = null;
    }
  }, 80);
}

export function clearPendingReviewCreateRef() {
  cancelScheduledClear();
  pending = null;
  held = null;
  retainCount = 0;
}
