/**
 * usePointsLedgerScreen（7.C.3）：无 JSX。
 */
import { useAppTheme } from '@/hooks/use-app-theme';
import {
  deletePointsLedgerEntry,
  loadPointsLedgerPage,
  type AppPointsLedgerItem,
} from '@/hooks/profile/points-ledger-entity-writes';
import {
  formatDailyReviewLedgerRefTitle,
  formatHealthMetricLedgerRefTitle,
  formatPointsLedgerReasonLabel,
} from '@/lib/points-ledger-reason-label';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { formatPoints } from '@/lib/reward-points';
import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';

const PAGE_LIMIT = 50;

export function formatLedgerAt(raw: string | null | undefined): string {
  if (!raw) return '';
  const d = new Date(raw.includes('T') ? raw : raw.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return raw;
  return d.toLocaleString('zh-CN', { dateStyle: 'medium', timeStyle: 'short' });
}

export function formatDelta(delta: number): string {
  const n = formatPoints(delta);
  if (delta > 0) return `+${n}`;
  return n;
}

function rollbackHint(delta: number): string {
  if (delta > 0) return `删除后将扣回 ${formatPoints(delta)} 积分`;
  if (delta < 0) return `删除后将返还 ${formatPoints(Math.abs(delta))} 积分`;
  return '删除后积分余额不变';
}

export function ledgerItemTitle(item: AppPointsLedgerItem): string {
  return formatPointsLedgerReasonLabel(item.reason, item.reason_label);
}

export function ledgerItemRefTitle(item: AppPointsLedgerItem): string | null {
  const fromApi = item.ref_title?.trim() || null;
  if (fromApi) return fromApi;
  return (
    formatHealthMetricLedgerRefTitle(item.ref_type, item.ref_id) ??
    formatDailyReviewLedgerRefTitle(item.ref_type, item.ref_id)
  );
}

export type PointsLedgerScreenModel = ReturnType<typeof usePointsLedgerScreen>;

export function usePointsLedgerScreen() {
  const router = useRouter();
  const { colors, isDark } = useAppTheme();

  const [items, setItems] = useState<AppPointsLedgerItem[]>([]);
  const [balance, setBalance] = useState(0);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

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
    await loadPage(1, false);
  }, [loadPage]);

  const onDelete = useCallback((item: AppPointsLedgerItem) => {
    if (deletingId) return;
    const label = ledgerItemTitle(item);
    const titleHint = (() => {
      const ref = ledgerItemRefTitle(item);
      return ref ? `「${ref}」` : '';
    })();
    Alert.alert(
      '删除积分记录',
      `确定删除「${label}」${titleHint}？\n${rollbackHint(item.delta)}。`,
      [
        { text: '取消', style: 'cancel' },
        {
          text: '删除并回退',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              setDeletingId(item.id);
              try {
                const result = await deletePointsLedgerEntry(item.id);
                setBalance(result.balance);
                setItems(prev => prev.filter(row => row.id !== item.id));
                setTotal(prev => Math.max(0, prev - 1));
                toast.success('已删除');
              } catch (e) {
                toast.error(toUserMessage(e, '删除失败，请稍后重试'));
              } finally {
                setDeletingId(null);
              }
            })();
          },
        },
      ],
    );
  }, [deletingId]);

  const canLoadMore = page < totalPages && !loading && !loadingMore;
  const accent = isDark ? '#f472b6' : '#be185d';
  const gainColor = isDark ? '#34d399' : '#059669';
  const lossColor = isDark ? '#fb7185' : '#e11d48';
  const muted = colors.textSecondary;

  return {
    accent,
    balance,
    canLoadMore,
    colors,
    deletingId,
    formatDelta,
    formatLedgerAt,
    formatPoints,
    gainColor,
    isDark,
    items,
    ledgerItemRefTitle,
    ledgerItemTitle,
    loadError,
    loading,
    loadingMore,
    loadPage,
    lossColor,
    muted,
    onDelete,
    onRefresh,
    page,
    router,
    total,
  };
}
