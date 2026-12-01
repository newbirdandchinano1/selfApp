/**
 * recipe-shop styles (2.G.6).
 */
import { StyleSheet } from 'react-native';

export const recipeShopScreenStyles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    paddingHorizontal: 16,
    paddingTop: 4,
    gap: 16,
  },
  pageHead: { gap: 8 },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  pageTitle: { fontSize: 28, fontWeight: '900', letterSpacing: 0.2 },
  headActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  btnPrimary: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
  },
  btnPrimaryText: { color: '#fff', fontSize: 13, fontWeight: '700' },
  btnGhost: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  btnGhostText: { fontSize: 13, fontWeight: '700' },
  pageSub: { fontSize: 12, fontWeight: '600', lineHeight: 18 },

  segment: {
    flexDirection: 'row',
    alignSelf: 'center',
    borderRadius: 999,
    padding: 4,
    gap: 2,
  },
  segmentBtn: {
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 999,
  },
  segmentText: { fontSize: 14, fontWeight: '700' },

  section: { gap: 4 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingVertical: 4,
  },
  sectionTitle: { fontSize: 16, fontWeight: '800', flex: 1 },
  sectionCount: { fontSize: 13, fontWeight: '600', marginRight: 4 },
  sectionBody: { paddingLeft: 4 },
  emptyHint: {
    fontSize: 13,
    fontWeight: '600',
    paddingLeft: 26,
    paddingVertical: 8,
  },

  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    gap: 10,
  },
  itemMain: { flex: 1, gap: 3, minWidth: 0 },
  itemName: { fontSize: 16, fontWeight: '800' },
  itemStruck: { textDecorationLine: 'line-through', opacity: 0.55 },
  itemFrom: { fontSize: 12, fontWeight: '600' },
  itemAmount: { fontSize: 13, fontWeight: '600', maxWidth: 72, textAlign: 'right' },
  checkOuter: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },

  emptyCard: {
    marginTop: 12,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 36,
    paddingHorizontal: 24,
    alignItems: 'center',
    gap: 8,
  },
  emptyTitle: { fontSize: 16, fontWeight: '800', marginTop: 4 },
  emptySub: { fontSize: 13, fontWeight: '600', textAlign: 'center', lineHeight: 20 },

  batchBar: {
    position: 'absolute',
    left: 12,
    right: 12,
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingTop: 12,
    paddingBottom: 12,
    gap: 10,
  },
  batchTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  batchTopActions: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  batchHint: { fontSize: 12, fontWeight: '600' },
  batchLink: { fontSize: 13, fontWeight: '700' },
  batchActions: { flexDirection: 'row', gap: 8 },
  batchChip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
});
