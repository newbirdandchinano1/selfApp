import { TaskListFilterBar } from '@/components/tasks/TaskListFilterBar';
import { TasksEmptyPlaceholder } from '@/components/tasks/tasks-empty-placeholder';
import { TasksStandaloneTodoRow } from '@/components/tasks/tasks-standalone-todo-row';
import type { TaskStatusTone } from '@/components/tasks/task-status-tag';
import { ScalePressable } from '@/components/ui/scale-pressable';
import { FoldRiseIn } from '@/hooks/fold-motion';
import {
  Layout,
  Radius,
  Spacing,
  Typography,
  getTaskUiColors,
  type AppPalette,
} from '@/constants/design-tokens';
import { TaskFoldMotion, type TaskFoldPalette } from '@/constants/task-fold-theme';
import type { NotificationSourceBadges } from '@/hooks/use-notification-source-badges';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import type { TaskListFilterState } from '@/lib/tasks/task-list-filter';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';

/** 与 add-task 页面一致 */
export const STANDALONE_TODO_TITLE_MAX = 50;

export type TasksTodosPaneProps = {
  motionReady: boolean;
  reduceMotion: boolean;
  tf: TaskFoldPalette;
  isDark: boolean;
  colors: AppPalette;
  taskUi: ReturnType<typeof getTaskUiColors>;
  primary: string;
  secondary: string;
  outline: string;
  error: string;
  emptyCardBg: string;
  todoListSurface: string;
  logicalTodayYmd: string;
  quickTodoDraft: string;
  onChangeQuickTodoDraft: (text: string) => void;
  quickTodoSaving: boolean;
  quickInputCollapse: Animated.Value;
  quickTodoAnchorRef: React.MutableRefObject<React.ComponentRef<typeof View> | null>;
  onQuickTodoFocus: () => void;
  onQuickTodoBlur: () => void;
  onSubmitQuickTodo: () => void;
  onPressPhotoCapture: () => void;
  onPressDetailedCreate: () => void;
  onPressOverview: () => void;
  standaloneTodoOpenCount: number;
  standaloneTodoTodayCount: number;
  standaloneTodoShelvedCount: number;
  standaloneTodosSortedLength: number;
  standaloneTodosShown: TaskRow[];
  todoListFilter: TaskListFilterState;
  onChangeTodoListFilter: (next: TaskListFilterState) => void;
  todoDrawerId: string | null;
  onToggleTodoDrawer: (taskId: string) => void;
  highlightTodoId: string | null;
  upgradingStandaloneTodoId: string | null;
  activatingShelvedTodoId: string | null;
  shelvingTodoId: string | null;
  sourceBadges: NotificationSourceBadges;
  taskStatusTones: Record<TaskStatusTone, { bg: string; fg: string }>;
  standaloneTodoSwipeableRefs: React.MutableRefObject<Record<string, SwipeableMethods | null>>;
  formatTaskDueText: (dueYmd: string, todayYmd: string) => string;
  formatFrogAssignDayLabel: (ymd: string, todayYmd: string) => string;
  formatFrogAssignedBadgeText: (extraData: string | null, todayYmd: string) => string;
  getFrogAssignedHint: (extraData: string | null, todayYmd: string, hint?: string) => string;
  onToggleDone: (taskId: string) => void;
  onOpenTask: (taskId: string) => void;
  onOpenQuickPriority: (task: TaskRow) => void;
  onLongPressSchedule: (task: TaskRow) => void;
  onBumpCounter: (task: TaskRow, counterId: string, delta: number) => void;
  onConfirmActivate: (taskId: string, title: string) => void;
  onConfirmShelve: (taskId: string, title: string) => void;
  onConfirmCancel: (taskId: string, title: string) => void;
  onConfirmUncancel: (taskId: string, title: string) => void;
  onConfirmDelete: (taskId: string, title: string) => void;
  onUpgrade: (taskId: string) => void;
};

