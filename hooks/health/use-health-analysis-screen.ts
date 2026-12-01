/**
 * health-analysis 业务 Hook（2.G.6）：无 JSX。
 */
import type { WeightCommentContext } from '@/components/health/weight-comment-sheet';
import { useHealthMotionGate } from '@/hooks/health/health-motion';
import { useHealthHomeTheme } from '@/hooks/use-health-home-theme';

import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import {
  averageMetricPercents,
  buildDayTotalsMap,
  buildHeadline,
  buildInsights,
  buildSuggestion,
  buildSummaryBody,
  buildWeeklyInsightsContextBlock,
  calcPercent,
  formatRangeLabel,
  mapAiInsightsToUi,
  overallScore,
  type MetricKey,
  type MetricStat,
} from '@/hooks/health/health-analysis-derived';
import {
  getDefaultUser,
  getHealthRecordsLast7Days,
  listWeightLogsLastNDays,
} from '@/hooks/health/health-records-entity-writes';
import { toast } from '@/lib/app-feedback';
import { addDaysToYmd } from '@/lib/date';
import { getResolvedGlobalIntakeTargets, loadPersistedIntakeTargets } from '@/lib/home/global-intake-targets';
import type { HealthRecordRow } from '@/lib/repositories/health/health.types';
import type { UserRow } from '@/lib/repositories/users/user.types';
import { getUserDayScheduleKind } from '@/lib/home/user-workout-schedule';
import {
  analyzeFoodWeeklyInsights,
  type FoodWeeklyInsightsJson,
} from '@/lib/zhipu-image-parse';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useRouter } from 'expo-router';
import React from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const PAGE_API_KEY = 'health-analysis';

export type HealthAnalysisScreenModel = Record<string, any>;

