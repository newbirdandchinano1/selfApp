import { StyleSheet } from 'react-native';

export type TasksOverviewPalette = {
  isDark: boolean;
  bg: string;
  surface: string;
  surfaceLow: string;
  border: string;
  outline: string;
  primary: string;
  secondary: string;
  text: string;
  textSecondary: string;
};

export const tasksOverviewStyles = StyleSheet.create({
  topBar: {
    height: 56,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: { width: 38, height: 38, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
  topTitle: { fontSize: 16, fontWeight: '800', letterSpacing: 0.2 },
  card: { borderRadius: 16, borderWidth: 1, padding: 16, gap: 12 },
  sectionLabel: { fontSize: 11, fontWeight: '800', letterSpacing: 1.1, textTransform: 'uppercase' },
  subHint: { fontSize: 11, fontWeight: '600', lineHeight: 16 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statBox: {
    flexGrow: 1,
    flexBasis: '28%',
    minWidth: 100,
    borderRadius: 12,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 10,
    alignItems: 'center',
  },
  statVal: { fontSize: 20, fontWeight: '900' },
  statLbl: { fontSize: 10, fontWeight: '800', marginTop: 4, textAlign: 'center' },
  statTapHint: { fontSize: 9, fontWeight: '700', marginTop: 6, textAlign: 'center' },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 },
  legendText: { fontSize: 10, fontWeight: '700' },
  legendDot: { width: 10, height: 10, borderRadius: 2, borderWidth: StyleSheet.hairlineWidth },
  emptyHist: { fontSize: 13, fontWeight: '600', paddingVertical: 8 },
  histRow: {
    flexDirection: 'row',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
    alignItems: 'flex-start',
  },
  histDot: { width: 8, height: 8, borderRadius: 4, marginTop: 5 },
  histTitle: { fontSize: 14, fontWeight: '800', lineHeight: 20 },
  histMeta: { fontSize: 11, fontWeight: '600', marginTop: 4 },
  historyHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
  },
  clearSelectionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 6,
    flexShrink: 0,
  },
  clearSelectionText: { fontSize: 12, fontWeight: '800' },
  dayHistLoading: { paddingVertical: 20, alignItems: 'center', gap: 10 },
  dayHistLoadingText: { fontSize: 12, fontWeight: '600' },
});
