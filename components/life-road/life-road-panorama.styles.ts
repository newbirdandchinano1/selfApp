import { lifeRoadType } from '@/constants/life-road-theme';
import { StyleSheet } from 'react-native';

/** 道路全景专用样式（总方向 / 今年之上 / 年季月站 / 未规划） */
export const lifeRoadPanoramaStyles = StyleSheet.create({
  /** 年 / 季 / 月目标正文标题 */
  metroGoalTitle: {
    ...lifeRoadType.serifGoal,
    marginTop: 4,
  },
  metroGoalTitleEmpty: {
    ...lifeRoadType.serifGoalEmpty,
    marginTop: 4,
  },
  metroQGoalTitle: {
    ...lifeRoadType.serifGoal,
    marginTop: 3,
    fontSize: 14,
    lineHeight: 20,
  },
  metroQGoalTitleEmpty: {
    ...lifeRoadType.serifGoalEmpty,
    marginTop: 3,
  },
  metroMonthGoalTitle: {
    ...lifeRoadType.serifGoal,
    marginTop: 2,
    fontSize: 14,
    lineHeight: 20,
  },
  metroMonthGoalTitleEmpty: {
    ...lifeRoadType.serifGoalEmpty,
    marginTop: 2,
  },
  unplannedCard: {
    marginTop: 14,
    padding: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  northHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  heroFg: { zIndex: 2 },
  emptySurface: {
    paddingVertical: 20,
    paddingHorizontal: 16,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
  },
  northHero: {
    marginTop: 4,
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 16,
    borderRadius: 24,
    overflow: 'hidden',
  },
  keywordRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },
  aboveSection: { marginTop: 18, gap: 10 },
  aboveHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  aboveCard: {
    width: 230,
    padding: 16,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  metroCard: {
    padding: 18,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 12,
  },
  metroYearHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  nowBadge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  qTabs: {
    flexDirection: 'row',
    padding: 4,
    borderRadius: 12,
    gap: 2,
  },
  qTab: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 8,
    alignItems: 'center',
  },
  qTabGhost: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
  },
  metroQHead: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    gap: 8,
  },
  metroTrack: {
    position: 'relative',
    paddingLeft: 20,
    gap: 16,
  },
  metroRail: {
    position: 'absolute',
    left: 6,
    top: 8,
    bottom: 8,
    width: StyleSheet.hairlineWidth,
  },
  metroStation: {
    position: 'relative',
    paddingVertical: 2,
    borderRadius: 12,
  },
  metroDot: {
    position: 'absolute',
    left: -18,
    top: 8,
    width: 10,
    height: 10,
    borderRadius: 5,
    borderWidth: 2,
  },
  metroChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  metroChip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    maxWidth: '100%',
  },
  sonarFocus: {
    shadowColor: '#E0B35A',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 10,
    elevation: 4,
  },
});