/** 独立待办窗格：顶栏 / 快捷输入 / 统计 / 筛选 / 行列表 / 底栏（纯展示）。 */
export function TasksTodosPane({
  motionReady,
  reduceMotion,
  tf,
  isDark,
  colors,
  taskUi,
  primary,
  secondary,
  outline,
  error,
  emptyCardBg,
  todoListSurface,
  logicalTodayYmd,
  quickTodoDraft,
  onChangeQuickTodoDraft,
  quickTodoSaving,
  quickInputCollapse,
  quickTodoAnchorRef,
  onQuickTodoFocus,
  onQuickTodoBlur,
  onSubmitQuickTodo,
  onPressPhotoCapture,
  onPressDetailedCreate,
  onPressOverview,
  standaloneTodoOpenCount,
  standaloneTodoTodayCount,
  standaloneTodoShelvedCount,
  standaloneTodosSortedLength,
  standaloneTodosShown,
  todoListFilter,
  onChangeTodoListFilter,
  todoDrawerId,
  onToggleTodoDrawer,
  highlightTodoId,
  upgradingStandaloneTodoId,
  activatingShelvedTodoId,
  shelvingTodoId,
  sourceBadges,
  taskStatusTones,
  standaloneTodoSwipeableRefs,
  formatTaskDueText,
  formatFrogAssignDayLabel,
  formatFrogAssignedBadgeText,
  getFrogAssignedHint,
  onToggleDone,
  onOpenTask,
  onOpenQuickPriority,
  onLongPressSchedule,
  onBumpCounter,
  onConfirmActivate,
  onConfirmShelve,
  onConfirmCancel,
  onConfirmUncancel,
  onConfirmDelete,
  onUpgrade,
}: TasksTodosPaneProps) {
  const swipeBusy =
    !!upgradingStandaloneTodoId || !!activatingShelvedTodoId || !!shelvingTodoId;

  return (
    <FoldRiseIn
      animate={motionReady && !reduceMotion}
      index={0}
      staggerMs={0}
      fromY={0}
      duration={TaskFoldMotion.paneFade}
      style={styles.secondaryPaneBody}>
      <View style={styles.habitHeaderRow}>
        <Text style={{ fontSize: 11, color: tf.faint, flex: 1 }} numberOfLines={1}>
          独立待办 · 左滑搁置 / 放弃 / 升级
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <ScalePressable
            onPress={onPressPhotoCapture}
            accessibilityRole="button"
            accessibilityLabel="拍照建待办"
            style={({ pressed }) => [
              { flexDirection: 'row', alignItems: 'center', gap: 1, opacity: pressed ? 0.75 : 1 },
            ]}>
            <MaterialIcons name="photo-camera" size={14} color={tf.frog} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: tf.frog }}>拍照</Text>
          </ScalePressable>
          <ScalePressable
            onPress={onPressDetailedCreate}
            accessibilityRole="button"
            accessibilityLabel="详细新建待办"
            style={({ pressed }) => [
              { flexDirection: 'row', alignItems: 'center', gap: 1, opacity: pressed ? 0.75 : 1 },
            ]}>
            <MaterialIcons name="add" size={14} color={tf.frog} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: tf.frog }}>详细新建</Text>
          </ScalePressable>
          <ScalePressable
            onPress={onPressOverview}
            accessibilityRole="button"
            accessibilityLabel="待办总览"
            style={({ pressed }) => [
              { flexDirection: 'row', alignItems: 'center', gap: 2, opacity: pressed ? 0.75 : 1 },
            ]}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: tf.frog }}>总览</Text>
            <MaterialIcons name="chevron-right" size={14} color={tf.frog} />
          </ScalePressable>
        </View>
      </View>

      <View ref={quickTodoAnchorRef} collapsable={false}>
        <Animated.View
          style={[
            styles.quickTodoShell,
            {
              backgroundColor: isDark ? 'rgba(232,239,217,0.18)' : 'rgba(232,239,217,0.4)',
              borderColor: isDark ? 'rgba(175,195,142,0.45)' : 'rgba(175,195,142,0.8)',
              transform: [{ scale: quickInputCollapse }],
            },
          ]}>
          <View style={[styles.quickTodoFrogMark, { backgroundColor: tf.lily2 }]}>
            <MaterialIcons name="cruelty-free" size={15} color={tf.frog} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <TextInput
              value={quickTodoDraft}
              onChangeText={(t) => onChangeQuickTodoDraft(t.slice(0, STANDALONE_TODO_TITLE_MAX))}
              placeholder="一句话记下杂事…"
              placeholderTextColor={tf.faint}
              returnKeyType="done"
              blurOnSubmit={false}
              multiline={false}
              {...(Platform.OS === 'android'
                ? ({ textAlignVertical: 'center', includeFontPadding: false } as const)
                : {})}
              onSubmitEditing={onSubmitQuickTodo}
              onFocus={onQuickTodoFocus}
              onBlur={onQuickTodoBlur}
              style={[styles.quickTodoInput, { color: colors.text, fontSize: 13, paddingVertical: 0 }]}
            />
            <Text style={{ fontSize: 9, color: tf.faint, marginTop: 1 }} numberOfLines={1}>
              回车保存 · 稍后再整理
            </Text>
          </View>
          <Pressable
            onPress={onSubmitQuickTodo}
            disabled={quickTodoSaving}
            accessibilityRole="button"
            accessibilityLabel="添加待办"
            style={({ pressed }) => [
              styles.quickTodoSendBtnCompact,
              {
                backgroundColor: tf.pond,
                opacity: quickTodoSaving ? 0.5 : pressed ? 0.88 : 1,
              },
            ]}>
            {quickTodoSaving ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <MaterialIcons name="add" size={16} color={tf.onPond} />
            )}
          </Pressable>
        </Animated.View>
      </View>

      <View style={styles.todoStatRow}>
        <View style={[styles.todoStatTag, { backgroundColor: tf.sage2 }]}>
          <Text style={[styles.todoStatTagText, { color: '#36594D' }]}>
            未完成 {standaloneTodoOpenCount}
          </Text>
        </View>
        <View style={[styles.todoStatTag, { backgroundColor: tf.amber2 }]}>
          <Text style={[styles.todoStatTagText, { color: tf.amberInk }]}>
            今天 {standaloneTodoTodayCount}
          </Text>
        </View>
        <View style={[styles.todoStatTag, { backgroundColor: isDark ? tf.paper3 : '#EAE6DC' }]}>
          <Text style={[styles.todoStatTagText, { color: '#777B75' }]}>
            搁置 {standaloneTodoShelvedCount}
          </Text>
        </View>
      </View>

      {standaloneTodosSortedLength > 0 ? (
        <TaskListFilterBar
          value={todoListFilter}
          onChange={onChangeTodoListFilter}
          tags={[]}
          resultCount={standaloneTodosShown.length}
        />
      ) : null}

      {standaloneTodosSortedLength === 0 ? (
        <TasksEmptyPlaceholder
          icon="task-alt"
          title="还没有待办"
          subtitle="杂事、灵感先记在这里，需要时再关联到项目。"
          color={primary}
          muted={outline}
          cardBg={emptyCardBg}
        />
      ) : standaloneTodosShown.length === 0 ? (
        <TasksEmptyPlaceholder
          icon="filter-list-off"
          title="没有匹配的待办"
          subtitle="试试换个日期或紧急程度，或清除筛选。"
          color={primary}
          muted={outline}
          cardBg={emptyCardBg}
        />
      ) : (
        <View style={styles.standaloneTodoListContent}>
          {standaloneTodosShown.map((t) => (
            <TasksStandaloneTodoRow
              key={t.id}
              task={t}
              tf={tf}
              isDark={isDark}
              colors={colors}
              taskUi={taskUi}
              primary={primary}
              secondary={secondary}
              outline={outline}
              error={error}
              todoListSurface={todoListSurface}
              logicalTodayYmd={logicalTodayYmd}
              drawerOpen={todoDrawerId === t.id}
              highlighted={highlightTodoId === t.id}
              upgrading={upgradingStandaloneTodoId === t.id}
              activating={activatingShelvedTodoId === t.id}
              shelving={shelvingTodoId === t.id}
              swipeBusy={swipeBusy}
              sourceBadges={sourceBadges}
              taskStatusTones={taskStatusTones}
              swipeableRef={(r) => {
                standaloneTodoSwipeableRefs.current[t.id] = r;
              }}
              formatTaskDueText={formatTaskDueText}
              formatFrogAssignDayLabel={formatFrogAssignDayLabel}
              formatFrogAssignedBadgeText={formatFrogAssignedBadgeText}
              getFrogAssignedHint={getFrogAssignedHint}
              onToggleDrawer={() => onToggleTodoDrawer(t.id)}
              onToggleDone={() => onToggleDone(t.id)}
              onOpenTask={() => onOpenTask(t.id)}
              onOpenQuickPriority={() => onOpenQuickPriority(t)}
              onLongPressSchedule={() => onLongPressSchedule(t)}
              onBumpCounter={(counterId, delta) => onBumpCounter(t, counterId, delta)}
              onConfirmActivate={() => onConfirmActivate(t.id, t.title)}
              onConfirmShelve={() => onConfirmShelve(t.id, t.title)}
              onConfirmCancel={() => onConfirmCancel(t.id, t.title)}
              onConfirmUncancel={() => onConfirmUncancel(t.id, t.title)}
              onConfirmDelete={() => onConfirmDelete(t.id, t.title)}
              onUpgrade={() => onUpgrade(t.id)}
            />
          ))}
        </View>
      )}

      <View style={[styles.paneFoot, { borderTopColor: isDark ? tf.line : 'rgba(232,224,210,0.6)' }]}>
        <Text style={[styles.paneFootLeft, { color: tf.faint }]} numberOfLines={1}>
          未完成 {standaloneTodoOpenCount} · 长按可入格
        </Text>
        <ScalePressable
          onPress={onPressOverview}
          accessibilityRole="button"
          accessibilityLabel="待办总览"
          style={({ pressed }) => [styles.paneFootGo, { opacity: pressed ? 0.75 : 1 }]}>
          <Text style={[styles.paneFootGoText, { color: '#6C8567' }]}>待办总览</Text>
          <MaterialIcons name="chevron-right" size={14} color="#6C8567" />
        </ScalePressable>
      </View>
    </FoldRiseIn>
  );
}

