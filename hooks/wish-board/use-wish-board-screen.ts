/**
 * wish-board 业务 Hook（2.G.7）：无 JSX。
 */
import type { WishBoardItemFormInitial } from '@/components/wish-board/wish-board-item-form';
import {
  pickDefaultWishBoardTab,
  type WishBoardTabId,
} from '@/hooks/wish-board/wish-board-segment';
import type { WishBoardSuggestNextPick } from '@/components/wish-board/wish-board-suggest-next-sheet';
import { formatWishBoxPoints } from '@/constants/wish-box-ui';
import {
  formatAvailableFromLabel,
  isAvailableFromDeferred,
  isWishBoardItemRedeemDeferred,
  loadWishBoardDefaultUser,
  WISH_REDEEM_DEFERRED_LABEL,
} from '@/hooks/wish-board/wish-board-entity-writes';
import { useNotificationInboxBadges, formatInboxBadgeCount } from '@/hooks/use-notification-inbox-badges';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { useWishBoardData } from '@/hooks/use-wish-board-data';
import { useWishBoxTheme } from '@/hooks/use-wish-box-theme';
import { formatSignedMoneyTrunc2 } from '@/lib/finance/finance-net-worth';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** 金额展示：整数去掉 .00（设计稿「还差 ¥8,600」） */
export function formatWishBoardMoneyShort(value: number): string {
  const text = formatSignedMoneyTrunc2(value);
  return text.endsWith('.00') ? text.slice(0, -3) : text;
}

