/**
 * memo-list 页样式（2.G.4）。
 */
import { Spacing } from '@/constants/design-tokens';
import { MemoRadius, MemoText } from '@/constants/memo-ui';
import { StyleSheet } from 'react-native';

export const memoListScreenStyles = StyleSheet.create({
  wallHeader: {
    borderBottomWidth: 0,
  },
  list: { flex: 1, backgroundColor: 'transparent' },
  listContent: { flexGrow: 1 },
  listEmptyPad: { flexGrow: 1 },
  board: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    gap: Spacing.md,
  },
  column: {
    flex: 1,
    paddingTop: Spacing.sm,
  },
  sortSheet: {
    borderRadius: MemoRadius.sheet,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sortTitle: MemoText.sheetTitle,
  sortHint: { ...MemoText.caption, marginBottom: 8 },
  sortOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
  },
  sortOptionText: MemoText.sheetOption,
});
