/** 日复盘列表页样式（1.F.2a）。 */
import { Layout, Radius, Spacing, Typography } from '@/constants/design-tokens';
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  safe: { flex: 1 },
  scroll: {
    paddingHorizontal: Layout.pagePaddingX,
    paddingTop: Spacing.xl,
    gap: Spacing['3xl'],
    alignSelf: 'center',
    width: '100%',
  },
  dayStripScroll: { marginHorizontal: -Spacing.xs },
  dayStrip: { gap: Spacing.md, paddingHorizontal: Spacing.xs, paddingVertical: Spacing.xs },
  dayChip: {
    width: 56,
    alignItems: 'center',
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.sm,
    gap: Spacing.xs,
  },
  dayChipDow: { ...Typography.label, fontWeight: '800' },
  dayChipNum: { ...Typography.h3, fontSize: 18, lineHeight: 22 },
  dayChipDot: { width: 8, height: 8, borderRadius: 4 },
  dayChipTag: { ...Typography.label, marginTop: -2 },
  list: { gap: Spacing.lg },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    borderRadius: Radius['2xl'],
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: Spacing['3xl'],
    paddingHorizontal: Spacing['3xl'],
  },
  rowHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    flexWrap: 'wrap',
  },
  tag: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 3,
    borderRadius: Radius.pill,
  },
});