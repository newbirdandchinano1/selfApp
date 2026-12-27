/**
 * Hub：「本周推进」卡片（进度条 + 任务行 / 空态）。
 * 三页横滑：上周 / 本周 / 下周；进入页默认停在本周。
 */
import { lifeRoadHubStyles as styles } from '@/components/life-road/life-road-hub.styles';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { AppIcon } from '@/components/ui/app-icon';
import { lifeRoadType, type LifeRoadPalette } from '@/constants/life-road-theme';
import {
  groupRoadWeekTasksAsTree,
  type LifeRoadHubWeekCard,
} from '@/hooks/life-road/life-road-road-aggregation';
import type {
  RoadWeekTaskItem,
  RoadWeekTasksEmptyReason,
} from '@/lib/life-road/road-week-tasks';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from 'react-native';

function isTaskDone(status: string): boolean {
  return status === 'done' || status === 'completed';
}

function emptyWeekCopy(reason: RoadWeekTasksEmptyReason, isThisWeek: boolean): string {
  if (reason === 'no_month_goal') return '先创建本月目标，再关联项目任务';
  if (reason === 'no_projects') {
    return isThisWeek
      ? '本月还没有项目 · 可先指派自月达标'
      : '该月还没有项目 · 可先指派自月达标';
  }
  return isThisWeek
    ? '本周暂无挂载 · 可指派自月达标，或点周目标旁「引入」'
    : '该周暂无挂载 · 可指派自月达标，或点周目标旁「引入」';
}

function weekTitle(card: LifeRoadHubWeekCard): string {
  const range = card.weekRangeLabel || (card.isThisWeek ? '本周' : '该周');
  return `${card.isThisWeek ? '本周推进' : '周推进'} · ${range}`;
}

const WEEK_PREVIEW_LIMIT = 5;

/** 与编辑页 MonthWeekMountedItems KindBadge 同口径 */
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
    <View style={[kindBadgeStyles.badge, { backgroundColor: bg }]}>
      <Text style={[kindBadgeStyles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

function WeekTaskLeaf({
  lr,
  item,
  kind,
  showDivider,
  onPress,
}: {
  lr: LifeRoadPalette;
  item: RoadWeekTaskItem;
  kind: 'project' | 'task';
  showDivider: boolean;
  onPress: () => void;
}) {
  const done = isTaskDone(item.status);
  const isProject = kind === 'project';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={
        isProject
          ? `${done ? '已完成' : '未完成'}项目 ${item.title}，打开项目`
          : `${done ? '已完成' : '未完成'}任务 ${item.title}`
      }
      accessibilityHint={
        isProject ? '状态只读，与任务页项目对齐；点此打开项目' : undefined
      }
      style={[
        styles.taskRowEditorial,
        { paddingLeft: 8 },
        showDivider
          ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: lr.line }
          : null,
      ]}>
      {/* 项目行勾选框只读展示；任务行进入编辑页，均不在道路页改状态 */}
      <View
        pointerEvents="none"
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
        style={[
          styles.taskCheck,
          done
            ? { backgroundColor: '#5F8A6E', borderColor: '#5F8A6E' }
            : { borderColor: lr.sage, backgroundColor: 'transparent' },
        ]}>
        {done ? <AppIcon name="check" size={10} color="#FAF8F0" /> : null}
      </View>
      <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <KindBadge
          label={isProject ? '项目' : '任务'}
          tone={kind}
          lr={lr}
        />
        <Text
          style={{
            flex: 1,
            fontSize: 13,
            fontWeight: '500',
            color: lr.ink,
            textDecorationLine: done ? 'line-through' : 'none',
            opacity: done ? 0.45 : 1,
          }}
          numberOfLines={2}>
          {item.title}
        </Text>
      </View>
    </Pressable>
  );
}

