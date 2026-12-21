/**
 * 全局排印字族：只用系统字体，不打包自定义 TTF（显著缩小安装包）。
 * - iOS：苹方 PingFang SC（衬线用宋体 Songti SC）
 * - Android：sans-serif / serif / monospace
 * - Web：系统 CSS 栈
 *
 * 字重走 fontWeight（系统字支持假粗 / 可变字重），不再烤进 fontFamily。
 */
import { Platform, type TextStyle } from 'react-native';

const IS_WEB = Platform.OS === 'web';
const IS_IOS = Platform.OS === 'ios';

/** Web / 文档用 CSS 栈 */
export const APP_SERIF_STACK =
  '"Songti SC","STSong","SimSun","Noto Serif SC",serif';
export const APP_SANS_STACK =
  '"PingFang SC","Microsoft YaHei UI","Noto Sans SC",system-ui,sans-serif';
export const APP_MONO_STACK =
  '"SF Mono","Menlo","Cascadia Mono","Roboto Mono",ui-monospace,monospace';

/** Native 系统面名（与 Platform 对齐） */
export const AppFontFace = {
  sansRegular: IS_IOS ? 'PingFang SC' : 'sans-serif',
  sansBold: IS_IOS ? 'PingFang SC' : 'sans-serif',
  serifSemiBold: IS_IOS ? 'Songti SC' : 'serif',
  serifBold: IS_IOS ? 'Songti SC' : 'serif',
  monoRegular: IS_IOS ? 'Menlo' : 'monospace',
  monoBold: IS_IOS ? 'Menlo' : 'monospace',
} as const;

const NATIVE_SANS = AppFontFace.sansRegular;
const NATIVE_SERIF = AppFontFace.serifSemiBold;
const NATIVE_MONO = AppFontFace.monoRegular;

/**
 * 统一字族令牌。各模块 theme（wardrobe / fold / health / finance）应复用此对象。
 * 粗细一律配合 `face(..., weight)` 或 style.fontWeight，不要换字族名冒充字重。
 */
export const appFonts = {
  serif: IS_WEB ? APP_SERIF_STACK : NATIVE_SERIF,
  serifBold: IS_WEB ? APP_SERIF_STACK : NATIVE_SERIF,
  sans: IS_WEB ? APP_SANS_STACK : NATIVE_SANS,
  sansMedium: IS_WEB ? APP_SANS_STACK : NATIVE_SANS,
  sansSemiBold: IS_WEB ? APP_SANS_STACK : NATIVE_SANS,
  sansBold: IS_WEB ? APP_SANS_STACK : NATIVE_SANS,
  mono: IS_WEB ? APP_MONO_STACK : NATIVE_MONO,
  monoMedium: IS_WEB ? APP_MONO_STACK : NATIVE_MONO,
  monoSemiBold: IS_WEB ? APP_MONO_STACK : NATIVE_MONO,
  monoBold: IS_WEB ? APP_MONO_STACK : NATIVE_MONO,
  displayItalic: IS_WEB ? APP_SERIF_STACK : NATIVE_SERIF,
} as const;

export type AppFonts = typeof appFonts;

/** 字族 + 可选字重；各端均可写 fontWeight */
export function face(
  family: string,
  weight?: TextStyle['fontWeight'],
  extra?: TextStyle,
): TextStyle {
  if (weight != null) {
    return { fontFamily: family, fontWeight: weight, ...extra };
  }
  return { fontFamily: family, ...extra };
}
