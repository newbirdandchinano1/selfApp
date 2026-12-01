/**
 * 项目窗格 · 任务树 — 对齐设计稿 `.tasktree` / `.trow` / `.frogleaf`
 * 树展开 360ms · 箭头旋转 · 子行 35ms 级联 · 叶子青蛙标记
 */
import { ProgressCounterListHint } from '@/components/progress/ProgressCounterListHint';
import {
  FOLD_MOTION_EASE,
  FOLD_MOTION_SPRING,
  FoldRiseIn,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import { TaskStatusTag } from '@/components/tasks/task-status-tag';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import {
  getDeadlineEffectivePriority,
  resolveTaskDueYmdForPriority,
} from '@/hooks/bridges/due-soon-priority-bump';
import { getActiveFrogAssignedDates, hasActiveFrogAssignment } from '@/lib/tasks/frog-assignment';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import {
  isTaskShelvedStatus,
  isTaskTerminalStatus,
  type TaskRow,
} from '@/hooks/bridges/repositories/tasks/task.types';
import { isTaskOverdueForList } from '@/hooks/bridges/standalone-todo-visibility';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

function formatFrogLeaf(
  extraData: string | null,
  todayYmd: string,
  formatDayLabel: (ymd: string, today: string) => string,
): string {
  const dates = getActiveFrogAssignedDates(extraData, todayYmd);
  if (dates.length === 0) return '';
  const label = formatDayLabel(dates[0]!, todayYmd);
  return `🐸 ${label}`;
}

function directProgressLabel(children: TaskTreeNode[]): string {
  let total = 0;
  let done = 0;
  for (const c of children) {
    total += 1;
    if (c.status === 'done' || c.status === 'cancelled') done += 1;
  }
  if (total <= 0) return '';
  return `${done}/${total}`;
}

/** 子树下全部叶子均为完成/取消时，父节点才允许显示勾选框 */
function areAllLeafDescendantsTerminal(nodes: TaskTreeNode[]): boolean {
  for (const n of nodes) {
    const ch = Array.isArray(n.children) ? n.children : [];
    if (ch.length === 0) {
      if (!isTaskTerminalStatus(n.status)) return false;
    } else if (!areAllLeafDescendantsTerminal(ch)) {
      return false;
    }
  }
  return true;
}

function ProjectFoldTaskRow({
  node,
  depth,
  index,
  expandAnimate,
  locked,
  logicalTodayYmd,
  formatDayLabel,
  priorityLabel,
  collapsed,
  filterHit,
  onToggleCollapse,
  onToggleDone,
  onOpen,
  onLongPress,
  onBumpCounter,
}: {
  node: TaskTreeNode;
  depth: number;
  index: number;
  expandAnimate: boolean;
  locked: boolean;
  logicalTodayYmd: string;
  formatDayLabel: (ymd: string, today: string) => string;
  priorityLabel: (priority: number) => string;
  collapsed: boolean;
  /** 当前筛选命中本任务 */
  filterHit?: boolean;
  onToggleCollapse?: () => void;
  onToggleDone: () => void;
  onOpen: () => void;
  onLongPress?: () => void;
  onBumpCounter?: (task: TaskRow, counterId: string, delta: number) => void;
}) {
  const { tf, fonts, isDark } = useTaskFoldTheme();
  const { animate } = useFoldMotionGate();
  const done = node.status === 'done' || node.status === 'cancelled';
  const shelved = isTaskShelvedStatus(node.status);
  const children = Array.isArray(node.children) ? node.children : [];
  const hasChildren = children.length > 0;
  /** 叶子始终可勾；父节点仅在其下叶子全部完成后显示勾选框 */
  const showCheck = !hasChildren || areAllLeafDescendantsTerminal(children);
  const frogLeaf =
    !done && !shelved && hasActiveFrogAssignment(node.extra_data, logicalTodayYmd)
      ? formatFrogLeaf(node.extra_data, logicalTodayYmd, formatDayLabel)
      : '';
  const effectivePriority = getDeadlineEffectivePriority(node.priority ?? 0, {
    todayYmd: logicalTodayYmd,
    dueYmd: resolveTaskDueYmdForPriority(node),
    overdue: isTaskOverdueForList(node, logicalTodayYmd),
  });
  const tp = hasChildren
    ? directProgressLabel(children)
    : priorityLabel(effectivePriority) || '';
  const padLeft = 3 + depth * 13;

  const chev = React.useRef(new Animated.Value(collapsed ? 0 : 1)).current;
  React.useEffect(() => {
    Animated.timing(chev, {
      toValue: collapsed ? 0 : 1,
      duration: animate ? TaskFoldMotion.treeExpand * 0.7 : 0,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: true,
    }).start();
  }, [animate, chev, collapsed]);

  const rotate = chev.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '90deg'],
  });

  return (
    <FoldRiseIn
      animate={expandAnimate && animate}
      index={index}
      staggerMs={TaskFoldMotion.treeStagger}
      duration={TaskFoldMotion.treeExpand}
      fromY={6}
      fromScale={0.98}>
      <View
        style={[
          styles.trow,
          { paddingLeft: padLeft },
          filterHit
            ? {
                backgroundColor: isDark ? 'rgba(127,166,149,0.22)' : 'rgba(127,166,149,0.16)',
                borderRadius: 6,
                marginRight: 2,
              }
            : null,
        ]}>
        {hasChildren ? (
          <Pressable
            onPress={onToggleCollapse}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={collapsed ? '展开子任务' : '收起子任务'}
            style={styles.chevHit}>
            <Animated.View style={{ transform: [{ rotate }] }}>
              <MaterialIcons name="chevron-right" size={14} color={tf.faint} />
            </Animated.View>
          </Pressable>
        ) : (
          <View style={[styles.chevHit, { opacity: 0.28 }]}>
            <MaterialIcons name="chevron-right" size={14} color={tf.faint} />
          </View>
        )}

        {showCheck ? (
          <Pressable
            onPress={onToggleDone}
            disabled={locked || shelved}
            hitSlop={8}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: done, disabled: locked || shelved }}
            style={({ pressed }) => [
              styles.cb,
              {
                borderColor: done ? tf.frog : shelved ? tf.line2 : '#C8D1C0',
                backgroundColor: done
                  ? tf.frog
                  : shelved
                    ? isDark
                      ? tf.paper3
                      : '#EAE6DC'
                    : 'rgba(255,255,255,0.5)',
                opacity: locked || shelved ? 0.55 : pressed ? 0.85 : 1,
              },
            ]}>
            {done ? <MaterialIcons name="check" size={10} color={tf.onPond} /> : null}
            {shelved && !done ? <MaterialIcons name="pause" size={9} color={tf.muted} /> : null}
            {locked && !done && !shelved ? (
              <MaterialIcons name="lock" size={9} color={tf.muted} />
            ) : null}
          </Pressable>
        ) : (
          <View
            style={[styles.cb, { borderColor: 'transparent', backgroundColor: 'transparent' }]}
            accessibilityElementsHidden
            importantForAccessibility="no"
          />
        )}

        <Pressable
          onPress={onOpen}
          onLongPress={onLongPress}
          delayLongPress={380}
          style={({ pressed }) => [styles.tnMain, pressed && { opacity: 0.82 }]}>
          <View style={styles.tnWrap}>
            <Text
              style={[
                styles.tn,
                {
                  color: done || shelved ? '#A8AFA6' : filterHit ? tf.pond : tf.ink2,
                  fontWeight: filterHit ? '700' : '600',
                  textDecorationLine: done ? 'line-through' : 'none',
                  opacity: shelved ? 0.85 : 1,
                },
              ]}
              numberOfLines={1}>
              {node.title?.trim() || '（无标题）'}
            </Text>
            <TaskStatusTag status={node.status} />
            {filterHit ? (
              <View style={[styles.filterHitChip, { backgroundColor: tf.sage2 }]}>
                <Text style={[styles.filterHitChipText, { color: tf.pond }]}>命中</Text>
              </View>
            ) : null}
            {frogLeaf ? (
              <View style={[styles.frogleaf, { backgroundColor: tf.lily2 }]}>
                <Text style={[styles.frogleafText, { color: '#5A8256' }]}>{frogLeaf}</Text>
              </View>
            ) : null}
            {tp ? (
              <Text style={[styles.tp, { color: tf.faint, fontFamily: fonts.mono }]}>{tp}</Text>
            ) : null}
          </View>
          <ProgressCounterListHint
            extraData={node.extra_data}
            logicalTodayYmd={logicalTodayYmd}
            muted={tf.muted}
            primary={tf.frog}
            ink={tf.ink2}
            surfaceLow={isDark ? tf.paper2 : '#F1EDE1'}
            disabled={done || shelved || locked}
            onBump={
              onBumpCounter && !done && !shelved && !locked
                ? (counterId, delta) => onBumpCounter(node, counterId, delta)
                : undefined
            }
          />
        </Pressable>
      </View>
    </FoldRiseIn>
  );
}

