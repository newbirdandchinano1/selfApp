/**
 * 顶栏背景：调用方传入什么就用什么（氛围下为 transparent，不在此改写成遮罩/实色）。
 */
export function isTransparentBg(color: string | undefined | null): boolean {
  if (!color) return false;
  const c = color.trim().toLowerCase();
  return c === 'transparent' || c === 'rgba(0,0,0,0)' || c === '#0000';
}
