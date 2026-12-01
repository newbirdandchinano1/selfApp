/** Home Tab 样式（1.C.5）。 */
import { Radius, Spacing } from '@/constants/design-tokens';
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  safeArea: { flex: 1 },


































  sectionStack: {
    gap: Spacing['3xl'],
  },
  /** 分区大框：可见描边；日间米白 / 夜间透明由 inline 控制 */
  sectionPanel: {
    overflow: 'hidden',
    borderRadius: 20,
    borderWidth: 1,
    padding: Spacing.lg,
    gap: Spacing.lg,
  },






























































  assistantFooter: {
    flexDirection: 'row',
    gap: 10,
    marginTop: Spacing['3xl'],
  },
  assistantFooterBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: Radius.lg,
  },
  assistantFooterBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },



























  /** 设计稿 .chart：总高 104 = 绘图 88 + 日标签区 16 */














  assistantOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing['4xl'],
  },
  assistantCard: {
    width: '100%',
    maxWidth: 380,
    borderRadius: Radius.sheet,
    borderWidth: StyleSheet.hairlineWidth,
    padding: Spacing['5xl'],
    overflow: 'hidden',
  },
  assistantGlow: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    height: 110,
  },
  assistantHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  assistantTitle: {
    fontSize: 22,
    fontWeight: '900',
    letterSpacing: -0.6,
  },
  assistantSubTitle: {
    marginTop: 4,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.8,
  },
  assistantCloseBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assistantTabs: {
    borderRadius: 16,
    padding: 6,
    flexDirection: 'row',
    gap: 6,
    marginBottom: 18,
  },
  assistantTabBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  assistantTabText: {
    fontSize: 12,
    fontWeight: '700',
  },
  suggestIntroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  suggestIntroText: {
    fontSize: 13,
    fontWeight: '500',
  },
  suggestAiHint: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 18,
    marginTop: -4,
    marginBottom: 10,
  },
  suggestAiRationale: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 18,
    marginTop: -6,
    marginBottom: 12,
  },
  suggestList: {
    gap: 10,
    marginBottom: 16,
  },
  suggestItem: {
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  suggestItemManual: {
    alignItems: 'flex-start',
  },
  suggestItemBody: {
    flex: 1,
    marginRight: 10,
  },
  suggestTag: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  suggestValue: {
    fontSize: 24,
    fontWeight: '700',
  },
  suggestValueAlt: {
    fontSize: 22,
    fontWeight: '700',
  },
  suggestValueUnit: {
    fontSize: 12,
    fontWeight: '500',
  },
  suggestDone: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  suggestManualInputWrap: {
    marginTop: 4,
    borderRadius: Radius.lg,
    paddingHorizontal: Spacing['2xl'],
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
  },
  suggestManualInput: {
    flex: 1,
    fontSize: 20,
    fontWeight: '700',
  },
  suggestManualUnit: {
    fontSize: 12,
    fontWeight: '700',
    marginLeft: 8,
  },
});
