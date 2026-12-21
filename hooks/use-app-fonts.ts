/**
 * 系统字体无需异步加载；保留 hook 以兼容根布局 / 衣橱等调用方。
 */
export function useAppFonts(): { ready: boolean; error: Error | null } {
  return { ready: true, error: null };
}
