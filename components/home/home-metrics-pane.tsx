/**
 * 首页「今日概况」营养指标卡区（纯展示）。
 */
import {
  AnimatedPercentText,
  CircularProgress,
  StatusTrackWithThreshold,
} from '@/components/home/home-metric-widgets';
import { HealthNutrientAccents, Layout, Spacing } from '@/constants/design-tokens';
import type { HealthHomePalette } from '@/constants/health-home-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import {
  type HomeMetricKey,
  type HomeDayIntakeMetric,
  HOME_NUTRIENT_METRIC_META,
  formatHomeIntakeLocale,
} from '@/hooks/home/home-screen-helpers';

export {
  type HomeMetricKey,
  type HomeDayIntakeMetric,
  HOME_NUTRIENT_METRIC_META,
  formatHomeIntakeLocale,
};

export function homeMetricStatusDesc(
  key: HomeMetricKey,
  current: number,
  target: number,
  percent: number,
  calorieDeficit: number,
): string {
  const remain = Math.max(0, Math.round(target - current));
  if (key === 'hydration') {
    if (percent >= 80) return `充足 · 还差 ${remain} ml`;
    if (percent >= 50) return `尚可 · 还差 ${remain} ml`;
    return `偏低 · 还差 ${remain} ml`;
  }
  if (key === 'protein') {
    if (percent >= 90) return `达标 · 还差 ${remain} g`;
    if (percent >= 70) return `接近目标 · 还差 ${remain} g`;
    return `不足 · 还差 ${remain} g`;
  }
  if (key === 'carbohydrate') {
    if (percent >= 90) return `充足 · 还差 ${remain} g`;
    if (percent >= 60) return `尚可 · 晚餐可再补 ${remain} g`;
    return `偏低 · 还差 ${remain} g`;
  }
  if (calorieDeficit > 0) return `预算内 · 余 ${calorieDeficit} kcal`;
  if (calorieDeficit === 0) return '已达预算';
  return `超额 · 超 ${Math.abs(calorieDeficit)} kcal`;
}

export type HomeMetricsPaneProps = {
  hh: HealthHomePalette;
  sectionPanelStyle: StyleProp<ViewStyle>;
  metricCardWidth: number;
  dayIntakeDisplay: Record<HomeMetricKey, HomeDayIntakeMetric>;
  metricPercents: Record<HomeMetricKey, number>;
  dayCalorieDeficit: number;
  thresholdPercent: number;
  thresholdValueLabels: Record<HomeMetricKey, string>;
  metricImpactAnims: Animated.Value[];
  metricEnterAnims: Animated.Value[];
  motionReduced: boolean;
  onOpenGoals: () => void;
  onOpenAssistantTab: (tab: '水分' | '蛋白质' | '碳水' | '热量') => void;
};

