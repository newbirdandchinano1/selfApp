/**
 * recipe-mine 页样式（2.G.6）。
 */
import { StyleSheet } from 'react-native';

export const recipeMineScreenStyles = StyleSheet.create({
  root: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  content: {
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 0,
  },
  pageTitle: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 20,
  },
  sectionLabel: {
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 10,
    marginTop: 8,
  },
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    marginBottom: 16,
  },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 64,
  },
  settingsCopy: { flex: 1, minWidth: 0, gap: 3 },
  rowTitle: { fontSize: 16, fontWeight: '700' },
  rowSub: { fontSize: 12, fontWeight: '500', lineHeight: 16 },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingVertical: 18,
    paddingHorizontal: 8,
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  statDivider: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch', marginVertical: 4 },
  statValue: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3 },
  statLabel: { fontSize: 12, fontWeight: '500' },
  kitchenDivider: { height: StyleSheet.hairlineWidth, marginHorizontal: 16 },
  kitchenLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 14,
    minHeight: 52,
  },
  kitchenLinkText: { flex: 1, fontSize: 15, fontWeight: '700' },
  monthGrid: { flexDirection: 'row', alignItems: 'stretch' },
  monthCell: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 16,
    gap: 8,
  },
  monthCellTL: {},
  monthCellBL: {},
  monthVLine: { width: StyleSheet.hairlineWidth, alignSelf: 'stretch' },
  monthHLine: { height: StyleSheet.hairlineWidth, marginHorizontal: 0 },
  monthLabel: { fontSize: 13, fontWeight: '500', flexShrink: 1 },
  monthValue: { fontSize: 15, fontWeight: '800' },
});
