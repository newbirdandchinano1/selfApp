/**
 * 兑换条件字段：AI 帮我绑 / 绑定选择 / 净资产与开放时间。
 * WishBoardRedeemConditionsField 壳只渲染。
 */
import {
  countTaskProgress,
  defaultAvailableFromDate,
  draftFromValue,
  emptyDraft,
  filterVisibleTaskTree,
  toggleId,
} from '@/hooks/wish-board/wish-board-redeem-conditions-helpers';
import {
  acceptanceIdsUnderNode,
  buildWishBoardRoadBindTree,
  ownerNodeIdForAcceptance,
} from '@/hooks/wish-board/wish-board-road-bind-tree';
import { makeStyles } from '@/hooks/wish-board/wish-board-redeem-conditions-styles';
import type {
  DraftBind,
  PickerTab,
  Props,
} from '@/components/wish-board/wish-board-redeem-conditions-field/types';
import { aiWishBoardSuggestConditions } from '@/hooks/bridges/ai-api-client';
import { formatSignedMoneyTrunc2 } from '@/hooks/bridges/finance-net-worth';
import { standaloneTodoEditorHref } from '@/hooks/bridges/standalone-todo-task';
import { useWishBoxTheme, useWishStyles } from '@/hooks/use-wish-box-theme';
import {
  AVAILABLE_FROM_DEFERRED,
  buildTaskTreeFromRows,
  formatAvailableFromDate,
  formatAvailableFromLabel,
  formatWishHabitPickerSubtitle,
  isAvailableFromDeferred,
  isHabitEligibleForWishRedeem,
  isProjectBoundTask,
  isProjectRedeemConditionMet,
  isTaskRedeemConditionMet,
  isTodoBoundTask,
  normalizeMinNetWorth,
  parseAvailableFromDate,
  parseHabitKind,
  type TaskTreeNode,
  type WishBoardRedeemConditions,
} from '@/hooks/wish-board/wish-board-entity-writes';
import { toast, toUserMessage } from '@/lib/app-feedback';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

function isRealLifeRoadNodeId(id: string): boolean {
  return Boolean(id) && !id.startsWith('slot-');
}

