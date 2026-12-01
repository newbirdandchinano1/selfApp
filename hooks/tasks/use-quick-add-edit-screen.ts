/**
 * useQuickAddEditScreen（2.G.8）：无 JSX。
 */
/**
 * 快捷卡管理 · 健康 — 对齐设计稿 shot 26
 * 拖拽排序 · 开关降透明 · 频次生成 · FoldRiseIn 级联
 * 路由仍在 tasks 组；不属于任务执行流。
 */
import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { notifyPageDataChanged } from '@/lib/page-api-session';
import { collectFrequentQuickAddCandidates, createQuickAddItemsFromFrequent, deleteQuickAddItem, formatQuickAddMetricSummary, formatQuickAddPreviewMetric, getDefaultQuickAddItems, loadAllQuickAddItems, loadSelectedQuickAddItems, saveSelectedQuickAddKeys, type QuickAddCardItem } from '@/lib/home/quick-add-cards';
import { getHealthRecordsLast7Days } from '@/lib/repositories/health/health';
import { getDefaultUser } from '@/lib/repositories/users/user';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import DraggableFlatList, { ScaleDecorator, ShadowDecorator, type RenderItemParams } from 'react-native-draggable-flatlist';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';
type ManageItem = QuickAddCardItem & {
  icon: keyof typeof MaterialIcons.glyphMap;
  enabled: boolean;
};
const PAGE_API_KEY = 'quick-add-edit';
const ICON_TINTS = ['#F5E6CB', '#E8EFD9', '#E0EBE5', '#F4E7EA', '#EFEBDF', '#F1E9E1'];
function iconTint(key: string) {
  let h = 0;
  for (let i = 0; i < key.length; i += 1) h = h * 31 + key.charCodeAt(i) >>> 0;
  return ICON_TINTS[h % ICON_TINTS.length];
}
function toManageItems(selected: QuickAddCardItem[], all: QuickAddCardItem[]): ManageItem[] {
  const selectedKeys = selected.map(item => item.key);
  const selectedSet = new Set(selectedKeys);
  const allMap = new Map(all.map(item => [item.key, item]));
  const ordered: QuickAddCardItem[] = [];
  for (const key of selectedKeys) {
    const item = allMap.get(key);
    if (item) ordered.push(item);
  }
  for (const item of all) {
    if (!selectedSet.has(item.key)) ordered.push(item);
  }
  return ordered.map(item => ({
    ...item,
    icon: item.icon as keyof typeof MaterialIcons.glyphMap,
    enabled: selectedSet.has(item.key)
  }));
}
export type QuickAddEditScreenModel = Record<string, any>;
export function useQuickAddEditScreen(): QuickAddEditScreenModel {
  const {
    wrapLoad
  } = usePageApiSync(PAGE_API_KEY);
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    tf,
    isDark
  } = useTaskFoldTheme();
  const {
    animate: foldAnimate,
    motionReduced,
    motionReady
  } = useFoldMotionGate();
  const [items, setItems] = React.useState<ManageItem[]>(() => toManageItems(getDefaultQuickAddItems(), getDefaultQuickAddItems()));
  const [itemsLoading, setItemsLoading] = React.useState(true);
  const [saving, setSaving] = React.useState(false);
  const [generating, setGenerating] = React.useState(false);
  const initialLoadDoneRef = React.useRef(false);
  const enabledItems = React.useMemo(() => items.filter(item => item.enabled), [items]);
  const applyLoaded = React.useCallback((selected: QuickAddCardItem[], all: QuickAddCardItem[]) => {
    setItems(toManageItems(selected, all));
  }, []);
  const reload = React.useCallback(async (forceRefresh = false) => {
    if (!initialLoadDoneRef.current) setItemsLoading(true);
    try {
      await wrapLoad(async () => {
        try {
          const [selected, all] = await Promise.all([loadSelectedQuickAddItems(), loadAllQuickAddItems()]);
          applyLoaded(selected, all);
        } catch (e) {
          console.warn('加载快捷卡片失败', e);
        }
      }, forceRefresh);
    } finally {
      initialLoadDoneRef.current = true;
      setItemsLoading(false);
    }
  }, [applyLoaded, wrapLoad]);
  const enterReady = motionReady && !itemsLoading;
  const showContent = enterReady || motionReady && motionReduced;
  const enterAnimate = foldAnimate && enterReady;
  const holdEntrance = !motionReduced;
  const {
    refreshControl
  } = usePagePullRefresh(PAGE_API_KEY, reload);
  useFocusEffect(React.useCallback(() => {
    void reload();
  }, [reload]));
  const persistEnabledOrder = React.useCallback(async (nextItems: ManageItem[]) => {
    const keys = nextItems.filter(item => item.enabled).map(item => item.key);
    await saveSelectedQuickAddKeys(keys);
    notifyPageDataChanged(PAGE_API_KEY);
  }, []);
  const onToggle = React.useCallback((key: string, enabled: boolean) => {
    setItems(prev => {
      const next = prev.map(item => item.key === key ? {
        ...item,
        enabled
      } : item);
      void persistEnabledOrder(next).catch(e => {
        toast.error(toUserMessage(e, '未能更新快捷栏显示'));
      });
      return next;
    });
  }, [persistEnabledOrder]);
  const onDragEnd = React.useCallback(({
    data
  }: {
    data: ManageItem[];
  }) => {
    setItems(data);
    void persistEnabledOrder(data).catch(e => {
      toast.error(toUserMessage(e, '排序未能保存'));
    });
  }, [persistEnabledOrder]);
  const onDelete = React.useCallback((item: ManageItem) => {
    Alert.alert('删除快捷卡', `确定删除「${item.label}」吗？删除后可重新新增。`, [{
      text: '取消',
      style: 'cancel'
    }, {
      text: '删除',
      style: 'destructive',
      onPress: () => {
        void (async () => {
          try {
            await deleteQuickAddItem(item.key);
            await reload();
            notifyPageDataChanged(PAGE_API_KEY);
            toast.success('已删除');
          } catch (e) {
            toast.error(toUserMessage(e, '删除失败，请稍后重试'));
          }
        })();
      }
    }]);
  }, [reload]);
  const onGenerate = React.useCallback(async () => {
    if (generating) return;
    setGenerating(true);
    try {
      const user = await getDefaultUser();
      if (!user?.id) {
        toast.error('未找到用户，无法生成');
        return;
      }
      const records = await getHealthRecordsLast7Days(user.id);
      const existingLabels = new Set(items.map(item => item.label.trim()).filter(Boolean));
      const candidates = collectFrequentQuickAddCandidates(records, existingLabels, 3);
      if (candidates.length === 0) {
        toast.info('近 7 天没有出现 ≥3 次的食物可生成');
        return;
      }
      const preview = candidates.slice(0, 2).map(c => c.label).join('、');
      Alert.alert('从饮食频次生成', `将生成候选快捷卡：${preview}${candidates.length > 2 ? '…' : ''}。确认加入？`, [{
        text: '取消',
        style: 'cancel'
      }, {
        text: '加入',
        onPress: () => {
          void (async () => {
            try {
              const created = await createQuickAddItemsFromFrequent(candidates.slice(0, 5));
              await reload();
              notifyPageDataChanged(PAGE_API_KEY);
              toast.success(created.length > 0 ? `已从饮食频次生成 ${created.length} 张候选快捷卡` : '没有可写入的新卡片');
            } catch (e) {
              toast.error(toUserMessage(e, '生成失败，请稍后重试'));
            }
          })();
        }
      }]);
    } catch (e) {
      toast.error(toUserMessage(e, '生成失败，请稍后重试'));
    } finally {
      setGenerating(false);
    }
  }, [generating, items, reload]);
  const onSaveAndBack = React.useCallback(async () => {
    if (itemsLoading || saving) return;
    setSaving(true);
    try {
      await persistEnabledOrder(items);
      toast.success('已保存排序');
      router.back();
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败，请稍后重试'));
    } finally {
      setSaving(false);
    }
  }, [items, itemsLoading, persistEnabledOrder, router, saving]);
  const previewLead = enabledItems[0];
  const previewLine = previewLead ? `「${previewLead.label}」→ ${formatQuickAddPreviewMetric(previewLead)}` : '开启下方开关后会出现在「今天可以这样记一句」';
  const barHeights = React.useMemo(() => {
    const n = Math.max(enabledItems.length, 1);
    return enabledItems.slice(0, 7).map((_, i) => 38 + (i * 17 + n * 9) % 48);
  }, [enabledItems]);
  const cardBg = isDark ? 'rgba(255,252,245,0.06)' : 'rgba(255,252,245,0.86)';
  const footPad = Math.max(insets.bottom, 12);
  return {
    applyLoaded,
    barHeights,
    cardBg,
    enabledItems,
    enterAnimate,
    enterReady,
    foldAnimate,
    footPad,
    generating,
    holdEntrance,
    initialLoadDoneRef,
    insets,
    isDark,
    items,
    itemsLoading,
    motionReady,
    motionReduced,
    onDelete,
    onDragEnd,
    onGenerate,
    onSaveAndBack,
    onToggle,
    persistEnabledOrder,
    previewLead,
    previewLine,
    refreshControl,
    reload,
    router,
    saving,
    setGenerating,
    setItems,
    setItemsLoading,
    setSaving,
    showContent,
    tf,
    wrapLoad
  };
}