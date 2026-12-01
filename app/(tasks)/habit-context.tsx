/**
 * 习惯情境 — 对齐设计稿 shot 25
 * 锁行降透明度 · 内联改名 · 添加弹簧 · FoldRiseIn 级联
 * 1.G.5：UI 下沉 components/tasks/habit-context-*；读写经 habit-context-entity-writes
 */
import {
  HabitContextAppBar,
  HabitContextFooterBar,
  HabitContextListFooter,
  HabitContextListHeader,
  HabitContextRenameModal,
} from '@/components/tasks/habit-context-chrome';
import {
  HabitContextRow,
  type HabitContextRowData,
} from '@/components/tasks/habit-context-row';
import { habitContextStyles as styles } from '@/components/tasks/habit-context.styles';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

import {
  createHabitContextEntity,
  deleteHabitContextEntities,
  loadHabitContexts,
  loadHabits,
  renameHabitContextEntity,
  updateHabitContextsSortOrderEntity,
} from '@/hooks/tasks/habit-context-entity-writes';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { useRouter } from 'expo-router';
import { useFocusEffect } from 'expo-router/react-navigation';
import React from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  View,
} from 'react-native';
import DraggableFlatList, {
  type RenderItemParams,
} from 'react-native-draggable-flatlist';
import {
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

type ContextRow = HabitContextRowData;

const PAGE_API_KEY = 'habit-context';

export default function HabitContextScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { tf, fonts, isDark } = useTaskFoldTheme();
  const { animate: foldAnimate, motionReduced, motionReady } = useFoldMotionGate();
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);

  const [contextData, setContextData] = React.useState<ContextRow[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [inlineName, setInlineName] = React.useState('');
  const [adding, setAdding] = React.useState(false);
  const [renameTarget, setRenameTarget] = React.useState<ContextRow | null>(null);
  const [renameDraft, setRenameDraft] = React.useState('');
  const initialLoadDoneRef = React.useRef(false);

  const addSpring = useSharedValue(1);
  const addSpringStyle = useAnimatedStyle(() => ({
    transform: [{ scale: addSpring.value }],
  }));

  const enterReady = motionReady && !loading;
  const showContent = enterReady || (motionReady && motionReduced);
  const enterAnimate = foldAnimate && enterReady;
  const holdEntrance = !motionReduced;

  const themeBits = React.useMemo(
    () => ({
      ink: tf.ink,
      ink2: tf.ink2,
      muted: tf.muted,
      faint: tf.faint,
      line: tf.line,
      line2: tf.line2,
      paper2: tf.paper2,
      pond: tf.pond,
      onPond: tf.onPond,
      frog: tf.frog,
      lily2: tf.lily2,
      sun: tf.sun,
      amber2: tf.amber2,
      amberInk: tf.amberInk,
      monoFontFamily: fonts.mono,
    }),
    [fonts.mono, tf],
  );

  const reload = React.useCallback(
    async (forceRefresh = false) => {
      if (!initialLoadDoneRef.current) setLoading(true);
      await wrapLoad(async () => {
        try {
          const [contexts, habits] = await Promise.all([loadHabitContexts(), loadHabits()]);
          const countByContext = new Map<string, number>();
          habits.forEach((r) => {
            countByContext.set(r.context, (countByContext.get(r.context) ?? 0) + 1);
          });

          const orderedContexts = contexts.map((c) => ({ id: c.id, name: c.name }));
          const knownNames = new Set(orderedContexts.map((c) => c.name));
          const legacyContexts = Array.from(countByContext.keys())
            .filter((ctx) => !knownNames.has(ctx))
            .sort((a, b) => a.localeCompare(b, 'zh-Hans-CN'));

          const next: ContextRow[] = [
            ...orderedContexts.map((ctx) => ({
              id: ctx.id,
              name: ctx.name,
              count: countByContext.get(ctx.name) ?? 0,
              isDefault: ctx.name === '全天',
            })),
            ...legacyContexts.map((name) => ({
              id: `legacy:${name}`,
              name,
              count: countByContext.get(name) ?? 0,
              isLegacy: true,
            })),
          ];
          setContextData(next);
        } catch (err) {
          console.warn('加载习惯情境失败', err);
        } finally {
          initialLoadDoneRef.current = true;
          setLoading(false);
        }
      }, forceRefresh);
    },
    [wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  useFocusEffect(
    React.useCallback(() => {
      void reload();
    }, [reload]),
  );

  const persistOrder = React.useCallback(async (rows: ContextRow[]) => {
    try {
      const ids = rows.filter((r) => !r.isLegacy).map((r) => r.id);
      await updateHabitContextsSortOrderEntity(ids);
    } catch (err) {
      console.warn('更新情境排序失败', err);
      toast.error(toUserMessage(err, '排序未能保存'));
    }
  }, []);

  const confirmDelete = React.useCallback(
    (item: ContextRow) => {
      if (item.isLegacy) return;
      if (item.count > 0) {
        Alert.alert(
          '无法删除',
          `「${item.name}」下仍有 ${item.count} 个习惯，请先在「打卡管理」中迁移或移除后再删除。`,
          [
            { text: '去打卡管理', onPress: () => router.push('/habit-manage') },
            { text: '知道了', style: 'cancel' },
          ],
        );
        return;
      }
      if (item.isDefault) {
        Alert.alert('无法删除', '系统默认情境「全天」不可删除。');
        return;
      }
      Alert.alert('删除情境', `确认删除「${item.name}」吗？`, [
        { text: '取消', style: 'cancel' },
        {
          text: '删除',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await deleteHabitContextEntities([item.id]);
                await reload();
                toast.success('已删除');
              } catch (err) {
                toast.error(toUserMessage(err, '删除失败，请稍后重试'));
              }
            })();
          },
        },
      ]);
    },
    [reload, router],
  );

  const openRename = (item: ContextRow) => {
    if (item.isLegacy || item.isDefault) {
      if (item.isDefault) toast.info('系统默认情境不可改名');
      return;
    }
    setRenameDraft(item.name);
    setRenameTarget(item);
  };

  const saveRename = React.useCallback(() => {
    const target = renameTarget;
    const name = renameDraft.trim();
    if (!target || !name) return;
    void (async () => {
      try {
        await renameHabitContextEntity(target.id, name);
        setRenameTarget(null);
        await reload();
        toast.success('已改名');
      } catch (err) {
        toast.error(toUserMessage(err, '改名失败'));
      }
    })();
  }, [reload, renameDraft, renameTarget]);

  const saveInlineAdd = React.useCallback(() => {
    const name = inlineName.trim();
    if (!name || adding) return;
    setAdding(true);
    addSpring.value = withSequence(
      withSpring(1.04, { damping: 14, stiffness: 220 }),
      withTiming(1, { duration: 160 }),
    );
    void (async () => {
      try {
        await createHabitContextEntity(name);
        setInlineName('');
        await reload();
        toast.success(`已添加情境 · ${name}`);
      } catch (err) {
        toast.error(toUserMessage(err, '添加情境失败'));
      } finally {
        setAdding(false);
      }
    })();
  }, [addSpring, adding, inlineName, reload]);

  const totalHabits = React.useMemo(
    () => contextData.reduce((s, r) => s + r.count, 0),
    [contextData],
  );
  const activeContexts = React.useMemo(
    () => contextData.filter((r) => r.count > 0).length,
    [contextData],
  );
  const pendingMigrate = React.useMemo(
    () => contextData.filter((r) => r.isLegacy && r.count > 0),
    [contextData],
  );
  const orderPreview = React.useMemo(
    () =>
      contextData
        .filter((r) => !r.isLegacy && r.count > 0)
        .slice(0, 4)
        .map((r) => r.name)
        .join(' → ') || '按创建顺序',
    [contextData],
  );

  const footPad = Math.max(insets.bottom, 12);
  const cardBg = isDark ? 'rgba(255,252,245,0.06)' : 'rgba(255,252,245,0.86)';
  const footerRiseIndex = Math.min(contextData.length + 1, 14);

  const listHeader = showContent ? (
    <HabitContextListHeader
      enterAnimate={enterAnimate}
      holdEntrance={holdEntrance}
      isDark={isDark}
      amberInk={tf.amberInk}
      amber2={tf.amber2}
    />
  ) : null;

  const listFooter = showContent ? (
    <HabitContextListFooter
      enterAnimate={enterAnimate}
      holdEntrance={holdEntrance}
      footerRiseIndex={footerRiseIndex}
      cardBg={cardBg}
      isDark={isDark}
      theme={themeBits}
      pendingMigrate={pendingMigrate}
      totalHabits={totalHabits}
      activeContexts={activeContexts}
      orderPreview={orderPreview}
      inlineName={inlineName}
      adding={adding}
      addSpringStyle={addSpringStyle}
      onChangeInlineName={setInlineName}
      onAdd={saveInlineAdd}
      onMigrate={() => router.push('/habit-manage')}
    />
  ) : null;

  const renderItem = React.useCallback(
    ({ item, drag, isActive, getIndex }: RenderItemParams<ContextRow>) => {
      const index = getIndex?.() ?? 0;
      return (
        <HabitContextRow
          item={item}
          drag={drag}
          isActive={isActive}
          index={index}
          enterAnimate={enterAnimate}
          holdHidden={holdEntrance}
          onRename={openRename}
          onDelete={confirmDelete}
          onMigrate={() => router.push('/habit-manage')}
        />
      );
    },
    [confirmDelete, enterAnimate, holdEntrance, router],
  );

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: tf.paper }]} edges={['left', 'right']}>
      <HabitContextAppBar
        topPad={Math.max(insets.top, 8)}
        isDark={isDark}
        theme={themeBits}
        subtitle={`主屏按情境分组 · ${contextData.filter((r) => !r.isLegacy).length} 个情境 · ${totalHabits} 个习惯`}
        onBack={() => router.back()}
      />

      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={8}>
        {!showContent ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={tf.frog} />
          </View>
        ) : (
          <DraggableFlatList
            data={contextData}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            refreshControl={refreshControl}
            ListHeaderComponent={listHeader}
            ListFooterComponent={listFooter}
            contentContainerStyle={[styles.content, { paddingBottom: 72 + footPad }]}
            showsVerticalScrollIndicator={false}
            activationDistance={12}
            onDragEnd={({ data }) => {
              setContextData(data);
              void persistOrder(data);
            }}
          />
        )}
      </KeyboardAvoidingView>

      <HabitContextFooterBar
        footPad={footPad}
        isDark={isDark}
        theme={themeBits}
        onDone={() => {
          toast.success('情境设置已保存');
          router.back();
        }}
      />

      <HabitContextRenameModal
        visible={renameTarget != null}
        isDark={isDark}
        theme={themeBits}
        draft={renameDraft}
        onChangeDraft={setRenameDraft}
        onClose={() => setRenameTarget(null)}
        onSave={saveRename}
      />
    </SafeAreaView>
  );
}
