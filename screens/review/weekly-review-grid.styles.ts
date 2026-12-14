/** 周复盘网格样式（1.F.1b）。 */
import { foldFonts } from '@/components/review/fold-ui';
import { Spacing } from '@/constants/design-tokens';
import { StyleSheet, type TextStyle } from 'react-native';

/** 等宽数字（统计/日期刻度）。 */
export const monoText: TextStyle = {
  fontFamily: foldFonts.mono,
  fontVariant: ['tabular-nums'],
};

export const styles = StyleSheet.create({
  scroll: {
    width: '100%',
    paddingTop: 6,
  },
  page: {
    width: '100%',
    paddingHorizontal: Spacing.md,
    gap: 12,
  },
  weekHead: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 3,
    paddingBottom: 5,
  },
  weekHeadText: {
    flex: 1,
    minWidth: 0,
  },
  weekTitle: {
    fontSize: 23,
    fontWeight: '600',
    letterSpacing: 0.2,
    lineHeight: 26,
  },
  weekSub: {
    marginTop: 4,
    fontSize: 9,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  weekTag: {
    flexShrink: 0,
    paddingBottom: 2,
  },
  storyCard: {
    padding: 13,
    gap: 0,
    overflow: 'hidden',
    position: 'relative',
  },
  storyOrb: {
    position: 'absolute',
    right: -45,
    top: -52,
    width: 170,
    height: 170,
    borderRadius: 85,
    borderWidth: StyleSheet.hairlineWidth,
  },
  storyHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  storyKicker: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  storyMeta: {
    fontSize: 8.5,
    fontWeight: '600',
    letterSpacing: 0.4,
  },
  statsRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'wrap',
    gap: 5,
  },
  statCell: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexWrap: 'nowrap',
    gap: 5,
    flexShrink: 1,
  },
  statValueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  statValue: {
    fontSize: 22,
    lineHeight: 26,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  statUnit: {
    fontSize: 8,
    fontWeight: '600',
    letterSpacing: 0.2,
    color: '#7F8A82',
  },
  statDivider: {
    width: StyleSheet.hairlineWidth,
    height: 17,
    alignSelf: 'center',
    marginHorizontal: 5,
  },
  timeline: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    position: 'relative',
    paddingHorizontal: 2,
  },
  timelineLineTrack: {
    position: 'absolute',
    left: 18,
    right: 18,
    top: 8,
    height: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  timelineLineFill: {
    height: StyleSheet.hairlineWidth,
  },
  timelineItem: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  /** 设计稿 weekday 节点外圈 4px 淡松绿环 */
  timelineNodeHalo: {
    padding: 4,
    borderRadius: 999,
  },
  timelineNode: {
    width: 17,
    height: 17,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FFFCF5',
  },
  timelineMiss: {
    fontSize: 10,
    lineHeight: 12,
    fontWeight: '700',
  },
  timelineDow: {
    fontSize: 7.5,
    fontWeight: '600',
  },
  timelineDay: {
    fontSize: 8.5,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 5,
    marginTop: -3,
  },
  summaryText: {
    flex: 1,
    fontSize: 8.5,
    fontWeight: '500',
    letterSpacing: 0.1,
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 7,
    paddingHorizontal: 5,
  },
  noticeText: {
    flex: 1,
    fontSize: 9,
    lineHeight: 14,
    fontWeight: '500',
  },
  noticeAction: {
    fontSize: 9,
    fontWeight: '700',
  },
  emptyTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  emptyText: {
    marginTop: 4,
    fontSize: 9.5,
    lineHeight: 14,
  },
  aiCard: {
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 10,
    minHeight: 76,
  },
  aiRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  aiBadge: {
    width: 26,
    height: 26,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiBody: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  aiHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  aiTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 0.1,
  },
  aiBusy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 2,
  },
  aiBodyText: {
    fontSize: 8.5,
    lineHeight: 13,
    fontWeight: '500',
  },
  aiAction: {
    marginTop: 1,
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  actions: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 2,
  },
  primaryAction: {
    flex: 1,
    minHeight: 40,
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
  },
  primaryActionText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  ghostAction: {
    width: 102,
    minHeight: 40,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 10,
  },
  ghostActionText: {
    fontSize: 10.5,
    fontWeight: '700',
  },
  autoSave: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 20,
  },
  autoSaveDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  autoSaveText: {
    fontSize: 8.5,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  pageLinks: {
    flexDirection: 'row',
    gap: 6,
    paddingHorizontal: 2,
  },
  pageLink: {
    flex: 1,
    height: 32,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    minWidth: 0,
  },
  pageLinkLast: {},
  pageLinkText: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  pageIndex: {
    fontFamily: foldFonts.serif,
    fontSize: 10,
    fontWeight: '700',
  },
});