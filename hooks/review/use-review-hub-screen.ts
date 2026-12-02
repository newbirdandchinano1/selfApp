/**
 * 复盘 Hub 业务 Hook（2.F.5）：无 JSX。
 * 加载/洞察/导航 → 本 Hook；纯文案派生 → review-hub-derived。
 */
import {
  countDailyReviewStreak,
  countFilledDailyEntries,
  getYesterdayYmd,
  isoWeekNumber,
  loadDailyStreakEntries,
  loadReviewPeriodSnapshot,
  type DailyEntry,
} from '@/hooks/review/review-utils';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import {
  buildReviewHubHeaderDateLabel,
  buildReviewHubHeaderSubtitle,
  buildReviewHubWeeklyHint,
  clockNow,
  resolveReviewHubInsightsScope,
  resolveReviewHubScopeFromFocus,
  reviewHubInsightsScopeLabel,
  REVIEW_HUB_PAGE_API_KEY,
  REVIEW_HUB_SCOPE_OPTIONS_BASE,
  type ReviewHubScope,
} from '@/hooks/review/review-hub-derived';
import { useLocalQuery } from '@/hooks/use-local-query';
import { useNotificationSourceBadges } from '@/hooks/use-notification-source-badges';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { usePageFocusReload } from '@/hooks/use-page-focus-reload';
import type { ReviewPeriodInsightsResult } from '@/lib/ai-api-client';
import { toUserMessage } from '@/lib/app-feedback';
import { listUiRefreshTables } from '@/lib/page-api-scope';
import { markTabHomeUiLoadEnd, markTabHomeUiLoadStart } from '@/lib/page-api-ui-load-timing';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import { acknowledgeInboxSources } from '@/lib/repositories/notifications/notification-inbox';
import { hrefForReviewAiSuggestion } from '@/lib/review/review-ai-quick-create';
import type { ReviewAiSuggestion, ReviewAiSuggestionAction } from '@/lib/review/review-ai-sections';
import { buildReviewPeriodInsightPeriods } from '@/lib/review/review-period-insights';
import { resetTabBarAutoHide } from '@/lib/tab-bar-auto-hide';
import { periodInsightsReview } from '@/lib/zhipu-image-parse';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, type RefreshControlProps } from 'react-native';

const LOCAL_TABLES = listUiRefreshTables(REVIEW_HUB_PAGE_API_KEY);

export type { ReviewHubScope };

export type ReviewHubScopeOption = {
  value: ReviewHubScope;
  label: string;
  badge: boolean;
};

export type ReviewHubScreenModel = {
  pageApiKey: string;
  scope: ReviewHubScope;
  scopeOptions: ReviewHubScopeOption[];
  loading: boolean;
  entries: DailyEntry[];
  dailyTemplate: ReviewDimensionTemplate[];
  todayYmd: string;
  yesterdayYmd: string;
  filledCount: number;
  totalCount: number;
  streak: number;
  configuredDow: number | null;
  reviewCycleEndYmd: string;
  lastSyncLabel: string | null;
  weekNumber: number;
  headerDateLabel: string;
  weeklyHint: string | null;
  refreshControl: React.ReactElement<RefreshControlProps>;
  moreOpen: boolean;
  moreAnim: Animated.Value;
  insightsOpen: boolean;
  insightsBusy: boolean;
  insightsError: string | null;
  insightsData: ReviewPeriodInsightsResult | null;
  insightsScopeLabel: string;
  onChangeScope: (next: ReviewHubScope) => void;
  openDay: (ymd: string) => void;
  openHeaderMore: () => void;
  closeHeaderMore: () => void;
  openTemplate: () => void;
  openCalendar: () => void;
  openSettings: () => void;
  openPeriodInsights: () => void;
  closeInsights: () => void;
  runPeriodInsights: () => void;
  onAddInsightSuggestion: (suggestion: ReviewAiSuggestion, action: ReviewAiSuggestionAction) => void;
  registerWeeklyReload: (fn: () => Promise<void>) => void;
  registerMonthlyReload: (fn: () => Promise<void>) => void;
  setMonthLabel: (label: string) => void;
  switchToMonthly: () => void;
};

