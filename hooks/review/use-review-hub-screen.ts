/**
 * 复盘 Hub 业务 Hook（2.F.5）：无 JSX。
 * 加载/洞察/导航 → 本 Hook；纯文案派生 → review-hub-derived。
 * 日刊一级页直接嵌入日复盘网格（与周/月一致），不再经「今日日刊」卡片跳转。
 */
import { resolveReviewCycleForYmd } from '@/hooks/review/review-cycle';
import { loadReviewPeriodSnapshot, type DailyEntry } from '@/hooks/review/review-utils';
import type { ReviewGridReloadFn } from '@/hooks/review/review-grid-shared';
import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { isReviewHomeCatalogReady } from '@/hooks/bridges/review-page-api';
import {
  buildReviewHubDailyDateTitle,
  buildReviewHubHeaderDateLabel,
  buildReviewHubHeaderSubtitle,
  buildReviewHubWeeklyHint,
  buildReviewHubWeeklyTitle,
  resolveReviewHubInsightsScope,
  resolveReviewHubScopeFromFocus,
  reviewHubInsightsScopeLabel,
  REVIEW_HUB_PAGE_API_KEY,
  REVIEW_HUB_SCOPE_OPTIONS_BASE,
  type ReviewHubDailyDateTitle,
  type ReviewHubScope,
  type ReviewHubWeeklyTitle,
} from '@/hooks/review/review-hub-derived';
import { useLocalQuery } from '@/hooks/use-local-query';
import { useNotificationSourceBadges } from '@/hooks/use-notification-source-badges';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { usePageFocusReload } from '@/hooks/use-page-focus-reload';
import type { ReviewPeriodInsightsResult } from '@/lib/ai-api-client';
import { toUserMessage } from '@/lib/app-feedback';
import { listUiRefreshTables } from '@/lib/page-api-scope';
import { markTabHomeUiLoadEnd, markTabHomeUiLoadStart } from '@/lib/page-api-ui-load-timing';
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

export type ReviewHubBootstrap = {
  dailyEntries: DailyEntry[];
  reviewCycleEndYmd: string;
  configuredDow: number | null;
  weekRangeLabel: string;
  periodStartYmd: string;
  /** home 已灌库；网格据此跳过 catalog */
  catalogReady: boolean;
};

