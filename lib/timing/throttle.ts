/**
 * 节流：窗口内多次调用合并为一次（先触发计时，到期执行）。
 * 对齐通知 inbox emit 等「短窗合并广播」语义。
 */

export type ThrottledFn<T extends (...args: never[]) => void> = ((
  ...args: Parameters<T>
) => void) & {
  cancel: () => void;
  flush: () => void;
};

export function throttleLeading<T extends (...args: never[]) => void>(
  fn: T,
  waitMs: number,
): ThrottledFn<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pending = false;
  let lastArgs: Parameters<T> | null = null;

  const clear = () => {
    if (timer != null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const run = ((...args: Parameters<T>) => {
    lastArgs = args;
    if (timer != null) {
      pending = true;
      return;
    }
    pending = true;
    timer = setTimeout(() => {
      timer = null;
      if (!pending) return;
      pending = false;
      const a = lastArgs;
      lastArgs = null;
      if (a) fn(...a);
    }, waitMs);
  }) as ThrottledFn<T>;

  run.cancel = () => {
    clear();
    pending = false;
    lastArgs = null;
  };

  run.flush = () => {
    if (timer == null && !pending) return;
    clear();
    pending = false;
    const a = lastArgs;
    lastArgs = null;
    if (a) fn(...a);
  };

  return run;
}

/** 别名：默认即 leading 窗口合并节流 */
export const throttle = throttleLeading;
