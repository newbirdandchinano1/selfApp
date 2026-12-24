/**
 * 道路主页 Hub/全景加载态（2.D.1）。
 * page-api 拉取、本地 rebuild、focus/pull 刷新；主 Hook 只接线。
 * 已有数据时静默 rebuild，避免「本周推进」列表被 weekLoading 转圈闪一下。
 * 「本周推进」默认落在本周；左右滑切周时按 centerWeekKey 重装三页切片。
 */
import {
  fetchLifeRoadPageData,
  formatLifeRoadSyncStamp,
  rebuildLifeRoadSlice,
  type LifeRoadHubWeekCard,
  type LifeRoadRebuildSlice,
} from '@/hooks/life-road/life-road-road-aggregation';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { usePageFocusReload } from '@/hooks/use-page-focus-reload';
import { toast, toUserMessage } from '@/lib/app-feedback';
import type { MonthProjectProgress } from '@/lib/life-road/month-project-progress';
import type { RoadMindMapModel } from '@/lib/life-road/life-road-tree';
import type {
  RoadWeekTaskItem,
  RoadWeekTasksEmptyReason,
} from '@/lib/life-road/road-week-tasks';
import type { LifeDirectionRow } from '@/lib/repositories/life-road/life-direction.types';
import type { RoadProjectTreeItem } from '@/components/life-road/RoadProjectTaskTreeList';
import type { ProjectCategoryRow } from '@/lib/repositories/projects/project.types';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import { useCallback, useRef, useState } from 'react';

export const LIFE_ROAD_PAGE_KEY = 'life-road';

export function useLifeRoadScreenLoad() {
  const { wrapLoad } = usePageApiSync(LIFE_ROAD_PAGE_KEY);

  const [direction, setDirection] = useState<LifeDirectionRow | null>(null);
  const [model, setModel] = useState<RoadMindMapModel | null>(null);
  const [monthProjectProgressById, setMonthProjectProgressById] = useState<
    Record<string, MonthProjectProgress>
  >({});
  const [unplannedCount, setUnplannedCount] = useState(0);
  const [unplannedProjects, setUnplannedProjects] = useState<RoadProjectTreeItem[]>([]);
  const [unplannedCategories, setUnplannedCategories] = useState<ProjectCategoryRow[]>([]);
  const [unplannedTreeMap, setUnplannedTreeMap] = useState<Record<string, TaskTreeNode[]>>({});
  const [weekTasks, setWeekTasks] = useState<RoadWeekTaskItem[]>([]);
  const [weekRangeLabel, setWeekRangeLabel] = useState('');
  const [weekEmptyReason, setWeekEmptyReason] =
    useState<RoadWeekTasksEmptyReason>('no_month_goal');
  const [weekPagerPages, setWeekPagerPages] = useState<LifeRoadHubWeekCard[]>([]);
  const [weekCenterKey, setWeekCenterKey] = useState('');
  const [weekLoading, setWeekLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncStamp, setSyncStamp] = useState(() => formatLifeRoadSyncStamp());

  const modelRef = useRef<RoadMindMapModel | null>(null);
  modelRef.current = model;
  const weekCenterKeyRef = useRef('');
  weekCenterKeyRef.current = weekCenterKey;

  const applySlice = useCallback((slice: LifeRoadRebuildSlice) => {
    setDirection(slice.direction);
    setUnplannedCount(slice.unplannedCount);
    setUnplannedProjects(slice.unplannedProjects);
    setUnplannedCategories(slice.unplannedCategories);
    setUnplannedTreeMap(slice.unplannedTreeMap);
    setModel(slice.model);
    setMonthProjectProgressById(slice.monthProjectProgressById);
    setWeekTasks(slice.weekTasks);
    setWeekRangeLabel(slice.weekRangeLabel);
    setWeekEmptyReason(slice.weekEmptyReason);
    setWeekPagerPages(slice.weekPagerPages);
    setWeekCenterKey(slice.weekCenterKey);
  }, []);

  const rebuild = useCallback(
    async (centerWeekKey?: string | null) => {
      // 首次无 model 才亮本周转圈；后续保持旧列表，避免闪一下
      const showWeekSpinner = modelRef.current == null;
      if (showWeekSpinner) setWeekLoading(true);
      try {
        const key =
          centerWeekKey !== undefined ? centerWeekKey : weekCenterKeyRef.current || null;
        const slice = await rebuildLifeRoadSlice({ centerWeekKey: key });
        applySlice(slice);
      } finally {
        if (showWeekSpinner) setWeekLoading(false);
      }
    },
    [applySlice],
  );

  const commitWeekCenter = useCallback(
    async (nextWeekKey: string) => {
      const key = nextWeekKey.trim();
      if (!key || key === weekCenterKeyRef.current) return;
      // 切周静默重装三页，避免横滑后中间页闪转圈
      await rebuild(key);
    },
    [rebuild],
  );

  const reload = useCallback(
    async (force = false) => {
      const isInitial = modelRef.current == null;
      if (isInitial) setLoading(true);
      setSyncing(true);
      try {
        await wrapLoad(async () => {
          await fetchLifeRoadPageData({ serverFallback: true });
          // 历史只在本机的节点（含月达标清单）补传到服务端；不挡 Hub 展示
          const { pushLocalLifeRoadNodesToServer } = await import(
            '@/lib/life-road/push-local-life-road-nodes'
          );
          void pushLocalLifeRoadNodesToServer();
          // 首次进入不带 center → 默认本周；之后 focus/pull 保持当前选中周
          await rebuild(isInitial ? null : weekCenterKeyRef.current || null);
        }, force);
      } catch (e) {
        try {
          await rebuild(isInitial ? null : weekCenterKeyRef.current || null);
        } catch {
          /* ignore */
        }
        toast.error(toUserMessage(e, '道路加载失败'));
      } finally {
        if (isInitial) setLoading(false);
        setSyncing(false);
        setSyncStamp(formatLifeRoadSyncStamp());
      }
    },
    [rebuild, wrapLoad],
  );

  const reloadRef = useRef(reload);
  reloadRef.current = reload;

  const { refreshControl } = usePagePullRefresh(LIFE_ROAD_PAGE_KEY, () =>
    reloadRef.current(true),
  );

  usePageFocusReload(LIFE_ROAD_PAGE_KEY, (force) => {
    void reloadRef.current(Boolean(force));
  });

  return {
    direction,
    model,
    monthProjectProgressById,
    unplannedCount,
    unplannedProjects,
    unplannedCategories,
    unplannedTreeMap,
    weekTasks,
    weekRangeLabel,
    weekEmptyReason,
    weekPagerPages,
    weekCenterKey,
    weekLoading,
    loading,
    syncing,
    syncStamp,
    reload,
    commitWeekCenter,
    refreshControl,
  };
}

export type LifeRoadScreenLoadModel = ReturnType<typeof useLifeRoadScreenLoad>;
