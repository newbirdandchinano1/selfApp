/**
 * Hub：「本周推进」卡片（进度条 + 任务行 / 空态）。
 */
import { lifeRoadHubStyles as styles } from '@/components/life-road/life-road-hub.styles';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { AppIcon } from '@/components/ui/app-icon';
import { lifeRoadType, type LifeRoadPalette } from '@/constants/life-road-theme';
import type {
  RoadWeekTaskItem,
  RoadWeekTasksEmptyReason,
} from '@/lib/life-road/road-week-tasks';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

function isTaskDone(status: string): boolean {
  return status === 'done' || status === 'completed';
}

function emptyWeekCopy(reason: RoadWeekTasksEmptyReason): string {
  if (reason === 'no_month_goal') return '先创建本月目标，再关联项目任务';
  if (reason === 'no_projects') return '本月还没有项目，新建后可在此看到本周任务';
  return '本周暂无挂载 · 到月编辑页「周目标」引入项目或任务';
}

export type LifeRoadHubWeekPaneProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  weekRangeLabel: string;
  weekDoneCount: number;
  weekTotal: number;
  weekProgressPct: number;
  weekLoading: boolean;
  weekTasks: RoadWeekTaskItem[];
  weekEmptyReason: RoadWeekTasksEmptyReason;
  onPressViewAll: () => void;
  onPressTask: (item: RoadWeekTaskItem) => void;
};

const WEEK_PREVIEW_LIMIT = 5;

export function LifeRoadHubWeekPane({
  lr,
  motionOn,
  weekRangeLabel,
  weekDoneCount,
  weekTotal,
  weekProgressPct,
  weekLoading,
  weekTasks,
  weekEmptyReason,
  onPressViewAll,
  onPressTask,
}: LifeRoadHubWeekPaneProps) {
  const preview = weekTasks.slice(0, WEEK_PREVIEW_LIMIT);
  const hasMore = weekTasks.length > preview.length;

  return (
    <FoldRiseIn animate={motionOn} index={3} fromY={10}>
      <View style={[styles.weekCard, { borderColor: lr.line, backgroundColor: lr.card }]}>
        <View style={styles.weekHead}>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', flexShrink: 1, gap: 8 }}>
            <Text style={[lifeRoadType.kickerTiny, { color: lr.sage }]}>
              本周推进 · {weekRangeLabel || '本周'}
            </Text>
            {weekTotal > 0 ? (
              <Text style={{ fontSize: 11, color: lr.muted }}>
                {weekDoneCount}/{weekTotal}
              </Text>
            ) : null}
          </View>
          {weekTasks.length > 0 ? (
            <Pressable onPress={onPressViewAll} hitSlop={8}>
              <Text style={{ fontSize: 11, fontWeight: '500', color: lr.sage }}>
                {hasMore ? `查看全部 · ${weekTotal}` : '查看全部'}
              </Text>
            </Pressable>
          ) : null}
        </View>
        {weekTotal > 0 ? (
          <View style={[styles.progressTrack, { backgroundColor: lr.paper2 }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${weekProgressPct}%`,
                  backgroundColor: weekProgressPct >= 100 ? '#E0B35A' : '#5F8A6E',
                },
              ]}
            />
          </View>
        ) : null}
        {weekLoading ? (
          <ActivityIndicator color={lr.pine} style={{ marginVertical: 12 }} />
        ) : preview.length > 0 ? (
          <View>
            {preview.map((t, idx) => {
              const done = isTaskDone(t.status);
              return (
                <Pressable
                  key={t.taskId}
                  onPress={() => onPressTask(t)}
                  style={[
                    styles.taskRowEditorial,
                    idx < preview.length - 1
                      ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: lr.line }
                      : null,
                  ]}>
                  <View
                    style={[
                      styles.taskCheck,
                      done
                        ? { backgroundColor: '#5F8A6E', borderColor: '#5F8A6E' }
                        : { borderColor: lr.sage, backgroundColor: 'transparent' },
                    ]}>
                    {done ? <AppIcon name="check" size={10} color="#FAF8F0" /> : null}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text
                      style={{
                        fontSize: 13,
                        fontWeight: '500',
                        color: lr.ink,
                        textDecorationLine: done ? 'line-through' : 'none',
                        opacity: done ? 0.45 : 1,
                      }}
                      numberOfLines={2}>
                      {t.title}
                    </Text>
                    <Text style={{ marginTop: 2, fontSize: 11, color: lr.muted }} numberOfLines={1}>
                      {t.projectName}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <Text
            style={[
              styles.emptyHint,
              { color: lr.muted, textAlign: 'center', paddingVertical: 18 },
            ]}>
            {emptyWeekCopy(weekEmptyReason)}
          </Text>
        )}
      </View>
    </FoldRiseIn>
  );
}
