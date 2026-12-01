import { HealthNutrientAccents } from '@/constants/design-tokens';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { getResolvedGlobalIntakeTargets } from '@/hooks/bridges/global-intake-targets';
import { TAB_PAGE_KEYS } from '@/hooks/bridges/page-api-scope';
import { hasPageLoadedFromServer } from '@/hooks/bridges/page-api-session';
import { buildUserHealthCalendarSnapshot } from '@/hooks/bridges/repositories/health/health';
import { getDefaultUser } from '@/hooks/bridges/repositories/users/user';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect, useRouter } from 'expo-router';
import React from 'react';
import { Pressable, Text, TouchableOpacity, View } from 'react-native';

import {
  METRIC_MODES,
  RANGE_MODES,
  addDays,
  buildDayMetricsMap,
  buildTrendPoints,
  buildTrendWindow,
  canShiftWindowNewer,
  canShiftWindowOlder,
  formatDateLabel,
  formatLocalYmd,
  formatWindowRangeLabel,
  getWindowSize,
  normalizeDate,
} from './helpers';
import { styles } from './styles';
import { TrendChartPanel } from './trend-chart-panel';
import type { DayMetrics, HealthIntakeTrendSectionProps, MetricMode, RangeMode } from './types';

export type { HealthIntakeTrendSectionProps } from './types';

