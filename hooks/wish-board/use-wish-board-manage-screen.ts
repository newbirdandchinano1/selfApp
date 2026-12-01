/**
 * useWishBoardManageScreen（2.G.7）：无 JSX。
 */
import { formatWishBoxPoints, wishBoxTintWash, type WishBoxPalette, type WishBoxShadowSet } from '@/constants/wish-box-ui';
import { useWishBoxTheme, useWishStyles } from '@/hooks/use-wish-box-theme';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { useWishBoardData } from '@/hooks/use-wish-board-data';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { resolveWishBoardIconOption } from '@/lib/constants/wish-board-icons';
import { deleteWishBoardItem } from '@/hooks/wish-board/wish-board-entity-writes';
import type { WishBoardItemRow } from '@/lib/repositories/wish-board/wish-board.types';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, Easing, FlatList, Modal, Pressable, StyleSheet, Text, View, type ListRenderItemInfo } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** 「···」行菜单：编辑 / 删除（设计稿 09） */

/** 行副文案：类型、分值与兑换次数（设计稿 09） */
function buildRowSubtitle(item: WishBoardItemRow, redeemCount: number, eligible: boolean): string {
  const typeText = item.wish_type === 'repeat' ? '可重复' : '一次性';
  const points = `${formatWishBoxPoints(item.cost_points)} 积分`;
  if (!eligible) return `${typeText} · ${points} · 暂不可兑`;
  if (item.wish_type === 'repeat' && redeemCount > 0) {
    return `${typeText} · ${points} · 已兑换 ${redeemCount} 次`;
  }
  return `${typeText} · ${points} · 可兑换`;
}
type ManageRowProps = {
  item: WishBoardItemRow;
  index: number;
  animate: boolean;
  eligible: boolean;
  subtitle: string;
  highlighted: boolean;
  removing: boolean;
  onPress: () => void;
  onRemoved: () => void;
};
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
    listContent: {
      paddingTop: 12,
      paddingHorizontal: 16,
      paddingBottom: 30,
      flexGrow: 1
    },
    centerBox: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center'
    },
    centerText: {
      fontSize: 13,
      fontWeight: '600',
      color: c.muted
    },
    errorText: {
      textAlign: 'center',
      color: c.danger,
      fontWeight: '600',
      marginBottom: 10
    },
    insightsBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      alignSelf: 'flex-start',
      marginBottom: 12,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 999,
      backgroundColor: c.priSoft,
      borderWidth: 1,
      borderColor: c.priLine
    },
    insightsBtnText: {
      fontSize: 12.5,
      fontWeight: '700',
      color: c.pri
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: c.card,
      borderRadius: 19,
      borderWidth: 1,
      borderColor: c.line,
      paddingVertical: 13,
      paddingHorizontal: 14,
      ...shadows.soft
    },
    rowActive: {
      borderWidth: 1.5,
      borderColor: c.priLine,
      shadowColor: c.pri,
      shadowOffset: {
        width: 0,
        height: 12
      },
      shadowOpacity: 0.16,
      shadowRadius: 13,
      elevation: 5
    },
    rowDim: {
      opacity: 0.8
    },
    rowPressed: {
      transform: [{
        scale: 0.985
      }]
    },
    rowIcon: {
      width: 46,
      height: 46,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center'
    },
    rowEmoji: {
      fontSize: 24
    },
    rowBody: {
      flex: 1,
      minWidth: 0,
      gap: 3
    },
    rowTitle: {
      fontSize: 14,
      fontWeight: '800',
      color: c.ink
    },
    rowSub: {
      fontSize: 11,
      fontWeight: '600',
      color: c.muted,
      fontVariant: ['tabular-nums']
    },
    dots: {
      fontSize: 17,
      fontWeight: '800',
      letterSpacing: 1,
      color: c.dots,
      paddingHorizontal: 4,
      paddingVertical: 4
    },
    dotsActive: {
      color: c.pri
    },
    note: {
      marginTop: 2,
      paddingHorizontal: 6,
      fontSize: 11.5,
      lineHeight: 19,
      fontWeight: '600',
      color: c.muted
    },
    emptyBox: {
      alignItems: 'center',
      paddingTop: 56,
      paddingHorizontal: 24,
      gap: 8
    },
    emptyEmoji: {
      fontSize: 40
    },
    emptyTitle: {
      fontSize: 15,
      fontWeight: '800',
      color: c.ink
    },
    emptySub: {
      fontSize: 12,
      fontWeight: '600',
      color: c.muted,
      textAlign: 'center'
    },
    emptyAdd: {
      marginTop: 10,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: c.dashedLine,
      borderRadius: 16,
      paddingVertical: 11,
      paddingHorizontal: 26,
      backgroundColor: c.card
    },
    emptyAddText: {
      fontSize: 13,
      fontWeight: '800',
      color: c.dashedText
    },
    sheetRoot: {
      flex: 1,
      justifyContent: 'flex-end'
    },
    sheetOverlay: {
      position: 'absolute',
      top: 0,
      right: 0,
      bottom: 0,
      left: 0,
      backgroundColor: c.overlay
    },
    sheet: {
      backgroundColor: c.sheet,
      borderTopLeftRadius: 30,
      borderTopRightRadius: 30,
      paddingTop: 12,
      paddingHorizontal: 20
    },
    handle: {
      width: 44,
      height: 5,
      borderRadius: 99,
      backgroundColor: c.handle,
      alignSelf: 'center',
      marginTop: 2,
      marginBottom: 14
    },
    sheetHead: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginBottom: 14
    },
    sheetIcon: {
      width: 46,
      height: 46,
      borderRadius: 16,
      alignItems: 'center',
      justifyContent: 'center'
    },
    sheetEmoji: {
      fontSize: 24
    },
    sheetHeadBody: {
      flex: 1,
      minWidth: 0,
      gap: 3
    },
    sheetTitle: {
      fontSize: 16,
      fontWeight: '800',
      color: c.ink
    },
    sheetSub: {
      fontSize: 11.5,
      fontWeight: '600',
      color: c.muted,
      fontVariant: ['tabular-nums']
    },
    option: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      backgroundColor: c.card,
      borderRadius: 17,
      borderWidth: 1.5,
      borderColor: c.line,
      paddingVertical: 13,
      paddingHorizontal: 14,
      marginBottom: 10
    },
    optionIcon: {
      width: 34,
      height: 34,
      borderRadius: 11,
      backgroundColor: c.priSoft,
      alignItems: 'center',
      justifyContent: 'center'
    },
    optionIconDanger: {
      backgroundColor: c.dangerSoft
    },
    optionText: {
      flex: 1,
      fontSize: 14.5,
      fontWeight: '800',
      color: c.ink
    },
    optionTextDanger: {
      color: c.danger
    },
    cancelBtn: {
      height: 50,
      borderRadius: 17,
      backgroundColor: c.card,
      borderWidth: 1.5,
      borderColor: c.line,
      alignItems: 'center',
      justifyContent: 'center'
    },
    cancelText: {
      fontSize: 16,
      fontWeight: '800',
      color: c.ink
    }
  });
}

export type WishBoardManageScreenModel = Record<string, any>;

export function useWishBoardManageScreen(): WishBoardManageScreenModel {
const router = useRouter();
const insets = useSafeAreaInsets();
const {
  c,
  shadows
} = useWishBoxTheme();
const styles = useWishStyles(makeStyles);
const {
  enabled: reduceMotion,
  ready: motionReady
} = useReducedMotionState();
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
  refreshControl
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
const subtitleOf = useCallback((item: WishBoardItemRow) => buildRowSubtitle(item, redeemCountById.get(item.id) ?? 0, eligibilityById.get(item.id)?.ok ?? false), [eligibilityById, redeemCountById]);
const closeMenu = useCallback(() => setMenuItem(null), []);
const openEdit = useCallback((item: WishBoardItemRow) => {
  setMenuItem(null);
  router.push(`/edit-wish-board-item/${item.id}`);
}, [router]);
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
