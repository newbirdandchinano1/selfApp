/**
 * 首页列表预览 + 摄入/周趋势/表头派生（2.C.5）：纯派生，无 JSX / 无写入。
 * 主 Hook（use-home-screen）只接线本 Hook。
 */
import {
  type RecordIntakeRecentManual,
  type RecordIntakeRecentPhoto,
} from '@/components/health/record-intake-sheet';
import { type HomeIntakeListLine } from '@/components/home/home-intake-list-pane';
import {
  buildIntakeListLines,
  clampIntakeLabel,
  combinedIntakeListTitle,
  formatLocalYmd,
  HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY,
  manualTypeMetaFromRow,
  positiveNutrientKindsCount,
  type HomeIntakeTargetsSnapshot,
} from '@/hooks/home/home-health-aggregation';
import {
  buildHomeHeaderChrome,
  buildHomeSyncStatusLabel,
  buildHomeTodayScheduleLabel,
  buildHomeWeeklyTrendDerived,
  buildHomeWeekRecordYmds,
  type HomeWeekDayItem,
} from '@/hooks/home/home-screen-derived';
import type { HomePendingIntake } from '@/hooks/home/use-home-intake-actions';
import {
  formatHeaderDate,
  formatIntakeLocale,
  formatRelativeIntakeTimeLabel,
  intakeAmount,
  pad2,
} from '@/hooks/home/home-screen-helpers';
import { formatStoredDatetimeHm } from '@/lib/api-mysql-datetime';
import { compareDatetimeDesc } from '@/lib/api-read-helpers';
import {
  healthMetricThresholdAbsolute,
  type HealthMetricPointsSettings,
} from '@/lib/home/health-metric-points-settings';
import { calcCalorieDeficit } from '@/lib/home/nutrition-heuristic';
import {
  createQuickAddItemMap,
  getQuickAddMetricAmount,
  getQuickAddMetricTypes,
  type QuickAddCardItem,
} from '@/lib/home/quick-add-cards';
import type { HealthIntakeDayTotals, HealthRecordRow } from '@/lib/repositories/health/health.types';
import type { UserRow } from '@/lib/repositories/users/user.types';
import React from 'react';

export type UseHomeScreenListsDeps = {
  user: UserRow | null;
  healthRecords: HealthRecordRow[];
  prevWeekHealthRecords: HealthRecordRow[];
  selectedDayRecords: HealthRecordRow[];
  selectedDayIntakeTotals: HealthIntakeDayTotals | null;
  quickAddCatalog: QuickAddCardItem[];
  quickAddItems: QuickAddCardItem[];
  quickAddEmpty: boolean;
  pendingIntake: HomePendingIntake | null;
  parseElapsedSec: number;
  intakeParseLocked: boolean;
  intakeTargetsSnapshot: HomeIntakeTargetsSnapshot;
  metricPointsSettings: HealthMetricPointsSettings;
  selectedDate: Date;
  weekAnchorDate: Date;
  weekDaysCurrent: HomeWeekDayItem[];
  calendarTodayYmd: string;
  today: Date;
  skeletonPending: boolean;
  pageLoadError: string | null;
  healthReminderLine: string | null;
  healthDayBoundary: { hour: number; minute: number };
  lastSyncedAt: Date | null;
  amberColor: string;
  sageColor: string;
};