export function useWishBoardRedeemConditionsField({
  value,
  onChange,
  projects,
  tasks,
  habits = [],
  lifeRoadNodes = [],
  currentNetWorth = null,
  loading = false,
  disabled = false,
  draftTitle = '',
  draftDescription = null,
  draftWishType = 'once',
  draftCostPoints = 0,
}: Props) {
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const { c, gradients, isDark } = useWishBoxTheme();
  const styles = useWishStyles(makeStyles);
  const [pickerTab, setPickerTab] = useState<PickerTab>('tree');
  const [pickerOpen, setPickerOpen] = useState(false);
  const [aiBindBusy, setAiBindBusy] = useState(false);
  const [aiBindReason, setAiBindReason] = useState<string | null>(null);
  const [draft, setDraft] = useState<DraftBind>(emptyDraft);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [netWorthText, setNetWorthText] = useState(
    value.min_net_worth == null ? '' : String(value.min_net_worth),
  );
  /** 与门槛数值解耦：清空输入框时开关仍保持开启，仅关开关才关掉条件 */
  const [netWorthEnabled, setNetWorthEnabled] = useState(value.min_net_worth != null);
  const [availablePickerVisible, setAvailablePickerVisible] = useState(false);
  const [availablePickerMode, setAvailablePickerMode] = useState<'date' | 'time'>('date');
  const [availableDraftDate, setAvailableDraftDate] = useState<Date>(() =>
    parseAvailableFromDate(value.available_from) ?? defaultAvailableFromDate(),
  );

  const openProjectDetail = useCallback(
    (id: string) => {
      router.push({ pathname: '/edit-project', params: { id } });
    },
    [router],
  );

  const openTaskDetail = useCallback(
    (id: string) => {
      router.push({ pathname: '/task/[id]', params: { id } });
    },
    [router],
  );

  const openTodoDetail = useCallback(
    (id: string) => {
      router.push(standaloneTodoEditorHref(id));
    },
    [router],
  );

  const openHabitDetail = useCallback(
    (id: string) => {
      router.push({ pathname: '/habit-detail', params: { habitId: id } });
    },
    [router],
  );

  const projectTasks = useMemo(() => tasks.filter(t => isProjectBoundTask(t)), [tasks]);
  const todoTasks = useMemo(() => tasks.filter(t => isTodoBoundTask(t)), [tasks]);
  const projectNameById = useMemo(() => new Map(projects.map(p => [p.id, p.name])), [projects]);
  const taskNameById = useMemo(() => new Map(tasks.map(t => [t.id, t.title])), [tasks]);
  const habitNameById = useMemo(() => new Map(habits.map(h => [h.id, h.name])), [habits]);
  const lifeRoadNodeNameById = useMemo(
    () => new Map(lifeRoadNodes.map(n => [n.id, n.title])),
    [lifeRoadNodes],
  );

  const tasksByProjectId = useMemo(() => {
    const map = new Map<string, TaskRow[]>();
    for (const t of projectTasks) {
      const pid = t.project_id?.trim();
      if (!pid) continue;
      const list = map.get(pid);
      if (list) list.push(t);
      else map.set(pid, [t]);
    }
    return map;
  }, [projectTasks]);

  const boundCount =
    value.project_ids.length +
    value.task_ids.length +
    value.todo_ids.length +
    (value.habit_ids?.length ?? 0) +
    (value.life_road_node_ids?.length ?? 0) +
    (value.life_road_acceptance_ids?.length ?? 0);
  const bindingOn = boundCount > 0;
  const netWorthOn = netWorthEnabled;
  const availableFromOn = value.available_from != null;
  const availableFromDeferred = isAvailableFromDeferred(value.available_from);

  /** 绑定副标题：单项目时带进度（设计稿「晨间跑步 · 21 天项目（18 / 21）· 更换」） */
  const bindingSubtitle = useMemo(() => {
    if (boundCount === 0) return '未绑定 · 点右侧开关选择';
    const parts: string[] = [];
    for (const id of value.project_ids) {
      const name = projectNameById.get(id)?.trim() || '已删除的项目';
      const { done, total } = countTaskProgress(tasks, id);
      parts.push(total > 0 ? `${name}（${done} / ${total}）` : name);
    }
    for (const id of [...value.task_ids, ...value.todo_ids]) {
      parts.push(taskNameById.get(id)?.trim() || '已删除的任务');
    }
    for (const id of value.habit_ids ?? []) {
      parts.push(habitNameById.get(id)?.trim() || '已删除的习惯');
    }
    for (const id of value.life_road_node_ids ?? []) {
      parts.push(lifeRoadNodeNameById.get(id)?.trim() || '已删除的道路节点');
    }
    for (const id of value.life_road_acceptance_ids ?? []) {
      const ownerId = ownerNodeIdForAcceptance(lifeRoadNodes, id);
      const owner = ownerId ? lifeRoadNodeNameById.get(ownerId)?.trim() : null;
      parts.push(owner ? `验收（${owner}）` : '道路验收');
    }
    if (parts.length <= 2) return parts.join('、');
    return `${parts.slice(0, 2).join('、')} 等 ${parts.length} 项`;
  }, [
    boundCount,
    habitNameById,
    lifeRoadNodeNameById,
    lifeRoadNodes,
    projectNameById,
    taskNameById,
    tasks,
    value,
  ]);

  const availableFromSubtitle = !availableFromOn
    ? '到点后才可兑换 · 也可暂不开放'
    : availableFromDeferred
      ? '暂不开放兑换 · 可改回指定时间'
      : `自 ${formatAvailableFromLabel(value.available_from)} 起可兑`;
  const availableFromValueLabel = formatAvailableFromLabel(value.available_from);
  const currentNetWorthLabel =
    currentNetWorth != null && Number.isFinite(currentNetWorth)
      ? `当前 ${formatSignedMoneyTrunc2(currentNetWorth)}`
      : '未知';

  const openPicker = useCallback(() => {
    const nextDraft = draftFromValue(value, tasksByProjectId);
    setDraft(nextDraft);
    setPickerTab('tree');

    // 默认展开：有子任务的项目，以及已选任务所在的祖先链
    const nextExpanded = new Set<string>();
    const selectedTasks = new Set(nextDraft.taskIds);
    for (const project of projects) {
      const rows = tasksByProjectId.get(project.id) ?? [];
      if (rows.length === 0) continue;
      const hasSelectedChild = rows.some(t => selectedTasks.has(t.id));
      if (hasSelectedChild || !isProjectRedeemConditionMet(project)) {
        nextExpanded.add(`project:${project.id}`);
      }
      for (const t of rows) {
        if (!selectedTasks.has(t.id)) continue;
        let parentId = t.parent_task_id;
        while (parentId) {
          nextExpanded.add(`task:${parentId}`);
          const parent = rows.find(r => r.id === parentId);
          parentId = parent?.parent_task_id ?? null;
        }
      }
    }
    const selectedRoad = new Set([
      ...nextDraft.lifeRoadNodeIds.map((id) => `node:${id}`),
      ...nextDraft.lifeRoadAcceptanceIds.map((id) => `acceptance:${id}`),
    ]);
    const expandRoadAncestors = (
      nodes: ReturnType<typeof buildWishBoardRoadBindTree>,
      ancestors: string[],
    ) => {
      for (const n of nodes) {
        const key = `${n.kind}:${n.id}`;
        const path = [...ancestors, key];
        if (selectedRoad.has(key)) {
          for (const a of path) nextExpanded.add(a);
        }
        if (n.children.length) expandRoadAncestors(n.children, path);
      }
    };
    expandRoadAncestors(buildWishBoardRoadBindTree(lifeRoadNodes), []);
    setExpandedIds(nextExpanded);
    setPickerOpen(true);
  }, [lifeRoadNodes, projects, tasksByProjectId, value]);

  const toggleBinding = useCallback(
    (next: boolean) => {
      if (!next) {
        onChange({
          ...value,
          project_ids: [],
          task_ids: [],
          todo_ids: [],
          habit_ids: [],
          life_road_node_ids: [],
          life_road_acceptance_ids: [],
        });
        return;
      }
      openPicker();
    },
    [onChange, openPicker, value],
  );

  const toggleNetWorth = useCallback(
    (next: boolean) => {
      setNetWorthEnabled(next);
      if (!next) {
        setNetWorthText('');
        onChange({ ...value, min_net_worth: null });
        return;
      }
      // 开启后先带入当前净资产作参考默认值，用户可改
      const rounded =
        currentNetWorth != null && Number.isFinite(currentNetWorth)
          ? Math.round(currentNetWorth)
          : 0;
      setNetWorthText(String(rounded));
      onChange({ ...value, min_net_worth: rounded });
    },
    [currentNetWorth, onChange, value],
  );

  const onNetWorthChange = useCallback(
    (text: string) => {
      setNetWorthText(text);
      const trimmed = text.trim();
      if (!trimmed) {
        // 清空数字只清数值，不关开关（用户可能正在重输）
        if (value.min_net_worth != null) onChange({ ...value, min_net_worth: null });
        return;
      }
      const parsed = normalizeMinNetWorth(trimmed);
      if (parsed != null && parsed !== value.min_net_worth) {
        onChange({ ...value, min_net_worth: parsed });
      }
    },
    [onChange, value],
  );

  const toggleAvailableFrom = useCallback(
    (next: boolean) => {
      if (!next) {
        setAvailablePickerVisible(false);
        onChange({ ...value, available_from: null });
        return;
      }
      // 开启默认「指定时间」并填入默认时刻；不自动弹日期选择器，点时间行再改
      const initial = parseAvailableFromDate(value.available_from) ?? defaultAvailableFromDate();
      setAvailableDraftDate(initial);
      onChange({ ...value, available_from: formatAvailableFromDate(initial) });
    },
    [onChange, value],
  );

  const setAvailableFromDeferred = useCallback(() => {
    setAvailablePickerVisible(false);
    onChange({ ...value, available_from: AVAILABLE_FROM_DEFERRED });
  }, [onChange, value]);

  const setAvailableFromScheduled = useCallback(() => {
    const initial = parseAvailableFromDate(value.available_from) ?? defaultAvailableFromDate();
    setAvailableDraftDate(initial);
    onChange({ ...value, available_from: formatAvailableFromDate(initial) });
    // 切到「指定时间」只露出时间行，不自动弹窗
  }, [onChange, value]);

  const openAvailablePicker = useCallback(() => {
    if (isAvailableFromDeferred(value.available_from)) {
      const initial = defaultAvailableFromDate();
      setAvailableDraftDate(initial);
      onChange({ ...value, available_from: formatAvailableFromDate(initial) });
    } else {
      const initial = parseAvailableFromDate(value.available_from) ?? defaultAvailableFromDate();
      setAvailableDraftDate(initial);
    }
    setAvailablePickerMode('date');
    setAvailablePickerVisible(true);
  }, [onChange, value]);

  const commitAvailableDraft = useCallback(
    (date: Date) => {
      setAvailableDraftDate(date);
      onChange({ ...value, available_from: formatAvailableFromDate(date) });
    },
    [onChange, value],
  );

  const onAvailablePickerChange = useCallback(
    (_event: DateTimePickerEvent, date?: Date) => {
      if (!date) return;
      if (availablePickerMode === 'date') {
        const next = new Date(availableDraftDate);
        next.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
        commitAvailableDraft(next);
        return;
      }
      const next = new Date(availableDraftDate);
      next.setHours(date.getHours(), date.getMinutes(), 0, 0);
      commitAvailableDraft(next);
    },
    [availableDraftDate, availablePickerMode, commitAvailableDraft],
  );

  const closeAvailablePicker = useCallback(() => {
    setAvailablePickerVisible(false);
    setAvailablePickerMode('date');
  }, []);

  const toggleProject = useCallback(
    (id: string) => {
      setDraft(prev => {
        const already = prev.projectIds.includes(id);
        if (already) {
          return { ...prev, projectIds: prev.projectIds.filter(x => x !== id) };
        }
        // 选中项目时清掉旗下已选任务（互斥）
        const under = new Set((tasksByProjectId.get(id) ?? []).map(t => t.id));
        return {
          ...prev,
          projectIds: [...prev.projectIds, id],
          taskIds: under.size === 0 ? prev.taskIds : prev.taskIds.filter(tid => !under.has(tid)),
        };
      });
    },
    [tasksByProjectId],
  );

  const toggleTask = useCallback(
    (id: string, projectId: string | null | undefined) => {
      setDraft(prev => {
        const already = prev.taskIds.includes(id);
        if (already) {
          return { ...prev, taskIds: prev.taskIds.filter(x => x !== id) };
        }
        // 选中任务时取消所属项目（互斥）
        const pid = projectId?.trim() || '';
        return {
          ...prev,
          taskIds: [...prev.taskIds, id],
          projectIds:
            pid && prev.projectIds.includes(pid)
              ? prev.projectIds.filter(x => x !== pid)
              : prev.projectIds,
        };
      });
    },
    [],
  );

  const toggleTodo = useCallback((id: string) => {
    setDraft(prev => ({ ...prev, todoIds: toggleId(prev.todoIds, id) }));
  }, []);

  const toggleHabit = useCallback((id: string) => {
    setDraft(prev => ({ ...prev, habitIds: toggleId(prev.habitIds, id) }));
  }, []);

  const toggleLifeRoadNode = useCallback(
    (id: string) => {
      if (!isRealLifeRoadNodeId(id)) return;
      setDraft(prev => {
        const already = prev.lifeRoadNodeIds.includes(id);
        if (already) {
          return {
            ...prev,
            lifeRoadNodeIds: prev.lifeRoadNodeIds.filter(x => x !== id),
          };
        }
        const under = acceptanceIdsUnderNode(lifeRoadNodes, id);
        return {
          ...prev,
          lifeRoadNodeIds: [...prev.lifeRoadNodeIds, id],
          lifeRoadAcceptanceIds:
            under.size === 0
              ? prev.lifeRoadAcceptanceIds
              : prev.lifeRoadAcceptanceIds.filter(aid => !under.has(aid)),
        };
      });
    },
    [lifeRoadNodes],
  );

  const toggleLifeRoadAcceptance = useCallback(
    (id: string) => {
      setDraft(prev => {
        const already = prev.lifeRoadAcceptanceIds.includes(id);
        if (already) {
          return {
            ...prev,
            lifeRoadAcceptanceIds: prev.lifeRoadAcceptanceIds.filter(x => x !== id),
          };
        }
        const ownerId = ownerNodeIdForAcceptance(lifeRoadNodes, id);
        return {
          ...prev,
          lifeRoadAcceptanceIds: [...prev.lifeRoadAcceptanceIds, id],
          lifeRoadNodeIds:
            ownerId && prev.lifeRoadNodeIds.includes(ownerId)
              ? prev.lifeRoadNodeIds.filter(x => x !== ownerId)
              : prev.lifeRoadNodeIds,
        };
      });
    },
    [lifeRoadNodes],
  );

  const toggleExpanded = useCallback((key: string) => {
    setExpandedIds(prev => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const confirmPicker = useCallback(() => {
    const sanitized = draftFromValue(
      {
        ...value,
        project_ids: draft.projectIds,
        task_ids: draft.taskIds,
        todo_ids: draft.todoIds,
        habit_ids: draft.habitIds,
        life_road_node_ids: draft.lifeRoadNodeIds.filter(isRealLifeRoadNodeId),
        life_road_acceptance_ids: draft.lifeRoadAcceptanceIds,
      },
      tasksByProjectId,
    );
    onChange({
      ...value,
      project_ids: sanitized.projectIds,
      task_ids: sanitized.taskIds,
      todo_ids: sanitized.todoIds,
      habit_ids: sanitized.habitIds,
      life_road_node_ids: sanitized.lifeRoadNodeIds,
      life_road_acceptance_ids: sanitized.lifeRoadAcceptanceIds,
    });
    setPickerOpen(false);
  }, [draft, onChange, tasksByProjectId, value]);

  const closePicker = useCallback(() => {
    setPickerOpen(false);
    setDraft(emptyDraft());
  }, []);

  const selectedTaskIdSet = useMemo(() => new Set(draft.taskIds), [draft.taskIds]);

  const projectTreeSections = useMemo(() => {
    const sections: {
      project: ProjectRow;
      progress: { done: number; total: number };
      showProject: boolean;
      taskRoots: TaskTreeNode[];
    }[] = [];

    for (const project of projects) {
      const selectedProject = draft.projectIds.includes(project.id);
      const rows = tasksByProjectId.get(project.id) ?? [];
      const taskRoots = filterVisibleTaskTree(buildTaskTreeFromRows(rows), selectedTaskIdSet);
      const progress = countTaskProgress(tasks, project.id);
      const showProject = selectedProject || !isProjectRedeemConditionMet(project);
      if (!showProject && taskRoots.length === 0) continue;
      sections.push({ project, progress, showProject, taskRoots });
    }
    return sections;
  }, [draft.projectIds, projects, selectedTaskIdSet, tasks, tasksByProjectId]);

  const todoOptions = useMemo(() => {
    const selected = new Set(draft.todoIds);
    return todoTasks
      .filter(t => selected.has(t.id) || !isTaskRedeemConditionMet(t))
      .map(t => ({
        id: t.id,
        title: t.title,
        subtitle: isTaskRedeemConditionMet(t) ? '已完成 · 已绑定' : '未完成',
      }));
  }, [draft.todoIds, todoTasks]);

  const habitOptions = useMemo(() => {
    const selected = new Set(draft.habitIds);
    return habits
      .filter(h => {
        const kind = parseHabitKind(h.extra_data);
        if (kind === 'task') return false;
        const eligible = isHabitEligibleForWishRedeem(h);
        return selected.has(h.id) || eligible || kind === 'build' || kind === 'break';
      })
      .map(h => {
        const eligible = isHabitEligibleForWishRedeem(h);
        return {
          id: h.id,
          title: h.name.trim() || '未命名习惯',
          subtitle: formatWishHabitPickerSubtitle(h),
          eligible,
          selectable: eligible || selected.has(h.id),
        };
      });
  }, [draft.habitIds, habits]);

  const roadTreeRoots = useMemo(
    () => buildWishBoardRoadBindTree(lifeRoadNodes),
    [lifeRoadNodes],
  );

  const runAiBind = useCallback(() => {
    if (disabled || loading || aiBindBusy) return;
    const title = draftTitle.trim();
    if (!title) {
      toast.warn('请先填写心愿名称，再帮我绑');
      return;
    }
    setAiBindBusy(true);
    setAiBindReason(null);
    void (async () => {
      try {
        const projectCands = projects
          .filter(p => !isProjectRedeemConditionMet(p))
          .slice(0, 30)
          .map(p => ({
            id: p.id,
            title: p.name.trim() || '未命名项目',
            progress_hint: (() => {
              const { done, total } = countTaskProgress(tasks, p.id);
              return total > 0 ? `${done}/${total}` : undefined;
            })(),
          }));
        const taskCands = projectTasks
          .filter(t => !isTaskRedeemConditionMet(t))
          .slice(0, 30)
          .map(t => ({
            id: t.id,
            title: t.title.trim() || '未命名任务',
          }));
        const todoCands = todoTasks
          .filter(t => !isTaskRedeemConditionMet(t))
          .slice(0, 30)
          .map(t => ({
            id: t.id,
            title: t.title.trim() || '未命名待办',
          }));
        const habitCands = habits
          .filter(h => {
            const kind = parseHabitKind(h.extra_data);
            return kind !== 'task';
          })
          .slice(0, 30)
          .map(h => ({
            id: h.id,
            title: h.name.trim() || '未命名习惯',
            eligible: isHabitEligibleForWishRedeem(h),
            progress_hint: formatWishHabitPickerSubtitle(h),
          }));
        const data = await aiWishBoardSuggestConditions({
          title,
          description_text: (draftDescription || '').trim() || undefined,
          wish_type: draftWishType,
          cost_points: draftCostPoints,
          projects: projectCands,
          tasks: taskCands,
          todos: todoCands,
          habits: habitCands,
          current_net_worth:
            currentNetWorth != null && Number.isFinite(currentNetWorth)
              ? currentNetWorth
              : undefined,
        });
        const allowedProjects = new Set(projectCands.map(x => x.id));
        const allowedTasks = new Set(taskCands.map(x => x.id));
        const allowedTodos = new Set(todoCands.map(x => x.id));
        const allowedHabits = new Set(
          habitCands.filter(x => x.eligible).map(x => x.id),
        );
        const rc = data.redeem_conditions;
        const next: WishBoardRedeemConditions = {
          project_ids: (rc.project_ids ?? []).filter(id => allowedProjects.has(id)).slice(0, 8),
          task_ids: (rc.task_ids ?? []).filter(id => allowedTasks.has(id)).slice(0, 8),
          todo_ids: (rc.todo_ids ?? []).filter(id => allowedTodos.has(id)).slice(0, 8),
          habit_ids: (rc.habit_ids ?? []).filter(id => allowedHabits.has(id)).slice(0, 8),
          life_road_node_ids: value.life_road_node_ids ?? [],
          life_road_acceptance_ids: value.life_road_acceptance_ids ?? [],
          min_net_worth: normalizeMinNetWorth(rc.min_net_worth),
          available_from: null,
        };
        onChange(next);
        if (next.min_net_worth != null) {
          setNetWorthEnabled(true);
          setNetWorthText(String(next.min_net_worth));
        } else {
          setNetWorthEnabled(false);
          setNetWorthText('');
        }
        setAiBindReason((data.reason || '').trim() || null);
        toast.success('已预填兑换条件，可再调整');
      } catch (e) {
        toast.error(toUserMessage(e, '帮我绑失败，请稍后重试'));
      } finally {
        setAiBindBusy(false);
      }
    })();
  }, [
    aiBindBusy,
    currentNetWorth,
    disabled,
    draftCostPoints,
    draftDescription,
    draftTitle,
    draftWishType,
    habits,
    loading,
    onChange,
    projectTasks,
    projects,
    tasks,
    todoTasks,
    value.life_road_acceptance_ids,
    value.life_road_node_ids,
  ]);

  return {
    insets,
    c,
    gradients,
    isDark,
    styles,
    disabled,
    loading,
    aiBindBusy,
    aiBindReason,
    runAiBind,
    bindingSubtitle,
    bindingOn,
    openPicker,
    toggleBinding,
    netWorthOn,
    toggleNetWorth,
    netWorthText,
    onNetWorthChange,
    currentNetWorthLabel,
    availableFromOn,
    availableFromDeferred,
    availableFromSubtitle,
    availableFromValueLabel,
    openAvailablePicker,
    setAvailableFromDeferred,
    setAvailableFromScheduled,
    toggleAvailableFrom,
    availablePickerVisible,
    availableDraftDate,
    availablePickerMode,
    setAvailablePickerMode,
    closeAvailablePicker,
    onAvailablePickerChange,
    pickerOpen,
    pickerTab,
    setPickerTab,
    draft,
    expandedIds,
    projectTreeSections,
    roadTreeRoots,
    habitOptions,
    todoOptions,
    closePicker,
    confirmPicker,
    toggleExpanded,
    openProjectDetail,
    openTaskDetail,
    openHabitDetail,
    openTodoDetail,
    toggleProject,
    toggleTask,
    toggleHabit,
    toggleTodo,
    toggleLifeRoadNode,
    toggleLifeRoadAcceptance,
  };
}
