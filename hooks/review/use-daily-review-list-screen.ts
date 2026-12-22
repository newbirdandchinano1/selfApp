/** 日复盘列表页业务状态（1.F.2a）：周期快照加载、下拉刷新、聚焦跳日。 */
import {
  getYesterdayYmd,
  loadReviewPeriodSnapshot,
  type DailyEntry,
} from '@/hooks/review/review-utils';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { resetPageApiSession, shouldSkipPageFocusApiRefresh } from '@/lib/page-api-session';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import { useDailyReviewOpenClock } from '@/hooks/review/use-daily-review-open-clock';
import type { DailyReviewOpenClock } from '@/lib/review/daily-review-reminder-settings';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import type { RefreshControlProps } from 'react-native';

const PAGE_API_KEY = 'daily-review';

export type DailyReviewListScreenModel = {
  loading: boolean;
  dailyEntries: DailyEntry[];
  dailyTemplate: ReviewDimensionTemplate[];
  dailyPeriodLabel: string;
  reviewCycleEndYmd: string;
  configuredDow: number | null;
  todayYmd: string;
  yesterdayYmd: string;
  openClock: DailyReviewOpenClock;
  openTick: number;
  refreshControl: React.ReactElement<RefreshControlProps>;
  openDay: (ymd: string) => void;
  goBack: () => void;
};

export function useDailyReviewListScreen(): DailyReviewListScreenModel {
  const router = useRouter();
  const { logicalTodayYmd: todayYmd } = usePageDayBoundary('review');
  const { openClock, openTick } = useDailyReviewOpenClock(todayYmd, todayYmd);
  const params = useLocalSearchParams<{ focusYmd?: string | string[] }>();
  const focusYmdParam = Array.isArray(params.focusYmd) ? params.focusYmd[0] : params.focusYmd;
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);

  const [loading, setLoading] = useState(true);
  const [dailyEntries, setDailyEntries] = useState<DailyEntry[]>([]);
  const [dailyTemplate, setDailyTemplate] = useState<ReviewDimensionTemplate[]>([]);
  const [dailyPeriodLabel, setDailyPeriodLabel] = useState('');
  const [reviewCycleEndYmd, setReviewCycleEndYmd] = useState('');
  const [configuredDow, setConfiguredDow] = useState<number | null>(null);

  const yesterdayYmd = getYesterdayYmd(todayYmd);

  const reload = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      try {
        await wrapLoad(async () => {
          const snapshot = await loadReviewPeriodSnapshot(todayYmd);
          setDailyEntries(snapshot.dailyEntries);
          setDailyTemplate(snapshot.dailyTemplate);
          setDailyPeriodLabel(snapshot.dailyPeriodLabel);
          setReviewCycleEndYmd(snapshot.reviewCycleEndYmd);
          setConfiguredDow(snapshot.configuredDow);
        }, forceRefresh);
      } catch {
        setDailyEntries([]);
      } finally {
        setLoading(false);
      }
    },
    [todayYmd, wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  useFocusEffect(
    useCallback(() => {
      if (shouldSkipPageFocusApiRefresh(PAGE_API_KEY)) {
        setLoading(false);
        return;
      }
      void reload();
    }, [reload]),
  );

  useEffect(() => {
    return () => resetPageApiSession(PAGE_API_KEY);
  }, []);

  const openDay = useCallback(
    (ymd: string) => {
      router.push({ pathname: '/daily-review/[ymd]', params: { ymd } });
    },
    [router],
  );

  useEffect(() => {
    if (loading || !focusYmdParam?.trim()) return;
    const ymd = focusYmdParam.trim();
    if (!dailyEntries.some(e => e.ymd === ymd)) return;
    openDay(ymd);
  }, [loading, focusYmdParam, dailyEntries, openDay]);

  const goBack = useCallback(() => {
    router.back();
  }, [router]);

  return {
    loading,
    dailyEntries,
    dailyTemplate,
    dailyPeriodLabel,
    reviewCycleEndYmd,
    configuredDow,
    todayYmd,
    yesterdayYmd,
    openClock,
    openTick,
    refreshControl,
    openDay,
    goBack,
  };
}