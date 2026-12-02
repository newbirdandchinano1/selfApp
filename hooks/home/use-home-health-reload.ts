/**
 * 首页健康 page-api 拉数 / 本地查询接线。
 * 收拢：默认用户态、健康切片 reload、提醒条；主 Hook 只消费本门面。
 */
import {
  loadDefaultHomeUser,
  loadHomeHealthSliceForUser,
  peekHomeHealthSliceForUser,
  formatLocalYmd,
  pickHealthRecordsForYmd,
  sumHealthRecordsDayTotals,
} from '@/hooks/home/home-health-aggregation';
import { useLocalQuery } from '@/hooks/use-local-query';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { usePageFocusReload } from '@/hooks/use-page-focus-reload';
import { ensureDailyAiIntakeTargetsForToday, type DailyAiIntakeTargetsRow } from '@/lib/home/daily-intake-ai-targets';
import { getHealthIntakeReminderStatusSummary } from '@/lib/home/health-intake-reminder-notifications';
import { listUiRefreshTables } from '@/lib/page-api-scope';
import { markTabHomeUiLoadEnd, markTabHomeUiLoadStart } from '@/lib/page-api-ui-load-timing';
import { clearPageLoadedInSession, shouldSkipPageFocusApiRefresh } from '@/lib/page-api-session';
import type { HealthIntakeDayTotals, HealthRecordRow } from '@/lib/repositories/health/health.types';
import type { HomeHealthSlice } from '@/lib/repositories/health/health';
import { subscribeDefaultUserUpdates } from '@/lib/repositories/users/user';
import type { UserRow } from '@/lib/repositories/users/user.types';
import {
  loadAllQuickAddItems,
  loadSelectedQuickAddItems,
  type QuickAddCardItem,
} from '@/lib/home/quick-add-cards';
import { useFocusEffect } from 'expo-router';
import React from 'react';

export const HOME_PAGE_API_KEY = 'tabs/index';
const LOCAL_TABLES = listUiRefreshTables(HOME_PAGE_API_KEY);

export type HomeHealthReloadResult = { sliceEmpty: boolean };

export type UseHomeHealthReloadDeps = {
  weekAnchorDate: Date;
  selectedDate: Date;
  calendarTodayYmd: string;
  /** 摄入目标变更时重刷提醒条 */
  intakeTargetTick: number;
  setQuickAddItems: (items: QuickAddCardItem[]) => void;
  setQuickAddCatalog: (items: QuickAddCardItem[]) => void;
  setDailyAiTargets: (row: DailyAiIntakeTargetsRow | null) => void;
  setDailyAiLoading: (loading: boolean) => void;
};

