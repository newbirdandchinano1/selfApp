import { MemoRadius, MemoText } from '@/constants/memo-ui';
import { StyleSheet } from 'react-native';

export const memoViewScreenStyles = StyleSheet.create({
  wallHeader: {
    borderBottomWidth: 0,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  scrollInner: {
    flexGrow: 1,
    paddingHorizontal: 18,
    paddingTop: 8,
  },
  title: { ...MemoText.detailTitle },
  meta: {
    ...MemoText.caption,
    marginTop: 8,
  },
  metaSecond: {
    ...MemoText.caption,
    marginTop: 2,
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 14,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderRadius: MemoRadius.tag,
    paddingHorizontal: 8,
    paddingVertical: 3,
    minHeight: 22,
  },
  tagDot: { width: 6, height: 6, borderRadius: 3 },
  tagText: { ...MemoText.tag, fontWeight: '600' },
  bodyBlock: {
    marginTop: 18,
    minHeight: 120,
  },
  aiBlock: {
    marginTop: 28,
    paddingTop: 16,
    paddingRight: 36,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  aiSection: { marginTop: 12 },
  aiHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  aiTitle: { ...MemoText.listTitle },
  aiKicker: { ...MemoText.kicker },
  aiText: { ...MemoText.aiBody, marginTop: 4 },
  aiSuggest: { ...MemoText.aiBody, marginTop: 4 },
  aiTime: { ...MemoText.time, marginTop: 12 },
  sheet: {
    borderRadius: MemoRadius.sheet,
    borderWidth: StyleSheet.hairlineWidth,
    maxHeight: '80%',
  },
});


