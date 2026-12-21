/**
 * 道路主页业务 Hook（2.D.1 / 2.D.3）：只编排 load + aggregation 派生 + 导航。
 * Hub/全景加载 → use-life-road-screen-load；槽位/展示派生 → life-road-road-aggregation；
 * 跨页草稿/viewMode → lib/life-road/life-road-screen-rules。无 JSX。
 */
import type { RoadProjectTreeItem } from '@/components/life-road/RoadProjectTaskTreeList';
import type { MeasurableStationHost } from '@/components/life-road/life-road-panorama-year-metro';
import { useWardrobeFonts } from '@/hooks/wardrobe/use-wardrobe-fonts';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { type LifeRoadPalette } from '@/constants/life-road-theme';
import {
  buildLifeRoadHubPresentation,
  resolveCurrentMonthSlot,
  resolveCurrentQuarterSlot,
  resolveCurrentYearBranch,
  resolveFocusQuarter,
} from '@/hooks/life-road/life-road-road-aggregation';
import { loadEditNodeAcceptanceLineage } from '@/hooks/life-road/edit-life-road-node-persist';
import { writeLifeRoadNodeUpdate } from '@/hooks/life-road/life-road-entity-writes';
import { useLifeRoadScreenLoad } from '@/hooks/life-road/use-life-road-screen-load';
import { useWeekGoalImport } from '@/hooks/life-road/use-week-goal-import';
import { toast, toUserMessage } from '@/lib/app-feedback';
import {
  parseAcceptanceCriteria,
  type LifeRoadAcceptanceItem,
} from '@/lib/life-road/life-road-acceptance';
import {
  currentCalendarMonth,
  currentCalendarYear,
  currentQuarter,
} from '@/lib/life-road/life-road-node-model';
import {
  buildCreateCurrentMonthDraft,
  lifeRoadDraftToRouteParams,
  pickSearchParam,
  resolveLifeRoadViewMode,
  type LifeRoadDraftTarget,
  type LifeRoadViewMode,
} from '@/lib/life-road/life-road-screen-rules';
import type {
  RoadMindMapModel,
  RoadMonthSlot,
  RoadQuarterSlot,
  RoadYearBranch,
} from '@/lib/life-road/life-road-tree';
import type { LifeRoadHubWeekCard } from '@/hooks/life-road/life-road-road-aggregation';
import type { MonthProjectProgress } from '@/lib/life-road/month-project-progress';
import type {
  RoadWeekTaskItem,
  RoadWeekTasksEmptyReason,
} from '@/lib/life-road/road-week-tasks';
import {
  appendWeekGoal,
  parseWeekGoals,
  patchWeekGoal,
  weekGoalsOf,
  writeWeekGoals,
} from '@/lib/life-road/life-road-weeks';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import type { ProjectCategoryRow } from '@/lib/repositories/projects/project.types';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import { useLocalSearchParams, useRouter } from 'expo-router';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type Dispatch,
  type MutableRefObject,
  type ReactElement,
  type SetStateAction,
} from 'react';
import type { RefreshControlProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLifeRoadTheme } from '@/hooks/use-life-road-theme';

type ScrollHandle = { scrollTo: (opts: { y: number; animated?: boolean }) => void };

