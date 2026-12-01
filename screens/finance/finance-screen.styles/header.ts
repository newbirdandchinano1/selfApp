import { StyleSheet } from 'react-native';

export const headerStyles = StyleSheet.create({
  header: {
    width: '100%',
    borderBottomWidth: 1,
    zIndex: 60,
    elevation: 24,
  },
  headerInnerFold: {
    width: '100%',
    minHeight: 54,
    paddingHorizontal: 17,
    paddingBottom: 6,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  headerFoldText: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  headerTitleFold: {
    fontSize: 20,
    fontWeight: '600',
    letterSpacing: 0.2,
    lineHeight: 24,
  },
  headerSubFold: {
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  headerSubFoldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
    maxWidth: '100%',
  },
  headerFoldActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
  },
  foldIconBtn: {
    width: 31,
    height: 31,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
