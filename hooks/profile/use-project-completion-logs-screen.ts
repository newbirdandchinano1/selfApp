/**
 * useProjectCompletionLogsScreen（2.G.7）：无 JSX。
 */
import { FoldCountUpText, FoldRiseIn, FOLD_MOTION_EASE, useFoldMotionGate } from '@/hooks/fold-motion';
import { foldFonts } from '@/constants/review-fold-theme';
import { Spacing } from '@/constants/design-tokens';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, Alert } from '@/lib/app-feedback';
import { buildArchiveSummary, filterLogs, formatCompletedDayMeta, groupLogsByMonth, localMonthKey, sourceLabel, sourceShortLabel, sourceTone, type ArchiveFilterKey, type MonthSection } from '@/lib/tasks/project-completion-archive-ui';
import { formatPoints } from '@/lib/reward-points';
import { loadProjectCompletionLogs, parseCompletionLogTagNames, type ProjectCompletionLogRow } from '@/hooks/profile/project-completion-logs-entity-writes';
import { Stack, useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFoldTheme } from '@/hooks/use-fold-theme';

const PAGE_KEY = 'project-completion-logs';
const FILTERS: {
  key: ArchiveFilterKey;
  label: (n: number) => string;
}[] = [{
  key: 'all',
  label: n => `全部 ${n}`
}, {
  key: 'month',
  label: n => `本月 ${n}`
}, {
  key: 'archive',
  label: n => `归档 ${n}`
}, {
  key: 'compress',
  label: n => `到期压缩 ${n}`
}, {
  key: 'manual_delete',
  label: n => `手动删除 ${n}`
}];
function pointsText(delta: number): string {
  if (delta > 0) return `+${formatPoints(delta)}`;
  if (delta < 0) return formatPoints(delta);
  return '±0';
}

export type ProjectCompletionLogsScreenModel = Record<string, any>;

export function useProjectCompletionLogsScreen(): ProjectCompletionLogsScreenModel {
const router = useRouter();
const insets = useSafeAreaInsets();
const {
  fold
} = useFoldTheme();
const {
  animate: motionOn
} = useFoldMotionGate();
const {
  wrapLoad
} = usePageApiSync(PAGE_KEY);
const [items, setItems] = useState<ProjectCompletionLogRow[]>([]);
const [loading, setLoading] = useState(true);
const [loadError, setLoadError] = useState<string | null>(null);
const [filter, setFilter] = useState<ArchiveFilterKey>('all');
const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
const [entered, setEntered] = useState(false);
const monthNow = localMonthKey();
const reload = useCallback(async (forceRefresh = false) => {
  setLoadError(null);
  try {
    await wrapLoad(async () => {
      const rows = await loadProjectCompletionLogs();
      setItems(rows);
    }, forceRefresh);
  } catch (e) {
    console.warn('加载完成履历失败', e);
    setLoadError('加载失败，请稍后重试');
    setItems([]);
  } finally {
    setLoading(false);
    setEntered(true);
  }
}, [wrapLoad]);
const {
  refreshControl
} = usePagePullRefresh(PAGE_KEY, reload);
useFocusEffect(useCallback(() => {
  void reload();
}, [reload]));
const summary = useMemo(() => buildArchiveSummary(items), [items]);
const filtered = useMemo(() => filterLogs(items, filter, monthNow), [filter, items, monthNow]);
const sections = useMemo(() => groupLogsByMonth(filtered), [filtered]);
useEffect(() => {
  if (sections.length === 0) return;
  setCollapsed(prev => {
    const next = {
      ...prev
    };
    let changed = false;
    sections.forEach((s, i) => {
      if (next[s.key] === undefined) {
        next[s.key] = i !== 0;
        changed = true;
      }
    });
    return changed ? next : prev;
  });
}, [sections]);
const sparkMax = Math.max(1, ...summary.spark);
const showRules = () => {
  Alert.alert('归档规则', '完成履历是只读快照，不占道路名额。\n\n· 归档：项目完成后写入履历\n· 到期压缩：收集箱保留期满后压缩为履历\n· 手动删除细节：任务细节清除，履历仍保留\n\n如需重做，请从原项目新建一次。');
};

  return {
    collapsed,
    entered,
    filter,
    filtered,
    fold,
    insets,
    items,
    loadError,
    loading,
    monthNow,
    motionOn,
    refreshControl,
    reload,
    router,
    sections,
    setCollapsed,
    setEntered,
    setFilter,
    setItems,
    setLoadError,
    setLoading,
    showRules,
    sparkMax,
    summary,
    wrapLoad,
  };
}