export function HomeMetricsPane({
  hh,
  sectionPanelStyle,
  metricCardWidth,
  dayIntakeDisplay,
  metricPercents,
  dayCalorieDeficit,
  thresholdPercent,
  thresholdValueLabels,
  metricImpactAnims,
  metricEnterAnims,
  motionReduced,
  onOpenGoals,
  onOpenAssistantTab,
}: HomeMetricsPaneProps) {
  return (
    <View style={sectionPanelStyle}>
      <View style={styles.sectionHeader}>
        <View>
          <Text style={[styles.sectionTitle, { color: hh.ink }]}>今日概况</Text>
          <Text style={[styles.sectionSub, { color: hh.muted }]}>4 项营养 · 目标快照</Text>
        </View>
        <TouchableOpacity
          activeOpacity={0.75}
          hitSlop={Layout.hitSlop}
          onPress={onOpenGoals}
          accessibilityRole="button"
          accessibilityLabel="调整今日目标"
          style={styles.sectionActionRow}>
          <Text style={[styles.editBtn, { color: hh.pine, marginTop: 0 }]}>目标</Text>
          <MaterialIcons name="chevron-right" size={14} color={hh.pine} />
        </TouchableOpacity>
      </View>
      <View style={styles.metricsGrid}>
        {HOME_NUTRIENT_METRIC_META.map((item, index) => {
          const row = dayIntakeDisplay[item.key];
          const displayTarget = row.target;
          const targetPercent = metricPercents[item.key];
          const statusDesc = homeMetricStatusDesc(
            item.key,
            row.current,
            displayTarget,
            row.percent,
            dayCalorieDeficit,
          );

          const openAssistantByCard = () => {
            if (item.key === 'hydration') onOpenAssistantTab('水分');
            if (item.key === 'protein') onOpenAssistantTab('蛋白质');
            if (item.key === 'calories') onOpenAssistantTab('热量');
            if (item.key === 'carbohydrate') onOpenAssistantTab('碳水');
          };

          const impactScale = metricImpactAnims[index].interpolate({
            inputRange: [0, 1],
            outputRange: [1, 1.03],
          });
          const impactLift = metricImpactAnims[index].interpolate({
            inputRange: [0, 1],
            outputRange: [0, -3],
          });
          const enterOpacity = metricEnterAnims[index].interpolate({
            inputRange: [0, 1],
            outputRange: [0, 1],
          });
          const enterTranslateY = metricEnterAnims[index].interpolate({
            inputRange: [0, 1],
            outputRange: [12, 0],
          });

          return (
            <Pressable
              key={item.key}
              onPress={openAssistantByCard}
              accessibilityRole="button"
              accessibilityLabel={`${item.label}今日概况，点按调整目标`}
              style={({ pressed }) => [{ width: metricCardWidth, opacity: pressed ? 0.9 : 1 }]}>
              <Animated.View
                style={{
                  opacity: enterOpacity,
                  transform: [
                    { translateY: Animated.add(impactLift, enterTranslateY) },
                    { scale: impactScale },
                  ],
                }}>
                <View
                  style={[
                    styles.metricCard,
                    {
                      backgroundColor: hh.card,
                      borderColor: hh.line,
                      width: metricCardWidth,
                    },
                  ]}>
                  <View style={styles.metricCardTop}>
                    <View style={styles.metricLabelRow}>
                      <MaterialIcons name={item.icon} size={16} color={item.accent} />
                      <Text style={[styles.metricLabel, { color: hh.inkSoft }]}>{item.label}</Text>
                    </View>
                    <AnimatedPercentText
                      value={targetPercent}
                      reduced={motionReduced}
                      style={[styles.metricValue, { color: item.accent }]}
                    />
                  </View>
                  <View style={styles.metricCardBody}>
                    <CircularProgress
                      percentage={targetPercent}
                      icon={item.icon}
                      color={item.accent}
                      trackColor={hh.track}
                      size={56}
                      strokeWidth={5}
                      centerMode="percent"
                      percentColor={hh.ink}
                      reducedMotion={motionReduced}
                    />
                    <View style={styles.metricCardTextCol}>
                      <Text style={[styles.metricSubValue, { color: hh.ink }]} numberOfLines={1}>
                        {formatHomeIntakeLocale(row.current)} / {formatHomeIntakeLocale(displayTarget)}{' '}
                        {item.unit}
                      </Text>
                      <Text style={[styles.metricStatusHint, { color: hh.muted }]} numberOfLines={2}>
                        {statusDesc}
                      </Text>
                    </View>
                  </View>
                  <View style={[styles.metricTrackWrap, styles.metricTrackWrapTall]}>
                    <StatusTrackWithThreshold
                      percent={metricPercents[item.key]}
                      color={item.accent}
                      trackBg={hh.track}
                      thresholdPercent={thresholdPercent}
                      thresholdValueLabel={thresholdValueLabels[item.key]}
                      showThreshold
                    />
                  </View>
                </View>
              </Animated.View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.xl,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sectionSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 3,
    lineHeight: 15,
  },
  editBtn: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
    marginTop: 2,
  },
  sectionActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
    marginTop: 2,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.md,
  },
  metricCard: {
    borderRadius: 16,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
    paddingHorizontal: Spacing.lg,
    alignItems: 'stretch',
    justifyContent: 'flex-start',
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  metricCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  metricLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  metricCardBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  metricCardTextCol: {
    flex: 1,
    minWidth: 0,
    gap: 4,
  },
  metricLabel: {
    fontSize: 12,
    fontWeight: '700',
  },
  metricValue: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  metricSubValue: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  metricStatusHint: {
    fontSize: 11,
    fontWeight: '500',
    lineHeight: 14,
  },
  metricTrackWrap: {
    width: '100%',
    marginTop: Spacing.md,
  },
  metricTrackWrapTall: {
    marginTop: Spacing.lg,
  },
});
