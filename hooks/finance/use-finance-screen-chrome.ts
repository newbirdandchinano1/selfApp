/**
 * 财务页视觉壳（2.B.6）：主题色、骨架/入场、header 文案、安全区；无业务写入。
 * 主 Hook（use-finance-screen）只接线本 Hook。
 */
import { glassTabBarContentInset } from '@/hooks/ui/glass-tab-bar-inset';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { useWeatherAwareFinanceFoldTheme } from '@/hooks/use-weather-aware-fold-theme';
import { useHomeSkeletonReveal } from '@/hooks/use-home-skeleton-reveal';
import { useNotificationSourceBadges } from '@/hooks/use-notification-source-badges';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import type { FinanceAnomalyHintItem } from '@/lib/assistant/ai-types';
import { formatPageDateParts } from '@/lib/datetime';
import { formatCurrencyWithDecimals as formatCurrencyWithDecimalsShared } from '@/lib/money';
import { addDaysToLogicalYmd } from '@/lib/tasks/tasks-logical-day';
import { useRouter } from 'expo-router';
import React from 'react';
import { Animated, Easing } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type UseFinanceScreenChromeDeps = {
  initialFinanceLoadPending: boolean;
  calendarTodayYmd: string;
  today: Date;
};

/** 财务 Tab 视觉壳：颜色 / 骨架 / header / 动画 / 安全区 */
export function useFinanceScreenChrome(deps: UseFinanceScreenChromeDeps) {
  const { initialFinanceLoadPending, calendarTodayYmd, today } = deps;

  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
  const weekdayCn = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'] as const;

  const financeContentRevealDoneRef = React.useRef(false);
  const {
    showSkeleton: showFinanceSkeleton,
    skeletonMounted: financeSkeletonMounted,
    skeletonOpacity: financeSkeletonOpacity,
    contentOpacity: financeContentOpacity,
  } = useHomeSkeletonReveal(initialFinanceLoadPending);
  const { ff, isDark, fonts: ffFonts, pageBackground, atmosphereActive } =
    useWeatherAwareFinanceFoldTheme();
  const { animate: foldAnimate } = useFoldMotionGate();
  const sourceBadges = useNotificationSourceBadges();

  const bg = pageBackground;
  /** 侧滑露出底色：与纸面一致，避免扫过灰底 */
  const swipeBg = ff.paper;
  const surface = isDark ? ff.paper2 : ff.card;
  const surfaceSubtle = isDark ? ff.cardSoft : ff.paper2;
  const surfaceMuted = isDark ? 'rgba(255,255,255,0.06)' : '#F5F0E5';
  const text = ff.ink;
  const subtle = ff.muted;
  const textMuted = ff.faint;
  const outlineVariant = ff.line;
  const outlineStrong = ff.line2;
  const primary = ff.pine;
  const primaryMuted = ff.sage2;
  const primarySoft = ff.sage;
  const secondary = ff.income;
  const tertiary = ff.amber;
  const danger = ff.clay;
  const progressTrack = ff.budgetTrack;
  const progressFill = ff.amber;
  /**
   * 氛围分区壳：日间米白；夜间半透明墨绿玻璃（α=0.60）。
   * 与主内容区同色，避免双层卡片感。
   */
  const atmosphereShellBg = atmosphereActive
    ? isDark
      ? ff.cardSoft
      : ff.card
    : surface;
  const atmosphereShellBorder = atmosphereActive
    ? isDark
      ? ff.line
      : 'rgba(216,205,187,0.75)'
    : outlineVariant;
  /** 预算卡贴在氛围壳上时的字色 / 轨道色 */
  const budgetOnShell = true;
  const budgetLabelColor = budgetOnShell ? subtle : ff.budgetLabel;
  const budgetAmountColor = budgetOnShell ? primary : ff.budgetAmount;
  const budgetAmountSoftColor = budgetOnShell ? ff.amberInk : ff.budgetAmountSoft;
  const budgetFootColor = budgetOnShell ? textMuted : ff.budgetFoot;
  const budgetTrackColor = budgetOnShell
    ? isDark
      ? 'rgba(230,221,206,0.14)'
      : ff.line
    : ff.budgetTrack;
  const budgetRingTrackColor = budgetOnShell
    ? isDark
      ? 'rgba(230,221,206,0.14)'
      : 'rgba(30,64,52,0.12)'
    : ff.ringTrack;
  /** 顶栏与页底同色（氛围开时为透明，透出 Skia；字对比由 TabPageHeader 处理） */
  const headerScrim = pageBackground;
  const calendarYesterdayYmd = React.useMemo(
    () => addDaysToLogicalYmd(calendarTodayYmd, -1),
    [calendarTodayYmd],
  );
  const { dateLabel: headerDateLabel, weekdayLabel: headerWeekdayLabel } = formatPageDateParts(today);
  const calendarMonthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0).getDate();
  const daysToMonthEnd = Math.max(0, calendarMonthEnd - today.getDate());
  const monthCountdownLabel =
    daysToMonthEnd <= 0 ? '本月最后一天' : `距离本月结束还有 ${daysToMonthEnd} 天`;
  const [financeReminderLine, setFinanceReminderLine] = React.useState<string | null>(null);
  const [anomalyHints, setAnomalyHints] = React.useState<FinanceAnomalyHintItem[]>([]);
  const [anomalyHintDismissed, setAnomalyHintDismissed] = React.useState(false);
  const headerSubLabel = financeReminderLine ?? monthCountdownLabel;

  const formatCurrencyWithDecimals = React.useCallback(
    (value: number) => formatCurrencyWithDecimalsShared(value),
    [],
  );

  // 悬浮玻璃底栏之上：记一笔 FAB 贴右下
  const collapsedBottom = glassTabBarContentInset(insets.bottom) + 12;
  /** 列表底部预留：避开记一笔 FAB + 悬浮底栏 */
  const scrollContentBottom = 168;

  const [isTodayBudgetHintVisible, setIsTodayBudgetHintVisible] = React.useState(false);

  const baseBottomAnim = React.useRef(new Animated.Value(collapsedBottom)).current;
  const revealAnim = React.useRef(new Animated.Value(0)).current;

  React.useEffect(() => {
    if (!motionReady || reduceMotion) {
      baseBottomAnim.stopAnimation();
      baseBottomAnim.setValue(collapsedBottom);
      return;
    }
    const move = Animated.timing(baseBottomAnim, {
      toValue: collapsedBottom,
      duration: 180,
      easing: Easing.out(Easing.quad),
      useNativeDriver: false,
    });
    move.start();
    return () => move.stop();
  }, [baseBottomAnim, collapsedBottom, insets.bottom, motionReady, reduceMotion]);

  React.useEffect(() => {
    if (initialFinanceLoadPending) return;

    const snapReveal = () => {
      revealAnim.stopAnimation();
      revealAnim.setValue(1);
      financeContentOpacity.setValue(1);
      financeContentRevealDoneRef.current = true;
    };

    // 已揭示过或减少动态 / 偏好未就绪：只保证终态，禁止再把 revealAnim 打回 0（会整页透明）
    if (financeContentRevealDoneRef.current || !motionReady || reduceMotion) {
      snapReveal();
      return;
    }

    financeContentRevealDoneRef.current = true;
    snapReveal();
  }, [financeContentOpacity, initialFinanceLoadPending, motionReady, reduceMotion, revealAnim]);

  return {
    anomalyHintDismissed,
    anomalyHints,
    atmosphereActive,
    atmosphereShellBg,
    atmosphereShellBorder,
    baseBottomAnim,
    bg,
    budgetAmountColor,
    budgetAmountSoftColor,
    budgetFootColor,
    budgetLabelColor,
    budgetRingTrackColor,
    budgetTrackColor,
    calendarYesterdayYmd,
    danger,
    ff,
    ffFonts,
    financeContentOpacity,
    financeReminderLine,
    financeSkeletonMounted,
    financeSkeletonOpacity,
    foldAnimate,
    formatCurrencyWithDecimals,
    headerDateLabel,
    headerWeekdayLabel,
    headerScrim,
    headerSubLabel,
    insets,
    isDark,
    isTodayBudgetHintVisible,
    outlineStrong,
    outlineVariant,
    primary,
    primaryMuted,
    primarySoft,
    progressFill,
    progressTrack,
    revealAnim,
    router,
    scrollContentBottom,
    secondary,
    setAnomalyHintDismissed,
    setAnomalyHints,
    setFinanceReminderLine,
    setIsTodayBudgetHintVisible,
    showFinanceSkeleton,
    sourceBadges,
    subtle,
    surface,
    surfaceMuted,
    surfaceSubtle,
    swipeBg,
    tertiary,
    text,
    textMuted,
    weekdayCn,
  };
}