export type LifeRoadScreenModel = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  insetsTop: number;
  insetsBottom: number;
  viewMode: LifeRoadViewMode;
  loading: boolean;
  syncing: boolean;
  syncStamp: string;
  model: RoadMindMapModel | null;
  yearNow: number;
  monthNow: number;
  quarterNow: number;
  refreshControl: ReactElement<RefreshControlProps>;
  scrollRef: MutableRefObject<ScrollHandle | null>;
  scrollOffsetYRef: MutableRefObject<number>;
  // hub
  monthNode: LifeRoadNodeRow | null;
  monthTitle: string;
  monthNote: string;
  monthProjects: RoadMonthSlot['projects'];
  monthProjectProgress: MonthProjectProgress;
  monthProjectProgressById: Record<string, MonthProjectProgress>;
  hubContextDrawerOpen: boolean;
  qPreviewTitle: string;
  qPreviewShort: string;
  currentQuarterTitle: string;
  currentYearTitle: string;
  directionBody: string;
  weekRangeLabel: string;
  weekTasks: RoadWeekTaskItem[];
  weekEmptyReason: RoadWeekTasksEmptyReason;
  weekPagerPages: LifeRoadHubWeekCard[];
  weekCenterKey: string;
  weekLoading: boolean;
  unplannedCount: number;
  // panorama
  keywords: string[];
  selectedQuarterTab: number;
  revealEmptySeason: boolean;
  focusPulseId: string | null;
  unplannedProjects: RoadProjectTreeItem[];
  unplannedCategories: ProjectCategoryRow[];
  unplannedTreeMap: Record<string, TaskTreeNode[]>;
  // actions
  reload: (force?: boolean) => Promise<void>;
  setManualMode: (mode: LifeRoadViewMode) => void;
  setHubContextDrawerOpen: Dispatch<SetStateAction<boolean>>;
  setSelectedQuarterTab: Dispatch<SetStateAction<1 | 2 | 3 | 4>>;
  setRevealEmptySeason: Dispatch<SetStateAction<boolean>>;
  openDirection: () => void;
  openNode: (target: LifeRoadDraftTarget) => void;
  openCreateCurrentMonth: () => void;
  openCreateProject: () => void;
  openAssignWeekFromMonth: (card: LifeRoadHubWeekCard) => void;
  /** 已有周目标：改名 / 重新指派月达标 */
  openEditWeekGoal: (input: {
    weekKey: string;
    weekGoalId: string;
  }) => void;
  /** 已有周目标：跳转新建项目页，预填名=周目标名并自动挂载归属 */
  openCreateProjectForWeekGoal: (input: {
    weekKey: string;
    weekGoalId: string;
    weekGoalName: string;
  }) => void;
  /** 已有周目标：打开引入项目/任务弹层 */
  openImportProjectForWeekGoal: (input: {
    weekKey: string;
    weekGoalId: string;
    weekGoalName: string;
    weekLabel: string;
  }) => void;
  weekGoalImport: ReturnType<typeof useWeekGoalImport>;
  closeAssignWeekFromMonth: () => void;
  confirmAssignWeekFromMonth: (input: { linkItemId: string; text: string }) => void;
  /** null=新增指派；有 goalId=改名/重新指派 */
  assignWeekTarget: { weekKey: string; goalId: string | null } | null;
  assignReGoal: { link_item_id?: string | null; text: string } | null;
  monthAcceptance: LifeRoadAcceptanceItem[];
  monthAssignLineageLayers: LifeRoadAcceptanceItem[][];
  assignTakenParentIds: string[];
  assignBusy: boolean;
  openTaskOrProject: (item: RoadWeekTaskItem) => void;
  openProject: (projectId: string) => void;
  commitWeekCenter: (weekKey: string) => void;
  onBack: () => void;
  onStationRef: (stationId: string, host: MeasurableStationHost | null) => void;
  currentQuarterSlot: RoadQuarterSlot | null;
  currentYearBranch: RoadYearBranch | null;
};