export type ReviewHubScreenModel = {
  pageApiKey: string;
  scope: ReviewHubScope;
  scopeOptions: ReviewHubScopeOption[];
  todayYmd: string;
  dailyYmd: string;
  onDailyYmdChange: (ymd: string) => void;
  /** 本周日期条数据（一级日刊页顶部日历） */
  dailyEntries: DailyEntry[];
  reviewCycleEndYmd: string;
  configuredDow: number | null;
  /** Hub 灌库快照，供网格判断是否还要打网 */
  bootstrap: ReviewHubBootstrap;
  headerDateLabel: string;
  weeklyHint: string | null;
  /** 日 tab 顶栏日期标题（替换折页品牌头） */
  dailyDateTitle: ReviewHubDailyDateTitle;
  /** 周 tab 顶栏「第 N 周」标题（替换折页品牌头） */
  weeklyTitle: ReviewHubWeeklyTitle;
  refreshControl: React.ReactElement<RefreshControlProps>;
  moreOpen: boolean;
  moreAnim: Animated.Value;
  insightsOpen: boolean;
  insightsBusy: boolean;
  insightsError: string | null;
  insightsData: ReviewPeriodInsightsResult | null;
  insightsScopeLabel: string;
  onChangeScope: (next: ReviewHubScope) => void;
  openHeaderMore: () => void;
  closeHeaderMore: () => void;
  openTemplate: () => void;
  openCalendar: () => void;
  openSettings: () => void;
  openPeriodInsights: () => void;
  closeInsights: () => void;
  runPeriodInsights: () => void;
  onAddInsightSuggestion: (suggestion: ReviewAiSuggestion, action: ReviewAiSuggestionAction) => void;
  registerDailyReload: (fn: ReviewGridReloadFn) => void;
  registerWeeklyReload: (fn: ReviewGridReloadFn) => void;
  registerMonthlyReload: (fn: ReviewGridReloadFn) => void;
  setMonthLabel: (label: string) => void;
  onWeekMetaChange: (meta: {
    weekStartYmd: string;
    weekRangeLabel: string;
    canEdit: boolean;
  }) => void;
  switchToWeekly: () => void;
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

  const [weekRangeLabel, setWeekRangeLabel] = useState('');
  const [monthLabel, setMonthLabel] = useState('');
  const [configuredDow, setConfiguredDow] = useState<number | null>(null);
  const [canEditWeekly, setCanEditWeekly] = useState(false);
  const [periodStartYmd, setPeriodStartYmd] = useState('');
  const [dailyEntries, setDailyEntries] = useState<DailyEntry[]>([]);
  const [reviewCycleEndYmd, setReviewCycleEndYmd] = useState('');
  const [dailyYmd, setDailyYmd] = useState(todayYmd);
  const [moreOpen, setMoreOpen] = useState(false);
  const [moreAnim] = useState(() => new Animated.Value(0));
  const [insightsOpen, setInsightsOpen] = useState(false);
  const [insightsBusy, setInsightsBusy] = useState(false);
  const [insightsError, setInsightsError] = useState<string | null>(null);
  const [insightsData, setInsightsData] = useState<ReviewPeriodInsightsResult | null>(null);

  /** 渲染期同步，避免子网格 register effect 早于父 effect 读到旧 scope */
  const scopeRef = useRef(scope);
  scopeRef.current = scope;
  const dailyReloadRef = useRef<ReviewGridReloadFn | null>(null);
  const weeklyReloadRef = useRef<ReviewGridReloadFn | null>(null);
  const monthlyReloadRef = useRef<ReviewGridReloadFn | null>(null);
  /** Hub 已完成至少一次 snapshot；子网格晚注册时立刻 silent 补灌 */
  const snapshotReadyRef = useRef(false);
  /** 日条当前已灌的周期起点；翻周后按 dailyYmd 补灌，避免芯片状态错位 */
  const dailyCycleStartRef = useRef('');

  useEffect(() => {
    resetTabBarAutoHide();
  }, [scope]);

  useEffect(() => {
    setDailyYmd(todayYmd);
  }, [todayYmd]);

  /** 常驻三栏：home 后并行预热日/周/月，切 tab 不再从 loading 骨架重来 */
  const notifyAllEmbeddedGridsSilent = useCallback(async () => {
    const opts = { silent: true, skipNetwork: true } as const;
    await Promise.all([
      dailyReloadRef.current?.(opts) ?? Promise.resolve(),
      weeklyReloadRef.current?.(opts) ?? Promise.resolve(),
      monthlyReloadRef.current?.(opts) ?? Promise.resolve(),
    ]);
  }, []);

  const dailyYmdRef = useRef(dailyYmd);
  dailyYmdRef.current = dailyYmd;

  const reloadSnapshot = useCallback(
    async (forceRefresh = false) => {
      markTabHomeUiLoadStart(REVIEW_HUB_PAGE_API_KEY, { forceRefresh });
      try {
        await wrapLoad(async () => {
          // home 窗口始终跟「今天」；日条所在周期由下方 effect 按 dailyYmd 补灌
          const snapshot = await loadReviewPeriodSnapshot(todayYmd, {
            network: 'home',
            forceRefresh,
          });
          setWeekRangeLabel(snapshot.weekRangeLabel);
          setConfiguredDow(snapshot.configuredDow);
          setCanEditWeekly(snapshot.canEditWeekly);
          setPeriodStartYmd(snapshot.periodStartYmd);
          setDailyEntries(snapshot.dailyEntries);
          setReviewCycleEndYmd(snapshot.reviewCycleEndYmd);
          dailyCycleStartRef.current = resolveReviewCycleForYmd(
            todayYmd,
            snapshot.configuredDow,
          ).startYmd;
          // 若日条停在别的周期，立刻补灌（仍用 snapshot.configuredDow，避免闭包陈旧）
          const focusYmd = dailyYmdRef.current;
          const focusCycle = resolveReviewCycleForYmd(focusYmd, snapshot.configuredDow).startYmd;
          if (focusCycle !== dailyCycleStartRef.current) {
            const focused = await loadReviewPeriodSnapshot(todayYmd, {
              network: 'none',
              cycleAnchorYmd: focusYmd,
            });
            dailyCycleStartRef.current = focusCycle;
            setDailyEntries(focused.dailyEntries);
            setReviewCycleEndYmd(focused.reviewCycleEndYmd);
            setConfiguredDow(focused.configuredDow);
          }
        }, forceRefresh);
        snapshotReadyRef.current = true;
      } finally {
        markTabHomeUiLoadEnd(REVIEW_HUB_PAGE_API_KEY);
      }
    },
    [todayYmd, wrapLoad],
  );

  /** 日条左右翻周期：仅本地补灌该周 entries，不重打 home */
  useEffect(() => {
    if (!snapshotReadyRef.current) return;
    const cycleStart = resolveReviewCycleForYmd(dailyYmd, configuredDow).startYmd;
    if (cycleStart === dailyCycleStartRef.current) return;
    let cancelled = false;
    void (async () => {
      const snapshot = await loadReviewPeriodSnapshot(todayYmd, {
        network: 'none',
        cycleAnchorYmd: dailyYmd,
      });
      if (cancelled) return;
      dailyCycleStartRef.current = cycleStart;
      setDailyEntries(snapshot.dailyEntries);
      setReviewCycleEndYmd(snapshot.reviewCycleEndYmd);
      setConfiguredDow(snapshot.configuredDow);
    })();
    return () => {
      cancelled = true;
    };
  }, [configuredDow, dailyYmd, todayYmd]);

  const reload = useCallback(
    async (forceRefresh = false) => {
      // 只编排一轮 home；三网格 silent + skipNetwork，禁止再开会打 home 的 wrapLoad
      await reloadSnapshot(forceRefresh);
      await notifyAllEmbeddedGridsSilent();
    },
    [notifyAllEmbeddedGridsSilent, reloadSnapshot],
  );

  const registerDailyReload = useCallback((fn: ReviewGridReloadFn) => {
    dailyReloadRef.current = fn;
    // 不卡 scope：常驻栏 / 晚注册都要立刻补灌（去掉旧 scopeRef 竞态）
    if (snapshotReadyRef.current) {
      void fn({ silent: true, skipNetwork: true });
    }
  }, []);
  const registerWeeklyReload = useCallback((fn: ReviewGridReloadFn) => {
    weeklyReloadRef.current = fn;
    if (snapshotReadyRef.current) {
      void fn({ silent: true, skipNetwork: true });
    }
  }, []);
  const registerMonthlyReload = useCallback((fn: ReviewGridReloadFn) => {
    monthlyReloadRef.current = fn;
    if (snapshotReadyRef.current) {
      void fn({ silent: true, skipNetwork: true });
    }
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

  const onDailyYmdChange = useCallback((ymd: string) => {
    setDailyYmd(ymd);
  }, []);

  /** 周网格翻周后回写顶栏周期文案；canEditWeekly 仍表示「今天是复盘日」 */
  const onWeekMetaChange = useCallback(
    (meta: { weekStartYmd: string; weekRangeLabel: string; canEdit: boolean }) => {
      setPeriodStartYmd(meta.weekStartYmd);
      setWeekRangeLabel(meta.weekRangeLabel);
    },
    [],
  );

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
  const dailyDateTitle = useMemo(() => buildReviewHubDailyDateTitle(dailyYmd), [dailyYmd]);
  const weekAnchorYmd = periodStartYmd || dailyEntries[0]?.ymd || todayYmd;
  const weeklyTitle = useMemo(
    () =>
      buildReviewHubWeeklyTitle({
        weekAnchorYmd,
        weekRangeLabel,
        configuredDow,
        canEditWeekly,
      }),
    [canEditWeekly, configuredDow, weekAnchorYmd, weekRangeLabel],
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
      scopeRef.current = next;
      setScope(next);
      acknowledgeReviewScope(next);
    },
    [acknowledgeReviewScope],
  );

  const bootstrap = useMemo<ReviewHubBootstrap>(
    () => ({
      dailyEntries,
      reviewCycleEndYmd,
      configuredDow,
      weekRangeLabel,
      periodStartYmd,
      catalogReady: isReviewHomeCatalogReady(),
    }),
    [configuredDow, dailyEntries, periodStartYmd, reviewCycleEndYmd, weekRangeLabel],
  );

  return {
    pageApiKey: REVIEW_HUB_PAGE_API_KEY,
    scope,
    scopeOptions,
    todayYmd,
    dailyYmd,
    onDailyYmdChange,
    dailyEntries,
    reviewCycleEndYmd,
    configuredDow,
    bootstrap,
    headerDateLabel,
    weeklyHint,
    dailyDateTitle,
    weeklyTitle,
    refreshControl,
    moreOpen,
    moreAnim,
    insightsOpen,
    insightsBusy,
    insightsError,
    insightsData,
    insightsScopeLabel,
    onChangeScope,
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
    registerDailyReload,
    registerWeeklyReload,
    registerMonthlyReload,
    setMonthLabel,
    onWeekMetaChange,
    switchToWeekly: () => onChangeScope('weekly'),
    switchToMonthly: () => onChangeScope('monthly'),
  };
}
