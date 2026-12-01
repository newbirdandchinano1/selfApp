/**
 * 完成热力 · 单日展开（组装页）
 * UI：components/tasks/completion-heatmap-{card,day-detail} + 已有 heat-bloom-cell
 * 数据：hooks/tasks/completion-heatmap-entity-writes（不再直连 repository / page-api）
 * 业务与文案不改，中文保留。
 * 入场：数据就绪后卡片 riseIn 520ms/42ms + 点阵按列错峰绽放（--i=c*7+r，12ms）
 * 选中：双环（不放大、不改占位）· 明细 300ms 展开（列表不整体重播）· 400ms 防抖
 */
import {
  FOLD_MOTION_EASE,
  FOLD_MOTION_SPRING,
  FoldRiseIn,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import { ScreenHeader, ScreenHeaderIconAction } from '@/components/ui';
import { CompletionHeatmapCard } from '@/components/tasks/completion-heatmap-card';
import { CompletionHeatmapDayDetail } from '@/components/tasks/completion-heatmap-day-detail';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { useAppTheme } from '@/hooks/use-app-theme';
import {
  loadDayDetail,
  loadHabitCheckInCountsByDateRange,
  loadHabitCheckInCountsBySingleDay,
  loadHabits,
  loadHeatmapCounts,
  loadProjects,
} from '@/hooks/tasks/completion-heatmap-entity-writes';
import { addDays, formatYmd, parseYmd } from '@/lib/date';
import { openFrogHeatmapItem } from '@/hooks/bridges/open-frog-heatmap-item';
import type { FrogCompletionDayItem } from '@/lib/repositories/tasks/frog-completion-events';
import type { TaskExecutionEventWithTitle } from '@/lib/repositories/tasks/task-execution-events';
import { useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Animated, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

const HEAT_WEEKS = 16;
const WEEKDAY = ['日', '一', '二', '三', '四', '五', '六'] as const;
/** 设计稿 `.motion-run .anim-item` */
const PAGE_RISE_MS = 520;
const PAGE_STAGGER_MS = 42;

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function addLocalDays(d: Date, n: number): Date {
  return addDays(startOfLocalDay(d), n);
}

function mondayOfWeekContaining(d: Date): Date {
  const sod = startOfLocalDay(d);
  const dow = sod.getDay();
  const deltaMon = dow === 0 ? -6 : 1 - dow;
  return addLocalDays(sod, deltaMon);
}

function weekdayLabel(ymd: string): string {
  const d = parseYmd(ymd);
  if (!d) return '';
  return `周${WEEKDAY[d.getDay()]}`;
}

function shortMonthDay(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  return `${Number(m[2])}月${Number(m[3])}日`;
}

type HabitDayItem = {
  id: string;
  name: string;
  icon: string;
  count: number;
};

export default function CompletionHeatmapScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ day?: string }>();
  const { colors, isDark } = useAppTheme();
  const { tf } = useTaskFoldTheme();
  const { animate, motionReduced, motionReady } = useFoldMotionGate();
  const { boundary: dayBoundary, logicalTodayYmd } = usePageDayBoundary('tasks');

  const heatColors = [tf.heat0, tf.heat1, tf.heat2, tf.heat3, tf.heat4, tf.heat5] as const;

  const [selectedYmd, setSelectedYmd] = React.useState<string | null>(
    typeof params.day === 'string' && params.day ? params.day : null,
  );
  const [frogCountByYmd, setFrogCountByYmd] = React.useState<Map<string, number>>(new Map());
  const [todoCountByYmd, setTodoCountByYmd] = React.useState<Map<string, number>>(new Map());
  const [habitCountByYmd, setHabitCountByYmd] = React.useState<Map<string, number>>(new Map());
  const [projects, setProjects] = React.useState<Array<{ id: string; name: string }>>([]);
  const [frogItems, setFrogItems] = React.useState<FrogCompletionDayItem[]>([]);
  const [todoItems, setTodoItems] = React.useState<TaskExecutionEventWithTitle[]>([]);
  const [habitItems, setHabitItems] = React.useState<HabitDayItem[]>([]);
  const [, setLoading] = React.useState(true);
  const [dayLoading, setDayLoading] = React.useState(false);
  const [bloomKey, setBloomKey] = React.useState(0);
  const bloomPlayedRef = React.useRef(false);
  const detailH = React.useRef(new Animated.Value(0)).current;
  const [detailMeasured, setDetailMeasured] = React.useState(0);
  const refreshTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null);

  const combined = React.useMemo(() => {
    const merged = new Map<string, number>();
    for (const map of [frogCountByYmd, todoCountByYmd, habitCountByYmd]) {
      for (const [ymd, count] of map) {
        merged.set(ymd, (merged.get(ymd) ?? 0) + count);
      }
    }
    return merged;
  }, [frogCountByYmd, todoCountByYmd, habitCountByYmd]);

  const heatmapRange = React.useMemo(() => {
    const todayCal = startOfLocalDay(new Date());
    const thisMonday = mondayOfWeekContaining(todayCal);
    const gridStartMonday = addLocalDays(thisMonday, -(HEAT_WEEKS - 1) * 7);
    return { startYmd: formatYmd(gridStartMonday), endYmd: logicalTodayYmd };
  }, [logicalTodayYmd]);

  const loadAll = React.useCallback(async () => {
    setLoading(true);
    try {
      const [heat, projectRows, habits] = await Promise.all([
        loadHeatmapCounts({
          boundary: dayBoundary,
          heatmapStart: heatmapRange.startYmd,
          heatmapEnd: heatmapRange.endYmd,
        }),
        loadProjects(),
        loadHabits(),
      ]);
      setFrogCountByYmd(heat.frogCountByYmd);
      setTodoCountByYmd(heat.todoCountByYmd);
      setProjects(projectRows.map((p) => ({ id: p.id, name: p.name })));

      const habitIds = new Set(habits.map((h) => h.id));
      const habitDayMaps = await loadHabitCheckInCountsByDateRange({
        startYmd: heatmapRange.startYmd,
        endYmd: heatmapRange.endYmd,
        habitIds,
      });
      const habitTotals = new Map<string, number>();
      for (const [ymd, byHabit] of habitDayMaps) {
        let n = 0;
        for (const c of byHabit.values()) if (c > 0) n += 1;
        habitTotals.set(ymd, n);
      }
      setHabitCountByYmd(habitTotals);

      if (!bloomPlayedRef.current) {
        bloomPlayedRef.current = true;
        setBloomKey((k) => k + 1);
      }
    } catch (e) {
      console.warn('[completion-heatmap] 加载失败', e);
    } finally {
      setLoading(false);
    }
  }, [dayBoundary, heatmapRange.endYmd, heatmapRange.startYmd]);

  useFocusEffect(
    React.useCallback(() => {
      void loadAll();
      return () => {
        if (refreshTimer.current) clearTimeout(refreshTimer.current);
      };
    }, [loadAll]),
  );

  const scheduleRefresh = React.useCallback(() => {
    if (refreshTimer.current) clearTimeout(refreshTimer.current);
    refreshTimer.current = setTimeout(() => {
      void loadAll();
    }, TaskFoldMotion.heatRefreshDebounce);
  }, [loadAll]);

  React.useEffect(() => {
    if (!selectedYmd) {
      setFrogItems([]);
      setTodoItems([]);
      setHabitItems([]);
      setListEntranceArmed(false);
      setListRevealed(false);
      Animated.timing(detailH, {
        toValue: 0,
        duration: animate ? TaskFoldMotion.heatDetail : 0,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: false,
      }).start();
      return;
    }

    // 从无选中 → 有选中：准备级联；切日保持 played，不重播
    if (listEntranceSessionRef.current === 'idle') {
      listEntranceSessionRef.current = 'pending';
    }

    let cancelled = false;
    setDayLoading(true);
    void (async () => {
      try {
        const [detail, habits, habitDayMaps] = await Promise.all([
          loadDayDetail({
            day: selectedYmd,
            boundary: dayBoundary,
            heatmapStart: heatmapRange.startYmd,
            heatmapEnd: heatmapRange.endYmd,
            projects,
          }),
          loadHabits(),
          loadHabitCheckInCountsBySingleDay(selectedYmd),
        ]);
        if (cancelled) return;
        setFrogItems(detail.frogItems);
        setTodoItems(detail.todoItems);
        const dayHabits = habitDayMaps.get(selectedYmd) ?? new Map();
        const items: HabitDayItem[] = [];
        for (const h of habits) {
          const c = dayHabits.get(h.id) ?? 0;
          if (c > 0) {
            items.push({
              id: h.id,
              name: h.name?.trim() || '习惯',
              icon: h.icon?.trim() || '🌿',
              count: c,
            });
          }
        }
        setHabitItems(items);
      } catch (e) {
        if (!cancelled) {
          console.warn('[completion-heatmap] 日明细失败', e);
          setFrogItems([]);
          setTodoItems([]);
          setHabitItems([]);
        }
      } finally {
        if (!cancelled) setDayLoading(false);
      }
    })();

    Animated.timing(detailH, {
      toValue: 1,
      duration: animate ? TaskFoldMotion.heatDetail : 0,
      easing: FOLD_MOTION_SPRING,
      useNativeDriver: false,
    }).start();

    return () => {
      cancelled = true;
    };
  }, [
    animate,
    dayBoundary,
    detailH,
    heatmapRange.endYmd,
    heatmapRange.startYmd,
    loadDayDetail,
    loadHabits,
    loadHabitCheckInCountsBySingleDay,
    projects,
    selectedYmd,
  ]);

  const frogCount = dayLoading ? frogCountByYmd.get(selectedYmd ?? '') ?? 0 : frogItems.length;
  const todoCount = dayLoading ? todoCountByYmd.get(selectedYmd ?? '') ?? 0 : todoItems.length;
  const habitCount = dayLoading ? habitCountByYmd.get(selectedYmd ?? '') ?? 0 : habitItems.length;

  const sealed =
    selectedYmd != null && selectedYmd < logicalTodayYmd
      ? '逻辑日已封存'
      : selectedYmd === logicalTodayYmd
        ? '逻辑日进行中'
        : '';

  /** 数据 + 动效偏好就绪后再统一入场 */
  const enterReady = bloomKey > 0 && motionReady;
  const pageEnterAnimate = enterReady;
  const fullMotion = animate;
  const riseDuration = fullMotion ? PAGE_RISE_MS : 120;
  const riseFromY = fullMotion ? 10 : 0;
  const riseStagger = fullMotion ? PAGE_STAGGER_MS : 0;

  const [listEntranceArmed, setListEntranceArmed] = React.useState(false);
  const [listEntranceToken, setListEntranceToken] = React.useState(0);
  const [listRevealed, setListRevealed] = React.useState(false);
  const listEntranceSessionRef = React.useRef<'idle' | 'pending' | 'played'>('idle');

  /** 明细数据就绪后武装行级联（点选展开 / 带日进页都走这里） */
  React.useEffect(() => {
    if (!selectedYmd || dayLoading || !enterReady) return;
    if (listEntranceSessionRef.current !== 'pending') return;

    listEntranceSessionRef.current = 'played';
    if (motionReduced || !fullMotion) {
      setListEntranceArmed(false);
      setListRevealed(true);
      return;
    }

    const rowCount = frogItems.length + todoItems.length + habitItems.length;
    setListEntranceToken((n) => n + 1);
    setListEntranceArmed(true);
    setListRevealed(true);
    const t = setTimeout(
      () => setListEntranceArmed(false),
      riseDuration + riseStagger * Math.max(rowCount + 2, 6),
    );
    return () => clearTimeout(t);
  }, [
    dayLoading,
    enterReady,
    frogItems.length,
    fullMotion,
    habitItems.length,
    motionReduced,
    riseDuration,
    riseStagger,
    selectedYmd,
    todoItems.length,
  ]);

  // 切日：session 已是 played，仍要露出新内容（不重播级联）
  React.useEffect(() => {
    if (!selectedYmd || dayLoading || !enterReady) return;
    if (listEntranceSessionRef.current !== 'played') return;
    setListRevealed(true);
  }, [dayLoading, enterReady, selectedYmd]);

  const detailAnimStyle =
    detailMeasured > 0
      ? {
          maxHeight: detailH.interpolate({
            inputRange: [0, 1],
            outputRange: [0, detailMeasured + 24],
          }),
          opacity: detailH,
          overflow: 'hidden' as const,
        }
      : { opacity: detailH };

  const cardBg = isDark ? colors.surfaceMuted : 'rgba(255,252,245,0.92)';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: tf.paper }} edges={['left', 'right', 'bottom']}>
      <ScreenHeader
        title="完成热力"
        subtitle={`近 ${HEAT_WEEKS} 周 · 逻辑日聚合`}
        onBack={() => router.back()}
        right={
          <ScreenHeaderIconAction
            icon="bar-chart"
            accessibilityLabel="刷新热力"
            onPress={() => scheduleRefresh()}
          />
        }
      />

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 12, paddingTop: 8, paddingBottom: 28 }}
        showsVerticalScrollIndicator={false}>
        {!enterReady ? (
          <ActivityIndicator color={tf.frog} style={{ marginVertical: 48 }} />
        ) : (
          <FoldRiseIn
            animate={pageEnterAnimate}
            index={0}
            fromY={riseFromY}
            duration={riseDuration}
            staggerMs={riseStagger}
            holdHidden={pageEnterAnimate}>
            <CompletionHeatmapCard
              selectedYmd={selectedYmd}
              onSelectYmd={setSelectedYmd}
              combined={combined}
              logicalTodayYmd={logicalTodayYmd}
              frogCount={frogCount}
              todoCount={todoCount}
              habitCount={habitCount}
              dateDisplay={selectedYmd ? shortMonthDay(selectedYmd) : ''}
              weekdayDisplay={selectedYmd ? weekdayLabel(selectedYmd) : ''}
              sealedLabel={sealed}
              heatColors={heatColors}
              fullMotion={fullMotion}
              pageEnterAnimate={pageEnterAnimate}
              ink2={tf.ink2}
              faint={tf.faint}
              pond={tf.pond}
              sun={tf.sun}
              paper={isDark ? tf.paper : tf.cream}
              line2={tf.line2}
              cardBackgroundColor={cardBg}
              isDark={isDark}
            />
          </FoldRiseIn>
        )}
      </ScrollView>

      <Animated.View style={detailAnimStyle}>
        <View
          onLayout={(e) => {
            const h = Math.ceil(e.nativeEvent.layout.height);
            if (h > 0 && Math.abs(h - detailMeasured) > 2) setDetailMeasured(h);
          }}>
          {selectedYmd ? (
            <CompletionHeatmapDayDetail
              selectedYmd={selectedYmd}
              frogCount={frogCount}
              todoCount={todoCount}
              habitCount={habitCount}
              frogItems={frogItems}
              todoItems={todoItems}
              habitItems={habitItems}
              dayLoading={dayLoading}
              listRevealed={listRevealed}
              listEntranceArmed={listEntranceArmed}
              listEntranceToken={listEntranceToken}
              riseDuration={riseDuration}
              riseStagger={riseStagger}
              riseFromY={riseFromY}
              ink2={tf.ink2}
              faint={tf.faint}
              frog={tf.frog}
              cardBackgroundColor={cardBg}
              cardBorderColor={tf.line2}
              onOpenFrogItem={(item) => void openFrogHeatmapItem(router, item, projects)}
              onOpenTodoItem={(taskId) =>
                void router.push({ pathname: '/task/[id]', params: { id: taskId } })
              }
              onOpenHabitItem={(habitId) =>
                void router.push({ pathname: '/habit-detail', params: { habitId } })
              }
            />
          ) : null}
        </View>
      </Animated.View>
    </SafeAreaView>
  );
}
