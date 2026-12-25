/**
 * useWishBoardDetailScreen（2.G.7）：无 JSX。
 */
import { formatWishBoxPoints, wishBoxTintWash, type WishBoxPalette, type WishBoxShadowSet } from '@/constants/wish-box-ui';
import { useWishBoxTheme } from '@/hooks/use-wish-box-theme';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { DETAIL_PAGE_KEY, useWishBoardData } from '@/hooks/use-wish-board-data';
import { toast } from '@/lib/app-feedback';
import { resolveWishBoardIconOption } from '@/lib/constants/wish-board-icons';
import { formatSignedMoneyTrunc2 } from '@/lib/finance/finance-net-worth';
import {
  evaluateWishBoardRedeemEligibilitySync,
  formatWishBoardLinkLabel,
  formatWishHabitConditionMeta,
  getWishBoardItemById,
  isVoidedMissingWishBind,
  openWishBoardLink,
  parseWishBoardLinkUrl,
  pruneVoidedMissingWishBinds,
  redeemWishBoardItem,
  updateWishBoardItem,
  wishBoardRedeemConditionsEqual,
  type WishBoardRedeemConditionCheck,
} from '@/hooks/wish-board/wish-board-entity-writes';
import type { WishBoardItemRow, WishRedeemRecord } from '@/lib/repositories/wish-board/wish-board.types';
import { MaterialIcons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

function resolveRouteId(raw: string | string[] | undefined): string {
  if (typeof raw === 'string') return raw.trim();
  if (Array.isArray(raw) && typeof raw[0] === 'string') return raw[0].trim();
  return '';
}

function buildNoteText(input: {
  item: {
    wish_type: string;
    status: string;
    redeemed_at: string | null;
    cost_points: number;
  };
  isRepeat: boolean;
  isRedeemedOnce: boolean;
  eligibility: {
    pointsOk: boolean;
    costPoints: number;
    balance: number;
  } | null;
  pendingCount: number;
  pointsShortfall: number;
  records: WishRedeemRecord[];
}): string | null {
  const {
    item,
    isRepeat,
    isRedeemedOnce,
    eligibility,
    pendingCount,
    pointsShortfall,
    records
  } = input;
  if (isRedeemedOnce) {
    const at = records[0]?.redeemed_at ?? item.redeemed_at;
    const when = at ? `${formatChineseDate(at)} ` : '';
    return `✅ 已于 ${when}兑换完成，本次消耗 ${formatWishBoxPoints(item.cost_points)} 积分，足迹已记入「积分足迹」。`;
  }
  if (eligibility && !eligibility.pointsOk) {
    return `⚠️ 同时积分不足：当前 ${formatWishBoxPoints(eligibility.balance)} 分，兑换需要 ${formatWishBoxPoints(eligibility.costPoints)} 分，还差 ${formatWishBoxPoints(pointsShortfall)} 分。`;
  }
  if (pendingCount > 0) {
    return `⚠️ 还有 ${pendingCount} 项兑换条件未达成，逐项完成后即可解锁「立即兑换」。`;
  }
  if (isRepeat) {
    return '💡 该心愿为「可重复」类型，兑换后保留在清单中，可继续攒积分再次兑换；历史兑换都会记入足迹。';
  }
  return '💡 一次性心愿：兑换后即结束，历史兑换会记入足迹。';
}
function kindLabel(kind: WishBoardRedeemConditionCheck['kind']): string {
  if (kind === 'project') return '项目';
  if (kind === 'todo') return '待办';
  if (kind === 'habit') return '小习惯';
  if (kind === 'net_worth') return '净资产';
  if (kind === 'available_from') return '开放时间';
  return '任务';
}
/** 金额展示：整数去掉 .00（设计稿「¥8,600」） */
function formatMoneyShort(value: number): string {
  const text = formatSignedMoneyTrunc2(value);
  return text.endsWith('.00') ? text.slice(0, -3) : text;
}

/** 设计稿「10 月 6 日」；跨年补年份 */
/** 设计稿「10 月 6 日」；跨年补年份 */
function formatChineseDate(raw: string): string {
  const d = new Date(raw.includes('T') ? raw : raw.replace(' ', 'T'));
  if (Number.isNaN(d.getTime())) return raw;
  const prefix = d.getFullYear() === new Date().getFullYear() ? '' : `${d.getFullYear()} 年 `;
  return `${prefix}${d.getMonth() + 1} 月 ${d.getDate()} 日`;
}
function makeStyles(c: WishBoxPalette, shadows: WishBoxShadowSet) {
  return StyleSheet.create({
    root: {
      flex: 1,
      backgroundColor: c.bg
    },
    appbar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 20,
      paddingTop: 8,
      paddingBottom: 2
    },
    navBtn: {
      width: 38,
      height: 38,
      borderRadius: 13,
      backgroundColor: c.card,
      borderWidth: 1,
      borderColor: c.line,
      alignItems: 'center',
      justifyContent: 'center'
    },
    navTitle: {
      flex: 1,
      textAlign: 'center',
      fontSize: 17,
      fontWeight: '800',
      color: c.ink
    },
    scroll: {
      flex: 1
    },
    scrollContent: {
      paddingTop: 4
    },
    centerBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      paddingHorizontal: 32
    },
    centerEmoji: {
      fontSize: 40
    },
    centerText: {
      fontSize: 13.5,
      color: c.muted,
      fontWeight: '600',
      textAlign: 'center'
    },
    errorText: {
      marginHorizontal: 20,
      marginTop: 4,
      fontSize: 12,
      color: c.danger,
      fontWeight: '600'
    },
    hero: {
      marginTop: 6,
      paddingTop: 14,
      paddingBottom: 2,
      alignItems: 'center'
    },
    heroTile: {
      width: 104,
      height: 104,
      borderRadius: 30,
      alignItems: 'center',
      justifyContent: 'center'
    },
    heroEmoji: {
      fontSize: 56
    },
    heroTitle: {
      fontSize: 23,
      fontWeight: '800',
      color: c.ink,
      marginTop: 14,
      letterSpacing: 0.5,
      textAlign: 'center',
      paddingHorizontal: 32
    },
    heroTags: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      marginTop: 8
    },
    tag: {
      borderRadius: 99,
      paddingHorizontal: 9,
      paddingVertical: 3
    },
    tagRep: {
      backgroundColor: c.mintSoft
    },
    tagOnce: {
      backgroundColor: c.amberSoft
    },
    tagText: {
      fontSize: 11,
      fontWeight: '700'
    },
    tagRepText: {
      color: c.mint
    },
    tagOnceText: {
      color: c.once
    },
    pts: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      backgroundColor: c.coinSoft,
      borderRadius: 99,
      paddingHorizontal: 10,
      paddingVertical: 4
    },
    ptsStar: {
      fontSize: 12
    },
    ptsText: {
      fontSize: 13,
      fontWeight: '800',
      color: c.coin,
      fontVariant: ['tabular-nums']
    },
    ptsPer: {
      fontSize: 11,
      fontWeight: '700',
      color: c.coin
    },
    descWrap: {
      paddingHorizontal: 22,
      marginTop: 12
    },
    card: {
      marginHorizontal: 16,
      marginTop: 16,
      padding: 16,
      borderRadius: 22,
      backgroundColor: c.card
    },
    cardHead: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 12
    },
    cardHeadLeft: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      flex: 1,
      minWidth: 0
    },
    cardTitle: {
      fontSize: 14.5,
      fontWeight: '800',
      color: c.ink
    },
    cardHeadCount: {
      fontSize: 11.5,
      color: c.muted,
      fontWeight: '600'
    },
    cardLink: {
      fontSize: 11.5,
      fontWeight: '800',
      color: c.pri
    },
    stateBadge: {
      borderRadius: 99,
      paddingHorizontal: 9,
      paddingVertical: 3
    },
    badgeOk: {
      backgroundColor: c.mintSoft
    },
    badgeOkText: {
      fontSize: 11,
      fontWeight: '700',
      color: c.mint
    },
    badgeLock: {
      backgroundColor: c.graySoft
    },
    badgeLockText: {
      fontSize: 11,
      fontWeight: '700',
      color: c.muted
    },
    cond: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      paddingVertical: 13,
      paddingHorizontal: 14,
      borderRadius: 16,
      backgroundColor: c.wash,
      borderWidth: 1,
      borderColor: c.washLine,
      marginTop: 10
    },
    cicon: {
      width: 38,
      height: 38,
      borderRadius: 13,
      alignItems: 'center',
      justifyContent: 'center'
    },
    ciconEmoji: {
      fontSize: 19
    },
    condBody: {
      flex: 1,
      minWidth: 0
    },
    condHead: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      justifyContent: 'space-between',
      gap: 8
    },
    condTitle: {
      flex: 1,
      fontSize: 13.5,
      fontWeight: '800',
      color: c.ink,
      lineHeight: 19
    },
    stateText: {
      fontSize: 12.5,
      fontWeight: '800',
      flexShrink: 0,
      marginTop: 1
    },
    stateOk: {
      color: c.mint
    },
    stateNo: {
      color: c.pri
    },
    bar: {
      height: 6,
      borderRadius: 99,
      backgroundColor: c.progressTrack,
      overflow: 'hidden',
      marginTop: 8
    },
    barFill: {
      height: '100%',
      borderRadius: 99,
      overflow: 'hidden'
    },
    condMeta: {
      fontSize: 11,
      color: c.muted,
      marginTop: 6,
      fontWeight: '600'
    },
    recordRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 8
    },
    recordRowDivided: {
      borderBottomWidth: StyleSheet.hairlineWidth,
      borderBottomColor: c.divider,
      borderStyle: 'dashed'
    },
    recordEmoji: {
      fontSize: 13
    },
    recordText: {
      flex: 1,
      minWidth: 0,
      fontSize: 12.5,
      color: c.ink2,
      fontWeight: '600'
    },
    recordStrong: {
      fontWeight: '800',
      color: c.ink2,
      fontVariant: ['tabular-nums']
    },
    recordTag: {
      borderRadius: 99,
      paddingHorizontal: 9,
      paddingVertical: 3,
      backgroundColor: c.mintSoft
    },
    recordTagText: {
      fontSize: 11,
      fontWeight: '700',
      color: c.mint
    },
    note: {
      fontSize: 11.5,
      color: c.muted,
      lineHeight: 19,
      marginHorizontal: 22,
      marginTop: 12,
      fontWeight: '600'
    },
    cta: {
      paddingHorizontal: 20,
      paddingTop: 12,
      backgroundColor: c.bg
    },
    balanceRow: {
      paddingHorizontal: 2,
      paddingBottom: 10
    },
    balanceText: {
      fontSize: 12.5,
      color: c.muted,
      fontWeight: '600'
    },
    balanceStrong: {
      color: c.ink,
      fontSize: 15,
      fontWeight: '800',
      fontVariant: ['tabular-nums']
    },
    balanceShort: {
      color: c.pri,
      fontSize: 15,
      fontWeight: '800',
      fontVariant: ['tabular-nums']
    },
    ctaBtn: {
      height: 52,
      borderRadius: 17,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.pri,
      overflow: 'hidden'
    },
    ctaBtnDisabled: {
      backgroundColor: c.disabledBg
    },
    ctaBtnText: {
      fontSize: 16,
      fontWeight: '800',
      color: '#fff',
      letterSpacing: 1
    },
    ctaBtnTextDisabled: {
      color: c.disabledText
    }
  });
}

