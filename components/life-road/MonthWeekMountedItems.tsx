/**
 * 周目标栏 · 已挂载项目 / 任务展示：类型徽章 + 关联信息；
 * 含多任务的项目展开任务树，而非只显示项目名。
 */
import type { LifeRoadPalette } from '@/constants/life-road-theme';
import type {
  MonthWeekProjectRef,
  MonthWeekTaskRef,
} from '@/hooks/life-road/use-month-week-projects-editor';
import { formatProjectStatusLabel } from '@/hooks/bridges/repositories/projects/project.types';
import {
  countTaskTreeNodes,
  type TaskTreeNode,
} from '@/hooks/bridges/repositories/tasks/task';
import { isTaskTerminalStatus } from '@/hooks/bridges/repositories/tasks/task.types';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

function formatStatusLabel(status: string): string {
  return formatProjectStatusLabel(status);
}

function formatDueShort(due: string | null | undefined): string | null {
  const s = due?.trim();
  if (!s) return null;
  // YYYY-MM-DD 或带时间：取前 10 位
  if (/^\d{4}-\d{2}-\d{2}/.test(s)) return s.slice(0, 10);
  return s;
}

function treeProgress(nodes: TaskTreeNode[]): { total: number; done: number } {
  let total = 0;
  let done = 0;
  const walk = (list: TaskTreeNode[]) => {
    for (const n of list) {
      total += 1;
      if (isTaskTerminalStatus(n.status)) done += 1;
      const ch = Array.isArray(n.children) ? n.children : [];
      if (ch.length > 0) walk(ch);
    }
  };
  walk(nodes);
  return { total, done };
}

