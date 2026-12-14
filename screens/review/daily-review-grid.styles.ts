/** 日复盘网格样式（1.F.1c）。 */
import { Spacing } from '@/constants/design-tokens';
import { StyleSheet } from 'react-native';

export const styles = StyleSheet.create({
  root: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: {
    width: '100%',
    paddingHorizontal: Spacing.md,
    paddingTop: 2,
  },
  dimSectionHead: {
    marginTop: 16,
    marginBottom: 2,
    paddingHorizontal: 2,
  },
  emptyCard: {
    marginTop: 8,
    gap: 6,
  },
  outlineCard: {
    marginTop: 12,
    gap: 2,
  },
  autoSave: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 14,
  },
  autoSaveDot: { width: 5, height: 5, borderRadius: 3 },
  autoSaveText: { fontSize: 10 },
});