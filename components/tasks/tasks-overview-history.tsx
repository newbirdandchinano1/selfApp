/**
 * tasks-overview · 执行历史窗格（1.G.5.tasks-overview.1）：热力图/统计卡/按日执行记录的列表展示，纯展示。
 */
import type { TasksOverviewInsightCounts, TasksOverviewStatKey } from '@/lib/tasks/tasks-overview-api';
import type { TaskExecutionEventWithTitle } from '@/lib/repositories/tasks/task-execution-events';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import { formatYmdCN } from '@/lib/date';
import { getTaskRepeatDisplayText } from '@/hooks/bridges/task-repeat-rollover';
import {
  tasksOverviewStyles as styles,
  type TasksOverviewPalette,
} from '@/components/tasks/tasks-overview-styles';
import { TasksOverviewStatCardDef } from '@/components/tasks/tasks-overview-stat-cards';
import { MaterialIcons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import React from 'react';

function formatDateTimeCN(value: string | null) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  const y = date.getFullYear();
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${y}年${m}月${d}日 · ${hh}:${mm}`;
}

function actionLabel(action: string) {
  if (action === 'completed') return '标记完成';
  if (action === 'reopened') return '恢复为待办';
  return action;
}

function formatTaskStatus(status: string) {
  if (status === 'doing') return '进行中';
  if (status === 'done') return '已完成';
  if (status === 'blocked') return '受阻';
  if (status === 'cancelled') return '已取消';
  if (status === 'shelved') return '暂时搁置';
  return '待办';
}

function OverviewEventHistoryRow({
  event,
  border,
  textColor,
  outline,
  secondary,
  primary,
  isLast,
  openingTaskId,
  onOpenTask,
}: {
  event: TaskExecutionEventWithTitle;
  border: string;
  textColor: string;
  outline: string;
  secondary: string;
  primary: string;
  isLast: boolean;
  openingTaskId: string | null;
  onOpenTask: (taskId: string) => void;
}) {
  const taskId = event.task_id?.trim() ?? '';
  const canOpen = Boolean(taskId);
  const opening = openingTaskId === taskId;

  return (
    <Pressable
      disabled={!canOpen || opening}
      onPress={() => {
        if (taskId) onOpenTask(taskId);
      }}
      accessibilityRole="button"
      accessibilityState={{ disabled: !canOpen }}
      accessibilityLabel={`${event.task_title?.trim() || '待办'}，${actionLabel(event.action)}`}
      style={({ pressed }) => [
        styles.histRow,
        { borderBottomColor: border, opacity: !canOpen ? 1 : pressed || opening ? 0.86 : 1 },
        isLast ? { borderBottomWidth: 0 } : null,
      ]}>
      <View style={[styles.histDot, { backgroundColor: event.action === 'completed' ? secondary : primary }]} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[styles.histTitle, { color: textColor }]} numberOfLines={2}>
          {event.task_title?.trim() || '（待办已删除或不可用）'}
        </Text>
        <Text style={[styles.histMeta, { color: outline }]}>
          {actionLabel(event.action)} · {formatDateTimeCN(event.created_at)}
        </Text>
      </View>
      {opening ? (
        <ActivityIndicator size="small" color={primary} style={{ marginTop: 2 }} />
      ) : canOpen ? (
        <MaterialIcons name="chevron-right" size={20} color={outline} />
      ) : null}
    </Pressable>
  );
}

export type TasksOverviewHistoryPaneProps = {
  palette: TasksOverviewPalette;
  counts: TasksOverviewInsightCounts | null;
  selectedStatKey: TasksOverviewStatKey | null;
  selectedStatCard: TasksOverviewStatCardDef | null;
  statLoading: boolean;
  statTasks: TaskRow[];
  statTasksTotal: number;
  statTasksHasMore: boolean;
  statLoadingMore: boolean;
  statEvents: TaskExecutionEventWithTitle[];
  statEventsTotal: number;
  statEventsHasMore: boolean;
  selectedHeatYmd: string | null;
  selectedHeatCount: number;
  selectedHeatInRange: boolean;
  dayEvents: TaskExecutionEventWithTitle[];
  dayEventsLoading: boolean;
  events: TaskExecutionEventWithTitle[];
  eventsTotal: number;
  eventsHasMore: boolean;
  eventsLoading: boolean;
  eventsLoadingMore: boolean;
  openingTaskId: string | null;
  onOpenTask: (taskId: string) => void;
  showClearSelection: boolean;
  onClearSelection: () => void;
};

export function TasksOverviewHistoryPane({
  palette,
  counts,
  selectedStatKey,
  selectedStatCard,
  statLoading,
  statTasks,
  statTasksTotal,
  statTasksHasMore,
  statLoadingMore,
  statEvents,
  statEventsTotal,
  statEventsHasMore,
  selectedHeatYmd,
  selectedHeatCount,
  selectedHeatInRange,
  dayEvents,
  dayEventsLoading,
  events,
  eventsTotal,
  eventsHasMore,
  eventsLoading,
  eventsLoadingMore,
  openingTaskId,
  onOpenTask,
  showClearSelection,
  onClearSelection,
}: TasksOverviewHistoryPaneProps) {
  const { border, outline, secondary, primary, text, textSecondary } = palette;

  return (
    <View style={[styles.card, { backgroundColor: palette.surface, borderColor: border }]}>
      <View style={styles.historyHeaderRow}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.sectionLabel, { color: outline }]}>执行历史</Text>
          {selectedStatCard ? (
            <Text style={[styles.subHint, { color: outline, marginTop: 6 }]}>
              {selectedStatCard.label}
              {selectedStatCard.listMode === 'events' && !statLoading
                ? ` · 已加载 ${statEvents.length} / ${statEventsTotal || counts?.[selectedStatCard.countKey] || 0} 条`
                : selectedStatCard.listMode === 'tasks' && !statLoading
                  ? ` · 已加载 ${statTasks.length} / ${statTasksTotal || counts?.[selectedStatCard.countKey] || 0} 条`
                  : ` · 共 ${counts?.[selectedStatCard.countKey] ?? 0} 条`}
            </Text>
          ) : selectedHeatYmd ? (
            <Text style={[styles.subHint, { color: outline, marginTop: 6 }]}>
              {formatYmdCN(selectedHeatYmd)}
              {selectedHeatInRange ? ` · 当日标记完成 ${selectedHeatCount} 次` : ' · 该日不在热力图统计范围内'}
            </Text>
          ) : (
            <Text style={[styles.subHint, { color: outline, marginTop: 6 }]}>
              {eventsLoading
                ? '加载中…'
                : eventsTotal > 0
                  ? `已加载 ${events.length} / ${eventsTotal} 条（全待办合并，下滑加载更多）`
                  : '暂无记录'}
            </Text>
          )}
        </View>
        {showClearSelection ? (
          <Pressable
            onPress={onClearSelection}
            style={({ pressed }) => [
              styles.clearSelectionBtn,
              { borderColor: `${primary}55`, opacity: pressed ? 0.75 : 1 },
            ]}>
            <MaterialIcons name="close" size={16} color={primary} />
            <Text style={[styles.clearSelectionText, { color: primary }]}>取消选中</Text>
          </Pressable>
        ) : null}
      </View>

      {selectedStatKey ? (
        statLoading ? (
          <View style={styles.dayHistLoading}>
            <ActivityIndicator color={primary} />
            <Text style={[styles.dayHistLoadingText, { color: outline }]}>加载明细…</Text>
          </View>
        ) : selectedStatCard?.listMode === 'tasks' ? (
          statTasks.length === 0 ? (
            <Text style={[styles.emptyHist, { color: textSecondary }]}>暂无符合条件的待办。</Text>
          ) : (
            <>
              {statTasks.map((t, idx) => {
                const opening = openingTaskId === t.id;
                const repeatText =
                  selectedStatKey === 'recurring' ? getTaskRepeatDisplayText(t.extra_data) : '';
                return (
                  <Pressable
                    key={t.id}
                    disabled={opening}
                    onPress={() => void onOpenTask(t.id)}
                    style={({ pressed }) => [
                      styles.histRow,
                      { borderBottomColor: border, opacity: pressed || opening ? 0.86 : 1 },
                      idx === statTasks.length - 1 && !statTasksHasMore && !statLoadingMore ? { borderBottomWidth: 0 } : null,
                    ]}>
                    <View style={[styles.histDot, { backgroundColor: t.status === 'done' || t.status === 'cancelled' ? secondary : primary }]} />
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[styles.histTitle, { color: text }]} numberOfLines={2}>
                        {t.title?.trim() || '（无标题）'}
                      </Text>
                      <Text style={[styles.histMeta, { color: outline }]}>
                        {repeatText ? `${repeatText} · ` : ''}
                        {formatTaskStatus(t.status)}
                        {t.due_date?.trim() ? ` · 截止 ${t.due_date.slice(0, 10)}` : ''}
                        {t.updated_at ? ` · 更新 ${formatDateTimeCN(t.updated_at)}` : ''}
                      </Text>
                    </View>
                    {opening ? (
                      <ActivityIndicator size="small" color={primary} style={{ marginTop: 2 }} />
                    ) : (
                      <MaterialIcons name="chevron-right" size={20} color={outline} />
                    )}
                  </Pressable>
                );
              })}
              {statTasksHasMore || statLoadingMore ? (
                <View style={styles.dayHistLoading}>
                  {statLoadingMore ? <ActivityIndicator color={primary} /> : null}
                  <Text style={[styles.dayHistLoadingText, { color: outline }]}>
                    {statLoadingMore
                      ? '加载更多…'
                      : `已加载 ${statTasks.length} / ${statTasksTotal} 条，继续下滑加载更多`}
                  </Text>
                </View>
              ) : null}
            </>
          )
        ) : statEvents.length === 0 ? (
          <Text style={[styles.emptyHist, { color: textSecondary }]}>暂无执行记录。</Text>
        ) : (
          <>
            {statEvents.map((e, idx) => (
              <OverviewEventHistoryRow
                key={e.id}
                event={e}
                border={border}
                textColor={text}
                outline={outline}
                secondary={secondary}
                primary={primary}
                isLast={idx === statEvents.length - 1 && !statEventsHasMore && !statLoadingMore}
                openingTaskId={openingTaskId}
                onOpenTask={(taskId) => void onOpenTask(taskId)}
              />
            ))}
            {statEventsHasMore || statLoadingMore ? (
              <View style={styles.dayHistLoading}>
                {statLoadingMore ? <ActivityIndicator color={primary} /> : null}
                <Text style={[styles.dayHistLoadingText, { color: outline }]}>
                  {statLoadingMore
                    ? '加载更多…'
                    : `已加载 ${statEvents.length} / ${statEventsTotal} 条，继续下滑加载更多`}
                </Text>
              </View>
            ) : null}
          </>
        )
      ) : selectedHeatYmd ? (
        dayEventsLoading ? (
          <View style={styles.dayHistLoading}>
            <ActivityIndicator color={primary} />
            <Text style={[styles.dayHistLoadingText, { color: outline }]}>加载该日记录…</Text>
          </View>
        ) : dayEvents.length === 0 ? (
          <Text style={[styles.emptyHist, { color: textSecondary }]}>该日暂无执行记录。</Text>
        ) : (
          dayEvents.map((e, idx) => (
            <OverviewEventHistoryRow
              key={e.id}
              event={e}
              border={border}
              textColor={text}
              outline={outline}
              secondary={secondary}
              primary={primary}
              isLast={idx === dayEvents.length - 1}
              openingTaskId={openingTaskId}
              onOpenTask={(taskId) => void onOpenTask(taskId)}
            />
          ))
        )
      ) : eventsLoading ? (
        <View style={styles.dayHistLoading}>
          <ActivityIndicator color={primary} />
          <Text style={[styles.dayHistLoadingText, { color: outline }]}>加载执行历史…</Text>
        </View>
      ) : events.length === 0 ? (
        <Text style={[styles.emptyHist, { color: textSecondary }]}>暂无记录。请在任务清单中勾选完成或恢复待办。</Text>
      ) : (
        <>
          {events.map((e, idx) => (
            <OverviewEventHistoryRow
              key={e.id}
              event={e}
              border={border}
              textColor={text}
              outline={outline}
              secondary={secondary}
              primary={primary}
              isLast={idx === events.length - 1 && !eventsHasMore && !eventsLoadingMore}
              openingTaskId={openingTaskId}
              onOpenTask={(taskId) => void onOpenTask(taskId)}
            />
          ))}
          {eventsHasMore || eventsLoadingMore ? (
            <View style={styles.dayHistLoading}>
              {eventsLoadingMore ? <ActivityIndicator color={primary} /> : null}
              <Text style={[styles.dayHistLoadingText, { color: outline }]}>
                {eventsLoadingMore ? '加载更多…' : '继续下滑加载更多'}
              </Text>
            </View>
          ) : null}
        </>
      )}
    </View>
  );
}
