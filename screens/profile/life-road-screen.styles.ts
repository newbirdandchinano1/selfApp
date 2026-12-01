import { StyleSheet } from 'react-native';

export const lifeRoadScreenStyles = StyleSheet.create({
  root: { flex: 1 },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingBottom: 8,
    gap: 9,
  },
  appBarTitleWrap: { flex: 1, minWidth: 0, alignItems: 'center' },
  pillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 999,
  },
  sdot: { width: 5, height: 5, borderRadius: 3 },
});
