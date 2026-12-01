import React from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';

import {
  buildTrendChartGeometry,
  CHART_H,
  formatLocalYmd,
  formatTrendDayLabel,
  getSparseTrendNodeIndices,
  trendIndexFromLocationX,
} from './helpers';
import { styles } from './styles';
import type { TrendChartPanelProps } from './types';

export function TrendChartPanel({
  chartKey,
  trendPoints,
  logicalToday,
  metricAccent,
  theme,
  isDark,
  selectedIndex,
  onSelectIndex,
}: TrendChartPanelProps) {
  const chartPlotWidthRef = React.useRef(0);
  const lastTrendIndex = Math.max(0, trendPoints.length - 1);
  const activeTrendIndex = selectedIndex ?? lastTrendIndex;
  const selectedTrendPoint = trendPoints[activeTrendIndex] ?? null;
  const isSelectedToday = selectedTrendPoint
    ? formatLocalYmd(selectedTrendPoint.date) === formatLocalYmd(logicalToday)
    : true;

  const trendChartGeometry = React.useMemo(() => buildTrendChartGeometry(trendPoints), [trendPoints]);
  const sparseNodeIndices = React.useMemo(() => getSparseTrendNodeIndices(trendPoints.length), [trendPoints.length]);
  const visibleNodeIndices = React.useMemo(() => {
    const indices = new Set(sparseNodeIndices);
    if (activeTrendIndex >= 0 && activeTrendIndex < trendPoints.length) {
      indices.add(activeTrendIndex);
    }
    return [...indices].sort((a, b) => a - b);
  }, [activeTrendIndex, sparseNodeIndices, trendPoints.length]);

  const selectedChartPoint =
    trendChartGeometry && activeTrendIndex >= 0 ? trendChartGeometry.points[activeTrendIndex] ?? null : null;
  const gradientId = `healthTrendFill-${chartKey}`;

  return (
    <View style={styles.chartWrap}>
      <View style={styles.yAxis}>
        {[100, 75, 50, 25, 0].map((tick) => (
          <Text key={tick} style={[styles.yTickText, { color: theme.textSecondary }]}>
            {tick}
          </Text>
        ))}
      </View>

      <View style={styles.plotArea}>
        {[100, 75, 50, 25, 0].map((tick, index) => (
          <View
            key={tick}
            style={[
              styles.gridLine,
              {
                top: `${index * 25}%`,
                borderColor: isDark ? 'rgba(148,163,184,0.14)' : '#eef2f7',
              },
            ]}
          />
        ))}

        <Pressable
          style={styles.chartPlot}
          onLayout={(e) => {
            chartPlotWidthRef.current = e.nativeEvent.layout.width;
          }}
          onPress={(e) => {
            const n = trendPoints.length;
            if (n < 2) return;
            const idx = trendIndexFromLocationX(e.nativeEvent.locationX, chartPlotWidthRef.current, n);
            onSelectIndex(idx);
          }}
        >
          <Svg
            width="100%"
            height={CHART_H}
            viewBox={`0 0 ${CHART_W} ${CHART_H}`}
            preserveAspectRatio="none"
            style={StyleSheet.absoluteFill}
          >
            {trendChartGeometry ? (
              <>
                <Defs>
                  <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={metricAccent} stopOpacity={isDark ? 0.24 : 0.18} />
                    <Stop offset="1" stopColor={metricAccent} stopOpacity={0} />
                  </LinearGradient>
                </Defs>
                <Path d={trendChartGeometry.areaD} fill={`url(#${gradientId})`} />
                <Path
                  d={trendChartGeometry.pathD}
                  fill="none"
                  stroke={metricAccent}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                {selectedChartPoint && !isSelectedToday ? (
                  <Path
                    d={`M${selectedChartPoint.x.toFixed(1)},${CHART_INSET} L${selectedChartPoint.x.toFixed(1)},${CHART_H - CHART_INSET}`}
                    stroke={isDark ? 'rgba(148,163,184,0.35)' : 'rgba(100,116,139,0.28)'}
                    strokeWidth={1}
                    strokeDasharray="3 3"
                  />
                ) : null}
              </>
            ) : null}
          </Svg>

          {trendChartGeometry ? (
            <View style={styles.chartNodes} pointerEvents="none">
              {trendChartGeometry.points.map((point, index) => {
                const isVisible = visibleNodeIndices.includes(index);
                const isSelected = index === activeTrendIndex;
                const isLast = index === lastTrendIndex;
                const dotSize = isSelected ? 10 : isLast ? 8 : 6;
                const hasRecord = point.raw.hasRecord;
                return (
                  <View
                    key={`health-trend-node-${point.raw.key}`}
                    style={[
                      styles.chartNodeHit,
                      {
                        left: `${(point.x / CHART_W) * 100}%`,
                        top: `${(point.y / CHART_H) * 100}%`,
                      },
                    ]}
                  >
                    {isVisible ? (
                      <View
                        style={[
                          styles.chartNodeDot,
                          {
                            width: dotSize,
                            height: dotSize,
                            borderRadius: dotSize / 2,
                            backgroundColor: isSelected ? metricAccent : theme.surface,
                            borderColor: hasRecord ? metricAccent : isDark ? '#475569' : '#cbd5e1',
                            borderWidth: isSelected ? 2 : 1.5,
                            opacity: hasRecord ? 1 : 0.45,
                          },
                        ]}
                      />
                    ) : null}
                  </View>
                );
              })}
            </View>
          ) : null}
        </Pressable>

        <View style={styles.xAxis}>
          {sparseNodeIndices.map((index) => {
            const point = trendPoints[index];
            if (!point) return null;
            return (
              <Text key={point.key} style={[styles.xAxisText, { color: theme.textSecondary }]}>
                {point.label}
              </Text>
            );
          })}
        </View>
      </View>
    </View>
  );
}
