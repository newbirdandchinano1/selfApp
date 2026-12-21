/**
 * 给 Text / TextInput 补默认系统字族；保留 fontWeight。
 * 旧 Noto / RobotoMono 注册名映射到系统面，避免残留引用失效。
 */
import { Platform, StyleSheet, type StyleProp, type TextStyle } from 'react-native';

import { AppFontFace, appFonts } from '@/constants/app-fonts';

const LEGACY_SANS = new Set([
  'NotoSansSC_400Regular',
  'NotoSansSC_700Bold',
  AppFontFace.sansRegular,
  AppFontFace.sansBold,
  'sans-serif',
  'system-ui',
  'ui-sans-serif',
  'normal',
  'System',
  'PingFang SC',
]);

const LEGACY_SERIF = new Set([
  'NotoSerifSC_600SemiBold',
  'NotoSerifSC_700Bold',
  AppFontFace.serifSemiBold,
  AppFontFace.serifBold,
  'serif',
  'ui-serif',
  'Songti SC',
  'STSong',
  'SimSun',
  'Georgia',
  'Times New Roman',
]);

const LEGACY_MONO = new Set([
  'RobotoMono_400Regular',
  'RobotoMono_700Bold',
  AppFontFace.monoRegular,
  AppFontFace.monoBold,
  'monospace',
  'ui-monospace',
  'Menlo',
  'Courier',
  'Courier New',
  'SF Mono',
  'Roboto Mono',
]);

function normalizeFamily(current: string | undefined): string {
  if (!current) return appFonts.sans;

  if (LEGACY_SANS.has(current)) return appFonts.sans;
  if (LEGACY_SERIF.has(current)) return appFonts.serif;
  if (LEGACY_MONO.has(current) || /mono/i.test(current)) return appFonts.mono;

  if (current.includes(',') || current.includes('Noto') || current.includes('RobotoMono')) {
    if (current.includes('Serif') || current.includes('Song')) return appFonts.serif;
    if (/mono/i.test(current)) return appFonts.mono;
    if (
      current.includes('Sans') ||
      current.includes('PingFang') ||
      current.includes('YaHei')
    ) {
      return appFonts.sans;
    }
  }

  return current;
}

export function resolveAppFontStyle(
  style: StyleProp<TextStyle> | undefined,
): StyleProp<TextStyle> {
  if (Platform.OS === 'web') {
    const flat = StyleSheet.flatten(style) ?? {};
    if (flat.fontFamily) return style;
    return [{ fontFamily: appFonts.sans }, style];
  }

  const flat = StyleSheet.flatten(style) ?? {};
  const fontFamily = normalizeFamily(
    typeof flat.fontFamily === 'string' ? flat.fontFamily : undefined,
  );

  return {
    ...flat,
    fontFamily,
  };
}