export function formatWishBoardRecentAt(raw: string): string {
  const d = new Date(raw.includes('T') ? raw : raw.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return raw;
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}-${dd} ${hh}:${mi}`;
}

export type WishBoardScreenModel = Record<string, any>;

export function useWishBoardScreen(): WishBoardScreenModel {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { c, gradients, shadows } = useWishBoxTheme();
  const inboxBadges = useNotificationInboxBadges();
  const bellBadge = formatInboxBadgeCount(inboxBadges.total);

  const {
    balance,
    monthEarned,
    items,
    redeemRecords,
    loading,
    loadError,
    eligibilityById,
    readyItems,
    waitingItems,
    currentNetWorth,
    reload,
    refreshControl,
  } = useWishBoardData();

  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
  const entranceOn = motionReady && !reduceMotion;

  const [addVisible, setAddVisible] = useState(false);
  const [addInitial, setAddInitial] = useState<WishBoardItemFormInitial | null>(null);
  const [suggestNextVisible, setSuggestNextVisible] = useState(false);
  const [tab, setTab] = useState<WishBoardTabId>('ready');
  const [displayName, setDisplayName] = useState('朋友');
  const tabTouchedRef = useRef(false);

  const openAdd = useCallback((initial?: WishBoardItemFormInitial | null) => {
    setAddInitial(initial ?? null);
    setAddVisible(true);
  }, []);

  const closeAdd = useCallback(() => {
    setAddVisible(false);
    setAddInitial(null);
  }, []);

  const onSuggestNextPick = useCallback(
    (draft: WishBoardSuggestNextPick) => {
      openAdd({
        title: draft.title,
        description: draft.description,
        icon_key: draft.icon_key,
        wish_type: draft.wish_type,
        cost_points: draft.cost_points,
      });
    },
    [openAdd],
  );

  useEffect(() => {
    let cancelled = false;
    void loadWishBoardDefaultUser()
      .then(user => {
        if (cancelled) return;
        const name = user?.name?.trim();
        if (name) setDisplayName(name);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const tabCounts = useMemo(
    () => ({
      ready: readyItems.length,
      waiting: waitingItems.length,
    }),
    [readyItems.length, waitingItems.length],
  );

  useEffect(() => {
    if (loading || tabTouchedRef.current) return;
    setTab(pickDefaultWishBoardTab(tabCounts));
  }, [loading, tabCounts]);

  /** 等待区里距离达成最近的心愿缺口：差 1,320 分时提示「再攒 X 可解锁全部心愿」 */
  const unlockShortfall = useMemo(() => {
    if (waitingItems.length === 0) return 0;
    let nearestGap = Number.POSITIVE_INFINITY;
    for (const item of waitingItems) {
      const gap = Math.max(0, item.cost_points - balance);
      if (gap > 0 && gap < nearestGap) nearestGap = gap;
    }
    return Number.isFinite(nearestGap) ? nearestGap : 0;
  }, [waitingItems, balance]);

  /** 等待区排序后最靠前的心愿：waitingItems 已按「还差多少积分」由近到远排好 */
  const nearestWaiting = waitingItems[0] ?? null;

  const nearestHint = useMemo(() => {
    if (!nearestWaiting) return null;
    const elig = eligibilityById.get(nearestWaiting.id);
    const shortfall = Math.max(0, nearestWaiting.cost_points - balance);
    const deferred = isWishBoardItemRedeemDeferred(nearestWaiting.extra_data);
    type HintPart = { text: string; strong?: boolean };
    const groups: HintPart[][] = [];
    for (const p of elig?.pending ?? []) {
      if (p.kind === 'net_worth') {
        const need = elig?.conditions.min_net_worth;
        const gap = typeof need === 'number' ? need - currentNetWorth : null;
        groups.push(
          gap != null && gap > 0
            ? [{ text: '还差 ' }, { text: formatWishBoardMoneyShort(gap), strong: true }]
            : [{ text: '净资产未达标' }],
        );
      } else if (p.kind === 'available_from') {
        groups.push([
          {
            text: isAvailableFromDeferred(p.title)
              ? '暂不开放兑换 · 编辑可改回'
              : `等到 ${formatAvailableFromLabel(p.title)} 开放`,
          },
        ]);
      } else if (p.kind === 'todo') {
        groups.push([{ text: `完成待办「${p.missing ? '关联项已删除' : p.title}」` }]);
      } else if (p.kind === 'task') {
        groups.push([{ text: `完成任务「${p.missing ? '关联项已删除' : p.title}」` }]);
      } else if (p.kind === 'habit') {
        groups.push([{ text: `完成小习惯「${p.missing ? '关联项已删除' : p.title}」` }]);
      } else if (p.kind === 'life_road_node') {
        groups.push([{ text: `抵达道路「${p.missing ? '关联项已删除' : p.title}」` }]);
      } else if (p.kind === 'life_road_acceptance') {
        groups.push([{ text: `完成验收「${p.missing ? '关联项已删除' : p.title}」` }]);
      } else {
        groups.push([{ text: `完成项目「${p.missing ? '关联项已删除' : p.title}」` }]);
      }
    }
    if (groups.length === 0 && !elig?.pointsOk && shortfall > 0) {
      groups.push([{ text: '还差 ' }, { text: formatWishBoxPoints(shortfall), strong: true }, { text: ' 分' }]);
    }
    const parts: HintPart[] = [];
    groups.slice(0, 2).forEach((group, i) => {
      if (i > 0) parts.push({ text: ' · ' });
      parts.push(...group);
    });
    return {
      title: deferred
        ? `${nearestWaiting.title} · ${WISH_REDEEM_DEFERRED_LABEL}`
        : `${nearestWaiting.title} · 还差一点点`,
      parts:
        parts.length > 0
          ? parts
          : [{ text: elig?.message ?? '完成条件后就能兑换' } as HintPart],
      id: nearestWaiting.id,
    };
  }, [nearestWaiting, eligibilityById, balance, currentNetWorth]);

  const latestRedeem = redeemRecords[0] ?? null;

  const onTabChange = useCallback((next: WishBoardTabId) => {
    tabTouchedRef.current = true;
    setTab(next);
  }, []);

  /** 点击心愿卡进入详情 / 点击底部差距卡查看还差什么，对齐 06 号设计稿 */
  const goDetail = useCallback(
    (id: string) => {
      router.push({ pathname: '/wish-board/[id]', params: { id } });
    },
    [router],
  );

  const listData = tab === 'ready' ? readyItems : waitingItems;
  const groupLabel = tab === 'ready' ? '现在就能兑换' : '再攒一点就能兑换';

  return {
    addInitial,
    addVisible,
    balance,
    bellBadge,
    c,
    closeAdd,
    currentNetWorth,
    displayName,
    eligibilityById,
    entranceOn,
    goDetail,
    gradients,
    groupLabel,
    inboxBadges,
    insets,
    items,
    latestRedeem,
    listData,
    loadError,
    loading,
    monthEarned,
    nearestHint,
    nearestWaiting,
    onSuggestNextPick,
    onTabChange,
    openAdd,
    readyItems,
    redeemRecords,
    refreshControl,
    reload,
    router,
    setAddInitial,
    setAddVisible,
    setDisplayName,
    setSuggestNextVisible,
    setTab,
    shadows,
    suggestNextVisible,
    tab,
    tabCounts,
    tabTouchedRef,
    unlockShortfall,
    waitingItems,
  };
}
