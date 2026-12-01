/**
 * 道路主页 Hub/全景加载态（2.D.1）。
 * page-api 拉取、本地 rebuild、focus/pull 刷新；主 Hook 只接线。
 */
import {
  fetchLifeRoadPageData,
  formatLifeRoadSyncStamp,
  rebuildLifeRoadSlice,
  type LifeRoadRebuildSlice,
} from '@/hooks/life-road/life-road-road-aggregation';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage } from '@/lib/app-feedback';
import type { RoadMindMapModel } from '@/lib/life-road/life-road-tree';
import type {
  RoadWeekTaskItem,
  RoadWeekTasksEmptyReason,
} from '@/lib/life-road/road-week-tasks';
import type { LifeDirectionRow } from '@/lib/repositories/life-road/life-direction.types';
import type { RoadProjectTreeItem } from '@/components/life-road/RoadProjectTaskTreeList';
import type { ProjectCategoryRow } from '@/lib/repositories/projects/project.types';
import type { TaskTreeNode } from '@/lib/repositories/tasks/task';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

export const LIFE_ROAD_PAGE_KEY = 'life-road';

export function useLifeRoadScreenLoad() {
  const { wrapLoad } = usePageApiSync(LIFE_ROAD_PAGE_KEY);

  const [direction, setDirection] = useState<LifeDirectionRow | null>(null);
  const [model, setModel] = useState<RoadMindMapModel | null>(null);
  const [unplannedCount, setUnplannedCount] = useState(0);
  const [unplannedProjects, setUnplannedProjects] = useState<RoadProjectTreeItem[]>([]);
  const [unplannedCategories, setUnplannedCategories] = useState<ProjectCategoryRow[]>([]);
  const [unplannedTreeMap, setUnplannedTreeMap] = useState<Record<string, TaskTreeNode[]>>({});
  const [weekTasks, setWeekTasks] = useState<RoadWeekTaskItem[]>([]);
  const [weekRangeLabel, setWeekRangeLabel] = useState('');
  const [weekEmptyReason, setWeekEmptyReason] =
    useState<RoadWeekTasksEmptyReason>('no_month_goal');
  const [weekLoading, setWeekLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [syncStamp, setSyncStamp] = useState(() => formatLifeRoadSyncStamp());

  const applySlice = useCallback((slice: LifeRoadRebuildSlice) => {
    setDirection(slice.direction);
    setUnplannedCount(slice.unplannedCount);
    setUnplannedProjects(slice.unplannedProjects);
    setUnplannedCategories(slice.unplannedCategories);
    setUnplannedTreeMap(slice.unplannedTreeMap);
    setModel(slice.model);
    setWeekTasks(slice.weekTasks);
    setWeekRangeLabel(slice.weekRangeLabel);
    setWeekEmptyReason(slice.weekEmptyReason);
  }, []);

  const rebuild = useCallback(async () => {
    setWeekLoading(true);
    try {
      const slice = await rebuildLifeRoadSlice();
      applySlice(slice);
    } finally {
      setWeekLoading(false);
    }
  }, [applySlice]);

  const reload = useCallback(
    async (force = false) => {
      setLoading(true);
      setSyncing(true);
      try {
        await wrapLoad(async () => {
          await fetchLifeRoadPageData({ serverFallback: true });
          await rebuild();
        }, force);
      } catch (e) {
        try {
          await rebuild();
        } catch {
          /* ignore */
        }
        toast.error(toUserMessage(e, '道路加载失败'));
      } finally {
        setLoading(false);
        setSyncing(false);
        setSyncStamp(formatLifeRoadSyncStamp());
      }
    },
    [rebuild, wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(LIFE_ROAD_PAGE_KEY, () => reload(true));

  useFocusEffect(
    useCallback(() => {
      void reload(false);
    }, [reload]),
  );

  return {
    direction,
    model,
    unplannedCount,
    unplannedProjects,
    unplannedCategories,
    unplannedTreeMap,
    weekTasks,
    weekRangeLabel,
    weekEmptyReason,
    weekLoading,
    loading,
    syncing,
    syncStamp,
    reload,
    refreshControl,
  };
}

export type LifeRoadScreenLoadModel = ReturnType<typeof useLifeRoadScreenLoad>;
