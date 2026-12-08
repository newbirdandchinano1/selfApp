/**
 * useWishBoardFootprintsScreen（2.G.7）：无 JSX。
 */
import type { WishBoardSuggestNextPick } from '@/components/wish-board/wish-board-suggest-next-sheet';
import type { WishBoardItemFormInitial } from '@/components/wish-board/wish-board-item-form';
import { formatWishBoxPoints } from '@/constants/wish-box-ui';
import { useWishBoxTheme } from '@/hooks/use-wish-box-theme';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { loadPointsLedgerPage, type AppPointsLedgerItem } from '@/hooks/profile/points-ledger-entity-writes';
import {
  formatDailyReviewLedgerRefTitle,
  formatHealthMetricLedgerRefTitle,
  formatPointsLedgerReasonLabel,
} from '@/lib/points-ledger-reason-label';
import { deleteWishBoardPointsLedgerRecord } from '@/hooks/wish-board/wish-board-entity-writes';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PAGE_LIMIT = 50;
type FilterKey = 'all' | 'earn' | 'spend';

function monthKeyOf(raw: string): string {
  if (!raw) return 'unknown';
  const d = new Date(raw.includes('T') ? raw : raw.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return 'unknown';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}
function monthLabelOf(raw: string): string {
  if (!raw) return '更早';
  const d = new Date(raw.includes('T') ? raw : raw.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return '更早';
  return `${d.getFullYear()} 年 ${d.getMonth() + 1} 月`;
}
function rollbackHint(delta: number): string {
  if (delta > 0) return `删除后将扣回 ${formatWishBoxPoints(delta)} 积分`;
  if (delta < 0) return `删除后将返还 ${formatWishBoxPoints(Math.abs(delta))} 积分`;
  return '删除后积分余额不变';
}
function ledgerTitle(item: AppPointsLedgerItem): string {
  return formatPointsLedgerReasonLabel(item.reason, item.reason_label);
}
function ledgerRefTitle(item: AppPointsLedgerItem): string | null {
  const fromApi = item.ref_title?.trim() || null;
  if (fromApi) return fromApi;
  return (
    formatHealthMetricLedgerRefTitle(item.ref_type, item.ref_id) ??
    formatDailyReviewLedgerRefTitle(item.ref_type, item.ref_id)
  );
}

type Section = {
  key: string;
  label: string;
  rows: AppPointsLedgerItem[];
};

export type WishBoardFootprintsScreenModel = Record<string, any>;

export function useWishBoardFootprintsScreen(): WishBoardFootprintsScreenModel {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { c } = useWishBoxTheme();
  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
  const animate = motionReady && !reduceMotion;
  const [items, setItems] = useState<AppPointsLedgerItem[]>([]);
  const [balance, setBalance] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterKey>('all');
  const [suggestNextVisible, setSuggestNextVisible] = useState(false);
  const [insightsVisible, setInsightsVisible] = useState(false);
  const [addVisible, setAddVisible] = useState(false);
  const [addInitial, setAddInitial] = useState<WishBoardItemFormInitial | null>(null);
  const onSuggestNextPick = useCallback((draft: WishBoardSuggestNextPick) => {
    setAddInitial({
      title: draft.title,
      description: draft.description,
      icon_key: draft.icon_key,
      wish_type: draft.wish_type,
      cost_points: draft.cost_points,
    });
    setAddVisible(true);
  }, []);
  const loadPage = useCallback(async (nextPage: number, append: boolean) => {
    setLoadError(null);
    if (append) setLoadingMore(true);
    else setLoading(true);
    try {
      const result = await loadPointsLedgerPage({
        page: nextPage,
        limit: PAGE_LIMIT,
      });
      setBalance(result.balance);
      setPage(result.pagination.page);
      setTotalPages(result.pagination.totalPages);
      setTotal(result.pagination.total);
      setItems(prev => (append ? [...prev, ...result.items] : result.items));
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : '加载失败');
      if (!append) setItems([]);
    } finally {
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);
  useFocusEffect(
    useCallback(() => {
      void loadPage(1, false);
    }, [loadPage]),
  );
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadPage(1, false);
    } finally {
      setRefreshing(false);
    }
  }, [loadPage]);
  const visibleItems = useMemo(() => {
    if (filter === 'earn') return items.filter(row => row.delta > 0);
    if (filter === 'spend') return items.filter(row => row.delta < 0);
    return items;
  }, [filter, items]);
  const sections = useMemo(() => {
    const out: Section[] = [];
    for (const item of visibleItems) {
      const key = monthKeyOf(item.created_at);
      let section = out[out.length - 1];
      if (!section || section.key !== key) {
        section = {
          key,
          label: monthLabelOf(item.created_at),
          rows: [],
        };
        out.push(section);
      }
      section.rows.push(item);
    }
    return out;
  }, [visibleItems]);
  const stats = useMemo(() => {
    let earned = 0;
    let spent = 0;
    for (const item of items) {
      if (item.delta > 0) earned += item.delta;
      else if (item.delta < 0) spent += Math.abs(item.delta);
    }
    return {
      earned,
      spent,
      balance,
    };
  }, [items, balance]);
  const finalizeRemove = useCallback((ledgerId: string) => {
    setItems(prev => prev.filter(row => row.id !== ledgerId));
    setTotal(prev => Math.max(0, prev - 1));
    setRemovingId(prev => (prev === ledgerId ? null : prev));
  }, []);
  const confirmDelete = useCallback(async (item: AppPointsLedgerItem) => {
    setDeletingId(item.id);
    try {
      const result = await deleteWishBoardPointsLedgerRecord(item.id);
      setBalance(result.balance);
      setRemovingId(item.id);
      toast.success('已删除并回退积分');
    } catch (e) {
      toast.error(toUserMessage(e, '删除失败，请稍后重试'));
    } finally {
      setDeletingId(null);
    }
  }, []);
  const askDelete = useCallback(
    (item: AppPointsLedgerItem) => {
      if (deletingId || removingId) return;
      const title = ledgerTitle(item);
      const ref = ledgerRefTitle(item);
      const titleHint = ref ? `「${ref}」` : '';
      Alert.alert('删除这条足迹？', `确定删除「${title}」${titleHint}？\n${rollbackHint(item.delta)}。`, [
        {
          text: '取消',
          style: 'cancel',
        },
        {
          text: '删除并回退',
          style: 'destructive',
          onPress: () => void confirmDelete(item),
        },
      ]);
    },
    [confirmDelete, deletingId, removingId],
  );
  const canLoadMore = page < totalPages && !loading && !loadingMore;

  return {
    addInitial,
    addVisible,
    animate,
    askDelete,
    balance,
    c,
    canLoadMore,
    confirmDelete,
    deletingId,
    editMode,
    filter,
    finalizeRemove,
    insets,
    insightsVisible,
    items,
    loadError,
    loadPage,
    loading,
    loadingMore,
    motionReady,
    onRefresh,
    onSuggestNextPick,
    page,
    reduceMotion,
    refreshing,
    removingId,
    router,
    sections,
    setAddInitial,
    setAddVisible,
    setBalance,
    setDeletingId,
    setEditMode,
    setFilter,
    setInsightsVisible,
    setItems,
    setLoadError,
    setLoading,
    setLoadingMore,
    setPage,
    setRefreshing,
    setRemovingId,
    setSuggestNextVisible,
    setTotal,
    setTotalPages,
    stats,
    suggestNextVisible,
    total,
    totalPages,
    visibleItems,
  };
}
