/**
 * 财务页顶区：净资产卡 + 30 日趋势图（纯展示）。
 * 触控手势由 Screen 传入 scrubGesture。
 */
import {
  NET_WORTH_TREND_CHART_H,
  NET_WORTH_TREND_CHART_W,
  type NetWorthTrendGeometry,
  type NetWorthTrendPoint,
} from '@/components/finance/finance-net-worth-trend';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native';
import { GestureDetector, type GestureType } from 'react-native-gesture-handler';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';

export type FinanceNetWorthCardProps = {
  atmosphereShellBg: string;
  atmosphereShellBorder: string;
  subtle: string;
  primary: string;
  surfaceMuted: string;
  outlineVariant: string;
  surfaceSubtle: string;
  text: string;
  monoFontFamily: string;
  showNetAmounts: boolean;
  hiddenAmountText: string;
  displayedNetWorthAmount: number;
  totalAssetsAmount: number;
  totalLiabilitiesAbsAmount: number;
  isSelectedNetTrendToday: boolean;
  selectedNetTrend: NetWorthTrendPoint;
  formatCurrency: (n: number) => string;
  ffSage: string;
  ffPine3: string;
  ffAmber: string;
  ffCard: string;
  isDark: boolean;
  trendChartGeometry: NetWorthTrendGeometry | null;
  selectedNetTrendChartPoint: { x: number; y: number } | null;
  scrubGesture: GestureType;
  onTrendPlotLayout: (e: LayoutChangeEvent) => void;
  onToggleShowAmounts: () => void;
  onPressStats: () => void;
  budgetCardNetExpanded: boolean;
  onToggleNetExpanded: () => void;
  monthlyIncomeText: string;
  monthlyExpenseText: string;
  monthlySurplusText: string;
  monthlySurplusColor: string;
  savingRateText: string;
  ink2: string;
};

