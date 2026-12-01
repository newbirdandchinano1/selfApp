/**
 * projectCompletionLogsScreenStyles（2.G.7）。
 */
import { AppIcon } from '@/components/ui/app-icon';
import { FoldCountUpText, FoldRiseIn, FOLD_MOTION_EASE, useFoldMotionGate } from '@/hooks/fold-motion';
import { foldFonts } from '@/constants/review-fold-theme';
import { Spacing } from '@/constants/design-tokens';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, Alert } from '@/lib/app-feedback';
import { buildArchiveSummary, filterLogs, formatCompletedDayMeta, groupLogsByMonth, localMonthKey, sourceLabel, sourceShortLabel, sourceTone, type ArchiveFilterKey, type MonthSection } from '@/hooks/bridges/project-completion-archive-ui';
import { formatPoints } from '@/lib/reward-points';
import { loadProjectCompletionLogs, parseCompletionLogTagNames, type ProjectCompletionLogRow } from '@/hooks/profile/project-completion-logs-entity-writes';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFoldTheme } from '@/hooks/use-fold-theme';

const projectCompletionLogsScreenStyles = StyleSheet.create({
  safe: {
    flex: 1
  },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingBottom: 10,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center'
  },
  appBarTitleWrap: {
    flex: 1,
    minWidth: 0
  },
  appTitle: {
    fontSize: 18,
    fontWeight: '800',
    letterSpacing: -0.2
  },
  appSub: {
    marginTop: 2,
    fontSize: 11,
    fontWeight: '600'
  },
  pillBtn: {
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  pillBtnLabel: {
    fontSize: 12,
    fontWeight: '700'
  },
  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  scroll: {
    paddingHorizontal: 15,
    paddingTop: 10
  },
  retry: {
    alignItems: 'center',
    paddingVertical: 12,
    marginBottom: 6
  },
  archSummary: {
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 8,
    overflow: 'hidden',
    position: 'relative'
  },
  decorRing: {
    position: 'absolute',
    right: -26,
    top: -34,
    width: 104,
    height: 104,
    borderRadius: 52,
    borderWidth: 1,
    borderColor: 'rgba(127,166,149,0.22)'
  },
  rowline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6
  },
  kicker: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4
  },
  archYear: {
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.4
  },
  archYearUnit: {
    fontSize: 12,
    marginLeft: 2
  },
  streakHint: {
    marginLeft: 'auto',
    fontSize: 11,
    fontWeight: '700'
  },
  archKpis: {
    flexDirection: 'row',
    gap: 5,
    marginTop: 8
  },
  kpiCell: {
    flex: 1,
    backgroundColor: 'rgba(239,235,223,0.56)',
    borderRadius: 9,
    paddingHorizontal: 6,
    paddingVertical: 6
  },
  kpiVal: {
    fontSize: 14,
    fontWeight: '700',
    lineHeight: 18
  },
  kpiLabel: {
    fontSize: 10,
    color: '#9AA097',
    marginTop: 2
  },
  spark: {
    height: 28,
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 3,
    opacity: 0.85
  },
  sparkBar: {
    flex: 1,
    borderRadius: 2,
    minHeight: 6
  },
  filterRow: {
    gap: 5,
    paddingVertical: 2,
    paddingRight: 8
  },
  editPill: {
    height: 30,
    paddingHorizontal: 11,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center'
  },
  editPillText: {
    fontSize: 12
  },
  histMonth: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    marginBottom: 6,
    paddingHorizontal: 2
  },
  chev: {
    fontSize: 14,
    fontWeight: '700',
    width: 14,
    textAlign: 'center'
  },
  histMonthTitle: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.4
  },
  histMonthMeta: {
    marginLeft: 'auto',
    fontSize: 11,
    fontWeight: '400'
  },
  histRow: {
    flexDirection: 'row',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 10,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth
  },
  histIc: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center'
  },
  histMain: {
    flex: 1,
    minWidth: 0
  },
  htRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap'
  },
  ht: {
    fontSize: 13,
    fontWeight: '700',
    flexShrink: 1
  },
  hs: {
    fontSize: 11,
    marginTop: 3,
    lineHeight: 15
  },
  htagline: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    marginTop: 4,
    alignItems: 'center'
  },
  sourceInline: {
    fontSize: 10,
    fontWeight: '600'
  },
  hnote: {
    fontSize: 10,
    marginTop: 3,
    lineHeight: 14,
    paddingRight: 28
  },
  ha: {
    fontSize: 13,
    fontWeight: '700',
    marginLeft: 2,
    textAlign: 'right'
  },
  tag: {
    height: 18,
    paddingHorizontal: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center'
  },
  tagText: {
    fontSize: 10,
    fontWeight: '700'
  },
  empty: {
    marginTop: Spacing['3xl'],
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: 28
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700'
  },
  emptySub: {
    fontSize: 12
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 2
  }
});

export { projectCompletionLogsScreenStyles };