export function HealthIntakeTrendSection({
  logicalToday,
  refreshNonce = 0,
  hideSectionHeader = false,
}: HealthIntakeTrendSectionProps) {
  const router = useRouter();
  const scheme = useColorScheme();
  const theme = Colors[scheme ?? 'light'];
  const isDark = scheme === 'dark';
  const today = React.useMemo(() => normalizeDate(logicalToday), [logicalToday]);

  const [dayMetricsMap, setDayMetricsMap] = React.useState<Map<string, DayMetrics>>(new Map());
  const [historyStartDate, setHistoryStartDate] = React.useState(() => addDays(today, -29));
  const [rangeMode, setRangeMode] = React.useState<RangeMode>('30');
  const [windowEndDate, setWindowEndDate] = React.useState(() => today);
  const [metricMode, setMetricMode] = React.useState<MetricMode>('overall');
  const [selectedIndex, setSelectedIndex] = React.useState<number | null>(null);
  const [loading, setLoading] = React.useState(true);

  const windowSize = getWindowSize(rangeMode);
  const currentWindow = React.useMemo(
    () => buildTrendWindow(windowEndDate, windowSize, today, historyStartDate),
    [historyStartDate, today, windowEndDate, windowSize],
  );

  const canGoOlder = canShiftWindowOlder(windowEndDate, windowSize, historyStartDate);
  const canGoNewer = canShiftWindowNewer(windowEndDate, today);

  const reloadCalendar = React.useCallback(async () => {
    setLoading(true);
    try {
      const user = await getDefaultUser();
      if (!user?.id) {
        setDayMetricsMap(new Map());
        setHistoryStartDate(addDays(today, -29));
        setWindowEndDate(today);
        setSelectedIndex(null);
        return;
      }

      const { records, completionMap, startDate } = await buildUserHealthCalendarSnapshot(user.id, today, {
        // 首页已同步后只读本地；否则允许 REST 拉取（避免切 Tab 早于同步完成时图表空白）
        cacheOnly: hasPageLoadedFromServer(TAB_PAGE_KEYS.health),
      });
      setDayMetricsMap(buildDayMetricsMap(records, completionMap));
      setHistoryStartDate(startDate);
      setWindowEndDate(today);
      setSelectedIndex(null);
    } finally {
      setLoading(false);
    }
  }, [today]);

  useFocusEffect(
    React.useCallback(() => {
      void reloadCalendar().catch((e) => console.warn('刷新健康摄入趋势失败', e));
    }, [reloadCalendar]),
  );

  React.useEffect(() => {
    if (refreshNonce <= 0) return;
    void reloadCalendar().catch((e) => console.warn('刷新健康摄入趋势失败', e));
  }, [refreshNonce, reloadCalendar]);

  const trendPoints = React.useMemo(
    () => buildTrendPoints(currentWindow.end, currentWindow.start, dayMetricsMap, metricMode, today),
    [currentWindow.end, currentWindow.start, dayMetricsMap, metricMode, today],
  );

  const lastTrendIndex = Math.max(0, trendPoints.length - 1);
  const activeTrendIndex = selectedIndex ?? lastTrendIndex;
  const selectedTrendPoint = trendPoints[activeTrendIndex] ?? null;
  const selectedMetrics = selectedTrendPoint?.metrics ?? null;
  const isSelectedToday = selectedTrendPoint ? formatLocalYmd(selectedTrendPoint.date) === formatLocalYmd(today) : true;

  React.useEffect(() => {
    setSelectedIndex(null);
  }, [rangeMode, metricMode, windowEndDate]);

  const metricAccent = METRIC_MODES.find((item) => item.key === metricMode)?.color ?? '#10b981';
  const currentMetricLabel = METRIC_MODES.find((item) => item.key === metricMode)?.label ?? '综合';
  const activeTrendValue = selectedTrendPoint?.value ?? 0;
  const recordedDays = trendPoints.filter((point) => point.hasRecord).length;
  const averageValue =
    recordedDays > 0
      ? Math.round(trendPoints.filter((point) => point.hasRecord).reduce((sum, point) => sum + point.value, 0) / recordedDays)
      : 0;

  const trendTipText = selectedTrendPoint
    ? selectedTrendPoint.hasRecord
      ? `${formatDateLabel(selectedTrendPoint.date)} · ${currentMetricLabel} ${activeTrendValue}%`
      : `${formatDateLabel(selectedTrendPoint.date)} · 暂无记录`
    : loading
      ? '正在加载趋势...'
      : recordedDays > 0
        ? `${formatWindowRangeLabel(currentWindow.start, currentWindow.end)} 平均 ${currentMetricLabel} ${averageValue}% · 点按图表选日`
        : '当前区间暂无健康记录';

  const progress = selectedMetrics?.overallPercent ?? 0;
  const currentRangeLabel = formatWindowRangeLabel(currentWindow.start, currentWindow.end);

  return (
    <View style={[styles.root, hideSectionHeader && styles.rootEmbedded]}>
      {hideSectionHeader ? null : (
        <View style={styles.sectionHeader}>
          <Text style={[styles.sectionTitle, { color: theme.text }]}>健康摄入趋势</Text>
          <Text style={[styles.sectionSub, { color: theme.primary }]}>{currentRangeLabel}</Text>
        </View>
      )}

      <View style={styles.filterSection}>
        <View style={styles.pillRow}>
          {RANGE_MODES.map((item) => {
            const active = rangeMode === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => {
                  setRangeMode(item.key);
                  setWindowEndDate(today);
                }}
                style={[
                  styles.pill,
                  {
                    backgroundColor: active ? `${metricAccent}18` : theme.surface,
                    borderColor: active ? metricAccent : isDark ? 'rgba(148,163,184,0.22)' : '#e2e8f0',
                  },
                ]}
              >
                <Text style={[styles.pillText, { color: active ? metricAccent : theme.textSecondary }]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>

        <View style={styles.metricPillRow}>
          {METRIC_MODES.map((item) => {
            const active = metricMode === item.key;
            return (
              <TouchableOpacity
                key={item.key}
                activeOpacity={0.82}
                onPress={() => setMetricMode(item.key)}
                style={[
                  styles.metricPill,
                  {
                    backgroundColor: active ? `${item.color}18` : theme.surface,
                    borderColor: active ? item.color : isDark ? 'rgba(148,163,184,0.22)' : '#e2e8f0',
                  },
                ]}
              >
                <View style={[styles.metricDot, { backgroundColor: item.color }]} />
                <Text style={[styles.metricPillText, { color: active ? item.color : theme.textSecondary }]}>{item.label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      <View
        style={[
          styles.trendCard,
          {
            backgroundColor: theme.surface,
            borderColor: isDark ? 'rgba(148,163,184,0.22)' : '#f1f5f9',
          },
        ]}
      >
        <View style={styles.trendSummaryRow}>
          <View>
            <Text style={[styles.trendDayLabel, { color: isSelectedToday ? theme.textSecondary : metricAccent }]}>
              {selectedTrendPoint?.label ?? '今天'}
              {!isSelectedToday ? ` · ${currentMetricLabel}` : ''}
            </Text>
            <Text style={[styles.trendValue, { color: theme.text }]}>
              {selectedTrendPoint?.hasRecord ? `${activeTrendValue}%` : '--'}
            </Text>
          </View>
          <View style={[styles.trendBadge, { backgroundColor: `${metricAccent}14` }]}>
            <MaterialIcons name="show-chart" size={18} color={metricAccent} />
            <Text style={[styles.trendBadgeText, { color: metricAccent }]}>{currentMetricLabel}</Text>
          </View>
        </View>

        <View style={styles.trendNavRow}>
          <TouchableOpacity
            style={[
              styles.trendNavBtn,
              {
                backgroundColor: theme.surface,
                borderColor: isDark ? 'rgba(148,163,184,0.22)' : '#e2e8f0',
                opacity: canGoOlder ? 1 : 0.35,
              },
            ]}
            disabled={!canGoOlder}
            onPress={() => setWindowEndDate((prev) => addDays(prev, -windowSize))}
            accessibilityLabel="查看更早记录"
          >
            <MaterialIcons name="chevron-left" size={20} color={theme.textSecondary} />
          </TouchableOpacity>
          <Text style={[styles.trendRangeText, { color: theme.textSecondary }]}>{currentRangeLabel}</Text>
          <TouchableOpacity
            style={[
              styles.trendNavBtn,
              {
                backgroundColor: theme.surface,
                borderColor: isDark ? 'rgba(148,163,184,0.22)' : '#e2e8f0',
                opacity: canGoNewer ? 1 : 0.35,
              },
            ]}
            disabled={!canGoNewer}
            onPress={() =>
              setWindowEndDate((prev) => {
                const nextEnd = addDays(prev, windowSize);
                return nextEnd > today ? today : nextEnd;
              })
            }
            accessibilityLabel="查看更近记录"
          >
            <MaterialIcons name="chevron-right" size={20} color={theme.textSecondary} />
          </TouchableOpacity>
        </View>

        <View style={[styles.trendTip, { backgroundColor: isDark ? 'rgba(148,163,184,0.10)' : '#f8fafc' }]}>
          <Text style={[styles.trendTipText, { color: theme.textSecondary }]}>{trendTipText}</Text>
        </View>

        <View style={styles.chartPager}>
          <TrendChartPanel
            chartKey="current"
            trendPoints={trendPoints}
            logicalToday={today}
            metricAccent={metricAccent}
            theme={theme}
            isDark={isDark}
            selectedIndex={selectedIndex}
            onSelectIndex={setSelectedIndex}
          />
        </View>
      </View>

      {selectedTrendPoint && selectedMetrics ? (
        <View
          style={[
            styles.detailCard,
            {
              backgroundColor: theme.surface,
              borderColor: isDark ? 'rgba(148,163,184,0.22)' : '#f1f5f9',
            },
          ]}
        >
          <View style={styles.detailHeader}>
            <View>
              <Text style={[styles.detailDate, { color: theme.text }]}>{formatDateLabel(selectedTrendPoint.date)}</Text>
              <Text style={[styles.detailDesc, { color: theme.textSecondary }]}>你已经完成了 {progress}% 的目标</Text>
            </View>
            <TouchableOpacity
              style={styles.trendIconWrap}
              activeOpacity={0.8}
              onPress={() => router.push({ pathname: '/intake-history', params: { date: selectedTrendPoint.key } })}
            >
              <MaterialIcons name="history" size={20} color="#10b981" />
            </TouchableOpacity>
          </View>
          {[
            {
              key: 'hydration',
              label: '水分',
              icon: 'water-drop' as const,
              color: HealthNutrientAccents.hydration,
              value: selectedMetrics.hydration,
              target: selectedMetrics.hydrationTarget,
              unit: 'ML',
            },
            {
              key: 'protein',
              label: '蛋白质',
              icon: 'restaurant' as const,
              color: HealthNutrientAccents.protein,
              value: selectedMetrics.protein,
              target: selectedMetrics.proteinTarget,
              unit: 'G',
            },
            {
              key: 'carbohydrate',
              label: '碳水',
              icon: 'rice-bowl' as const,
              color: HealthNutrientAccents.carbohydrate,
              value: selectedMetrics.carbohydrate,
              target: selectedMetrics.carbohydrateTarget,
              unit: 'G',
            },
            {
              key: 'calories',
              label: '热量',
              icon: 'local-fire-department' as const,
              color: HealthNutrientAccents.calories,
              value: selectedMetrics.calories,
              target: selectedMetrics.caloriesTarget,
              unit: 'KCAL',
            },
          ].map((metric) => {
            const pct = calcPercent(metric.value, metric.target);
            return (
              <View key={metric.key} style={styles.metricRow}>
                <View style={[styles.metricIconWrap, { backgroundColor: `${metric.color}1A` }]}>
                  <MaterialIcons name={metric.icon} size={20} color={metric.color} />
                </View>
                <View style={styles.metricMain}>
                  <View style={styles.metricTopLine}>
                    <Text style={[styles.metricLabel, { color: theme.text }]}>{metric.label}</Text>
                    <Text style={[styles.metricValue, { color: theme.textSecondary }]}>
                      {Math.round(metric.value).toLocaleString()} / {Math.round(metric.target).toLocaleString()} {metric.unit}
                    </Text>
                  </View>
                  <View style={[styles.progressBg, { backgroundColor: isDark ? 'rgba(148,163,184,0.18)' : '#f1f5f9' }]}>
                    <View style={[styles.progressFill, { width: `${pct}%`, backgroundColor: metric.color }]} />
                  </View>
                </View>
                <Text style={[styles.metricPercent, { color: theme.text }]}>{pct}%</Text>
              </View>
            );
          })}
        </View>
      ) : (
        <View
          style={[
            styles.emptyTipCard,
            { backgroundColor: theme.surface, borderColor: isDark ? 'rgba(148,163,184,0.16)' : '#e2e8f0' },
          ]}
        >
          <Text style={[styles.emptyTipText, { color: theme.textSecondary }]}>
            {loading
              ? '正在加载健康趋势...'
              : selectedTrendPoint && !selectedTrendPoint.hasRecord
                ? `${formatDateLabel(selectedTrendPoint.date)} 暂无摄入记录`
                : '滑动图表选择有记录的日期查看摄入详情'}
          </Text>
        </View>
      )}
    </View>
  );
}
