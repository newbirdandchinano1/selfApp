/**
 * 首页「每周趋势」柱状图区（纯展示）。
 */
import { HealthNutrientAccents, Spacing } from '@/constants/design-tokens';
import type { HealthHomePalette } from '@/constants/health-home-theme';
import React from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export {
  type HomeWeeklyTrendItem,
  HOME_TREND_BAR_MAX_HEIGHT,
  HOME_TREND_METRIC_KEYS,
  homeTrendBarHeight,
  homeTrendDayAvgPercent,
} from '@/hooks/home/home-screen-helpers';
import {
  type HomeWeeklyTrendItem,
  HOME_TREND_BAR_MAX_HEIGHT,
  HOME_TREND_METRIC_KEYS,
  homeTrendBarHeight,
  homeTrendDayAvgPercent,
} from '@/hooks/home/home-screen-helpers';

export type HomeWeeklyTrendPaneProps = {
  hh: HealthHomePalette;
  sectionPanelStyle: StyleProp<ViewStyle>;
  weeklyTrend: HomeWeeklyTrendItem[];
  deltaText: string;
  chartTipText: string | null;
  trendPulseIndex: number | null;
  trendPulseAnim: Animated.Value;
  trendBarAnims: Animated.Value[];
  formatDayLabel: (date: Date) => string;
  onPressDay: (item: HomeWeeklyTrendItem, dayIndex: number, avg: number) => void;
};