export function useReviewHubScreen(): ReviewHubScreenModel {
  const router = useRouter();
  const { logicalTodayYmd: todayYmd } = usePageDayBoundary('review');
  const { wrapLoad } = usePageApiSync(REVIEW_HUB_PAGE_API_KEY);
  const sourceBadges = useNotificationSourceBadges();
  const params = useLocalSearchParams<{ focus?: string | string[] }>();
  const focusRaw = Array.isArray(params.focus) ? params.focus[0] : params.focus;
  const focusParam = (focusRaw ?? '').trim().toLowerCase();

  const [scope, setScope] = useState<ReviewHubScope>(() =>
    resolveReviewHubScopeFromFocus(focusParam),
  );

  const scopeOptions = useMemo(
    () =>
      REVIEW_HUB_SCOPE_OPTIONS_BASE.map(opt => ({
        ...opt,
        badge:
          opt.value === 'daily'
            ? sourceBadges.hasAnchor('daily-review')
            : opt.value === 'weekly'
              ? sourceBadges.hasAnchor('weekly-review')
              : false,
      })),
    [sourceBadges],
  );

  const acknowledgeReviewScope = useCallback((next: ReviewHubScope) => {
    if (next === 'daily') {
      void acknowledgeInboxSources({ anchors: ['daily-review'] });
    } else if (next === 'weekly') {
      void acknowledgeInboxSources({ anchors: ['weekly-review'] });
    }
  }, []);

  useEffect(() => {
    if (focusParam === 'weekly') {
      setScope('weekly');
      acknowledgeReviewScope('weekly');
    } else if (focusParam === 'monthly') {
      setScope('monthly');
    } else if (focusParam === 'daily') {
      setScope('daily');
      acknowledgeReviewScope('daily');
    }
  }, [acknowledgeReviewScope, focusParam]);

  const [loading, setLoading] = useState(true);
  const [weekRangeLabel, setWeekRangeLabel] = useState('');
  const [monthLabel, setMonthLabel] = useState('');
  const [lastSyncLabel, setLastSyncLabel] = useState<string | null>(null);
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [dailyTemplate, setDailyTemplate] = useState<ReviewDimensionTemplate[]>([]);
  const [reviewCycleEndYmd, setReviewCycleEndYmd] = useState('');
  const [configuredDow, setConfiguredDow] = useState<number | null>(null);
  const [streakEntries, setStreakEntries] = useState<DailyEntry[]>([]);
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreAnim] = useState(() => new Animated.Value(0));
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [insightsBusy, setInsightsBusy] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [insightsData, setInsightsData] = useState<ReviewPeriodInsightsResult | null>(null);

  const scopeRef = useRef(scope);
  const weeklyReloadRef = useRef<(() => Promise<void>) | null>(null);
  const monthlyReloadRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    scopeRef.current = scope;
  }, [scope]);

  useEffect(() => {
    resetTabBarAutoHide();
  }, [scope]);

  const reloadSnapshot = useCallback(
    async (forceRefresh = false) => {
      markTabHomeUiLoadStart(REVIEW_HUB_PAGE_API_KEY, { forceRefresh });
      try {
        await wrapLoad(async () => {
          const snapshot = await loadReviewPeriodSnapshot(todayYmd);
          setWeekRangeLabel(snapshot.weekRangeLabel);
          setEntries(snapshot.dailyEntries);
          setDailyTemplate(snapshot.dailyTemplate);
          setReviewCycleEndYmd(snapshot.reviewCycleEndYmd);
          setConfiguredDow(snapshot.configuredDow);
          setLastSyncLabel(clockNow());

          const streak = await loadDailyStreakEntries(todayYmd).catch(() => []);
          setStreakEntries(streak);
        }, forceRefresh);
      } finally {
        setLoading(false);
        markTabHomeUiLoadEnd(REVIEW_HUB_PAGE_API_KEY);
      }
    },
    [todayYmd, wrapLoad],
  );

  const reload = useCallback(
    async (forceRefresh = false) => {
      await reloadSnapshot(forceRefresh);
      if (scopeRef.current === 'weekly') {
        await weeklyReloadRef.current?.();
      } else if (scopeRef.current === 'monthly') {
        await monthlyReloadRef.current?.();
      }
    },
    [reloadSnapshot],
  );

  const registerWeeklyReload = useCallback((fn: () => Promise<void>) => {
    weeklyReloadRef.current = fn;
  }, []);
  const registerMonthlyReload = useCallback((fn: () => Promise<void>) => {
    monthlyReloadRef.current = fn;
  }, []);

  const { refreshControl } = usePagePullRefresh(REVIEW_HUB_PAGE_API_KEY, reload);
  usePageFocusReload(REVIEW_HUB_PAGE_API_KEY, forceRefresh => reload(forceRefresh ?? false), {
    observeLocal: false,
  });
  useLocalQuery(LOCAL_TABLES, () => {
    void reload(false);
  });

  const openHeaderMore = useCallback(() => setMoreOpen(true), []);
  const closeHeaderMore = useCallback(() => setMoreOpen(false), []);

  useEffect(() => {
    if (moreOpen) {
      Animated.spring(moreAnim, {
        toValue: 1,
        speed: 20,
        bounciness: 6,
        useNativeDriver: true,
      }).start();
    } else {
      Animated.timing(moreAnim, {
        toValue: 0,
        duration: 160,
        useNativeDriver: true,
      }).start();
    }
  }, [moreAnim, moreOpen]);

  const openDay = useCallback(
    (ymd: string) => {
      void acknowledgeInboxSources({ anchors: ['daily-review'] });
      router.push({ pathname: '/daily-review/[ymd]', params: { ymd } });
    },
    [router],
  );

  const filledCount = useMemo(
    () => countFilledDailyEntries(entries, reviewCycleEndYmd, configuredDow),
    [configuredDow, entries, reviewCycleEndYmd],
  );
  const totalCount = useMemo(() => Math.max(entries.length, 1), [entries.length]);
  const streak = useMemo(
    () => countDailyReviewStreak(streakEntries, reviewCycleEndYmd, configuredDow, todayYmd),
    [configuredDow, reviewCycleEndYmd, streakEntries, todayYmd],
  );
  const weekNumber = useMemo(() => isoWeekNumber(todayYmd), [todayYmd]);

  const headerSubtitle = buildReviewHubHeaderSubtitle({
    scope,
    todayYmd,
    weekRangeLabel,
    monthLabel,
  });
  const weeklyHint = useMemo(() => buildReviewHubWeeklyHint(configuredDow), [configuredDow]);
  const headerDateLabel = useMemo(
    () => buildReviewHubHeaderDateLabel({ scope, todayYmd, headerSubtitle }),
    [headerSubtitle, scope, todayYmd],
  );

  const closeAnd = useCallback(
    (fn: () => void) => () => {
      closeHeaderMore();
      fn();
    },
    [closeHeaderMore],
  );

  const insightsScope = resolveReviewHubInsightsScope(scope);
  const insightsScopeLabel = reviewHubInsightsScopeLabel(insightsScope);

  const runPeriodInsights = useCallback(async () => {
    setInsightsBusy(true);
    setInsightsError(null);
    try {
      const packed = await buildReviewPeriodInsightPeriods({
        scope: insightsScope,
        anchorYmd: todayYmd,
      });
      if (packed.periods.length === 0 && !packed.aggregateMetrics) {
        setInsightsData(null);
        setInsightsError(
          insightsScope === 'monthly'
            ? '近几月暂无足够月刊正文，写满一两期后再看模式'
            : '近几周暂无足够周刊正文，写满一两期后再看模式',
        );
        return;
      }
      const r = await periodInsightsReview({
        scope: insightsScope,
        periods: packed.periods,
        aggregateMetrics: packed.aggregateMetrics,
      });
      if (!r.ok) {
        setInsightsData(null);
        setInsightsError(r.error || '跨周期洞察失败');
        return;
      }
      setInsightsData(r.data);
    } catch (e) {
      console.warn('[review-ai] hub period-insights', e);
      setInsightsData(null);
      setInsightsError(toUserMessage(e, '跨周期洞察失败，请稍后重试'));
    } finally {
      setInsightsBusy(false);
    }
  }, [insightsScope, todayYmd]);

  const openPeriodInsights = useCallback(() => {
    setInsightsOpen(true);
    void runPeriodInsights();
  }, [runPeriodInsights]);

  const onAddInsightSuggestion = useCallback(
    (suggestion: ReviewAiSuggestion, action: ReviewAiSuggestionAction) => {
      setInsightsOpen(false);
      router.push(hrefForReviewAiSuggestion(suggestion, action));
    },
    [router],
  );

  const onChangeScope = useCallback(
    (next: ReviewHubScope) => {
      setScope(next);
      acknowledgeReviewScope(next);
    },
    [acknowledgeReviewScope],
  );

  return {
    pageApiKey: REVIEW_HUB_PAGE_API_KEY,
    scope,
    scopeOptions,
    loading,
    entries,
    dailyTemplate,
    todayYmd,
    yesterdayYmd: getYesterdayYmd(todayYmd),
    filledCount,
    totalCount,
    streak,
    configuredDow,
    reviewCycleEndYmd,
    lastSyncLabel,
    weekNumber,
    headerDateLabel,
    weeklyHint,
    refreshControl,
    moreOpen,
    moreAnim,
    insightsOpen,
    insightsBusy,
    insightsError,
    insightsData,
    insightsScopeLabel,
    onChangeScope,
    openDay,
    openHeaderMore,
    closeHeaderMore,
    openTemplate: () => router.push(`/review-template-settings?scope=${scope}`),
    openCalendar: closeAnd(() => router.push('/review-calendar')),
    openSettings: closeAnd(() => router.push('/review-settings')),
    openPeriodInsights: closeAnd(openPeriodInsights),
    closeInsights: () => setInsightsOpen(false),
    runPeriodInsights: () => {
      void runPeriodInsights();
    },
    onAddInsightSuggestion,
    registerWeeklyReload,
    registerMonthlyReload,
    setMonthLabel,
    switchToMonthly: () => setScope('monthly'),
  };
}
