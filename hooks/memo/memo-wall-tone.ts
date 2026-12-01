/**
 * 备忘录墙面色纯函数（Domain）。UI 组件 `components/memo/memo-wall` 再导出。
 */
import { HEALTH_HOME_DARK, HEALTH_HOME_LIGHT } from '@/constants/health-home-theme';

export type MemoWallTone = {
  base: string;
  chip: string;
  search: string;
  line: string;
  ink: string;
  muted: string;
  /** 顶栏半透明底 / 描边 */
  header: string;
  headerLine: string;
  /** 筛选抽屉面板 */
  drawerPaper: string;
  drawerCavity: string;
  searchBg: string;
  chipBg: string;
};

/**
 * 备忘录墙面色 — 对齐健康页奶油纸 / 松墨绿（不再用牛皮纸棕）。
 * 浅色：略深一档的奶油墙，贴便利贴；深色：同一套松墨夜色。
 */
export function memoWallTone(isDark: boolean): MemoWallTone {
  const h = isDark ? HEALTH_HOME_DARK : HEALTH_HOME_LIGHT;
  if (isDark) {
    return {
      base: h.paper,
      chip: h.cardMuted,
      search: h.card,
      line: h.lineStrong,
      ink: h.ink,
      muted: h.muted,
      header: 'rgba(18,26,22,0.92)',
      headerLine: h.line,
      drawerPaper: h.card,
      drawerCavity: h.paperAlt,
      searchBg: 'rgba(242,238,228,0.1)',
      chipBg: 'rgba(169,199,185,0.14)',
    };
  }
  return {
    base: h.paperAlt,
    chip: 'rgba(255,254,248,0.82)',
    search: 'rgba(255,254,248,0.94)',
    line: h.lineStrong,
    ink: h.ink,
    muted: h.muted,
    header: 'rgba(244,240,231,0.82)',
    headerLine: 'rgba(33,69,58,0.12)',
    drawerPaper: h.paper,
    drawerCavity: h.cardMuted,
    searchBg: h.sageSoft,
    chipBg: h.track,
  };
}