/** 首页列表预览 / 摄入派生 / 表头与同步文案 */
export function useHomeScreenLists(deps: UseHomeScreenListsDeps) {
  const {
    user,
    healthRecords,
    prevWeekHealthRecords,
    selectedDayRecords,
    selectedDayIntakeTotals,
    quickAddCatalog,
    quickAddItems,
    quickAddEmpty,
    pendingIntake,
    parseElapsedSec,
    intakeParseLocked,
    intakeTargetsSnapshot,
    metricPointsSettings,
    selectedDate,
    weekAnchorDate,
    weekDaysCurrent,
    calendarTodayYmd,
    today,
    skeletonPending,
    pageLoadError,
    healthReminderLine,
    healthDayBoundary,
    lastSyncedAt,
    amberColor,
    sageColor,
  } = deps;

  const dayIntakeDisplay = React.useMemo(() => {
    const hydrationCurrent = intakeAmount(selectedDayIntakeTotals?.hydration);
    const proteinCurrent = intakeAmount(selectedDayIntakeTotals?.protein);
    const carbohydrateCurrent = intakeAmount(selectedDayIntakeTotals?.carbohydrate);
    const caloriesCurrent = intakeAmount(selectedDayIntakeTotals?.calories);
    const tH = intakeTargetsSnapshot.hydrationMl;
    const tP = intakeTargetsSnapshot.proteinG;
    const tC = intakeTargetsSnapshot.carbohydrateG;
    const tS = intakeTargetsSnapshot.caloriesKcal;
    const pct = (current: number, target: number) =>
      target > 0 ? Math.min(100, Math.round((current / target) * 100)) : 0;
    return {
      hydration: { current: hydrationCurrent, target: tH, percent: pct(hydrationCurrent, tH) },
      protein: { current: proteinCurrent, target: tP, percent: pct(proteinCurrent, tP) },
      carbohydrate: { current: carbohydrateCurrent, target: tC, percent: pct(carbohydrateCurrent, tC) },
      calories: { current: caloriesCurrent, target: tS, percent: pct(caloriesCurrent, tS) },
    };
  }, [selectedDayIntakeTotals, intakeTargetsSnapshot]);

  const suggestMealGap = React.useMemo(
    () => ({
      todayYmd: formatLocalYmd(selectedDate),
      hour: new Date().getHours(),
      totals: {
        hydration: dayIntakeDisplay.hydration.current,
        protein: dayIntakeDisplay.protein.current,
        carbohydrate: dayIntakeDisplay.carbohydrate.current,
        calories: dayIntakeDisplay.calories.current,
      },
      targets: {
        hydration: dayIntakeDisplay.hydration.target,
        protein: dayIntakeDisplay.protein.target,
        carbohydrate: dayIntakeDisplay.carbohydrate.target,
        calories: dayIntakeDisplay.calories.target,
      },
    }),
    [selectedDate, dayIntakeDisplay],
  );

  const hasIntakeGap = React.useMemo(() => {
    const d = dayIntakeDisplay;
    return (
      d.hydration.percent < 100 ||
      d.protein.percent < 100 ||
      d.carbohydrate.percent < 100 ||
      d.calories.percent < 100
    );
  }, [dayIntakeDisplay]);

  const { weeklyTrend, weeklyTrendDeltaText } = React.useMemo(
    () =>
      buildHomeWeeklyTrendDerived({
        healthRecords,
        prevWeekHealthRecords,
        weekDaysCurrent,
        selectedDate,
        targets: intakeTargetsSnapshot,
      }),
    [healthRecords, prevWeekHealthRecords, intakeTargetsSnapshot, selectedDate, weekDaysCurrent],
  );

  const dayCalorieDeficit = React.useMemo(
    () => calcCalorieDeficit(dayIntakeDisplay.calories.target, dayIntakeDisplay.calories.current),
    [dayIntakeDisplay.calories.current, dayIntakeDisplay.calories.target],
  );

  const metricPercents = React.useMemo(
    () => ({
      hydration: dayIntakeDisplay.hydration.percent,
      protein: dayIntakeDisplay.protein.percent,
      carbohydrate: dayIntakeDisplay.carbohydrate.percent,
      calories: dayIntakeDisplay.calories.percent,
    }),
    [dayIntakeDisplay],
  );

  /** 积分同步用：热量百分比不封顶，以便识别超过 100% */
  const metricPercentsForPoints = React.useMemo(() => {
    const calTarget = dayIntakeDisplay.calories.target;
    const calCurrent = dayIntakeDisplay.calories.current;
    const caloriesUncapped =
      calTarget > 0 ? Math.round((calCurrent / calTarget) * 100) : 0;
    return {
      hydration: dayIntakeDisplay.hydration.percent,
      protein: dayIntakeDisplay.protein.percent,
      carbohydrate: dayIntakeDisplay.carbohydrate.percent,
      calories: caloriesUncapped,
    };
  }, [dayIntakeDisplay]);

  const thresholdValueLabels = React.useMemo(() => {
    const pct = metricPointsSettings.thresholdPercent;
    return {
      hydration: formatIntakeLocale(
        healthMetricThresholdAbsolute(intakeTargetsSnapshot.hydrationMl, pct),
      ),
      protein: `${formatIntakeLocale(
        healthMetricThresholdAbsolute(intakeTargetsSnapshot.proteinG, pct),
      )} g`,
      carbohydrate: `${formatIntakeLocale(
        healthMetricThresholdAbsolute(intakeTargetsSnapshot.carbohydrateG, pct),
      )} g`,
      calories: formatIntakeLocale(
        healthMetricThresholdAbsolute(intakeTargetsSnapshot.caloriesKcal, pct),
      ),
    };
  }, [intakeTargetsSnapshot, metricPointsSettings.thresholdPercent]);

  const pointsSettingsDayMetrics = React.useMemo(
    () => ({
      hydration: {
        current: dayIntakeDisplay.hydration.current,
        target: dayIntakeDisplay.hydration.target,
      },
      protein: {
        current: dayIntakeDisplay.protein.current,
        target: dayIntakeDisplay.protein.target,
      },
      carbohydrate: {
        current: dayIntakeDisplay.carbohydrate.current,
        target: dayIntakeDisplay.carbohydrate.target,
      },
      calories: {
        current: dayIntakeDisplay.calories.current,
        target: dayIntakeDisplay.calories.target,
      },
    }),
    [dayIntakeDisplay],
  );

  const intakeListPreview = React.useMemo(() => {
    const lines = buildIntakeListLines(selectedDayRecords, quickAddCatalog);
    const nowHm = (() => {
      const d = new Date();
      return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    })();
    const shortLabel = clampIntakeLabel(pendingIntake?.label ?? '', 22);
    const placeholderLine: HomeIntakeListLine | null = pendingIntake
      ? {
          key: `${pendingIntake.id}-combined`,
          recordId: pendingIntake.id,
          metric: 'hydration',
          title: pendingIntake.kind === 'quick' ? '写入中…' : '解析中…',
          timeLine: nowHm,
          amountRight: '···',
          note:
            pendingIntake.kind === 'quick'
              ? `快捷卡 · ${shortLabel || '快速添加'}`
              : pendingIntake.kind === 'ai'
                ? `${shortLabel || '饮食描述'} · 正在估算四项数值`
                : `${shortLabel || '食物照片'} · 正在识别营养成分`,
          aiComment: '',
          sourceTag: '不可操作',
          icon: pendingIntake.kind === 'quick' ? 'bolt' : 'auto-awesome',
          iconBgLight: 'rgba(224, 179, 90, 0.22)',
          iconBgDark: 'rgba(224, 179, 90, 0.28)',
          iconColor: amberColor,
          isPlaceholder: true,
        }
      : null;
    const merged = placeholderLine ? [placeholderLine, ...lines] : lines;
    const max = 6;
    return {
      lines: merged.slice(0, max),
      total: merged.length,
      hasMore: merged.length > max,
      showEmpty: lines.length === 0 && !placeholderLine,
    };
  }, [selectedDayRecords, quickAddCatalog, pendingIntake, amberColor]);

  const recordIntakeSheetContext = React.useMemo(() => {
    const quickAddByKey = createQuickAddItemMap(quickAddCatalog);
    const phraseSeen = new Set<string>();
    const recentPhrases: string[] = [];
    for (const row of selectedDayRecords) {
      const title = combinedIntakeListTitle(row, quickAddByKey).trim();
      if (!title || title === '合并摄入' || title === 'AI 记录' || title === 'AI 拍照识别') continue;
      if (phraseSeen.has(title)) continue;
      phraseSeen.add(title);
      recentPhrases.push(title.length > 16 ? `${title.slice(0, 16)}…` : title);
      if (recentPhrases.length >= 6) break;
    }
    if (recentPhrases.length < 4) {
      for (const item of quickAddItems) {
        const label = item.label?.trim();
        if (!label || phraseSeen.has(label)) continue;
        phraseSeen.add(label);
        recentPhrases.push(label);
        if (recentPhrases.length >= 6) break;
      }
    }

    const recentPhotos: RecordIntakeRecentPhoto[] = [];
    for (const row of selectedDayRecords) {
      const imageUri = row.source_image_uri?.trim() || null;
      if (!imageUri) continue;
      const title = combinedIntakeListTitle(row, quickAddByKey).trim() || '拍照记录';
      const kcal = Math.round(Number(row.calories) || 0);
      recentPhotos.push({
        id: row.id,
        title: title.length > 18 ? `${title.slice(0, 18)}…` : title,
        timeLabel: formatStoredDatetimeHm(row.record_date) || formatStoredDatetimeHm(row.created_at) || '',
        caloriesLabel: kcal > 0 ? `${kcal} kcal` : '',
        imageUri,
      });
      if (recentPhotos.length >= 4) break;
    }

    const recentManuals: RecordIntakeRecentManual[] = [];
    const manualPool = [...healthRecords, ...prevWeekHealthRecords]
      .filter((row) => {
        if (row.source_image_uri?.trim()) return false;
        if (row.quick_add_key === HEALTH_AI_TEXT_INTAKE_QUICK_ADD_KEY) return false;
        if (row.quick_add_key) return false;
        return positiveNutrientKindsCount(row) === 1;
      })
      .sort((a, b) => compareDatetimeDesc(a.created_at, b.created_at));
    for (const row of manualPool) {
      const meta = manualTypeMetaFromRow(row);
      if (!meta) continue;
      recentManuals.push({
        id: row.id,
        type: meta.type,
        label: meta.label,
        amount: meta.amount,
        amountLabel: meta.amountLabel,
        timeLabel: formatRelativeIntakeTimeLabel(row.record_date, row.created_at, calendarTodayYmd),
      });
      if (recentManuals.length >= 3) break;
    }

    const waterCupItem =
      quickAddCatalog.find((item) => getQuickAddMetricTypes(item).includes('hydration')) ??
      quickAddItems.find((item) => getQuickAddMetricTypes(item).includes('hydration'));
    const waterCupMl = waterCupItem ? getQuickAddMetricAmount(waterCupItem, 'hydration') : 250;

    return {
      dateLabel: formatHeaderDate(selectedDate),
      todayRecordCount: selectedDayRecords.length,
      dayTotals: selectedDayIntakeTotals,
      intakeTargets: {
        hydration: intakeTargetsSnapshot.hydrationMl,
        protein: intakeTargetsSnapshot.proteinG,
        carbohydrate: intakeTargetsSnapshot.carbohydrateG,
        calories: intakeTargetsSnapshot.caloriesKcal,
      },
      waterCupMl,
      recentPhrases,
      recentPhotos,
      recentManuals,
    };
  }, [
    selectedDayRecords,
    quickAddCatalog,
    quickAddItems,
    selectedDate,
    selectedDayIntakeTotals,
    healthRecords,
    prevWeekHealthRecords,
    calendarTodayYmd,
    intakeTargetsSnapshot,
  ]);

  const todayScheduleLabel = React.useMemo(
    () => buildHomeTodayScheduleLabel(user, calendarTodayYmd),
    [user, calendarTodayYmd],
  );

  const parseToastLabel = React.useMemo(() => {
    if (!pendingIntake) return '';
    const clipped = clampIntakeLabel(pendingIntake.label, 20);
    if (pendingIntake.kind === 'quick') {
      return clipped ? `正在写入「${clipped}」…` : '正在写入快捷卡…';
    }
    if (pendingIntake.kind === 'photo') {
      return clipped ? `正在识别「${clipped}」…` : '正在识别食物照片…';
    }
    return clipped ? `正在解析「${clipped}」…` : '正在解析饮食描述…';
  }, [pendingIntake]);

  const parseElapsedLabel = React.useMemo(() => {
    if (parseElapsedSec < 10) return `${parseElapsedSec.toFixed(1)}s`;
    return `${Math.round(parseElapsedSec)}s`;
  }, [parseElapsedSec]);

  const weekRecordYmds = React.useMemo(
    () => buildHomeWeekRecordYmds(healthRecords),
    [healthRecords],
  );

  const {
    selectedIsToday,
    headerEyebrow,
    headerStatusDotColor,
    headerStatusLine,
    weekNavLabel,
    canGoNextWeek,
  } = React.useMemo(
    () =>
      buildHomeHeaderChrome({
        selectedDate,
        calendarTodayYmd,
        today,
        weekAnchorDate,
        weekDaysCurrent,
        intakeParseLocked,
        skeletonPending,
        pageLoadError,
        quickAddEmpty,
        pendingIntakeKind: pendingIntake?.kind,
        healthReminderLine,
        healthDayBoundary,
        todayScheduleLabel,
        sageColor,
      }),
    [
      selectedDate,
      calendarTodayYmd,
      today,
      weekAnchorDate,
      weekDaysCurrent,
      intakeParseLocked,
      skeletonPending,
      pageLoadError,
      quickAddEmpty,
      pendingIntake?.kind,
      healthReminderLine,
      healthDayBoundary,
      todayScheduleLabel,
      sageColor,
    ],
  );

  const syncStatusLabel = React.useMemo(
    () => buildHomeSyncStatusLabel(lastSyncedAt),
    [lastSyncedAt],
  );

  return {
    canGoNextWeek,
    dayCalorieDeficit,
    dayIntakeDisplay,
    hasIntakeGap,
    headerEyebrow,
    headerStatusDotColor,
    headerStatusLine,
    intakeListPreview,
    metricPercents,
    metricPercentsForPoints,
    parseElapsedLabel,
    parseToastLabel,
    pointsSettingsDayMetrics,
    recordIntakeSheetContext,
    selectedIsToday,
    suggestMealGap,
    syncStatusLabel,
    thresholdValueLabels,
    todayScheduleLabel,
    weeklyTrend,
    weeklyTrendDeltaText,
    weekNavLabel,
    weekRecordYmds,
  };
}

export type HomeScreenListsModel = ReturnType<typeof useHomeScreenLists>;