function WeekCardBody({
  lr,
  card,
  weekLoading,
  onPressViewAll,
  onPressTask,
  onPressMountedProject,
  onAssignFromMonth,
  onEditWeekGoal,
  onCreateProjectForWeekGoal,
  onImportProjectForWeekGoal,
}: {
  lr: LifeRoadPalette;
  card: LifeRoadHubWeekCard;
  weekLoading: boolean;
  onPressViewAll: () => void;
  onPressTask: (item: RoadWeekTaskItem) => void;
  /** 无任务的整挂项目：只读对齐任务页项目状态，点击进项目页，不在道路页勾选改状态 */
  onPressMountedProject: (projectId: string) => void;
  onAssignFromMonth: () => void;
  onEditWeekGoal: (input: { weekKey: string; weekGoalId: string }) => void;
  onCreateProjectForWeekGoal: (input: {
    weekKey: string;
    weekGoalId: string;
    weekGoalName: string;
  }) => void;
  onImportProjectForWeekGoal: (input: {
    weekKey: string;
    weekGoalId: string;
    weekGoalName: string;
    weekLabel: string;
  }) => void;
}) {
  const weekTasks = card.weekTasks;
  const mountedProjects = card.mountedProjects ?? [];
  const weekGoalShells = card.weekGoalShells ?? [];
  const taskProjectIds = new Set(weekTasks.map((t) => t.projectId));
  const emptyShells = mountedProjects.filter((p) => !taskProjectIds.has(p.projectId));
  const weekDoneCount =
    weekTasks.filter((t) => isTaskDone(t.status)).length +
    emptyShells.filter((p) => isTaskDone(p.status)).length;
  const weekTotal = weekTasks.length + emptyShells.length;
  const weekProgressPct = weekTotal ? Math.round((weekDoneCount / weekTotal) * 100) : 0;
  const preview = weekTasks.slice(0, WEEK_PREVIEW_LIMIT);
  const hasMore = weekTasks.length > preview.length;
  const tree = groupRoadWeekTasksAsTree(preview, mountedProjects, weekGoalShells);
  const hasContent = tree.length > 0;
  const canAssign =
    Boolean(card.weekKey?.trim()) && card.weekEmptyReason !== 'no_month_goal';

  return (
    <View style={[styles.weekCard, { borderColor: lr.line, backgroundColor: lr.card, marginTop: 0 }]}>
      <View style={styles.weekHead}>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', flexShrink: 1, gap: 8 }}>
          <Text style={[lifeRoadType.kickerTiny, { color: lr.sage }]}>{weekTitle(card)}</Text>
          {weekTotal > 0 ? (
            <Text style={{ fontSize: 11, color: lr.muted }}>
              {weekDoneCount}/{weekTotal}
            </Text>
          ) : null}
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 0 }}>
          {canAssign ? (
            <Pressable
              onPress={onAssignFromMonth}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="指派自月达标">
              <Text style={{ fontSize: 11, fontWeight: '500', color: lr.sage }}>+ 指派</Text>
            </Pressable>
          ) : null}
          {hasContent ? (
            <Pressable onPress={onPressViewAll} hitSlop={8}>
              <Text style={{ fontSize: 11, fontWeight: '500', color: lr.sage }}>
                {hasMore ? `查看全部 · ${weekTasks.length}` : '查看全部'}
              </Text>
            </Pressable>
          ) : null}
        </View>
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
      ) : hasContent ? (
        <View style={{ gap: 10, paddingBottom: 6 }}>
          {tree.map((acc) => (
            <View key={acc.acceptanceKey} style={{ gap: 6 }}>
              <Text
                style={{ fontSize: 11, fontWeight: '700', color: lr.muted2 }}
                numberOfLines={2}>
                {acc.acceptanceText ? `月达标 · ${acc.acceptanceText}` : '未绑定月达标'}
              </Text>
              {acc.goals.map((goal) => {
                const goalKey = goal.weekGoalId ?? goal.weekGoalName ?? '__none__';
                return (
                  <View key={`${acc.acceptanceKey}:${goalKey}`} style={{ gap: 4, paddingLeft: 10 }}>
                    <View
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        gap: 8,
                      }}>
                      {goal.weekGoalId?.trim() && card.weekKey?.trim() ? (
                        <Pressable
                          onPress={() =>
                            onEditWeekGoal({
                              weekKey: card.weekKey!,
                              weekGoalId: goal.weekGoalId!,
                            })
                          }
                          style={{ flex: 1, minWidth: 0 }}
                          accessibilityRole="button"
                          accessibilityLabel="编辑周目标"
                          accessibilityHint="改名或重新指派月达标">
                          <Text
                            style={{ fontSize: 12, fontWeight: '600', color: lr.pine }}
                            numberOfLines={2}>
                            {goal.weekGoalName
                              ? `周目标 · ${goal.weekGoalName}`
                              : '未命名周目标'}
                          </Text>
                        </Pressable>
                      ) : (
                        <Text
                          style={{ flex: 1, fontSize: 12, fontWeight: '600', color: lr.pine }}
                          numberOfLines={2}>
                          {goal.weekGoalName ? `周目标 · ${goal.weekGoalName}` : '未挂到周目标'}
                        </Text>
                      )}
                      {goal.weekGoalId?.trim() && card.weekKey?.trim() ? (
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                          <Pressable
                            onPress={() =>
                              onCreateProjectForWeekGoal({
                                weekKey: card.weekKey!,
                                weekGoalId: goal.weekGoalId!,
                                weekGoalName: goal.weekGoalName?.trim() || '',
                              })
                            }
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel="新建项目">
                            <Text style={{ fontSize: 11, fontWeight: '600', color: lr.sage }}>
                              新建
                            </Text>
                          </Pressable>
                          <Pressable
                            onPress={() =>
                              onImportProjectForWeekGoal({
                                weekKey: card.weekKey!,
                                weekGoalId: goal.weekGoalId!,
                                weekGoalName: goal.weekGoalName?.trim() || '',
                                weekLabel: card.weekRangeLabel || '本周',
                              })
                            }
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel="引入项目">
                            <Text style={{ fontSize: 11, fontWeight: '600', color: lr.sage }}>
                              引入
                            </Text>
                          </Pressable>
                        </View>
                      ) : null}
                    </View>
                    {goal.projects.length === 0 ? (
                      <Text
                        style={{
                          fontSize: 11,
                          color: lr.muted2,
                          paddingLeft: 10,
                          marginTop: 2,
                        }}>
                        尚未挂载项目
                      </Text>
                    ) : (
                      goal.projects.map((project) => (
                        <View
                          key={`${acc.acceptanceKey}:${goalKey}:${project.projectId}`}
                          style={{ gap: 0, paddingLeft: 10 }}>
                          {project.tasks.length > 0 ? (
                            <>
                              <View
                                style={{
                                  flexDirection: 'row',
                                  alignItems: 'center',
                                  gap: 6,
                                  marginTop: 2,
                                  marginBottom: 2,
                                }}>
                                <KindBadge label="项目" tone="project" lr={lr} />
                                <Text
                                  style={{
                                    flex: 1,
                                    fontSize: 11,
                                    fontWeight: '600',
                                    color: lr.muted,
                                  }}
                                  numberOfLines={1}>
                                  {project.projectName}
                                </Text>
                              </View>
                              {project.tasks.map((t, idx) => (
                                <WeekTaskLeaf
                                  key={t.taskId}
                                  lr={lr}
                                  item={t}
                                  kind="task"
                                  showDivider={idx < project.tasks.length - 1}
                                  onPress={() => onPressTask(t)}
                                />
                              ))}
                            </>
                          ) : (
                            <WeekTaskLeaf
                              lr={lr}
                              item={{
                                taskId: project.projectId,
                                title: project.projectName,
                                status: project.status || 'todo',
                                projectId: project.projectId,
                                projectName: project.projectName,
                                weekGoalId: goal.weekGoalId,
                                weekGoalName: goal.weekGoalName,
                                acceptanceText: acc.acceptanceText,
                              }}
                              kind="project"
                              showDivider={false}
                              onPress={() => onPressMountedProject(project.projectId)}
                            />
                          )}
                        </View>
                      ))
                    )}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      ) : (
        <View style={{ paddingVertical: 14, alignItems: 'center', gap: 10 }}>
          <Text style={[styles.emptyHint, { color: lr.muted, textAlign: 'center' }]}>
            {emptyWeekCopy(card.weekEmptyReason, card.isThisWeek)}
          </Text>
          {canAssign ? (
            <Pressable
              onPress={onAssignFromMonth}
              style={[styles.pineCta, { backgroundColor: lr.ink }]}
              accessibilityRole="button"
              accessibilityLabel="指派自月达标">
              <Text style={{ fontSize: 12, fontWeight: '600', color: lr.onRoad }}>
                + 指派自月达标
              </Text>
            </Pressable>
          ) : null}
        </View>
      )}
    </View>
  );
}

export type LifeRoadHubWeekPaneProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  weekLoading: boolean;
  weekPagerPages: LifeRoadHubWeekCard[];
  weekCenterKey: string;
  onCommitWeekCenter: (weekKey: string) => void;
  onPressViewAll: (card: LifeRoadHubWeekCard) => void;
  onPressTask: (item: RoadWeekTaskItem) => void;
  onPressMountedProject: (projectId: string) => void;
  onAssignFromMonth: (card: LifeRoadHubWeekCard) => void;
  onEditWeekGoal: (input: { weekKey: string; weekGoalId: string }) => void;
  onCreateProjectForWeekGoal: (input: {
    weekKey: string;
    weekGoalId: string;
    weekGoalName: string;
  }) => void;
  onImportProjectForWeekGoal: (input: {
    weekKey: string;
    weekGoalId: string;
    weekGoalName: string;
    weekLabel: string;
  }) => void;
};

export function LifeRoadHubWeekPane({
  lr,
  motionOn,
  weekLoading,
  weekPagerPages,
  weekCenterKey,
  onCommitWeekCenter,
  onPressViewAll,
  onPressTask,
  onPressMountedProject,
  onAssignFromMonth,
  onEditWeekGoal,
  onCreateProjectForWeekGoal,
  onImportProjectForWeekGoal,
}: LifeRoadHubWeekPaneProps) {
  const pages =
    weekPagerPages.length >= 3
      ? weekPagerPages.slice(0, 3)
      : weekPagerPages.length > 0
        ? weekPagerPages
        : null;

  const [pagerWidth, setPagerWidth] = React.useState(0);
  const pagerRef = React.useRef<React.ElementRef<typeof ScrollView> | null>(null);
  const centerKeyRef = React.useRef(weekCenterKey);
  centerKeyRef.current = weekCenterKey;
  const pagesRef = React.useRef(pages);
  pagesRef.current = pages;
  const onCommitRef = React.useRef(onCommitWeekCenter);
  onCommitRef.current = onCommitWeekCenter;

  const snapToMiddle = React.useCallback(
    (animated = false) => {
      if (pagerWidth <= 0) return;
      pagerRef.current?.scrollTo({ x: pagerWidth, animated });
    },
    [pagerWidth],
  );

  React.useEffect(() => {
    snapToMiddle(false);
  }, [weekCenterKey, snapToMiddle]);

  const onPagerLayout = React.useCallback((e: LayoutChangeEvent) => {
    const w = Math.round(e.nativeEvent.layout.width);
    if (w <= 0) return;
    setPagerWidth((prev) => (Math.abs(prev - w) < 0.5 ? prev : w));
  }, []);

  const onPagerEnd = React.useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      if (pagerWidth <= 0) return;
      const x = e.nativeEvent.contentOffset.x;
      const list = pagesRef.current;
      if (!list || list.length < 3) {
        snapToMiddle(true);
        return;
      }
      if (x < pagerWidth * 0.5) {
        const prevKey = list[0]?.weekKey?.trim() || '';
        if (prevKey && prevKey !== centerKeyRef.current) {
          onCommitRef.current(prevKey);
          return;
        }
        snapToMiddle(true);
        return;
      }
      if (x > pagerWidth * 1.5) {
        const nextKey = list[2]?.weekKey?.trim() || '';
        if (nextKey && nextKey !== centerKeyRef.current) {
          onCommitRef.current(nextKey);
          return;
        }
        snapToMiddle(true);
        return;
      }
      snapToMiddle(true);
    },
    [pagerWidth, snapToMiddle],
  );

  if (!pages) {
    return (
      <FoldRiseIn animate={motionOn} index={3} fromY={10}>
        <View style={[styles.weekCard, { borderColor: lr.line, backgroundColor: lr.card }]}>
          {weekLoading ? (
            <ActivityIndicator color={lr.pine} style={{ marginVertical: 12 }} />
          ) : (
            <Text
              style={[
                styles.emptyHint,
                { color: lr.muted, textAlign: 'center', paddingVertical: 18 },
              ]}>
              本周暂无挂载 · 到月编辑页「周目标」引入项目或任务
            </Text>
          )}
        </View>
      </FoldRiseIn>
    );
  }

  const centerCard = pages.length >= 3 ? pages[1] : pages[0];

  return (
    <FoldRiseIn animate={motionOn} index={3} fromY={10}>
      <View style={pagerStyles.wrap}>
        <View onLayout={onPagerLayout} style={pagerStyles.pagerHost}>
          {pagerWidth > 0 && pages.length >= 3 ? (
            <ScrollView
              ref={pagerRef}
              horizontal
              pagingEnabled
              nestedScrollEnabled
              directionalLockEnabled
              showsHorizontalScrollIndicator={false}
              decelerationRate="fast"
              onMomentumScrollEnd={onPagerEnd}
              contentOffset={{ x: pagerWidth, y: 0 }}
              style={pagerStyles.pager}>
              {pages.map((card) => (
                <View key={card.weekKey || 'empty'} style={{ width: pagerWidth }}>
                  <WeekCardBody
                    lr={lr}
                    card={card}
                    weekLoading={weekLoading && card.weekKey === weekCenterKey}
                    onPressViewAll={() => onPressViewAll(card)}
                    onPressTask={onPressTask}
                    onPressMountedProject={onPressMountedProject}
                    onAssignFromMonth={() => onAssignFromMonth(card)}
                    onEditWeekGoal={onEditWeekGoal}
                    onCreateProjectForWeekGoal={onCreateProjectForWeekGoal}
                    onImportProjectForWeekGoal={onImportProjectForWeekGoal}
                  />
                </View>
              ))}
            </ScrollView>
          ) : (
            <WeekCardBody
              lr={lr}
              card={centerCard}
              weekLoading={weekLoading}
              onPressViewAll={() => onPressViewAll(centerCard)}
              onPressTask={onPressTask}
              onPressMountedProject={onPressMountedProject}
              onAssignFromMonth={() => onAssignFromMonth(centerCard)}
              onEditWeekGoal={onEditWeekGoal}
              onCreateProjectForWeekGoal={onCreateProjectForWeekGoal}
              onImportProjectForWeekGoal={onImportProjectForWeekGoal}
            />
          )}
        </View>
        {pages.length >= 3 ? (
          <View style={pagerStyles.dots}>
            {pages.map((card, i) => {
              const active = i === 1;
              return (
                <View
                  key={`${card.weekKey}-dot-${i}`}
                  style={[
                    pagerStyles.dot,
                    {
                      backgroundColor: active ? lr.sage : lr.line,
                      opacity: active ? 1 : 0.55,
                    },
                  ]}
                />
              );
            })}
          </View>
        ) : null}
      </View>
    </FoldRiseIn>
  );
}

const kindBadgeStyles = StyleSheet.create({
  badge: {
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
    flexShrink: 0,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
});

const pagerStyles = StyleSheet.create({
  wrap: {
    marginTop: 18,
  },
  pagerHost: {
    overflow: 'hidden',
  },
  pager: {
    flexGrow: 0,
  },
  dots: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 8,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 999,
  },
});