export function useHomeHealthReload(deps: UseHomeHealthReloadDeps) {
  const {
    weekAnchorDate,
    selectedDate,
    calendarTodayYmd,
    intakeTargetTick,
    setQuickAddItems,
    setQuickAddCatalog,
    setDailyAiTargets,
    setDailyAiLoading,
  } = deps;

  const { wrapLoad, resetSync } = usePageApiSync(HOME_PAGE_API_KEY);
  /** 用户在本页做过写操作后调用，下次聚焦时再从后端全量拉取 */
  const markPageDirty = resetSync;
  const reloadPageRef = React.useRef<((forceRefresh?: boolean) => Promise<void>) | null>(null);
  const weekAnchorYmdRef = React.useRef(formatLocalYmd(weekAnchorDate));
  const emptyLocalEscalatedRef = React.useRef(false);

  const [user, setUser] = React.useState<UserRow | null>(null);
  const loadUser = React.useCallback(async () => {
    const data = await loadDefaultHomeUser();
    setUser(data);
    return data;
  }, []);

  const [pageLoadError, setPageLoadError] = React.useState<string | null>(null);
  const [pageLoadRetrying, setPageLoadRetrying] = React.useState(false);
  /** 同步状态行：本地优先 · HH:mm 已同步 */
  const [lastSyncedAt, setLastSyncedAt] = React.useState<Date | null>(null);
  /** 首次数据未就绪前展示骨架屏，避免显示全 0 假数据 */
  const [initialHealthLoadPending, setInitialHealthLoadPending] = React.useState(true);
  /** 云端失败且尚无成功加载过时，保持骨架 + 错误条（设计稿 15） */
  const [forceFailureSkeleton, setForceFailureSkeleton] = React.useState(false);
  const everLoadedHealthRef = React.useRef(false);

  const [healthRecords, setHealthRecords] = React.useState<HealthRecordRow[]>([]);
  const [prevWeekHealthRecords, setPrevWeekHealthRecords] = React.useState<HealthRecordRow[]>([]);
  /** 选中日在本地库中各维度摄入合计（同日多条 health_records 会相加）。 */
  const [selectedDayIntakeTotals, setSelectedDayIntakeTotals] =
    React.useState<HealthIntakeDayTotals | null>(null);
  /** 选中日的原始记录行（用于摄入时间线）。 */
  const [selectedDayRecords, setSelectedDayRecords] = React.useState<HealthRecordRow[]>([]);

  /** 健康提醒状态行（下次提醒 / 已达标 / 稍后再说） */
  const [healthReminderLine, setHealthReminderLine] = React.useState<string | null>(null);
  const refreshHealthReminderLine = React.useCallback(async () => {
    try {
      const summary = await getHealthIntakeReminderStatusSummary();
      setHealthReminderLine(summary.line);
    } catch (e) {
      console.warn('加载健康提醒状态失败', e);
      setHealthReminderLine(null);
    }
  }, []);

  const applySlice = React.useCallback((slice: HomeHealthSlice) => {
    setHealthRecords(slice.week);
    setPrevWeekHealthRecords(slice.prevWeek);
    setSelectedDayIntakeTotals(slice.dayTotals);
    setSelectedDayRecords(slice.dayRecords);
  }, []);

  /** 写操作后按当前周锚/选中日重读切片 */
  const refreshHealthSlice = React.useCallback(
    async (uid: string) => {
      const slice = await loadHomeHealthSliceForUser(uid, weekAnchorDate, selectedDate);
      applySlice(slice);
      return slice;
    },
    [applySlice, selectedDate, weekAnchorDate],
  );

  const reload = React.useCallback(
    async (forceRefresh = false): Promise<false | HomeHealthReloadResult> => {
      // 骨架占位：用本地 peek（非权威）。权威数据仍走下方 REST。
      try {
        const interim = await peekHomeHealthSliceForUser(
          'default',
          weekAnchorDate,
          selectedDate,
        );
        const interimEmpty = interim.week.length === 0 && interim.prevWeek.length === 0;
        if (!interimEmpty) {
          applySlice(interim);
          everLoadedHealthRef.current = true;
          setInitialHealthLoadPending(false);
          markTabHomeUiLoadEnd(HOME_PAGE_API_KEY);
          setForceFailureSkeleton(false);
        }
      } catch (e) {
        if (__DEV__) console.warn('[health] 本地 peek 失败，继续 REST', e);
      }

      const currentUser = await loadDefaultHomeUser();
      setUser(currentUser);
      if (!currentUser?.id) {
        setDailyAiTargets(null);
        setDailyAiLoading(false);
        return false;
      }

      let healthLoaded = false;
      let sliceEmpty = true;
      try {
        // 后端优先：REST 结果覆盖占位
        const slice = await loadHomeHealthSliceForUser(
          currentUser.id,
          weekAnchorDate,
          selectedDate,
        );
        applySlice(slice);
        sliceEmpty = slice.week.length === 0 && slice.prevWeek.length === 0;
        healthLoaded = true;
        everLoadedHealthRef.current = true;
        setInitialHealthLoadPending(false);
        markTabHomeUiLoadEnd(HOME_PAGE_API_KEY);
        setForceFailureSkeleton(false);
      } catch (fallbackError) {
        console.warn('健康数据加载失败', fallbackError);
        return false;
      }

      try {
        const [selectedItems, catalog] = await Promise.all([
          loadSelectedQuickAddItems(),
          loadAllQuickAddItems(),
        ]);
        setQuickAddItems(selectedItems);
        setQuickAddCatalog(catalog);
      } catch (e) {
        console.warn('加载快捷卡片失败，保留当前展示', e);
      }

      // AI 日目标不堵首屏：仅进入页时后台刷新；下拉刷新跳过
      if (!forceRefresh) {
        setDailyAiLoading(true);
        void ensureDailyAiIntakeTargetsForToday({
          user: currentUser,
          todayYmd: calendarTodayYmd,
          healthRecordsSkipFetch: healthLoaded,
        })
          .then((r) => {
            if (r.status === 'cached' || r.status === 'fresh') {
              setDailyAiTargets(r.row);
            } else {
              setDailyAiTargets(null);
            }
          })
          .catch((e) => {
            console.warn('AI 日目标后台刷新失败', e);
            setDailyAiTargets(null);
          })
          .finally(() => {
            setDailyAiLoading(false);
          });
      }

      return { sliceEmpty };
    },
    [
      applySlice,
      calendarTodayYmd,
      selectedDate,
      setDailyAiLoading,
      setDailyAiTargets,
      setQuickAddCatalog,
      setQuickAddItems,
      weekAnchorDate,
    ],
  );

  const reloadPage = React.useCallback(
    async (forceRefresh = false) => {
      if (forceRefresh) setPageLoadRetrying(true);
      markTabHomeUiLoadStart(HOME_PAGE_API_KEY, { forceRefresh });
      try {
        const result = await wrapLoad(async () => reload(forceRefresh), forceRefresh);
        const fnResult = result.fnResult as false | HomeHealthReloadResult | undefined;

        if (!result.ok || fnResult === false) {
          setPageLoadError('云端数据加载失败');
          setInitialHealthLoadPending(false);
          markTabHomeUiLoadEnd(HOME_PAGE_API_KEY);
          setForceFailureSkeleton(!everLoadedHealthRef.current);
          return;
        }

        everLoadedHealthRef.current = true;
        if (result.restFailed) {
          setPageLoadError('云端数据加载失败');
          setForceFailureSkeleton(false);
        } else {
          setPageLoadError(null);
          setForceFailureSkeleton(false);
          setLastSyncedAt(new Date());
        }
        setInitialHealthLoadPending(false);
        markTabHomeUiLoadEnd(HOME_PAGE_API_KEY);

        // 本地空库：走 SyncManager bootstrap/pull，禁止页面 REST 冒充同步
        if (!forceRefresh && !result.restFailed && fnResult?.sliceEmpty && !emptyLocalEscalatedRef.current) {
          emptyLocalEscalatedRef.current = true;
          clearPageLoadedInSession(HOME_PAGE_API_KEY);
          const { refreshFromUser } = await import('@/lib/sync-manager');
          // 不 await：空库升级同步在后台跑，避免再堵骨架
          void refreshFromUser()
            .then(() => reloadPage(false))
            .catch((e) => console.warn('空库升级同步失败', e));
        }
      } finally {
        if (forceRefresh) setPageLoadRetrying(false);
      }
    },
    [reload, wrapLoad],
  );
  reloadPageRef.current = reloadPage;

  const { refreshControl } = usePagePullRefresh(HOME_PAGE_API_KEY, reloadPage);

  usePageFocusReload(
    HOME_PAGE_API_KEY,
    () => {
      void reloadPageRef.current?.(false).catch((e) => console.warn('刷新健康页数据失败', e));
    },
    { observeLocal: false },
  );
  useLocalQuery(LOCAL_TABLES, () => {
    void reloadPageRef.current?.(false).catch((e) => console.warn('刷新健康页数据失败', e));
  });

  /** 聚焦时按会话标记决定是否重读用户；订阅用户资料变更 */
  useFocusEffect(
    React.useCallback(() => {
      let cancelled = false;
      const refreshUser = async () => {
        const data = await loadDefaultHomeUser();
        if (!cancelled) setUser(data);
      };

      if (!shouldSkipPageFocusApiRefresh(HOME_PAGE_API_KEY)) {
        void loadUser();
      }
      const unsubscribe = subscribeDefaultUserUpdates(() => {
        void refreshUser();
      });

      return () => {
        cancelled = true;
        unsubscribe();
      };
    }, [loadUser]),
  );

  useFocusEffect(
    React.useCallback(() => {
      let cancelled = false;
      void refreshHealthReminderLine().then(() => {
        if (cancelled) return;
      });
      return () => {
        cancelled = true;
      };
    }, [refreshHealthReminderLine]),
  );

  React.useEffect(() => {
    void refreshHealthReminderLine();
  }, [refreshHealthReminderLine, healthRecords, intakeTargetTick, calendarTodayYmd]);

  /** 切换周视图时重新拉取该周数据（不依赖 focus，避免切 Tab 误触发） */
  React.useEffect(() => {
    if (!user?.id) return;
    const ymd = formatLocalYmd(weekAnchorDate);
    if (weekAnchorYmdRef.current === ymd) return;
    weekAnchorYmdRef.current = ymd;
    if (!shouldSkipPageFocusApiRefresh(HOME_PAGE_API_KEY)) return;
    void reloadPageRef.current?.();
  }, [user?.id, weekAnchorDate]);

  /** 切换选中日时从已加载的周数据中切日视图，无需重复请求 REST */
  React.useEffect(() => {
    const ymd = formatLocalYmd(selectedDate);
    const dayRecords = pickHealthRecordsForYmd(ymd, healthRecords, prevWeekHealthRecords);
    setSelectedDayRecords(dayRecords);
    setSelectedDayIntakeTotals(dayRecords.length > 0 ? sumHealthRecordsDayTotals(dayRecords) : null);
  }, [selectedDate, healthRecords, prevWeekHealthRecords]);

  const clearHomePageSession = React.useCallback(() => {
    clearPageLoadedInSession(HOME_PAGE_API_KEY);
  }, []);

  const forceSyncThenReload = React.useCallback(
    async (forceRefresh: boolean) => {
      clearPageLoadedInSession(HOME_PAGE_API_KEY);
      const { refreshFromUser } = await import('@/lib/sync-manager');
      await refreshFromUser();
      await reloadPage(forceRefresh);
    },
    [reloadPage],
  );

  const shouldSkipFocusUserRefresh = React.useCallback(
    () => shouldSkipPageFocusApiRefresh(HOME_PAGE_API_KEY),
    [],
  );

  return {
    user,
    setUser,
    loadUser,
    healthRecords,
    prevWeekHealthRecords,
    selectedDayIntakeTotals,
    selectedDayRecords,
    healthReminderLine,
    setHealthReminderLine,
    refreshHealthReminderLine,
    pageLoadError,
    pageLoadRetrying,
    lastSyncedAt,
    initialHealthLoadPending,
    forceFailureSkeleton,
    markPageDirty,
    reloadPage,
    reloadPageRef,
    refreshControl,
    refreshHealthSlice,
    clearHomePageSession,
    forceSyncThenReload,
    shouldSkipFocusUserRefresh,
    HOME_PAGE_API_KEY,
  };
}

export type HomeHealthReloadModel = ReturnType<typeof useHomeHealthReload>;
