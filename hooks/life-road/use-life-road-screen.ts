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
import { useLifeRoadScreenLoad } from '@/hooks/life-road/use-life-road-screen-load';
import {
  getProjectById,
  updateProject,
} from '@/hooks/bridges/repositories/projects/project';
import { toast, toUserMessage } from '@/lib/app-feedback';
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
import type {
  RoadWeekTaskItem,
  RoadWeekTasksEmptyReason,
} from '@/lib/life-road/road-week-tasks';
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
  openTaskOrProject: (item: RoadWeekTaskItem) => void;
  openProject: (projectId: string) => void;
  toggleMountedProject: (projectId: string) => void;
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
      }),
    [load.direction, currentYearBranch, currentMonthSlot, currentQuarterSlot],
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

  /** 无任务的整挂项目：与任务行同款勾选，切换项目 done/todo */
  const toggleMountedProject = useCallback(
    async (projectId: string) => {
      const id = projectId.trim();
      if (!id) return;
      try {
        const row = await getProjectById(id);
        if (!row) {
          toast.warn('项目不存在或已删除');
          return;
        }
        const done = row.status === 'done' || row.status === 'completed';
        await updateProject(id, { status: done ? 'todo' : 'done' });
        await load.reload();
      } catch (e) {
        toast.error(toUserMessage(e, '更新项目失败'));
      }
    },
    [load],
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
    openTaskOrProject,
    openProject,
    toggleMountedProject,
    commitWeekCenter: load.commitWeekCenter,
    onBack,
    onStationRef,
    currentQuarterSlot,
    currentYearBranch,
  };
}
