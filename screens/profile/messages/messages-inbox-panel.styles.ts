/**
 * messagesInboxPanelStyles（7.C.3）。
 */
import { StyleSheet } from 'react-native';

const messagesInboxPanelStyles = StyleSheet.create({
  root: { flex: 1 },
  pillsScroll: { flexGrow: 0, marginBottom: 4 },
  pills: { gap: 5, paddingBottom: 6, paddingRight: 8 },
  pill: {
    height: 27,
    paddingHorizontal: 10,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillText: { fontSize: 11 },
  empty: { flex: 1, paddingTop: 40 },
  listContent: { paddingBottom: 40, gap: 5 },
  row: {
    flexDirection: 'row',
    gap: 9,
    paddingVertical: 10,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'flex-start',
  },
  iconBox: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowMain: { flex: 1, minWidth: 0 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  rowTitle: { fontSize: 12, fontWeight: '700', flexShrink: 1 },
  unreadDot: { width: 6, height: 6, borderRadius: 3 },
  rowBody: { fontSize: 11, color: '#8F968E', marginTop: 2, lineHeight: 16 },
  rowTime: { fontSize: 10, color: '#A5A9A1', marginLeft: 4, paddingTop: 2 },
  footerBlock: { marginTop: 8, gap: 8 },
  footerRow: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 2 },
  footerHint: { fontSize: 10, color: '#A0A69D' },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  noteText: { flex: 1, fontSize: 10, lineHeight: 15 },
  swipeChild: { backgroundColor: 'transparent' },
  swipeDeleteReveal: {
    width: 76,
    marginLeft: 5,
    justifyContent: 'center',
  },
  swipeDeleteAction: {
    flex: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  swipeDeleteText: {
    color: '#FFFCF5',
    fontSize: 11,
    fontWeight: '700',
  },
});

export { messagesInboxPanelStyles };