export function useHealthAnalysisScreen(): HealthAnalysisScreenModel {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { hh, nutrients } = useHealthHomeTheme();
  const { animate: entranceOn } = useHealthMotionGate();
  const { logicalTodayDate, logicalTodayYmd } = usePageDayBoundary('health');
  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);

  const [loading, setLoading] = React.useState(true);
  const [weekOffset, setWeekOffset] = React.useState(0);
  const [user, setUser] = React.useState<UserRow | null>(null);
  const [rows, setRows] = React.useState<HealthRecordRow[]>([]);
  const [prevRows, setPrevRows] = React.useState<HealthRecordRow[]>([]);
  const [showTrend, setShowTrend] = React.useState(false);
  const [contentReady, setContentReady] = React.useState(false);
  const [aiWeekly, setAiWeekly] = React.useState<FoodWeeklyInsightsJson | null>(null);
  const [aiWeeklyLoading, setAiWeeklyLoading] = React.useState(false);
  const [aiWeeklySource, setAiWeeklySource] = React.useState<'ai' | 'rule'>('rule');
  const [weightCommentOpen, setWeightCommentOpen] = React.useState(false);
  const [weightCommentCtx, setWeightCommentCtx] = React.useState<WeightCommentContext | null>(null);
  const [weightCommentBusy, setWeightCommentBusy] = React.useState(false);
  const enterTokenRef = React.useRef(`${weekOffset}`);
  const aiFetchTokenRef = React.useRef(0);

  const weekEndYmd = React.useMemo(
    () => addDaysToYmd(logicalTodayYmd, weekOffset * 7),
    [logicalTodayYmd, weekOffset],
  );
  const weekStartYmd = React.useMemo(() => addDaysToYmd(weekEndYmd, -6), [weekEndYmd]);
  const prevEndYmd = React.useMemo(() => addDaysToYmd(weekStartYmd, -1), [weekStartYmd]);
  const prevStartYmd = React.useMemo(() => addDaysToYmd(prevEndYmd, -6), [prevEndYmd]);

  const weekYmds = React.useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysToYmd(weekStartYmd, i)),
    [weekStartYmd],
  );
  const prevYmds = React.useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysToYmd(prevStartYmd, i)),
    [prevStartYmd],
  );

  const reload = React.useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      try {
        await wrapLoad(async () => {
          await loadPersistedIntakeTargets();
          const currentUser = await getDefaultUser();
          setUser(currentUser);
          if (!currentUser?.id) {
            setRows([]);
            setPrevRows([]);
            return;
          }
          const [week, prevWeek] = await Promise.all([
            getHealthRecordsLast7Days(currentUser.id, weekEndYmd),
            getHealthRecordsLast7Days(currentUser.id, prevEndYmd),
          ]);
          setRows(week);
          setPrevRows(prevWeek);
        }, forceRefresh);
      } finally {
        setLoading(false);
        const token = `${weekEndYmd}`;
        if (enterTokenRef.current !== token) {
          enterTokenRef.current = token;
          setContentReady(false);
          requestAnimationFrame(() => setContentReady(true));
        } else {
          setContentReady(true);
        }
      }
    },
    [weekEndYmd, prevEndYmd, wrapLoad],
  );

  const analysisEnterOn = entranceOn && contentReady && !loading;

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  useFocusEffect(
    React.useCallback(() => {
      void reload();
    }, [reload]),
  );

  const analysis = React.useMemo(() => {
    const targets = getResolvedGlobalIntakeTargets();
    const dayMap = buildDayTotalsMap([...rows, ...prevRows]);
    const percents = averageMetricPercents(dayMap, weekYmds, targets);
    const prevPercents = averageMetricPercents(dayMap, prevYmds, targets);
    const deltas: Record<MetricKey, number> = {
      hydration: percents.hydration - prevPercents.hydration,
      protein: percents.protein - prevPercents.protein,
      carbohydrate: percents.carbohydrate - prevPercents.carbohydrate,
      calories: percents.calories - prevPercents.calories,
    };
    const score = overallScore(percents);
    const prevScore = overallScore(prevPercents);
    const metrics: MetricStat[] = [
      {
        key: 'hydration',
        label: '水分',
        icon: 'water-drop',
        color: nutrients.hydration,
        percent: percents.hydration,
        prevPercent: prevPercents.hydration,
        delta: deltas.hydration,
      },
      {
        key: 'protein',
        label: '蛋白',
        icon: 'restaurant',
        color: nutrients.protein,
        percent: percents.protein,
        prevPercent: prevPercents.protein,
        delta: deltas.protein,
      },
      {
        key: 'carbohydrate',
        label: '碳水',
        icon: 'grain',
        color: nutrients.carbohydrate,
        percent: percents.carbohydrate,
        prevPercent: prevPercents.carbohydrate,
        delta: deltas.carbohydrate,
      },
      {
        key: 'calories',
        label: '热量',
        icon: 'local-fire-department',
        color: nutrients.calories,
        percent: percents.calories,
        prevPercent: prevPercents.calories,
        delta: deltas.calories,
      },
    ];
    const ruleInsights = buildInsights(dayMap, weekYmds, targets, user, nutrients);

    let workoutPct = 0;
    let workoutDays = 0;
    let restPct = 0;
    let restDays = 0;
    if (user) {
      for (const ymd of weekYmds) {
        const day = dayMap.get(ymd);
        if (!day) continue;
        const kind = getUserDayScheduleKind(user, ymd);
        const pct = calcPercent(day.protein, targets.proteinG);
        if (kind === 'workout') {
          workoutPct += pct;
          workoutDays += 1;
        } else if (kind === 'rest') {
          restPct += pct;
          restDays += 1;
        }
      }
    }

    return {
      score,
      prevScore,
      headline: buildHeadline(score, deltas, prevScore),
      body: buildSummaryBody(percents, deltas),
      metrics,
      ruleInsights,
      suggestion: buildSuggestion(percents, deltas, ruleInsights),
      percents,
      dayMap,
      targets,
      schedule:
        workoutDays + restDays > 0
          ? {
              workout: {
                pct: workoutDays > 0 ? Math.round(workoutPct / workoutDays) : 0,
                days: workoutDays,
              },
              rest: {
                pct: restDays > 0 ? Math.round(restPct / restDays) : 0,
                days: restDays,
              },
            }
          : null,
    };
  }, [rows, prevRows, weekYmds, prevYmds, user, nutrients]);

  React.useEffect(() => {
    if (loading) return;
    const token = ++aiFetchTokenRef.current;
    setAiWeekly(null);
    setAiWeeklySource('rule');
    const hasAnyDay = weekYmds.some((ymd) => {
      const day = analysis.dayMap.get(ymd);
      return Boolean(day && (day.hydration > 0 || day.protein > 0 || day.carbohydrate > 0 || day.calories > 0));
    });
    if (!hasAnyDay) return;

    let cancelled = false;
    setAiWeeklyLoading(true);
    void (async () => {
      try {
        const weights = await listWeightLogsLastNDays(14, weekEndYmd).catch(() => []);
        const weightLines = weights
          .slice(-10)
          .map((w) => `${w.recorded_ymd}: ${Number(w.weight_kg).toFixed(1)}kg`);
        const contextBlock = buildWeeklyInsightsContextBlock({
          weekStartYmd,
          weekEndYmd,
          weekYmds,
          dayMap: analysis.dayMap,
          targets: analysis.targets,
          user,
          percents: analysis.percents,
          score: analysis.score,
          weightLines,
        });
        const r = await analyzeFoodWeeklyInsights({
          contextBlock,
          ruleInsights: analysis.ruleInsights.map((i) => ({
            title: i.title,
            body: i.body,
            metric_hint:
              i.key === 'hydration-window'
                ? 'hydration'
                : i.key === 'protein-schedule'
                  ? 'protein'
                  : i.key === 'carb-timing'
                    ? 'carbohydrate'
                    : undefined,
          })),
        });
        if (cancelled || token !== aiFetchTokenRef.current) return;
        if (r.ok && (r.data.insights.length > 0 || r.data.suggestion.trim())) {
          setAiWeekly(r.data);
          setAiWeeklySource('ai');
        }
      } finally {
        if (!cancelled && token === aiFetchTokenRef.current) {
          setAiWeeklyLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    loading,
    weekStartYmd,
    weekEndYmd,
    weekYmds,
    user,
    analysis.dayMap,
    analysis.targets,
    analysis.percents,
    analysis.score,
    analysis.ruleInsights,
  ]);

  const displayInsights =
    aiWeeklySource === 'ai' && aiWeekly?.insights?.length
      ? mapAiInsightsToUi(aiWeekly, nutrients)
      : analysis.ruleInsights;
  const displaySuggestion =
    aiWeeklySource === 'ai' && aiWeekly?.suggestion?.trim()
      ? aiWeekly.suggestion.trim().startsWith('下周')
        ? aiWeekly.suggestion.trim()
        : `下周建议：${aiWeekly.suggestion.trim()}`
      : analysis.suggestion;
  const displayScore =
    aiWeeklySource === 'ai' && typeof aiWeekly?.score === 'number' ? aiWeekly.score : analysis.score;

  const rangeLabel = formatRangeLabel(weekStartYmd, weekEndYmd);
  const isThisWeek = weekOffset === 0;

  const onApplySuggestion = () => {
    toast.success('已记下下周建议，可在首页目标与提醒里微调');
  };

  const openWeightComment = React.useCallback(async () => {
    if (weightCommentBusy) return;
    setWeightCommentBusy(true);
    try {
      const weights = await listWeightLogsLastNDays(30, weekEndYmd).catch(() => []);
      const weightLines = weights.map(
        (w) => `${w.recorded_ymd}: ${Number(w.weight_kg).toFixed(1)}kg`,
      );
      let calorieSum = 0;
      let calorieDays = 0;
      for (const ymd of weekYmds) {
        const day = analysis.dayMap.get(ymd);
        if (!day) continue;
        if (day.calories > 0 || day.protein > 0 || day.carbohydrate > 0 || day.hydration > 0) {
          calorieSum += day.calories;
          calorieDays += 1;
        }
      }
      const calorieAvgLine =
        calorieDays > 0
          ? `近周有记录日热量日均约 ${Math.round(calorieSum / calorieDays)}kcal（${calorieDays} 天）`
          : '近周暂无热量记录';
      setWeightCommentCtx({
        weightLines,
        goalLabel: user?.goal?.trim() || '未设置',
        calorieAvgLine,
      });
      setWeightCommentOpen(true);
    } finally {
      setWeightCommentBusy(false);
    }
  }, [analysis.dayMap, user?.goal, weekEndYmd, weekYmds, weightCommentBusy]);

  return {
    aiFetchTokenRef,
    aiWeekly,
    aiWeeklyLoading,
    aiWeeklySource,
    analysis,
    analysisEnterOn,
    contentReady,
    displayInsights,
    displayScore,
    displaySuggestion,
    enterTokenRef,
    entranceOn,
    hh,
    insets,
    isThisWeek,
    loading,
    logicalTodayDate,
    logicalTodayYmd,
    nutrients,
    onApplySuggestion,
    openWeightComment,
    prevEndYmd,
    prevRows,
    prevStartYmd,
    prevYmds,
    rangeLabel,
    refreshControl,
    reload,
    router,
    rows,
    setAiWeekly,
    setAiWeeklyLoading,
    setAiWeeklySource,
    setContentReady,
    setLoading,
    setPrevRows,
    setRows,
    setShowTrend,
    setUser,
    setWeekOffset,
    setWeightCommentBusy,
    setWeightCommentCtx,
    setWeightCommentOpen,
    showTrend,
    user,
    weekEndYmd,
    weekOffset,
    weekStartYmd,
    weekYmds,
    weightCommentBusy,
    weightCommentCtx,
    weightCommentOpen,
    wrapLoad,
  };
}
