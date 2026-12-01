/**
 * 首页视觉壳（2.C.5）：主题色、布局度量、骨架、入场/趋势/反馈动效；无业务写入。
 * 主 Hook（use-home-screen）只接线本 Hook。
 */
import { Spacing } from '@/constants/design-tokens';
import { HEALTH_MOTION_EASE } from '@/hooks/health/health-motion';
import { formatLocalYmd } from '@/hooks/home/home-health-aggregation';
import { nutrientMetricMeta, TREND_BAR_TOTAL, width } from '@/hooks/home/home-screen-helpers';
import { styles } from '@/hooks/home/home-screen.styles';
import { useAppTheme } from '@/hooks/use-app-theme';
import { useHomeSkeletonReveal } from '@/hooks/use-home-skeleton-reveal';
import { useNotificationSourceBadges } from '@/hooks/use-notification-source-badges';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { useWeatherAwareHealthHomeTheme } from '@/hooks/use-weather-aware-fold-theme';
import { useRouter } from 'expo-router';
import React from 'react';
import { Animated, Easing, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type UseHomeScreenChromeDeps = {
  skeletonPending: boolean;
  selectedDate: Date;
  weekAnchorDate: Date;
  /** 快捷卡入场动画值（由 quick-add 持有） */
  quickAddCardAnimsRef: React.MutableRefObject<Animated.Value[]>;
};

/** 首页 Tab 视觉壳：颜色 / 骨架 / 布局 / 入场动效 */
export function useHomeScreenChrome(deps: UseHomeScreenChromeDeps) {
  const { skeletonPending, selectedDate, weekAnchorDate, quickAddCardAnimsRef } = deps;

  const router = useRouter();
  const { colors, isDark } = useAppTheme();
  const { hh, fonts: hhFonts, pageBackground, atmosphereActive } = useWeatherAwareHealthHomeTheme();
  const sourceBadges = useNotificationSourceBadges();
  const insets = useSafeAreaInsets();
  const { enabled: reduceMotion, ready: motionReady } = useReducedMotionState();
  /** 偏好未就绪时按「减少动态」处理，避免第一下按压先缩后弹 */
  const motionReduced = reduceMotion || !motionReady;

  const pageInset = Spacing.md * 2;
  const weekPagerWidth = width - pageInset;
  /** 分区大框内边距 + 描边；指标卡宽度需扣除 */
  const sectionPanelPad = Spacing.lg;
  const sectionPanelBorder = 1;
  const sectionPanelStyle = React.useMemo(
    () => [
      styles.sectionPanel,
      {
        borderColor: isDark ? hh.lineStrong : hh.line,
        // 日间米白实底；夜间氛围下轻玻璃，无氛围则透明
        backgroundColor: isDark
          ? atmosphereActive
            ? hh.paperAlt
            : 'transparent'
          : hh.card,
      },
    ],
    [atmosphereActive, hh.card, hh.line, hh.lineStrong, hh.paperAlt, isDark],
  );
  /** 2×2 指标卡：一行两个（扣页面边距、分区 padding、描边、列间距） */
  const metricCardWidth =
    (width - pageInset - sectionPanelPad * 2 - sectionPanelBorder * 2 - Spacing.md) / 2;
  /** 快速添加横滑卡宽度 */
  const cardWidth = Math.max(
    76,
    Math.min(
      92,
      (width - pageInset - sectionPanelPad * 2 - sectionPanelBorder * 2 - Spacing.md * 3) / 4.2,
    ),
  );

  const { showSkeleton, skeletonMounted, skeletonOpacity } = useHomeSkeletonReveal(skeletonPending, {
    fadeContent: false,
  });

  const screenRootRef = React.useRef<React.ElementRef<typeof View>>(null);

  const [ctaScaleAnim] = React.useState(() => new Animated.Value(1));
  const [ctaPressAnim] = React.useState(() => new Animated.Value(1));
  /** 呼吸缩放 × 按压缩放。节点只创建一次，避免每次渲染重建原生乘法节点 */
  const [ctaCombinedScale] = React.useState(() => Animated.multiply(ctaScaleAnim, ctaPressAnim));
  /** 每周趋势 28 柱：按 水→蛋白→碳水→热量 错峰 12ms 生长 */
  const trendBarAnimsRef = React.useRef(
    Array.from({ length: TREND_BAR_TOTAL }, () => new Animated.Value(0)),
  ).current;
  const trendPulseAnim = React.useRef(new Animated.Value(1)).current;
  const [trendDeltaOverride, setTrendDeltaOverride] = React.useState<string | null>(null);
  const [chartTipText, setChartTipText] = React.useState<string | null>(null);
  const [trendPulseIndex, setTrendPulseIndex] = React.useState<number | null>(null);
  const chartTipTimerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevWeekAnchorYmdForTrendRef = React.useRef(formatLocalYmd(weekAnchorDate));
  const metricImpactAnims = React.useRef(nutrientMetricMeta.map(() => new Animated.Value(0))).current;
  const metricEnterAnims = React.useRef(nutrientMetricMeta.map(() => new Animated.Value(0))).current;
  const wheelImpactAnim = React.useRef(new Animated.Value(0)).current;
  const timelineEnterAnimsRef = React.useRef<Animated.Value[]>(
    Array.from({ length: 8 }, () => new Animated.Value(0)),
  );

  const homeEnterPlayedRef = React.useRef(false);
  const prevSelectedDayYmdRef = React.useRef(formatLocalYmd(selectedDate));

  const playIntakeFeedbackAnimation = React.useCallback(() => {
    metricImpactAnims.forEach((anim) => anim.setValue(0));
    wheelImpactAnim.setValue(0);
    // 减少动态：不做缩放脉冲，指标直接停在终态
    if (motionReduced) return;
    Animated.parallel([
      Animated.stagger(
        60,
        metricImpactAnims.map((anim) =>
          Animated.sequence([
            Animated.timing(anim, {
              toValue: 1,
              duration: 180,
              easing: Easing.out(Easing.cubic),
              useNativeDriver: true,
            }),
            Animated.spring(anim, {
              toValue: 0,
              speed: 20,
              bounciness: 9,
              useNativeDriver: true,
            }),
          ]),
        ),
      ),
      Animated.sequence([
        Animated.timing(wheelImpactAnim, {
          toValue: 1,
          duration: 240,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.spring(wheelImpactAnim, {
          toValue: 0,
          speed: 18,
          bounciness: 7,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  }, [metricImpactAnims, motionReduced, wheelImpactAnim]);

  const playTrendBarGrow = React.useCallback(() => {
    if (motionReduced) {
      trendBarAnimsRef.forEach((a) => a.setValue(1));
      return;
    }
    trendBarAnimsRef.forEach((a) => a.setValue(0));
    // 设计稿动效 13：28 柱 scaleY 生长，水→蛋白→碳水→热量错峰 12ms，总时长 700ms
    Animated.parallel(
      trendBarAnimsRef.map((anim, i) =>
        Animated.timing(anim, {
          toValue: 1,
          duration: 700,
          delay: 200 + i * 12,
          easing: HEALTH_MOTION_EASE,
          useNativeDriver: true,
        }),
      ),
    ).start();
  }, [motionReduced, trendBarAnimsRef]);

  const playTrendBarPulse = React.useCallback(
    (dayIndex: number) => {
      setTrendPulseIndex(dayIndex);
      if (motionReduced) {
        trendPulseAnim.setValue(1);
        return;
      }
      trendPulseAnim.setValue(1);
      Animated.sequence([
        Animated.timing(trendPulseAnim, {
          toValue: 1.08,
          duration: 220,
          easing: HEALTH_MOTION_EASE,
          useNativeDriver: true,
        }),
        Animated.timing(trendPulseAnim, {
          toValue: 1,
          duration: 230,
          easing: HEALTH_MOTION_EASE,
          useNativeDriver: true,
        }),
      ]).start(({ finished }) => {
        if (finished) setTrendPulseIndex(null);
      });
    },
    [motionReduced, trendPulseAnim],
  );

  const playHomeSectionEnterAnimation = React.useCallback(() => {
    const lineCount = 8;
    while (timelineEnterAnimsRef.current.length < lineCount) {
      timelineEnterAnimsRef.current.push(new Animated.Value(1));
    }
    const quickCount = Math.max(1, quickAddCardAnimsRef.current.length);

    if (motionReduced) {
      metricEnterAnims.forEach((a) => a.setValue(1));
      quickAddCardAnimsRef.current.forEach((a) => a.setValue(1));
      timelineEnterAnimsRef.current.forEach((a) => a.setValue(1));
      trendBarAnimsRef.forEach((a) => a.setValue(1));
      return;
    }

    metricEnterAnims.forEach((a) => a.setValue(0));
    quickAddCardAnimsRef.current.forEach((a) => a.setValue(0));
    timelineEnterAnimsRef.current.forEach((a) => a.setValue(0));

    Animated.parallel([
      Animated.stagger(
        70,
        metricEnterAnims.map((anim) =>
          Animated.timing(anim, {
            toValue: 1,
            duration: 500,
            easing: HEALTH_MOTION_EASE,
            useNativeDriver: true,
          }),
        ),
      ),
      Animated.stagger(
        45,
        quickAddCardAnimsRef.current.slice(0, quickCount).map((anim) =>
          Animated.timing(anim, {
            toValue: 1,
            duration: 420,
            delay: 180,
            easing: HEALTH_MOTION_EASE,
            useNativeDriver: true,
          }),
        ),
      ),
      Animated.stagger(
        45,
        timelineEnterAnimsRef.current.slice(0, lineCount).map((anim) =>
          Animated.timing(anim, {
            toValue: 1,
            duration: 400,
            delay: 200,
            easing: HEALTH_MOTION_EASE,
            useNativeDriver: true,
          }),
        ),
      ),
    ]).start();
    playTrendBarGrow();
  }, [motionReduced, metricEnterAnims, trendBarAnimsRef, playTrendBarGrow, quickAddCardAnimsRef]);

  React.useEffect(() => {
    if (skeletonPending) return;
    // 首次出骨架：级联入场；之后切日只做数字滚动 + 卡片脉冲（见 playIntakeFeedbackAnimation）
    if (!homeEnterPlayedRef.current) {
      homeEnterPlayedRef.current = true;
      prevSelectedDayYmdRef.current = formatLocalYmd(selectedDate);
      prevWeekAnchorYmdForTrendRef.current = formatLocalYmd(weekAnchorDate);
      playHomeSectionEnterAnimation();
      return;
    }
    const weekYmd = formatLocalYmd(weekAnchorDate);
    if (weekYmd !== prevWeekAnchorYmdForTrendRef.current) {
      prevWeekAnchorYmdForTrendRef.current = weekYmd;
      prevSelectedDayYmdRef.current = formatLocalYmd(selectedDate);
      setTrendDeltaOverride(null);
      setChartTipText(null);
      playTrendBarGrow();
      return;
    }
    const ymd = formatLocalYmd(selectedDate);
    if (ymd === prevSelectedDayYmdRef.current) return;
    prevSelectedDayYmdRef.current = ymd;
    metricEnterAnims.forEach((a) => a.setValue(1));
    quickAddCardAnimsRef.current.forEach((a) => a.setValue(1));
    timelineEnterAnimsRef.current.forEach((a) => a.setValue(1));
    playIntakeFeedbackAnimation();
  }, [
    selectedDate,
    weekAnchorDate,
    skeletonPending,
    playHomeSectionEnterAnimation,
    playIntakeFeedbackAnimation,
    playTrendBarGrow,
    metricEnterAnims,
    quickAddCardAnimsRef,
  ]);

  React.useEffect(() => {
    return () => {
      if (chartTipTimerRef.current) clearTimeout(chartTipTimerRef.current);
    };
  }, []);

  return {
    atmosphereActive,
    cardWidth,
    chartTipText,
    chartTipTimerRef,
    colors,
    ctaCombinedScale,
    ctaPressAnim,
    ctaScaleAnim,
    hh,
    hhFonts,
    homeEnterPlayedRef,
    insets,
    isDark,
    metricCardWidth,
    metricEnterAnims,
    metricImpactAnims,
    motionReady,
    motionReduced,
    pageBackground,
    pageInset,
    playHomeSectionEnterAnimation,
    playIntakeFeedbackAnimation,
    playTrendBarGrow,
    playTrendBarPulse,
    prevSelectedDayYmdRef,
    prevWeekAnchorYmdForTrendRef,
    reduceMotion,
    router,
    screenRootRef,
    sectionPanelBorder,
    sectionPanelPad,
    sectionPanelStyle,
    setChartTipText,
    setTrendDeltaOverride,
    setTrendPulseIndex,
    showSkeleton,
    skeletonMounted,
    skeletonOpacity,
    sourceBadges,
    timelineEnterAnimsRef,
    trendBarAnimsRef,
    trendDeltaOverride,
    trendPulseAnim,
    trendPulseIndex,
    wheelImpactAnim,
    weekPagerWidth,
  };
}

export type HomeScreenChromeModel = ReturnType<typeof useHomeScreenChrome>;
