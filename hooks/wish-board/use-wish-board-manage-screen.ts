/**
 * useWishBoardManageScreen（2.G.7）：无 JSX。
 */
import { formatWishBoxPoints } from '@/constants/wish-box-ui';
import { useWishBoxTheme } from '@/hooks/use-wish-box-theme';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { useWishBoardData } from '@/hooks/use-wish-board-data';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { resolveWishBoardIconOption } from '@/lib/constants/wish-board-icons';
import {
  deleteWishBoardItem,
  isWishBoardItemRedeemDeferred,
  WISH_REDEEM_DEFERRED_LABEL,
} from '@/hooks/wish-board/wish-board-entity-writes';
import type { WishBoardItemRow } from '@/lib/repositories/wish-board/wish-board.types';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** 行副文案：类型、分值与兑换次数（设计稿 09） */
function buildRowSubtitle(item: WishBoardItemRow, redeemCount: number, eligible: boolean): string {
  const typeText = item.wish_type === 'repeat' ? '可重复' : '一次性';
  const points = `${formatWishBoxPoints(item.cost_points)} 积分`;
  if (isWishBoardItemRedeemDeferred(item.extra_data)) {
    return `${typeText} · ${points} · ${WISH_REDEEM_DEFERRED_LABEL}`;
  }
  if (!eligible) return `${typeText} · ${points} · 暂不可兑`;
  if (item.wish_type === 'repeat' && redeemCount > 0) {
    return `${typeText} · ${points} · 已兑换 ${redeemCount} 次`;
  }
  return `${typeText} · ${points} · 可兑换`;
}

export type WishBoardManageScreenModel = Record<string, any>;

export function useWishBoardManageScreen(): WishBoardManageScreenModel {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { c, shadows } = useWishBoxTheme();
  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
  const entranceOn = motionReady && !reduceMotion;
  const {
    items,
    activeItems,
    balance,
    eligibilityById,
    redeemRecords,
    loading,
    loadError,
    reload,
    refreshControl,
  } = useWishBoardData();
  const [addVisible, setAddVisible] = useState(false);
  const [insightsVisible, setInsightsVisible] = useState(false);
  const [menuItem, setMenuItem] = useState<WishBoardItemRow | null>(null);
  const [deleteItem, setDeleteItem] = useState<WishBoardItemRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const redeemCountById = useMemo(() => {
    const map = new Map<string, number>();
    for (const record of redeemRecords) {
      map.set(record.wish_id, (map.get(record.wish_id) ?? 0) + 1);
    }
    return map;
  }, [redeemRecords]);
  const subtitleOf = useCallback(
    (item: WishBoardItemRow) =>
      buildRowSubtitle(item, redeemCountById.get(item.id) ?? 0, eligibilityById.get(item.id)?.ok ?? false),
    [eligibilityById, redeemCountById],
  );
  const closeMenu = useCallback(() => setMenuItem(null), []);
  const openEdit = useCallback(
    (item: WishBoardItemRow) => {
      setMenuItem(null);
      router.push(`/edit-wish-board-item/${item.id}`);
    },
    [router],
  );
  const askDelete = useCallback((item: WishBoardItemRow) => {
    setMenuItem(null);
    setDeleteItem(item);
  }, []);
  const confirmDelete = useCallback(async () => {
    if (!deleteItem || deleting) return;
    const target = deleteItem;
    setDeleting(true);
    try {
      await deleteWishBoardItem(target.id);
      setDeleteItem(null);
      setRemovingId(target.id);
      toast.success('已删除心愿');
    } catch (e) {
      toast.error(toUserMessage(e, '删除失败，请稍后重试'));
    } finally {
      setDeleting(false);
    }
  }, [deleteItem, deleting]);

  /** 行折叠退场结束（300ms）后再刷新数据，避免列表闪跳 */
  const onRowRemoved = useCallback(() => {
    setRemovingId(null);
    void reload();
  }, [reload]);
  const menuIcon = menuItem ? resolveWishBoardIconOption(menuItem.icon_key) : null;

  return {
    activeItems,
    addVisible,
    askDelete,
    balance,
    c,
    closeMenu,
    confirmDelete,
    deleteItem,
    deleting,
    eligibilityById,
    entranceOn,
    insets,
    insightsVisible,
    items,
    loadError,
    loading,
    menuIcon,
    menuItem,
    motionReady,
    onRowRemoved,
    openEdit,
    redeemCountById,
    redeemRecords,
    reduceMotion,
    refreshControl,
    reload,
    removingId,
    router,
    setAddVisible,
    setDeleteItem,
    setDeleting,
    setInsightsVisible,
    setMenuItem,
    setRemovingId,
    shadows,
    subtitleOf,
  };
}