const styles = StyleSheet.create({
  secondaryPaneBody: { marginTop: 6, gap: 6 },
  habitHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  paneFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 6,
    paddingHorizontal: 3,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  paneFootLeft: { fontSize: 11, fontWeight: '500', flex: 1, minWidth: 0 },
  paneFootGo: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 0 },
  paneFootGoText: { fontSize: 11, fontWeight: '700' },
  quickTodoShell: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    borderRadius: Radius.composer,
    borderWidth: StyleSheet.hairlineWidth,
    paddingLeft: Spacing.xs,
    paddingRight: Spacing.xs,
    paddingVertical: 4,
    minHeight: Layout.minTouchTarget,
  },
  quickTodoInput: {
    flex: 1,
    ...Typography.title,
    fontWeight: '600',
    paddingVertical: 0,
    paddingHorizontal: 6,
    margin: 0,
    minHeight: Layout.minTouchTarget,
    lineHeight: Platform.OS === 'ios' ? 20 : undefined,
  },
  quickTodoFrogMark: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  quickTodoSendBtnCompact: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 2,
  },
  todoStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
    marginBottom: 4,
    paddingHorizontal: 2,
  },
  todoStatTag: {
    height: 18,
    paddingHorizontal: 7,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todoStatTagText: {
    fontSize: 10,
    fontWeight: '700',
  },
  standaloneTodoListContent: { paddingTop: 2, paddingBottom: 6, gap: 0 },
});
