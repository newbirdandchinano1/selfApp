import { StyleSheet } from 'react-native';
import { Radius, Spacing } from '@/constants/design-tokens';

import { CHART_H } from './helpers';

export const styles = StyleSheet.create({
  root: {
    marginTop: Spacing['3xl'],
  },
  rootEmbedded: {
    marginTop: 0,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: -0.2,
  },
  sectionSub: {
    fontSize: 11,
    fontWeight: '700',
  },
  filterSection: {
    gap: 12,
  },
  pillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  pill: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  pillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  metricPillRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  metricPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  metricDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  metricPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  trendCard: {
    marginTop: 16,
    borderRadius: Radius['2xl'],
    borderWidth: 1,
    padding: 16,
  },
  trendSummaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  trendDayLabel: {
    fontSize: 12,
    fontWeight: '600',
  },
  trendValue: {
    marginTop: 4,
    fontSize: 28,
    fontWeight: '800',
  },
  trendBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  trendBadgeText: {
    fontSize: 12,
    fontWeight: '700',
  },
  trendTip: {
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
    marginBottom: 14,
  },
  trendTipText: {
    fontSize: 12,
    fontWeight: '500',
    textAlign: 'center',
  },
  trendNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  trendNavBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trendRangeText: {
    flex: 1,
    textAlign: 'center',
    fontSize: 11,
    fontWeight: '700',
  },
  chartPager: {
    width: '100%',
  },
  chartWrap: {
    flexDirection: 'row',
    gap: 8,
  },
  yAxis: {
    width: 28,
    height: CHART_H + 22,
    justifyContent: 'space-between',
    paddingBottom: 22,
  },
  yTickText: {
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'right',
  },
  plotArea: {
    flex: 1,
    position: 'relative',
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  chartPlot: {
    height: CHART_H,
    position: 'relative',
  },
  chartNodes: {
    ...StyleSheet.absoluteFill,
  },
  chartNodeHit: {
    position: 'absolute',
    width: 18,
    height: 18,
    marginLeft: -9,
    marginTop: -9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chartNodeDot: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.12,
    shadowRadius: 2,
    elevation: 2,
  },
  xAxis: {
    marginTop: 8,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  xAxisText: {
    fontSize: 10,
    fontWeight: '600',
  },
  detailCard: {
    marginTop: 16,
    borderRadius: Radius['2xl'],
    borderWidth: 1,
    padding: 16,
  },
  detailHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  detailDate: { fontSize: 20, fontWeight: '800' },
  detailDesc: { fontSize: 12, marginTop: 2 },
  trendIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(16,185,129,0.12)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  metricRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 10 },
  metricIconWrap: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  metricMain: { flex: 1 },
  metricTopLine: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 5 },
  metricLabel: { fontSize: 12, fontWeight: '700' },
  metricValue: { fontSize: 11, fontWeight: '500' },
  progressBg: { height: 8, borderRadius: 999, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 999 },
  metricPercent: { width: 34, textAlign: 'right', fontSize: 12, fontWeight: '800' },
  emptyTipCard: {
    marginTop: 16,
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 16,
    paddingHorizontal: 14,
  },
  emptyTipText: {
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '500',
  },
});