export function HomeWeeklyTrendPane({
  hh,
  sectionPanelStyle,
  weeklyTrend,
  deltaText,
  chartTipText,
  trendPulseIndex,
  trendPulseAnim,
  trendBarAnims,
  formatDayLabel,
  onPressDay,
}: HomeWeeklyTrendPaneProps) {
  return (
    <>
      <View style={sectionPanelStyle}>
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.sectionTitle, { color: hh.ink }]}>每周趋势</Text>
            <Text style={[styles.sectionSub, { color: hh.muted }]}>近 7 天 · 按当日目标快照</Text>
          </View>
          <View style={[styles.trendDeltaBadge, { backgroundColor: hh.sageSoft }]}>
            <Text style={[styles.trendDeltaBadgeText, { color: hh.pine }]} numberOfLines={1}>
              {deltaText}
            </Text>
          </View>
        </View>

        <View style={styles.trendBody}>
          <View style={[styles.trendChart, { borderColor: 'transparent' }]}>
            {chartTipText ? (
              <View style={[styles.chartTip, { backgroundColor: hh.card, borderColor: hh.line }]}>
                <Text style={[styles.chartTipText, { color: hh.inkSoft }]}>{chartTipText}</Text>
              </View>
            ) : null}

            {(
              [
                { pct: 0, bottom: 14 },
                { pct: 25, bottom: 14 + HOME_TREND_BAR_MAX_HEIGHT * 0.25 },
                { pct: 50, bottom: 14 + HOME_TREND_BAR_MAX_HEIGHT * 0.5 },
                { pct: 75, bottom: 14 + HOME_TREND_BAR_MAX_HEIGHT * 0.75 },
                { pct: 100, bottom: 14 + HOME_TREND_BAR_MAX_HEIGHT },
              ] as const
            ).map((g) => (
              <View
                key={g.pct}
                pointerEvents="none"
                style={[styles.trendGridline, { bottom: g.bottom, backgroundColor: hh.line }]}>
                <Text style={[styles.trendGridLabel, { color: hh.faint, backgroundColor: hh.card }]}>
                  {g.pct}
                </Text>
              </View>
            ))}

            <View style={styles.trendBarsRow}>
              {weeklyTrend.map((item, dayIndex) => {
                const metricPercents = [
                  item.hydration,
                  item.protein,
                  item.carbohydrate,
                  item.calories,
                ] as const;
                const metricColors = [
                  HealthNutrientAccents.hydration,
                  HealthNutrientAccents.protein,
                  HealthNutrientAccents.carbohydrate,
                  HealthNutrientAccents.calories,
                ] as const;
                const pulsing = trendPulseIndex === dayIndex;

                return (
                  <Pressable
                    key={`${item.day}-${dayIndex}`}
                    style={[styles.trendBarGroup, item.active && { backgroundColor: hh.chartBand }]}
                    accessibilityRole="button"
                    accessibilityLabel={`${formatDayLabel(item.date)}完成度${homeTrendDayAvgPercent(item)}%`}
                    onPress={() => onPressDay(item, dayIndex, homeTrendDayAvgPercent(item))}>
                    <Animated.View
                      style={[
                        styles.trendBarsInner,
                        pulsing
                          ? {
                              transform: [
                                {
                                  translateY: trendPulseAnim.interpolate({
                                    inputRange: [1, 1.08],
                                    outputRange: [0, (-HOME_TREND_BAR_MAX_HEIGHT * 0.08) / 2],
                                  }),
                                },
                                { scaleY: trendPulseAnim },
                              ],
                            }
                          : null,
                      ]}>
                      {HOME_TREND_METRIC_KEYS.map((metricKey, metricIndex) => {
                        const anim = trendBarAnims[dayIndex * 4 + metricIndex]!;
                        const h = homeTrendBarHeight(metricPercents[metricIndex]!);
                        const scaleY = anim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.04, 1],
                        });
                        const opacity = anim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [0.4, 1],
                        });
                        const translateY = anim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [(h * (1 - 0.04)) / 2, 0],
                        });
                        return (
                          <Animated.View
                            key={metricKey}
                            style={[
                              styles.trendMiniBar,
                              {
                                height: h,
                                backgroundColor: metricColors[metricIndex],
                                opacity,
                                transform: [{ translateY }, { scaleY }],
                              },
                            ]}
                          />
                        );
                      })}
                    </Animated.View>
                    <Text
                      style={[
                        styles.trendBarLabel,
                        {
                          color: item.active ? hh.pine : hh.muted,
                          fontWeight: item.active ? '700' : '500',
                        },
                      ]}>
                      {item.day}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          <View style={styles.legendRow}>
            {(
              [
                { label: '水分', color: HealthNutrientAccents.hydration },
                { label: '蛋白', color: HealthNutrientAccents.protein },
                { label: '碳水', color: HealthNutrientAccents.carbohydrate },
                { label: '热量', color: HealthNutrientAccents.calories },
              ] as const
            ).map((leg) => (
              <View key={leg.label} style={styles.legendItem}>
                <View style={[styles.legendSwatch, { backgroundColor: leg.color }]} />
                <Text style={[styles.legendText, { color: hh.muted }]}>{leg.label}</Text>
              </View>
            ))}
          </View>
        </View>
      </View>

      <Text style={[styles.syncFooterHint, { color: hh.faint }]}>
        下拉只同步摄入与快捷卡；AI 目标每天至多请求一次，避免重复卡顿。
      </Text>
      <View style={{ height: 40 }} />
    </>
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
  trendDeltaBadge: {
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    maxWidth: 168,
  },
  trendDeltaBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  trendBody: {
    gap: 6,
  },
  trendChart: {
    height: 104,
    marginTop: 2,
    position: 'relative',
    paddingHorizontal: 2,
  },
  chartTip: {
    position: 'absolute',
    right: 2,
    top: 0,
    zIndex: 4,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 6,
    paddingVertical: 3,
  },
  chartTipText: {
    fontSize: 10,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  trendGridline: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
  },
  trendGridLabel: {
    position: 'absolute',
    left: 0,
    top: -7,
    fontSize: 9,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    paddingRight: 3,
  },
  trendBarsRow: {
    position: 'absolute',
    left: 2,
    right: 2,
    top: 104 - 14 - HOME_TREND_BAR_MAX_HEIGHT,
    height: HOME_TREND_BAR_MAX_HEIGHT + 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 3,
    zIndex: 1,
  },
  trendBarGroup: {
    flex: 1,
    height: HOME_TREND_BAR_MAX_HEIGHT + 14,
    alignItems: 'center',
    borderRadius: 6,
  },
  trendBarsInner: {
    height: HOME_TREND_BAR_MAX_HEIGHT,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: 1.5,
  },
  trendMiniBar: {
    width: 4,
    borderTopLeftRadius: 2,
    borderTopRightRadius: 2,
  },
  trendBarLabel: {
    marginTop: 2,
    fontSize: 10,
    fontVariant: ['tabular-nums'],
    lineHeight: 12,
  },
  legendRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 4,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  legendSwatch: {
    width: 8,
    height: 8,
    borderRadius: 2,
  },
  legendText: {
    fontSize: 11,
    fontWeight: '600',
  },
  syncFooterHint: {
    fontSize: 11,
    lineHeight: 16,
    fontWeight: '500',
    textAlign: 'center',
    paddingHorizontal: 12,
    marginTop: 4,
  },
});
