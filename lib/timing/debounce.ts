/**
 * 尾随防抖：waitMs 内多次调用只执行最后一次。
 * 无业务 Store；页面 focus / 同步队列等有 key 的特化逻辑仍留各自文件。
 */

export type DebouncedFn<T extends (...args: never[]) => void> = ((
  ...args: Parameters<T>
) => void) & {
  cancel: () => void;
  flush: () => void;
};

export function debounce<T extends (...args: never[]) => void>(
  fn: T,
  waitMs: number,
): DebouncedFn<T> {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let lastArgs: Parameters<T> | null = null;

  const clear = () => {
    if (timer != null) {
      clearTimeout(timer);
      timer = null;
    }
  };

  const run = ((...args: Parameters<T>) => {
    lastArgs = args;
    clear();
    timer = setTimeout(() => {
      timer = null;
      const a = lastArgs;
      lastArgs = null;
      if (a) fn(...a);
    }, waitMs);
  }) as DebouncedFn<T>;

  run.cancel = () => {
    clear();
    lastArgs = null;
  };

  run.flush = () => {
    if (timer == null) return;
    clear();
    const a = lastArgs;
    lastArgs = null;
    if (a) fn(...a);
  };

  return run;
}
