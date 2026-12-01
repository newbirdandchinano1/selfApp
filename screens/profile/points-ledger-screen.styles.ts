import { Spacing, Typography } from '@/constants/design-tokens';
import { StyleSheet } from 'react-native';

export const pointsLedgerScreenStyles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing['5xl'],
    paddingBottom: Spacing['6xl'],
    gap: Spacing.md,
  },
  balanceCard: {
    alignItems: 'flex-start',
    gap: 6,
    marginTop: Spacing.sm,
  },
  balanceLabel: {
    ...Typography.caption,
  },
  balanceValue: {
    fontSize: 36,
    fontWeight: '800',
    letterSpacing: -0.5,
  },
  balanceHint: {
    ...Typography.caption,
    lineHeight: 18,
  },
  sectionTitle: {
    ...Typography.h3,
    marginTop: Spacing.sm,
  },
  sectionHint: {
    ...Typography.caption,
    marginTop: -Spacing.xs,
    marginBottom: Spacing.xs,
  },
  emptyWrap: {
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.xl,
  },
  empty: {
    ...Typography.body,
    textAlign: 'center',
  },
  itemCard: {
    marginBottom: 2,
  },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  deltaBadge: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: {
    ...Typography.bodyStrong,
  },
  itemSub: {
    ...Typography.caption,
    lineHeight: 18,
  },
  itemTime: {
    ...Typography.label,
    marginTop: 2,
  },
  amountCol: {
    alignItems: 'flex-end',
    minWidth: 72,
    gap: 2,
  },
  deltaText: {
    fontSize: 18,
    fontWeight: '800',
  },
  afterText: {
    fontSize: 11,
    fontWeight: '600',
  },
  loadMoreBtn: {
    marginTop: Spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
  },
  loadMoreText: {
    fontSize: 14,
    fontWeight: '700',
  },
  swipeTrack: {
    flexDirection: 'row',
    alignItems: 'stretch',
    marginBottom: 2,
  },
  swipeAction: {
    width: 76,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  swipeText: {
    color: '#fff',
    fontSize: 12,
    fontWeight: '700',
  },
});
