/**
 * messagesScreenStyles（7.C.3）。
 */
import { StyleSheet } from 'react-native';

const messagesScreenStyles = StyleSheet.create({
  safe: { flex: 1 },
  appBar: {
    height: undefined,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 10,
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleWrap: { flex: 1, minWidth: 0 },
  title: { fontSize: 15, fontWeight: '700', letterSpacing: 0.1 },
  sub: { fontSize: 10, marginTop: 2 },
  pillBtn: {
    height: 28,
    paddingHorizontal: 11,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  pillLabel: { fontSize: 10, fontWeight: '650' as never },
  statusTag: {
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusTagText: { fontSize: 10, fontWeight: '700' },
  body: { flex: 1, paddingHorizontal: 15, paddingTop: 2 },
  mseg: {
    height: 34,
    borderRadius: 11,
    padding: 3,
    flexDirection: 'row',
    position: 'relative',
    marginBottom: 9,
  },
  msegInd: {
    position: 'absolute',
    left: 3,
    top: 3,
    height: 28,
    borderRadius: 8,
    shadowColor: '#23443A',
    shadowOpacity: 0.09,
    shadowRadius: 7,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  msegBtn: {
    flex: 1,
    zIndex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  msegLabel: { fontSize: 11, fontWeight: '700' },
  msegLabelOn: { fontWeight: '800' },
  ndot: { width: 5, height: 5, borderRadius: 3 },
  panel: { flex: 1, minHeight: 0 },
});

export { messagesScreenStyles };
