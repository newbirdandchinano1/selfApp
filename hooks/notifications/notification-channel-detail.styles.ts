/** 提醒设置 · 页面频道详情的纯样式（无业务）。 */
import type { FoldPalette } from '@/constants/review-fold-theme';
import { StyleSheet, type TextStyle } from 'react-native';

/** 夜间随 fold 切换的正文色，避免 StyleSheet 写死浅色墨。 */
export function channelDetailInk(fold: FoldPalette): {
  rowTitle: TextStyle;
  rowHint: TextStyle;
  sectionTitle: TextStyle;
  sectionHint: TextStyle;
  desc: TextStyle;
  quietText: TextStyle;
  linkLabel: TextStyle;
} {
  return {
    rowTitle: { color: fold.ink },
    rowHint: { color: fold.muted },
    sectionTitle: { color: fold.ink2 },
    sectionHint: { color: fold.faint },
    desc: { color: fold.muted },
    quietText: { color: fold.muted },
    linkLabel: { color: fold.ink2 },
  };
}

export const styles = StyleSheet.create({
  root: { flex: 1 },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  appBarTitle: { flex: 1 },
  title: { fontSize: 15, fontWeight: '700' },
  sub: { fontSize: 10, marginTop: 2 },
  statusTag: {
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { padding: 12, paddingBottom: 16, gap: 7 },
  card: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 34,
    paddingVertical: 4,
  },
  rowTitle: { fontSize: 12, fontWeight: '700' },
  rowHint: { fontSize: 10, marginTop: 1, lineHeight: 14 },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  sectionTitle: { fontSize: 11, fontWeight: '700' },
  sectionHint: { fontSize: 9 },
  desc: { fontSize: 10, lineHeight: 15 },
  pillRow: { flexDirection: 'row', gap: 5, marginBottom: 6 },
  pill2: {
    flex: 1,
    height: 30,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill2Text: { fontSize: 11 },
  tpillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  tpill: {
    height: 23,
    paddingHorizontal: 8,
    borderRadius: 7,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'flex-start',
  },
  tpillText: { fontSize: 11 },
  quietRow: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  quietText: { fontSize: 10 },
  linkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 7,
  },
  linkLabel: { fontSize: 12 },
  linkValue: { fontSize: 12, fontWeight: '700' },
  habitList: { paddingBottom: 4, gap: 6 },
  habitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  modalBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(24,32,28,0.42)' },
  modalCard: {
    borderTopLeftRadius: 18,
    borderTopRightRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 16,
    paddingBottom: 24,
  },
  modalActions: { flexDirection: 'row', gap: 10, marginTop: 8 },
  modalBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: 10,
  },
});
