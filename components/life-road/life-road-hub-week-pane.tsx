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
      ? '本月还没有项目，新建后可在此看到本周任务'
      : '该月还没有项目，新建后可在此看到周任务';
  }
  return isThisWeek
    ? '本周暂无挂载 · 到月编辑页「周目标」引入项目或任务'
    : '该周暂无挂载 · 到月编辑页「周目标」引入项目或任务';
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
  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.taskRowEditorial,
        { paddingLeft: 8 },
        showDivider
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
      <View style={{ flex: 1, minWidth: 0, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <KindBadge
          label={kind === 'project' ? '项目' : '任务'}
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
  onToggleMountedProject,
}: {
  lr: LifeRoadPalette;
  card: LifeRoadHubWeekCard;
  weekLoading: boolean;
  onPressViewAll: () => void;
  onPressTask: (item: RoadWeekTaskItem) => void;
  onToggleMountedProject: (projectId: string) => void;
}) {
  const weekTasks = card.weekTasks;
  const mountedProjects = card.mountedProjects ?? [];
  const taskProjectIds = new Set(weekTasks.map((t) => t.projectId));
  const emptyShells = mountedProjects.filter((p) => !taskProjectIds.has(p.projectId));
  const weekDoneCount =
    weekTasks.filter((t) => isTaskDone(t.status)).length +
    emptyShells.filter((p) => isTaskDone(p.status)).length;
  const weekTotal = weekTasks.length + emptyShells.length;
  const weekProgressPct = weekTotal ? Math.round((weekDoneCount / weekTotal) * 100) : 0;
  const preview = weekTasks.slice(0, WEEK_PREVIEW_LIMIT);
  const hasMore = weekTasks.length > preview.length;
  const tree = groupRoadWeekTasksAsTree(preview, mountedProjects);
  const hasContent = tree.length > 0;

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
        {hasContent ? (
          <Pressable onPress={onPressViewAll} hitSlop={8}>
            <Text style={{ fontSize: 11, fontWeight: '500', color: lr.sage }}>
              {hasMore ? `查看全部 · ${weekTasks.length}` : '查看全部'}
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
      ) : hasContent ? (
        <View style={{ gap: 10, paddingBottom: 6 }}>
          {tree.map((acc) => (
            <View key={acc.acceptanceKey} style={{ gap: 6 }}>
              <Text
                style={{ fontSize: 11, fontWeight: '700', color: lr.muted2 }}
                numberOfLines={2}>
                {acc.acceptanceText ? `达标 · ${acc.acceptanceText}` : '未绑定月达标'}
              </Text>
              {acc.goals.map((goal) => {
                const goalKey = goal.weekGoalId ?? goal.weekGoalName ?? '__none__';
                return (
                  <View key={`${acc.acceptanceKey}:${goalKey}`} style={{ gap: 4, paddingLeft: 10 }}>
                    <Text
                      style={{ fontSize: 12, fontWeight: '600', color: lr.pine }}
                      numberOfLines={2}>
                      {goal.weekGoalName ? `周目标 · ${goal.weekGoalName}` : '未挂到周目标'}
                    </Text>
                    {goal.projects.map((project) => (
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
                            onPress={() => onToggleMountedProject(project.projectId)}
                          />
                        )}
                      </View>
                    ))}
                  </View>
                );
              })}
            </View>
          ))}
        </View>
      ) : (
        <Text
          style={[
            styles.emptyHint,
            { color: lr.muted, textAlign: 'center', paddingVertical: 18 },
          ]}>
          {emptyWeekCopy(card.weekEmptyReason, card.isThisWeek)}
        </Text>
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
  onToggleMountedProject: (projectId: string) => void;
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
  onToggleMountedProject,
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
                    onToggleMountedProject={onToggleMountedProject}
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
              onToggleMountedProject={onToggleMountedProject}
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
