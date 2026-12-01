/**
 * intake-history 业务 Hook（2.G.6）：无 JSX。
 */
import { useHealthMotionGate } from '@/hooks/health/health-motion';
import { useHealthHomeTheme } from '@/hooks/use-health-home-theme';

import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import {
  buildHistoryLines,
  groupLinesByDay,
  INITIAL_VISIBLE,
  PAGE_API_KEY,
  type FilterKey,
  type IntakeHistoryLine,
} from '@/hooks/health/intake-history-derived';
import {
  deleteHealthRecord,
  getDefaultUser,
  getHealthRecordsByUserId,
} from '@/hooks/health/health-records-entity-writes';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { formatYmd, parseYmd } from '@/lib/date';
import { loadAllQuickAddItems } from '@/lib/home/quick-add-cards';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type IntakeHistoryScreenModel = Record<string, any>;

export function useIntakeHistoryScreen(): IntakeHistoryScreenModel {
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { hh, nutrients } = useHealthHomeTheme();
  const { animate: entranceOn } = useHealthMotionGate();
  const { date } = useLocalSearchParams<{ date?: string }>();
  const focusYmd = React.useMemo(() => {
    const raw = Array.isArray(date) ? date[0] : date;
    if (!raw) return null;
    const d = parseYmd(raw.trim().slice(0, 10));
    return d ? formatYmd(d) : null;
  }, [date]);

  const [filter, setFilter] = React.useState<FilterKey>('all');
  const [query, setQuery] = React.useState('');
  const [searchOpen, setSearchOpen] = React.useState(false);
  const [lines, setLines] = React.useState<IntakeHistoryLine[]>([]);
  const [visibleCount, setVisibleCount] = React.useState(INITIAL_VISIBLE);
  const [deletingId, setDeletingId] = React.useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = React.useState<{
    recordId: string;
    title: string;
    detail: string;
    icon: keyof typeof MaterialIcons.glyphMap;
    iconColor: string;
  } | null>(null);
  /** 筛选/搜索变化时重播列表级联入场 */
  const [listAnimKey, setListAnimKey] = React.useState(0);
  const firstPaintRef = React.useRef(true);

  const reload = React.useCallback(
    async (forceRefresh = false) => {
      await wrapLoad(async () => {
        const [user, catalog] = await Promise.all([getDefaultUser(), loadAllQuickAddItems()]);
        if (!user?.id) {
          setLines([]);
          return;
        }
        const records = await getHealthRecordsByUserId(user.id);
        setLines(buildHistoryLines(records, catalog, nutrients));
      }, forceRefresh);
    },
    [nutrients, wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  useFocusEffect(
    React.useCallback(() => {
      void reload();
    }, [reload]),
  );

  React.useEffect(() => {
    setVisibleCount(INITIAL_VISIBLE);
    if (firstPaintRef.current) {
      firstPaintRef.current = false;
      setListAnimKey((k) => k + 1);
      return;
    }
    setListAnimKey((k) => k + 1);
  }, [filter, query]);

  const filteredLines = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return lines.filter((line) => {
      if (filter === 'photo' && !line.isPhoto) return false;
      if (filter !== 'all' && filter !== 'photo' && !line.filterCategories.includes(filter)) return false;
      if (q && !line.searchBlob.includes(q) && !line.title.toLowerCase().includes(q) && !line.meta.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [filter, lines, query]);

  const monthStats = React.useMemo(() => {
    const now = new Date();
    const monthPrefix = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthLines = lines.filter((l) => l.ymd.startsWith(monthPrefix));
    const recordIds = new Set(monthLines.map((l) => l.recordId));
    const photoIds = new Set(monthLines.filter((l) => l.isPhoto).map((l) => l.recordId));
    const dayKcal = new Map<string, number>();
    const seen = new Set<string>();
    for (const l of monthLines) {
      if (seen.has(l.recordId)) continue;
      seen.add(l.recordId);
      dayKcal.set(l.ymd, (dayKcal.get(l.ymd) ?? 0) + l.calories);
    }
    const daysWithKcal = [...dayKcal.values()].filter((v) => v > 0);
    const avgKcal =
      daysWithKcal.length > 0
        ? Math.round(daysWithKcal.reduce((a, b) => a + b, 0) / daysWithKcal.length)
        : 0;
    const photoPct = recordIds.size > 0 ? Math.round((photoIds.size / recordIds.size) * 100) : 0;
    return {
      monthCount: recordIds.size,
      avgKcal,
      photoPct,
      totalCount: new Set(lines.map((l) => l.recordId)).size,
    };
  }, [lines]);

  const visibleLines = filteredLines.slice(0, visibleCount);
  const dayGroups = React.useMemo(() => groupLinesByDay(visibleLines), [visibleLines]);
  const hasMore = visibleCount < filteredLines.length;

  const confirmDelete = React.useCallback(
    (recordId: string) => {
      if (deletingId) return;
      const line = lines.find((l) => l.recordId === recordId);
      setDeleteConfirm({
        recordId,
        title: line?.title ?? '这条记录',
        detail: line ? `${line.time} · ${line.meta}` : '删除后无法恢复',
        icon: line?.icon ?? 'restaurant',
        iconColor: line?.iconColor ?? hh.pine,
      });
    },
    [deletingId, lines, hh.pine],
  );

  const performDelete = React.useCallback(async () => {
    if (!deleteConfirm || deletingId) return;
    const recordId = deleteConfirm.recordId;
    setDeletingId(recordId);
    try {
      await deleteHealthRecord(recordId);
      setLines((prev) => prev.filter((l) => l.recordId !== recordId));
      setDeleteConfirm(null);
      toast.success('已删除');
    } catch (e) {
      toast.error(toUserMessage(e, '删除失败，请稍后重试'));
    } finally {
      setDeletingId(null);
    }
  }, [deleteConfirm, deletingId]);

  const filterIconColor = (key: FilterKey, active: boolean) => {
    if (active) return hh.onPine;
    if (key === 'hydration') return nutrients.hydration;
    if (key === 'protein') return nutrients.protein;
    if (key === 'carbohydrate') return nutrients.carbohydrate;
    if (key === 'calories') return nutrients.calories;
    if (key === 'photo') return hh.pineSoft;
    return hh.muted;
  };

  return {
    confirmDelete,
    date,
    dayGroups,
    deleteConfirm,
    deletingId,
    entranceOn,
    filter,
    filterIconColor,
    filteredLines,
    firstPaintRef,
    focusYmd,
    hasMore,
    hh,
    insets,
    lines,
    listAnimKey,
    monthStats,
    nutrients,
    performDelete,
    query,
    refreshControl,
    reload,
    router,
    searchOpen,
    setDeleteConfirm,
    setDeletingId,
    setFilter,
    setLines,
    setListAnimKey,
    setQuery,
    setSearchOpen,
    setVisibleCount,
    visibleCount,
    visibleLines,
    wrapLoad,
  };
}