function KindBadge({
  label,
  tone,
  lr,
}: {
  label: string;
  tone: 'project' | 'task' | 'subtask';
  lr: LifeRoadPalette;
}) {
  const bg =
    tone === 'project' ? lr.sage2 : tone === 'subtask' ? lr.amber2 : lr.clay2;
  const fg = tone === 'project' ? lr.pine2 : tone === 'subtask' ? lr.amber3 : lr.clay;
  return (
    <View style={[styles.badge, { backgroundColor: bg }]}>
      <Text style={[styles.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

function MetaBits({ bits, lr }: { bits: (string | null | undefined)[]; lr: LifeRoadPalette }) {
  const text = bits.filter(Boolean).join(' · ');
  if (!text) return null;
  return (
    <Text style={{ fontSize: 10, color: lr.muted, marginTop: 2 }} numberOfLines={2}>
      {text}
    </Text>
  );
}

function TaskTreeRows({
  nodes,
  depth,
  lr,
  onPressTask,
}: {
  nodes: TaskTreeNode[];
  depth: number;
  lr: LifeRoadPalette;
  onPressTask: (id: string) => void;
}) {
  if (nodes.length === 0 || depth > 4) return null;
  return (
    <>
      {nodes.map((node) => {
        const done = isTaskTerminalStatus(node.status);
        const children = Array.isArray(node.children) ? node.children : [];
        const due = formatDueShort(node.due_date);
        return (
          <View key={node.id}>
            <Pressable
              onPress={() => onPressTask(node.id)}
              style={[styles.treeRow, { paddingLeft: 8 + depth * 12 }]}>
              <Text style={{ fontSize: 11, color: lr.muted2, width: 12 }}>
                {depth > 0 ? '└' : '•'}
              </Text>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text
                  style={{
                    fontSize: 12,
                    color: done ? lr.muted : lr.ink3,
                    textDecorationLine: done ? 'line-through' : 'none',
                    opacity: done ? 0.7 : 1,
                  }}
                  numberOfLines={2}>
                  {node.title?.trim() || '未命名任务'}
                </Text>
                <MetaBits
                  bits={[
                    formatStatusLabel(node.status),
                    due ? `截止 ${due}` : null,
                    children.length > 0 ? `${children.length} 子任务` : null,
                  ]}
                  lr={lr}
                />
              </View>
            </Pressable>
            {children.length > 0 ? (
              <TaskTreeRows
                nodes={children}
                depth={depth + 1}
                lr={lr}
                onPressTask={onPressTask}
              />
            ) : null}
          </View>
        );
      })}
    </>
  );
}

function MountedProjectCard({
  project,
  tree,
  lr,
  onPress,
  onDetach,
  onPressTask,
  defaultExpanded,
}: {
  project: MonthWeekProjectRef;
  tree: TaskTreeNode[];
  lr: LifeRoadPalette;
  onPress: () => void;
  onDetach: () => void;
  onPressTask: (id: string) => void;
  defaultExpanded: boolean;
}) {
  const progress = useMemo(() => treeProgress(tree), [tree]);
  const taskCount = progress.total;
  const hasMultiTasks = taskCount > 1;
  const hasAnyTask = taskCount > 0;
  const [expanded, setExpanded] = useState(defaultExpanded && hasMultiTasks);

  useEffect(() => {
    if (hasMultiTasks) setExpanded(true);
  }, [hasMultiTasks, project.id]);

  return (
    <View
      style={[
        styles.card,
        { borderColor: lr.line, backgroundColor: lr.chip },
      ]}>
      <View style={styles.cardHead}>
        {hasAnyTask ? (
          <Pressable
            onPress={() => setExpanded((v) => !v)}
            hitSlop={6}
            accessibilityLabel={expanded ? '收起任务树' : '展开任务树'}
            style={styles.chev}>
            <Text style={{ fontSize: 11, color: lr.sage, fontWeight: '700' }}>
              {expanded ? '▼' : '▶'}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.chev}>
            <Text style={{ fontSize: 11, color: lr.muted2 }}>•</Text>
          </View>
        )}
        <Pressable onPress={onPress} style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.titleRow}>
            <KindBadge label="项目" tone="project" lr={lr} />
            <Text
              style={{ fontSize: 13, fontWeight: '600', color: lr.ink2, flex: 1 }}
              numberOfLines={2}>
              {project.name}
            </Text>
          </View>
          <MetaBits
            bits={[
              formatStatusLabel(project.status),
              hasAnyTask
                ? `${progress.done}/${progress.total} 任务`
                : '暂无任务',
              hasMultiTasks ? '任务树' : null,
            ]}
            lr={lr}
          />
        </Pressable>
        <Pressable onPress={onDetach} hitSlop={8} accessibilityLabel="移出本周">
          <Text style={{ fontSize: 11, color: lr.clay, fontWeight: '600' }}>移出</Text>
        </Pressable>
      </View>
      {expanded && hasAnyTask ? (
        <View style={[styles.treeBox, { borderTopColor: lr.line }]}>
          <TaskTreeRows nodes={tree} depth={0} lr={lr} onPressTask={onPressTask} />
        </View>
      ) : null}
    </View>
  );
}

function MountedTaskCard({
  task,
  lr,
  onPress,
  onDetach,
}: {
  task: MonthWeekTaskRef;
  lr: LifeRoadPalette;
  onPress: () => void;
  onDetach: () => void;
}) {
  const isSub = !!task.parentTaskId;
  const due = formatDueShort(task.dueDate);
  return (
    <View
      style={[
        styles.card,
        { borderColor: lr.line, backgroundColor: lr.chipSoft },
      ]}>
      <View style={styles.cardHead}>
        <View style={styles.chev}>
          <Text style={{ fontSize: 11, color: lr.muted2 }}>{isSub ? '└' : '•'}</Text>
        </View>
        <Pressable onPress={onPress} style={{ flex: 1, minWidth: 0 }}>
          <View style={styles.titleRow}>
            <KindBadge
              label={isSub ? '子任务' : '任务'}
              tone={isSub ? 'subtask' : 'task'}
              lr={lr}
            />
            <Text
              style={{ fontSize: 13, fontWeight: '600', color: lr.ink2, flex: 1 }}
              numberOfLines={2}>
              {task.title}
            </Text>
          </View>
          <MetaBits
            bits={[
              formatStatusLabel(task.status),
              `项目 ${task.projectName}`,
              isSub && task.parentTitle ? `上级 ${task.parentTitle}` : null,
              due ? `截止 ${due}` : null,
              task.childCount > 0 ? `本周子任务 ${task.childCount}` : null,
            ]}
            lr={lr}
          />
        </Pressable>
        <Pressable onPress={onDetach} hitSlop={8} accessibilityLabel="移出本周任务">
          <Text style={{ fontSize: 11, color: lr.clay, fontWeight: '600' }}>移出</Text>
        </Pressable>
      </View>
    </View>
  );
}

export function MonthWeekMountedList({
  projects,
  tasks,
  treeMap,
  lr,
  onPressProject,
  onPressTask,
  onDetachProject,
  onDetachTask,
}: {
  projects: MonthWeekProjectRef[];
  tasks: MonthWeekTaskRef[];
  treeMap: Record<string, TaskTreeNode[]>;
  lr: LifeRoadPalette;
  onPressProject: (id: string) => void;
  onPressTask: (id: string) => void;
  onDetachProject: (p: MonthWeekProjectRef) => void;
  onDetachTask: (t: MonthWeekTaskRef) => void;
}) {
  const openTask = useCallback(
    (id: string) => {
      onPressTask(id);
    },
    [onPressTask],
  );

  if (projects.length === 0 && tasks.length === 0) return null;

  return (
    <View style={styles.list}>
      {projects.map((p) => {
        const tree = treeMap[p.id] ?? [];
        const multi = countTaskTreeNodes(tree) > 1;
        return (
          <MountedProjectCard
            key={`p-${p.id}`}
            project={p}
            tree={tree}
            lr={lr}
            defaultExpanded={multi}
            onPress={() => onPressProject(p.id)}
            onDetach={() => onDetachProject(p)}
            onPressTask={openTask}
          />
        );
      })}
      {tasks.map((t) => (
        <MountedTaskCard
          key={`t-${t.id}`}
          task={t}
          lr={lr}
          onPress={() => onPressTask(t.id)}
          onDetach={() => onDetachTask(t)}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  card: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    overflow: 'hidden',
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  chev: {
    width: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  badge: {
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  treeBox: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingVertical: 6,
    paddingRight: 8,
    gap: 2,
  },
  treeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 4,
    paddingVertical: 3,
    paddingRight: 4,
  },
});
