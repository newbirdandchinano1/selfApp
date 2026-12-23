/**
 * 周复盘道路详情「本周推进」完整项目树（只读）。
 * 从我的道路卡 / Hub 同结构复制：达标 → 周目标 → 项目 → 任务。
 */
import { AppIcon } from '@/components/ui/app-icon';
import { lifeRoadType, type LifeRoadPalette } from '@/constants/life-road-theme';
import type {
  RoadWeekTaskTreeAcceptance,
  RoadWeekTasksEmptyReason,
} from '@/lib/life-road/road-week-tasks';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

export type ReviewLifeRoadWeekTreeProps = {
  lr: LifeRoadPalette;
  weekRangeLabel: string | null;
  weekDone: number;
  weekTotal: number;
  weekTree: RoadWeekTaskTreeAcceptance[];
  weekEmptyReason: RoadWeekTasksEmptyReason;
};

function isTaskDone(status: string): boolean {
  return status === 'done' || status === 'completed';
}

function emptyWeekCopy(reason: RoadWeekTasksEmptyReason): string {
  if (reason === 'no_month_goal') return '先创建本月目标，再关联项目任务';
  if (reason === 'no_projects') return '本月还没有项目 · 可先指派自月达标';
  return '本周暂无挂载 · 可指派自月达标，或到月编辑页引入';
}