export type WishBoardDetailScreenModel = Record<string, any>;

export function useWishBoardDetailScreen(): WishBoardDetailScreenModel {
const router = useRouter();
const insets = useSafeAreaInsets();
const {
  c,
  shadows
} = useWishBoxTheme();
const params = useLocalSearchParams<{
  id: string | string[];
}>();
const id = resolveRouteId(params.id);
const {
  enabled: reduceMotion,
  ready: motionReady
} = useReducedMotionState();
const motionOn = motionReady && !reduceMotion;
const {
  balance,
  items,
  redeemRecords,
  tasks,
  currentNetWorth,
  entityLookups,
  loading: boardLoading,
  loadError,
  reload,
  refreshControl,
  notifyAncestorsDataChanged
} = useWishBoardData(DETAIL_PAGE_KEY);
const [fetchedItem, setFetchedItem] = React.useState<WishBoardItemRow | null>(null);
const [itemFetchDone, setItemFetchDone] = React.useState(false);
React.useEffect(() => {
  let cancelled = false;
  if (!id) {
    setFetchedItem(null);
    setItemFetchDone(true);
    return;
  }
  setItemFetchDone(false);
  void (async () => {
    try {
      const row = await getWishBoardItemById(id);
      if (!cancelled) setFetchedItem(row);
    } catch {
      if (!cancelled) setFetchedItem(null);
    } finally {
      if (!cancelled) setItemFetchDone(true);
    }
  })();
  return () => {
    cancelled = true;
  };
}, [id]);
const itemFromList = React.useMemo(() => items.find(i => i.id === id) ?? null, [items, id]);
const item = itemFromList ?? fetchedItem;
/** 列表 inflight 被抢跑时 boardLoading 会假完成；按 id 拉到之前保持加载态 */
const loading = Boolean(id) && !item && (!itemFetchDone || boardLoading);
const eligibility = React.useMemo(() => {
  if (!item) return null;
  return evaluateWishBoardRedeemEligibilitySync(item, balance, {
    ...entityLookups,
    currentNetWorth,
    allTasks: tasks
  });
}, [item, balance, entityLookups, currentNetWorth, tasks]);
/**
 * 打开详情时静默剪掉已删除绑定，避免幽灵条件长期留在 extra_data。
 * 注意：item 可能经 getWishBoardItemById 先到，而 projects/tasks/habits 仍为空；
 * 此时缺查找表会被误判为 missing，必须等 board 加载完成后再剪。
 * 道路节点尚未进入 entityLookups，也不能据此剪 life_road_*。
 */
const canSilentlyPruneMissingBind = React.useCallback(
  (check: Pick<WishBoardRedeemConditionCheck, 'kind' | 'missing'>) => {
    if (!isVoidedMissingWishBind(check)) return false;
    if (check.kind === 'life_road_node' || check.kind === 'life_road_acceptance') {
      return false;
    }
    return true;
  },
  [],
);
const danglingBindKey = React.useMemo(() => {
  if (!eligibility) return '';
  return eligibility.checks
    .filter(canSilentlyPruneMissingBind)
    .map(c => `${c.kind}:${c.id}`)
    .sort()
    .join('|');
}, [eligibility, canSilentlyPruneMissingBind]);
const pruneAttemptedKeyRef = React.useRef('');
React.useEffect(() => {
  if (boardLoading || loadError) return;
  if (!item || item.status === 'redeemed' || !eligibility || !danglingBindKey) return;
  if (pruneAttemptedKeyRef.current === `${item.id}|${danglingBindKey}`) return;
  const prunableChecks = eligibility.checks.filter(canSilentlyPruneMissingBind);
  const pruned = pruneVoidedMissingWishBinds(eligibility.conditions, prunableChecks);
  if (wishBoardRedeemConditionsEqual(pruned, eligibility.conditions)) return;
  pruneAttemptedKeyRef.current = `${item.id}|${danglingBindKey}`;
  let cancelled = false;
  (async () => {
    try {
      await updateWishBoardItem(item.id, { redeem_conditions: pruned });
      if (!cancelled) void reload();
    } catch {
      // 剪枝失败不挡兑换；评估侧已把 missing 当作成废
      pruneAttemptedKeyRef.current = '';
    }
  })();
  return () => {
    cancelled = true;
  };
}, [
  boardLoading,
  loadError,
  item,
  eligibility,
  danglingBindKey,
  reload,
  canSilentlyPruneMissingBind,
]);
const records = React.useMemo(() => redeemRecords.filter(r => r.wish_id === id), [redeemRecords, id]);
const icon = resolveWishBoardIconOption(item?.icon_key);
const isRepeat = item?.wish_type === 'repeat';
const isRedeemedOnce = item?.wish_type === 'once' && item.status === 'redeemed';
const canRedeem = Boolean(item && item.status === 'active' && eligibility?.ok);
const condChecks = eligibility?.checks ?? [];
const pendingCount = eligibility?.pending.length ?? 0;
const pointsShortfall = eligibility ? Math.max(0, eligibility.costPoints - eligibility.balance) : 0;
const [gapVisible, setGapVisible] = React.useState(false);
const [confirmVisible, setConfirmVisible] = React.useState(false);
const [redeeming, setRedeeming] = React.useState(false);
const onPressCta = () => {
  if (!item || isRedeemedOnce) return;
  if (!canRedeem) {
    setGapVisible(true);
    return;
  }
  setConfirmVisible(true);
};
const onConfirmRedeem = async () => {
  if (!item || redeeming) return;
  setRedeeming(true);
  try {
    const result = await redeemWishBoardItem(item.id);
    setConfirmVisible(false);
    notifyAncestorsDataChanged?.();
    router.replace({
      pathname: '/wish-board-redeemed',
      params: {
        title: item.title,
        icon: item.icon_key ?? '',
        cost: String(item.cost_points),
        balance: String(result.balance),
        times: String(records.length + 1),
        type: item.wish_type
      }
    });
    void reload();
  } catch (e) {
    toast.error(e instanceof Error ? e.message : '兑换失败，请稍后重试');
  } finally {
    setRedeeming(false);
  }
};
const onGapAction = (kind: string, id?: string) => {
  if (kind === 'net_worth') {
    router.push('/(tabs)/finance');
  } else if (kind === 'available_from') {
    // 时间条件只能等待，无跳转目标
    return;
  } else if (kind === 'habit') {
    const habitId = id?.trim();
    if (habitId) {
      router.push({
        pathname: '/habit-detail',
        params: {
          habitId
        }
      });
    } else {
      router.push('/(tabs)/tasks');
    }
  } else {
    router.push('/(tabs)/tasks');
  }
};
const typeLabel = isRepeat ? '可重复兑换' : '一次性 · 兑换后结束';
const noteText = item
  ? buildNoteText({
      item,
      isRepeat,
      isRedeemedOnce,
      eligibility,
      pendingCount,
      pointsShortfall,
      records,
    })
  : null;
const ctaLabel = isRedeemedOnce
  ? '已兑换'
  : canRedeem
    ? `立即兑换 · ${formatWishBoxPoints(item?.cost_points ?? 0)} 积分`
    : '暂不可兑换';
const linkUrl = item ? parseWishBoardLinkUrl(item.extra_data) : null;
const linkLabel = linkUrl ? formatWishBoardLinkLabel(linkUrl) : null;
const onOpenLink = () => {
  if (!linkUrl) return;
  void openWishBoardLink(linkUrl).catch(e => {
    toast.error(e instanceof Error ? e.message : '打开链接失败');
  });
};

  return {
    balance,
    c,
    canRedeem,
    condChecks,
    confirmVisible,
    ctaLabel,
    currentNetWorth,
    eligibility,
    entityLookups,
    gapVisible,
    icon,
    id,
    insets,
    isRedeemedOnce,
    isRepeat,
    item,
    items,
    linkLabel,
    linkUrl,
    loadError,
    loading,
    motionOn,
    motionReady,
    noteText,
    notifyAncestorsDataChanged,
    onConfirmRedeem,
    onGapAction,
    onOpenLink,
    onPressCta,
    params,
    pendingCount,
    pointsShortfall,
    records,
    redeemRecords,
    redeeming,
    reduceMotion,
    refreshControl,
    reload,
    router,
    setConfirmVisible,
    setGapVisible,
    setRedeeming,
    shadows,
    tasks,
    typeLabel,
  };
}
