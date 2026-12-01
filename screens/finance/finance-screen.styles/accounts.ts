import { StyleSheet } from 'react-native';

export const accountsStyles = StyleSheet.create({
  anomalyHintCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 10,
    gap: 4,
  },
  anomalyHintHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  anomalyHintTitle: {
    flex: 1,
    fontSize: 12,
    fontWeight: '700',
  },
  anomalyHintBody: {
    fontSize: 12,
    lineHeight: 18,
  },
  anomalyHintMore: {
    fontSize: 11,
    marginTop: 2,
  },
  accountCardFold: {
    width: 184,
    height: 82,
    borderRadius: 15,
    paddingHorizontal: 10,
    paddingVertical: 9,
    overflow: 'hidden',
  },
  accountCardFoldAdd: {
    width: 112,
    height: 82,
    borderRadius: 15,
    borderWidth: 1,
    borderStyle: 'dashed',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  accountFoldTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  accountFoldName: {
    fontSize: 11,
    fontWeight: '700',
    flex: 1,
    minWidth: 0,
  },
  accountFoldBal: {
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
    letterSpacing: -0.2,
  },
  accountFoldFoot: {
    marginTop: 2,
  },
  carousel: {
    paddingVertical: 4,
    gap: 12,
    paddingRight: 4,
  },
});