function KindBadge({
  label,
  tone,
  lr,
}: {
  label: string;
  tone: 'project' | 'task';
  lr: LifeRoadPalette;
}) {
  const bg = tone === 'project' ? lr.sage2 : lr.clay2;
  const fg = tone === 'project' ? lr.pine2 : lr.clay;
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function ReviewLifeRoadWeekTree({
  lr,
  weekRangeLabel,
  weekDone,
  weekTotal,
  weekTree,
  weekEmptyReason,
}: ReviewLifeRoadWeekTreeProps) {
  const muted = lr.muted;
  const muted2 = lr.muted2;
  const ink = lr.ink;
  const pine = lr.pine;
  const kicker = lr.sage;
  const trackBg = lr.paper2;
  const line = lr.line;

  const range = weekRangeLabel?.trim() || '本周';
  const title = `本周推进 · ${range}`;
  const weekProgressPct = weekTotal ? Math.round((weekDone / weekTotal) * 100) : 0;
  const hasContent = weekTree.length > 0;

  return (
    <View style={styles.wrap} pointerEvents="none">
      <View style={styles.head}>
        <View style={styles.headLeft}>
          <Text style={[lifeRoadType.kickerTiny, { color: kicker }]}>{title}</Text>
          {weekTotal > 0 ? (
            <Text style={{ fontSize: 11, color: muted }}>
              {weekDone}/{weekTotal}
            </Text>
          ) : null}
        </View>
      </View>

      {weekTotal > 0 ? (
        <View style={[styles.progressTrack, { backgroundColor: trackBg }]}>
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

      {hasContent ? (
        <View style={{ gap: 10, paddingBottom: 2 }}>
          {weekTree.map((acc) => (
            <View key={acc.acceptanceKey} style={{ gap: 6 }}>
              <Text style={{ fontSize: 11, fontWeight: '700', color: muted2 }} numberOfLines={2}>
                {acc.acceptanceText ? `达标 · ${acc.acceptanceText}` : '未绑定月达标'}
              </Text>
              {acc.goals.map((goal) => {
                const goalKey = goal.weekGoalId ?? goal.weekGoalName ?? '__none__';
                return (
                  <View key={`${acc.acceptanceKey}:${goalKey}`} style={{ gap: 4, paddingLeft: 8 }}>
                    <Text
                      style={{ fontSize: 12, fontWeight: '600', color: pine }}
                      numberOfLines={2}>
                      {goal.weekGoalName ? `周目标 · ${goal.weekGoalName}` : '未挂到周目标'}
                    </Text>
                    {goal.projects.length === 0 ? (
                      <Text
                        style={{
                          fontSize: 11,
                          color: muted2,
                          paddingLeft: 8,
                          marginTop: 2,
                        }}>
                        尚未挂载项目
                      </Text>
                    ) : (
                      goal.projects.map((project) => {
                        const doneProject = isTaskDone(project.status);
                        return (
                          <View
                            key={`${acc.acceptanceKey}:${goalKey}:${project.projectId}`}
                            style={{ gap: 0, paddingLeft: 8 }}>
                            {project.tasks.length > 0 ? (
                              <>
                                <View style={styles.projectHead}>
                                  <KindBadge label="项目" tone="project" lr={lr} />
                                  <Text
                                    style={{
                                      flex: 1,
                                      fontSize: 11,
                                      fontWeight: '600',
                                      color: muted,
                                    }}
                                    numberOfLines={1}>
                                    {project.projectName}
                                  </Text>
                                </View>
                                {project.tasks.map((t, idx) => {
                                  const done = isTaskDone(t.status);
                                  return (
                                    <View
                                      key={t.taskId}
                                      style={[
                                        styles.taskRow,
                                        idx < project.tasks.length - 1
                                          ? {
                                              borderBottomWidth: StyleSheet.hairlineWidth,
                                              borderBottomColor: line,
                                            }
                                          : null,
                                      ]}>
                                      <View
                                        style={[
                                          styles.taskCheck,
                                          done
                                            ? {
                                                backgroundColor: '#5F8A6E',
                                                borderColor: '#5F8A6E',
                                              }
                                            : {
                                                borderColor: lr.sage,
                                                backgroundColor: 'transparent',
                                              },
                                        ]}>
                                        {done ? (
                                          <AppIcon name="check" size={10} color="#FAF8F0" />
                                        ) : null}
                                      </View>
                                      <KindBadge label="任务" tone="task" lr={lr} />
                                      <Text
                                        style={{
                                          flex: 1,
                                          fontSize: 13,
                                          fontWeight: '500',
                                          color: ink,
                                          textDecorationLine: done ? 'line-through' : 'none',
                                          opacity: done ? 0.45 : 1,
                                        }}
                                        numberOfLines={2}>
                                        {t.title}
                                      </Text>
                                    </View>
                                  );
                                })}
                              </>
                            ) : (
                              <View style={styles.taskRow}>
                                <View
                                  style={[
                                    styles.taskCheck,
                                    doneProject
                                      ? {
                                          backgroundColor: '#5F8A6E',
                                          borderColor: '#5F8A6E',
                                        }
                                      : {
                                          borderColor: lr.sage,
                                          backgroundColor: 'transparent',
                                        },
                                  ]}>
                                  {doneProject ? (
                                    <AppIcon name="check" size={10} color="#FAF8F0" />
                                  ) : null}
                                </View>
                                <KindBadge label="项目" tone="project" lr={lr} />
                                <Text
                                  style={{
                                    flex: 1,
                                    fontSize: 13,
                                    fontWeight: '500',
                                    color: ink,
                                    textDecorationLine: doneProject ? 'line-through' : 'none',
                                    opacity: doneProject ? 0.45 : 1,
                                  }}
                                  numberOfLines={2}>
                                  {project.projectName}
                                </Text>
                              </View>
                            )}
                          </View>
                        );
                      })
                    )}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      ) : (
        <View style={{ paddingVertical: 10 }}>
          <Text style={{ fontSize: 13, lineHeight: 20, color: muted, textAlign: 'center' }}>
            {emptyWeekCopy(weekEmptyReason)}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 0,
    zIndex: 2,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 8,
  },
  headLeft: {
    flexDirection: 'row',
    alignItems: 'baseline',
    flexShrink: 1,
    gap: 8,
  },
  progressTrack: {
    height: 2,
    borderRadius: 999,
    overflow: 'hidden',
    marginBottom: 10,
  },
  progressFill: {
    height: '100%',
    borderRadius: 999,
  },
  projectHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
    marginBottom: 2,
  },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingLeft: 4,
  },
  taskCheck: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badge: {
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
    flexShrink: 0,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
  },
});
