import { MaterialIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { ForecastChartCard } from './forecast-chart';
import { useFinanceInsights, type ThemeProps } from './provider';
import { styles } from './styles';

export function CashFlowHealthScoreCard({ surface, text, subtle, border, isDark }: ThemeProps) {
  const {
    aiLoading,
    aiError,
    displayHealthScore,
    fallbackHealthScore,
    healthSummary,
    runAiAnalysis,
  } = useFinanceInsights();

  const healthSize = 140;
  const healthStroke = 8;
  const healthR = (healthSize - healthStroke) / 2;
  const healthC = 2 * Math.PI * healthR;
  const healthPct = Math.max(0.04, Math.min(1, displayHealthScore / 100));
  const trackColor = isDark ? 'rgba(148,163,184,0.2)' : '#e2e8f0';
  const accent = '#f59e0b';

  const desc =
    aiLoading && !healthSummary
      ? '正在请求智谱 GLM…'
      : healthSummary ??
        (aiError
          ? `智谱接口异常，圆环为本地估算（${fallbackHealthScore} 分）。可点击刷新重试。`
          : '基于记账流水与现金流模型。点击刷新生成 AI 健康分与预测曲线。');

  return (
    <View style={[styles.card, { backgroundColor: surface, borderColor: border, marginBottom: 16 }]}>
      <View style={styles.cardHeaderRow}>
        <View style={styles.cardTitleRow}>
          <MaterialIcons name="favorite" size={18} color={accent} />
          <Text style={[styles.cardTitle, { color: text }]}>财务健康分</Text>
        </View>
        <Pressable
          onPress={runAiAnalysis}
          disabled={aiLoading}
          hitSlop={8}
          style={({ pressed }) => [{ opacity: pressed || aiLoading ? 0.45 : 1, padding: 4 }]}>
          {aiLoading ? (
            <ActivityIndicator size="small" color={subtle} />
          ) : (
            <MaterialIcons name="refresh" size={22} color={subtle} />
          )}
        </Pressable>
      </View>

      <View style={styles.healthWrap}>
        <Svg width={healthSize} height={healthSize} style={{ transform: [{ rotate: '-90deg' }] }}>
          <Circle cx={healthSize / 2} cy={healthSize / 2} r={healthR} stroke={trackColor} strokeWidth={2} fill="none" />
          <Circle
            cx={healthSize / 2}
            cy={healthSize / 2}
            r={healthR}
            stroke={accent}
            strokeWidth={healthStroke}
            strokeDasharray={`${healthC * healthPct} ${healthC * (1 - healthPct)}`}
            strokeLinecap="butt"
            fill="none"
          />
        </Svg>
        <View style={styles.healthCenter}>
          {aiLoading && !healthSummary ? (
            <ActivityIndicator size="large" color={accent} />
          ) : (
            <>
              <Text style={[styles.healthScore, { color: text }]}>{displayHealthScore}</Text>
              <Text style={[styles.healthTotal, { color: subtle }]}>/ 100</Text>
            </>
          )}
        </View>
      </View>
      <Text style={[styles.healthDesc, { color: subtle }]}>{desc}</Text>
    </View>
  );
}

export function CashFlowForecastSection({ surface, text, subtle, border, isDark }: ThemeProps) {
  const {
    aiLoading,
    aiError,
    analysisStale,
    aiDashboard,
    savingsForecastSeries,
    incomeForecastSeries,
    surplusForecastSeries,
    savingsForecastTimeline,
    incomeForecastTimeline,
    runAiAnalysis,
  } = useFinanceInsights();

  const [selectedSavingsIdx, setSelectedSavingsIdx] = useState(5);
  const [selectedIncomeIdx, setSelectedIncomeIdx] = useState(5);
  const [selectedSurplusIdx, setSelectedSurplusIdx] = useState(5);

  return (
    <View style={styles.forecastSection}>
      <View style={styles.waterfallHeaderRow}>
        <Text style={[styles.sectionKicker, { color: subtle }]}>AI 趋势预测</Text>
        <Pressable
          onPress={runAiAnalysis}
          disabled={aiLoading}
          style={({ pressed }) => [
            styles.updateBtn,
            {
              borderColor: border,
              backgroundColor: isDark ? 'rgba(124,58,237,0.12)' : '#f5f3ff',
              opacity: pressed || aiLoading ? 0.5 : 1,
            },
          ]}>
          {aiLoading ? (
            <ActivityIndicator size="small" color="#7c3aed" />
          ) : (
            <MaterialIcons name="auto-awesome" size={14} color="#7c3aed" />
          )}
          <Text style={styles.updateBtnText}>{aiLoading ? '分析中…' : aiDashboard ? '更新预测' : '生成预测'}</Text>
        </Pressable>
      </View>

      {analysisStale ? (
        <View
          style={[
            styles.staleBanner,
            { backgroundColor: isDark ? 'rgba(245,158,11,0.12)' : '#fffbeb', borderColor: border },
          ]}>
          <MaterialIcons name="info-outline" size={16} color="#d97706" />
          <Text style={[styles.staleText, { color: subtle }]}>
            账单或现金流数据已变化，预测可能过时。点击「更新预测」同步。
          </Text>
        </View>
      ) : null}

      {aiError && !aiLoading ? (
        <Text style={[styles.errorText, { marginBottom: 8 }]}>{aiError}</Text>
      ) : null}

      {!aiDashboard && !aiLoading ? (
        <Text style={[styles.emptyHint, { color: subtle }]}>
          储蓄增长已按账户净资产与自由现金流实时计算；点击「生成预测」可补充收入与月盈余 AI 曲线。
        </Text>
      ) : null}

      <ForecastChartCard
        title="储蓄增长预测"
        subtitle="过去 6 个月为账户净资产快照；本月锚定现有净资产；虚线右侧按本页自由现金流逐月叠加"
        accent="#2563eb"
        series={savingsForecastSeries}
        timeline={savingsForecastTimeline}
        selectedIndex={selectedSavingsIdx}
        onSelectIndex={setSelectedSavingsIdx}
        gradId="cfSavingsGrad"
        showAiBadge={false}
        surface={surface}
        text={text}
        subtle={subtle}
        border={border}
        isDark={isDark}
      />

      {aiDashboard || aiLoading ? (
        <>
          <ForecastChartCard
            title="收入增长趋势"
            subtitle="过去 6 个月与后 6 个月，基于记账流水由 AI 生成"
            accent="#059669"
            series={incomeForecastSeries}
            timeline={incomeForecastTimeline}
            selectedIndex={selectedIncomeIdx}
            onSelectIndex={setSelectedIncomeIdx}
            gradId="cfIncomeGrad"
            surface={surface}
            text={text}
            subtle={subtle}
            border={border}
            isDark={isDark}
          />

          <ForecastChartCard
            title="月盈余增长趋势"
            subtitle="月收入减支出；虚线右侧为 AI 预测"
            accent="#7c3aed"
            series={surplusForecastSeries}
            timeline={savingsForecastTimeline}
            selectedIndex={selectedSurplusIdx}
            onSelectIndex={setSelectedSurplusIdx}
            gradId="cfSurplusGrad"
            surface={surface}
            text={text}
            subtle={subtle}
            border={border}
            isDark={isDark}
          />
        </>
      ) : null}
    </View>
  );
}