export function ProjectFoldTaskTree({
  nodes,
  expanded,
  locked,
  logicalTodayYmd,
  collapsedTaskIds,
  formatDayLabel,
  priorityLabel,
  onToggleCollapse,
  onToggleDone,
  onOpenTask,
  onLongPressTask,
  onBumpCounter,
  highlightTaskIds,
  maxDepth = 3,
}: {
  nodes: TaskTreeNode[];
  expanded: boolean;
  locked: boolean;
  logicalTodayYmd: string;
  collapsedTaskIds: Record<string, boolean>;
  formatDayLabel: (ymd: string, today: string) => string;
  priorityLabel: (priority: number) => string;
  onToggleCollapse: (taskId: string) => void;
  onToggleDone: (task: TaskRow) => void;
  onOpenTask: (taskId: string) => void;
  onLongPressTask?: (task: TaskRow) => void;
  onBumpCounter?: (task: TaskRow, counterId: string, delta: number) => void;
  /** 筛选命中的任务 id，用于行高亮 */
  highlightTaskIds?: Set<string> | null;
  maxDepth?: number;
}) {
  const { animate } = useFoldMotionGate();
  const heightProg = React.useRef(new Animated.Value(expanded ? 1 : 0)).current;
  const [measuredH, setMeasuredH] = React.useState(0);
  const measuredHRef = React.useRef(0);
  const [mounted, setMounted] = React.useState(expanded);
  const nodeSig = React.useMemo(() => {
    let n = 0;
    const walk = (list: TaskTreeNode[]) => {
      for (const node of list) {
        n += 1;
        const ch = Array.isArray(node.children) ? node.children : [];
        if (ch.length) walk(ch);
      }
    };
    walk(nodes);
    return n;
  }, [nodes]);

  React.useEffect(() => {
    // 节点增减后重新测量，避免高度卡在旧值把新行裁掉
    measuredHRef.current = 0;
    setMeasuredH(0);
  }, [nodeSig]);

  React.useEffect(() => {
    if (expanded) {
      setMounted(true);
      // 尚未量到高度时先满开，避免 opacity=0 / height=0 导致看不见行、也量不到高
      if (measuredHRef.current <= 0) {
        heightProg.setValue(1);
      }
    }
    Animated.timing(heightProg, {
      toValue: expanded ? 1 : 0,
      duration: animate ? TaskFoldMotion.treeExpand : 0,
      easing: expanded ? FOLD_MOTION_SPRING : FOLD_MOTION_EASE,
      useNativeDriver: false,
    }).start(({ finished }) => {
      if (finished && !expanded) {
        setMounted(false);
        measuredHRef.current = 0;
        setMeasuredH(0);
      }
    });
  }, [animate, expanded, heightProg]);

  if (!mounted && !expanded) return null;

  let rowIndex = 0;
  const renderLevel = (list: TaskTreeNode[], depth: number): React.ReactNode => {
    if (list.length === 0 || depth > maxDepth) return null;
    return list.map((node) => {
      const children = Array.isArray(node.children) ? node.children : [];
      const hasChildren = children.length > 0;
      const isCollapsed = hasChildren ? !!collapsedTaskIds[node.id] : false;
      const idx = rowIndex++;
      return (
        <View key={node.id}>
          <ProjectFoldTaskRow
            node={node}
            depth={depth}
            index={idx}
            expandAnimate={expanded}
            locked={locked}
            logicalTodayYmd={logicalTodayYmd}
            formatDayLabel={formatDayLabel}
            priorityLabel={priorityLabel}
            collapsed={isCollapsed}
            filterHit={!!highlightTaskIds?.has(node.id)}
            onToggleCollapse={hasChildren ? () => onToggleCollapse(node.id) : undefined}
            onToggleDone={() => onToggleDone(node)}
            onOpen={() => onOpenTask(node.id)}
            onLongPress={onLongPressTask ? () => onLongPressTask(node) : undefined}
            onBumpCounter={onBumpCounter}
          />
          {hasChildren && !isCollapsed && depth < maxDepth
            ? renderLevel(children, depth + 1)
            : null}
        </View>
      );
    });
  };

  const treeBody = (
    <View
      style={styles.tree}
      onLayout={(e) => {
        const h = Math.ceil(e.nativeEvent.layout.height);
        if (h > 0 && Math.abs(h - measuredHRef.current) > 1) {
          measuredHRef.current = h;
          setMeasuredH(h);
        }
      }}>
      {renderLevel(nodes, 0)}
    </View>
  );

  // 展开且未测高：不锁 height，立即露出任务行（设计稿默认可见树）
  if (expanded && measuredH <= 0) {
    return treeBody;
  }

  const animatedStyle =
    measuredH > 0
      ? {
          height: heightProg.interpolate({
            inputRange: [0, 1],
            outputRange: [0, measuredH],
          }),
          opacity: heightProg,
          overflow: 'hidden' as const,
        }
      : { opacity: heightProg };

  return <Animated.View style={animatedStyle}>{treeBody}</Animated.View>;
}

const styles = StyleSheet.create({
  tree: {
    paddingLeft: 3,
    marginTop: 3,
  },
  trow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    paddingVertical: 3,
    minHeight: 26,
  },
  chevHit: {
    width: 16,
    height: 16,
    marginTop: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cb: {
    width: 14,
    height: 14,
    marginTop: 5,
    borderRadius: 4,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tnMain: {
    flex: 1,
    minWidth: 0,
    gap: 1,
  },
  tnWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minWidth: 0,
  },
  tn: {
    flexShrink: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  filterHitChip: {
    borderRadius: 3,
    paddingHorizontal: 4,
    paddingVertical: 1,
    flexShrink: 0,
  },
  filterHitChipText: {
    fontSize: 9,
    fontWeight: '800',
  },
  frogleaf: {
    borderRadius: 3,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  frogleafText: {
    fontSize: 10,
    fontWeight: '700',
  },
  tp: {
    marginLeft: 'auto',
    fontSize: 10,
    flexShrink: 0,
  },
});