export function FinanceNetWorthCard({
  atmosphereShellBg,
  atmosphereShellBorder,
  subtle,
  primary,
  surfaceMuted,
  outlineVariant,
  surfaceSubtle,
  text,
  monoFontFamily,
  showNetAmounts,
  hiddenAmountText,
  displayedNetWorthAmount,
  totalAssetsAmount,
  totalLiabilitiesAbsAmount,
  isSelectedNetTrendToday,
  selectedNetTrend,
  formatCurrency,
  ffSage,
  ffPine3,
  ffAmber,
  ffCard,
  isDark,
  trendChartGeometry,
  selectedNetTrendChartPoint,
  scrubGesture,
  onTrendPlotLayout,
  onToggleShowAmounts,
  onPressStats,
  budgetCardNetExpanded,
  onToggleNetExpanded,
  monthlyIncomeText,
  monthlyExpenseText,
  monthlySurplusText,
  monthlySurplusColor,
  savingRateText,
  ink2,
}: FinanceNetWorthCardProps) {
  return (
    <View
      style={[
        styles.netCardFold,
        {
          backgroundColor: atmosphereShellBg,
          borderColor: atmosphereShellBorder,
          borderWidth: 1,
        },
      ]}>
      <View style={styles.budgetNetHeader}>
        <View style={styles.budgetNetHeaderLeft}>
          <Text style={[styles.netLabelFold, { color: subtle }]}>净资产</Text>
          <Pressable
            onPress={onToggleShowAmounts}
            hitSlop={8}
            style={({ pressed }) => [
              styles.netMiniEyeLight,
              { backgroundColor: surfaceMuted, borderColor: outlineVariant },
              pressed && { opacity: 0.75 },
            ]}
            accessibilityRole="button"
            accessibilityLabel={showNetAmounts ? '隐藏金额' : '显示金额'}>
            <MaterialIcons
              name={showNetAmounts ? 'visibility' : 'visibility-off'}
              size={12}
              color={subtle}
            />
          </Pressable>
        </View>
        <Pressable
          onPress={onPressStats}
          style={({ pressed }) => [
            styles.trendPill,
            { borderColor: outlineVariant, backgroundColor: surfaceMuted },
            pressed && { opacity: 0.8 },
          ]}>
          <Text style={[styles.trendPillText, { color: subtle }]}>30 日</Text>
          <MaterialIcons name="chevron-right" size={14} color={subtle} />
        </Pressable>
      </View>

      <Text style={[styles.budgetNetAmount, { color: primary, fontFamily: monoFontFamily }]}>
        {showNetAmounts ? formatCurrency(displayedNetWorthAmount) : hiddenAmountText}
      </Text>

      {isSelectedNetTrendToday ? (
        <View style={styles.netBreakdownRow}>
          <Text style={[styles.netBreakdownText, { color: subtle }]}>
            总资产 {showNetAmounts ? formatCurrency(totalAssetsAmount) : hiddenAmountText}
          </Text>
          <Text style={[styles.netBreakdownSep, { color: outlineVariant }]}>·</Text>
          <Text style={[styles.netBreakdownText, { color: subtle }]}>
            总负债 {showNetAmounts ? formatCurrency(totalLiabilitiesAbsAmount) : hiddenAmountText}
          </Text>
        </View>
      ) : (
        <Text style={[styles.trendChartDayLabel, { color: primary }]}>
          {selectedNetTrend.label} · 净资产
        </Text>
      )}

      <View style={styles.trendChartWrap}>
        <GestureDetector gesture={scrubGesture}>
          <View
            collapsable={false}
            style={styles.trendChartPlot}
            onLayout={onTrendPlotLayout}
            accessibilityRole="adjustable"
            accessibilityLabel="净资产趋势图，点按或滑动查看不同日期"
            accessibilityHint="在图表上点按或左右滑动以查看各日净资产">
            <Svg
              width="100%"
              height={NET_WORTH_TREND_CHART_H}
              viewBox={`0 0 ${NET_WORTH_TREND_CHART_W} ${NET_WORTH_TREND_CHART_H}`}
              preserveAspectRatio="none"
              pointerEvents="none"
              style={StyleSheet.absoluteFill}>
              {trendChartGeometry ? (
                <>
                  <Defs>
                    <LinearGradient id="netWorthTrendFill" x1="0" y1="0" x2="0" y2="1">
                      <Stop offset="0" stopColor={ffSage} stopOpacity={isDark ? 0.35 : 0.35} />
                      <Stop offset="1" stopColor={ffSage} stopOpacity={0} />
                    </LinearGradient>
                  </Defs>
                  <Path d={trendChartGeometry.areaD} fill="url(#netWorthTrendFill)" />
                  <Path
                    d={trendChartGeometry.pathD}
                    fill="none"
                    stroke={ffPine3}
                    strokeWidth={1.5}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {selectedNetTrendChartPoint ? (
                    <Circle
                      cx={selectedNetTrendChartPoint.x}
                      cy={selectedNetTrendChartPoint.y}
                      r={3.2}
                      fill={ffAmber}
                      stroke={ffCard}
                      strokeWidth={1.5}
                    />
                  ) : null}
                </>
              ) : null}
            </Svg>
          </View>
        </GestureDetector>
      </View>

      <Pressable
        onPress={onToggleNetExpanded}
        style={[styles.netExpandFold, { borderTopColor: outlineVariant }]}
        accessibilityRole="button"
        accessibilityLabel={budgetCardNetExpanded ? '收起明细' : '展开明细'}>
        <Text style={[styles.netExpandText, { color: subtle }]}>
          本月{' '}
          <Text style={{ color: ink2, fontWeight: '700' }}>收入 {monthlyIncomeText}</Text>
          {' · '}
          <Text style={{ color: ink2, fontWeight: '700' }}>支出 {monthlyExpenseText}</Text>
        </Text>
        <MaterialIcons
          name={budgetCardNetExpanded ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
          size={16}
          color={subtle}
        />
      </Pressable>

      {budgetCardNetExpanded ? (
        <View style={styles.netStats}>
          <View style={[styles.netStatCol, { backgroundColor: surfaceSubtle }]}>
            <Text style={[styles.netStatLabel, { color: subtle }]}>本月盈余</Text>
            <Text style={[styles.netStatValue, { color: monthlySurplusColor }]}>
              {monthlySurplusText}
            </Text>
          </View>
          <View style={[styles.netStatCol, { backgroundColor: surfaceSubtle }]}>
            <Text style={[styles.netStatLabel, { color: subtle }]}>储蓄率</Text>
            <Text style={[styles.netStatValue, { color: text }]}>{savingRateText}</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  netCardFold: {
    borderRadius: 18,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 11,
    paddingHorizontal: 11,
    gap: 4,
  },
  budgetNetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  budgetNetHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  netLabelFold: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    textTransform: 'uppercase',
  },
  netMiniEyeLight: {
    width: 19,
    height: 19,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetNetAmount: { fontSize: 22, fontWeight: '900', letterSpacing: -0.5 },
  netBreakdownRow: {
    marginTop: 4,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
  },
  netBreakdownText: { fontSize: 12, fontWeight: '600', letterSpacing: 0.1 },
  netBreakdownSep: { fontSize: 12, fontWeight: '700' },
  trendPill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  trendPillText: { fontSize: 11, fontWeight: '700', letterSpacing: 0.2 },
  trendChartDayLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.1 },
  trendChartWrap: { marginTop: 10, width: '100%' },
  trendChartPlot: {
    position: 'relative',
    height: NET_WORTH_TREND_CHART_H,
    width: '100%',
    overflow: 'visible',
  },
  netExpandFold: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 6,
    paddingTop: 8,
  },
  netExpandText: { fontSize: 11, fontWeight: '500', flex: 1, minWidth: 0 },
  netStats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
    marginTop: 12,
  },
  netStatCol: {
    width: '47%',
    gap: 6,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  netStatLabel: { fontSize: 11, fontWeight: '700', letterSpacing: 0.2, opacity: 0.85 },
  netStatValue: { fontSize: 16, fontWeight: '800', letterSpacing: -0.2 },
});
