import { useAppFonts } from '@/hooks/use-app-fonts';

/**
 * @deprecated 请直接用 `useAppFonts`；系统字体无需加载。
 * 保留作兼容薄封装。
 */
export function useWardrobeFonts(): { ready: boolean; error: Error | null } {
  return useAppFonts();
}