export function useLifeRoadScreen(): LifeRoadScreenModel {
  useWardrobeFonts();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { lr } = useLifeRoadTheme();
  const { animate: motionOn } = useFoldMotionGate();
  const load = useLifeRoadScreenLoad();

  const params = useLocalSearchParams<{
    focus_month_id?: string | string[];
    mode?: string | string[];
  }>();
  const focusMonthId = useMemo(
    () => pickSearchParam(params.focus_month_id),
    [params.focus_month_id],
  );
  const modeParam = useMemo(() => pickSearchParam(params.mode), [params.mode]);

  const [revealEmptySeason, setRevealEmptySeason] = useState(false);
  const [manualMode, setManualMode] = useState<LifeRoadViewMode | null>(null);
  const [hubContextDrawerOpen, setHubContextDrawerOpen] = useState(false);
  const [selectedQuarterTab, setSelectedQuarterTab] = useState(() => currentQuarter());
  const [focusPulseId, setFocusPulseId] = useState<string | null>(null);
  const scrollRef = useRef<ScrollHandle | null>(null);
  const scrollOffsetYRef = useRef(0);
  const stationRefs = useRef<Record<string, MeasurableStationHost | null>>({});
  const focusHandledRef = useRef<string | null>(null);

  const yearNow = currentCalendarYear();
  const monthNow = currentCalendarMonth();
  const quarterNow = currentQuarter();

  const viewMode = resolveLifeRoadViewMode(manualMode, focusMonthId, modeParam);
  const focusQuarter = resolveFocusQuarter(load.model, focusMonthId);

  useEffect(() => {
    if (focusQuarter != null) setSelectedQuarterTab(focusQuarter);
  }, [focusQuarter]);

  const currentYearBranch = useMemo(
    () => resolveCurrentYearBranch(load.model),
    [load.model],
  );
  const currentMonthSlot = useMemo(
    () => resolveCurrentMonthSlot(currentYearBranch, monthNow),
    [currentYearBranch, monthNow],
  );
  const currentQuarterSlot = useMemo(
    () => resolveCurrentQuarterSlot(currentYearBranch, quarterNow),
    [currentYearBranch, quarterNow],
  );

  const hub = useMemo(
    () =>
      buildLifeRoadHubPresentation({
        direction: load.direction,
        currentYearBranch,
        currentMonthSlot,
        currentQuarterSlot,
        monthProjectProgressById: load.monthProjectProgressById,
      }),
    [
      load.direction,
      load.monthProjectProgressById,
      currentYearBranch,
      currentMonthSlot,
      currentQuarterSlot,
    ],
  );

  useEffect(() => {
    if (!focusMonthId || viewMode !== 'panorama' || !load.model) return;
    if (focusHandledRef.current === focusMonthId) return;
    focusHandledRef.current = focusMonthId;
    setFocusPulseId(focusMonthId);
    const timer = setTimeout(() => {
      const node = stationRefs.current[focusMonthId];
      if (!node?.measureInWindow) return;
      node.measureInWindow((_x, pageY) => {
        const nextY = Math.max(0, scrollOffsetYRef.current + (pageY - 160));
        scrollRef.current?.scrollTo({ y: nextY, animated: true });
      });
    }, 320);
    const clearPulse = setTimeout(() => setFocusPulseId(null), 2300);
    return () => {
      clearTimeout(timer);
      clearTimeout(clearPulse);
    };
  }, [focusMonthId, viewMode, load.model]);

  const openDirection = useCallback(() => {
    router.push('/edit-life-direction');
  }, [router]);

  const openNode = useCallback(
    (target: LifeRoadDraftTarget) => {
      router.push({
        pathname: '/edit-life-road-node/[id]',
        params: lifeRoadDraftToRouteParams(target),
      });
    },
    [router],
  );

  const openCreateCurrentMonth = useCallback(() => {
    openNode(
      buildCreateCurrentMonthDraft({
        yearNow,
        monthNow,
        parentId: currentQuarterSlot?.node?.id ?? null,
      }),
    );
  }, [openNode, yearNow, monthNow, currentQuarterSlot?.node?.id]);

  const openCreateProject = useCallback(() => {
    const monthId = currentMonthSlot?.node?.id;
    if (!monthId) {
      toast.warn('请先创建本月目标');
      return;
    }
    router.push({
      pathname: '/add-project',
      params: { life_month_goal_id: monthId },
    });
  }, [currentMonthSlot?.node?.id, router]);

  const [assignWeekTarget, setAssignWeekTarget] = useState<{
    weekKey: string;
    goalId: string | null;
  } | null>(null);
  const [monthAssignLineageLayers, setMonthAssignLineageLayers] = useState<
    LifeRoadAcceptanceItem[][]
  >([]);
  const [assignBusy, setAssignBusy] = useState(false);

  const monthAcceptance = useMemo(
    () => parseAcceptanceCriteria(hub.monthNode?.extra_data),
    [hub.monthNode?.extra_data],
  );

  const assignReGoal = useMemo(() => {
    const goalId = assignWeekTarget?.goalId?.trim();
    const weekKey = assignWeekTarget?.weekKey?.trim();
    if (!goalId || !weekKey) return null;
    const goals = parseWeekGoals(hub.monthNode?.extra_data);
    return weekGoalsOf(goals, weekKey).find((g) => g.id === goalId) ?? null;
  }, [assignWeekTarget, hub.monthNode?.extra_data]);

  /** 仅当前指派周已占用；重新指派时排除当前条目自身；跨周可重复指派同一月达标 */
  const assignTakenParentIds = useMemo(() => {
    const ids: string[] = [];
    const weekKey = assignWeekTarget?.weekKey?.trim();
    if (!weekKey) return ids;
    const skipGoalId = assignWeekTarget?.goalId?.trim() || null;
    const goals = parseWeekGoals(hub.monthNode?.extra_data);
    for (const g of weekGoalsOf(goals, weekKey)) {
      if (skipGoalId && g.id === skipGoalId) continue;
      const lid = g.link_item_id?.trim();
      if (lid) ids.push(lid);
    }
    return ids;
  }, [assignWeekTarget, hub.monthNode?.extra_data]);

  const closeAssignWeekFromMonth = useCallback(() => {
    if (assignBusy) return;
    setAssignWeekTarget(null);
  }, [assignBusy]);

  const prepareAssignLineage = useCallback(() => {
    void loadEditNodeAcceptanceLineage({
      kind: 'month',
      calendarYear: yearNow,
      quarter: quarterNow,
      month: monthNow,
    }).then((next) => {
      const layers: LifeRoadAcceptanceItem[][] = [];
      if (next.parentAcceptance.length) layers.push(next.parentAcceptance);
      if (next.grandparentAcceptance.length) layers.push(next.grandparentAcceptance);
      setMonthAssignLineageLayers(layers);
    });
  }, [monthNow, quarterNow, yearNow]);

  /** Hub「本周推进」：指派自月达标 → 写入周目标 → 跳转新建本周项目 */
  const openAssignWeekFromMonth = useCallback(
    (card: LifeRoadHubWeekCard) => {
      const monthNode = currentMonthSlot?.node;
      if (!monthNode?.id) {
        toast.warn('请先创建本月目标');
        return;
      }
      const weekKey = card.weekKey?.trim() || '';
      if (!weekKey) {
        toast.warn('当前周信息不可用');
        return;
      }
      const acceptance = parseAcceptanceCriteria(monthNode.extra_data);
      if (acceptance.length === 0) {
        toast.warn('请先在本月目标中添加达标清单');
        return;
      }
      setAssignWeekTarget({ weekKey, goalId: null });
      prepareAssignLineage();
    },
    [currentMonthSlot?.node, prepareAssignLineage],
  );

  /** Hub：点周目标标题 → 改名 / 重新指派 */
  const openEditWeekGoal = useCallback(
    (input: { weekKey: string; weekGoalId: string }) => {
      const monthNode = currentMonthSlot?.node;
      if (!monthNode?.id) {
        toast.warn('请先创建本月目标');
        return;
      }
      const weekKey = input.weekKey.trim();
      const goalId = input.weekGoalId.trim();
      if (!weekKey || !goalId) return;
      const acceptance = parseAcceptanceCriteria(monthNode.extra_data);
      if (acceptance.length === 0) {
        toast.warn('请先在本月目标中添加达标清单');
        return;
      }
      setAssignWeekTarget({ weekKey, goalId });
      prepareAssignLineage();
    },
    [currentMonthSlot?.node, prepareAssignLineage],
  );

  const confirmAssignWeekFromMonth = useCallback(
    (input: { linkItemId: string; text: string }) => {
      const monthNode = currentMonthSlot?.node;
      const weekKey = assignWeekTarget?.weekKey?.trim() || '';
      const editGoalId = assignWeekTarget?.goalId?.trim() || '';
      if (!monthNode?.id || !weekKey || assignBusy) return;

      void (async () => {
        setAssignBusy(true);
        try {
          const weekGoalName = input.text.trim();
          const prevGoals = parseWeekGoals(monthNode.extra_data);
          if (editGoalId) {
            const nextGoals = patchWeekGoal(prevGoals, weekKey, editGoalId, {
              text: weekGoalName,
              link_item_id: input.linkItemId,
            });
            const extra_data = writeWeekGoals(monthNode.extra_data, nextGoals);
            await writeLifeRoadNodeUpdate(monthNode.id, { extra_data });
            setAssignWeekTarget(null);
            toast.success('已更新周目标');
            void load.reload();
            return;
          }

          const nextGoals = appendWeekGoal(prevGoals, weekKey, {
            text: weekGoalName,
            linkItemId: input.linkItemId,
          });
          const createdList = weekGoalsOf(nextGoals, weekKey);
          const created = createdList[createdList.length - 1];
          const gid = created?.id?.trim() || '';
          if (!gid) throw new Error('写入周目标失败');

          const extra_data = writeWeekGoals(monthNode.extra_data, nextGoals);
          await writeLifeRoadNodeUpdate(monthNode.id, { extra_data });
          setAssignWeekTarget(null);

          // 新建指派后跳转新建页：项目名默认=周目标名；归属参数自动挂载
          const defaultName = weekGoalName.slice(0, 80);
          router.push({
            pathname: '/add-project',
            params: {
              life_month_goal_id: monthNode.id,
              life_week_key: weekKey,
              life_week_goal_id: gid,
              ...(defaultName ? { title: defaultName } : {}),
            },
          });
          void load.reload();
        } catch (e) {
          toast.error(toUserMessage(e, editGoalId ? '更新周目标失败' : '指派周目标失败'));
        } finally {
          setAssignBusy(false);
        }
      })();
    },
    [assignBusy, assignWeekTarget, currentMonthSlot?.node, load, router],
  );

  /** 已有周目标：跳转新建项目页，预填名=周目标名并带上挂载归属 */
  const openCreateProjectForWeekGoal = useCallback(
    (input: { weekKey: string; weekGoalId: string; weekGoalName: string }) => {
      const monthId = currentMonthSlot?.node?.id?.trim() || '';
      const weekKey = input.weekKey.trim();
      const weekGoalId = input.weekGoalId.trim();
      const weekGoalName = input.weekGoalName.trim();
      if (!monthId) {
        toast.warn('请先创建本月目标');
        return;
      }
      if (!weekKey || !weekGoalId) {
        toast.warn('请先创建本周目标，再挂项目');
        return;
      }
      const defaultName = weekGoalName.slice(0, 80);
      router.push({
        pathname: '/add-project',
        params: {
          life_month_goal_id: monthId,
          life_week_key: weekKey,
          life_week_goal_id: weekGoalId,
          ...(defaultName ? { title: defaultName } : {}),
        },
      });
    },
    [currentMonthSlot?.node?.id, router],
  );

  const reloadAfterImport = load.reload;
  const onWeekGoalImported = useCallback(() => {
    void reloadAfterImport();
  }, [reloadAfterImport]);

  const weekGoalImport = useWeekGoalImport({
    monthNodeId: currentMonthSlot?.node?.id?.trim() || null,
    onImported: onWeekGoalImported,
  });

  const openImportForWeekGoal = weekGoalImport.openImport;
  const openImportProjectForWeekGoal = useCallback(
    (input: {
      weekKey: string;
      weekGoalId: string;
      weekGoalName: string;
      weekLabel: string;
    }) => {
      void openImportForWeekGoal({
        weekKey: input.weekKey,
        weekLabel: input.weekLabel,
        weekGoalId: input.weekGoalId,
        weekGoalText: input.weekGoalName.trim() || '本周目标',
      });
    },
    [openImportForWeekGoal],
  );

  const openTaskOrProject = useCallback(
    (item: RoadWeekTaskItem) => {
      router.push({
        pathname: '/edit-task',
        params: { id: item.taskId },
      });
    },
    [router],
  );

  const openProject = useCallback(
    (projectId: string) => {
      router.push({ pathname: '/edit-project', params: { id: projectId } });
    },
    [router],
  );

  const onBack = useCallback(() => {
    if (viewMode === 'panorama') {
      setManualMode('hub');
      return;
    }
    router.back();
  }, [viewMode, router]);

  const onStationRef = useCallback((stationId: string, host: MeasurableStationHost | null) => {
    stationRefs.current[stationId] = host;
  }, []);

  return {
    lr,
    motionOn,
    insetsTop: insets.top,
    insetsBottom: insets.bottom,
    viewMode,
    loading: load.loading,
    syncing: load.syncing,
    syncStamp: load.syncStamp,
    model: load.model,
    yearNow,
    monthNow,
    quarterNow,
    refreshControl: load.refreshControl,
    scrollRef,
    scrollOffsetYRef,
    monthNode: hub.monthNode,
    monthTitle: hub.monthTitle,
    monthNote: hub.monthNote,
    monthProjects: hub.monthProjects,
    monthProjectProgress: hub.monthProjectProgress,
    monthProjectProgressById: load.monthProjectProgressById,
    hubContextDrawerOpen,
    qPreviewTitle: hub.qPreviewTitle,
    qPreviewShort: hub.qPreviewShort,
    currentQuarterTitle: hub.currentQuarterTitle,
    currentYearTitle: hub.currentYearTitle,
    directionBody: hub.directionBody,
    weekRangeLabel: load.weekRangeLabel,
    weekTasks: load.weekTasks,
    weekEmptyReason: load.weekEmptyReason,
    weekPagerPages: load.weekPagerPages,
    weekCenterKey: load.weekCenterKey,
    weekLoading: load.weekLoading,
    unplannedCount: load.unplannedCount,
    keywords: hub.keywords,
    selectedQuarterTab,
    revealEmptySeason,
    focusPulseId,
    unplannedProjects: load.unplannedProjects,
    unplannedCategories: load.unplannedCategories,
    unplannedTreeMap: load.unplannedTreeMap,
    reload: load.reload,
    setManualMode,
    setHubContextDrawerOpen,
    setSelectedQuarterTab,
    setRevealEmptySeason,
    openDirection,
    openNode,
    openCreateCurrentMonth,
    openCreateProject,
    openAssignWeekFromMonth,
    openEditWeekGoal,
    closeAssignWeekFromMonth,
    confirmAssignWeekFromMonth,
    openCreateProjectForWeekGoal,
    openImportProjectForWeekGoal,
    weekGoalImport,
    assignWeekTarget,
    assignReGoal,
    monthAcceptance,
    monthAssignLineageLayers,
    assignTakenParentIds,
    assignBusy,
    openTaskOrProject,
    openProject,
    commitWeekCenter: load.commitWeekCenter,
    onBack,
    onStationRef,
    currentQuarterSlot,
    currentYearBranch,
  };
}
