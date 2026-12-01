import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';

import { useFinanceInsights } from './provider';
import { styles } from './styles';

function buildForecastChart(points: number[]) {
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = Math.max(1, max - min);
  const width = 400;
  const topPadding = 20;
  const bottomPadding = 160;
  const usableHeight = bottomPadding - topPadding;
  const stepX = width / Math.max(1, points.length - 1);
  const mapped = points.map((value, idx) => {
    const x = idx * stepX;
    const y = bottomPadding - ((value - min) / range) * usableHeight;
    return { x, y };
  });
  const history = mapped.slice(0, 6);
  const future = mapped.slice(5);
  const toPath = (list: Array<{ x: number; y: number }>) =>
    list.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x},${p.y}`).join(' ');
  return {
    mapped,
    historyPath: toPath(history),
    futurePath: toPath(future),
    areaPath: `${toPath(mapped)} V 200 H 0 Z`,
  };
}

type ForecastChartProps = ThemeProps & {
  title: string;
  subtitle: string;
  accent: string;
  series: number[];
  timeline: Array<{ key: string; label: string; isForecast: boolean }>;
  selectedIndex: number;
  onSelectIndex: (idx: number) => void;
  gradId: string;
  showAiBadge?: boolean;
};

export function ForecastChartCard({
  title,
  subtitle,
  accent,
  series,
  timeline,
  selectedIndex,
  onSelectIndex,
  gradId,
  showAiBadge = true,
  surface,
  text,
  subtle,
  border,
  isDark,
}: ForecastChartProps) {
  const { formatCurrency } = useFinanceInsights();
  const chart = useMemo(() => buildForecastChart(series.length ? series : Array(12).fill(0)), [series]);
  const selectedValue = series[selectedIndex] ?? 0;
  const selectedItem = timeline[selectedIndex];
  const changePct = useMemo(() => {
    if (selectedIndex <= 0) return 0;
    const prev = series[selectedIndex - 1] ?? 0;
    if (prev === 0) return 0;
    return ((selectedValue - prev) / Math.abs(prev)) * 100;
  }, [series, selectedIndex, selectedValue]);

  const trackColor = isDark ? 'rgba(148,163,184,0.2)' : '#e2e8f0';
  const dividerColor = isDark ? 'rgba(59,130,246,0.35)' : 'rgba(37,99,235,0.35)';

  return (
    <View style={[styles.card, { backgroundColor: surface, borderColor: border, marginBottom: 12 }]}>
      <View style={styles.forecastTitleRow}>
        <Text style={[styles.forecastTitle, { color: text }]}>{title}</Text>
        {showAiBadge ? (
          <View style={[styles.forecastBadge, { backgroundColor: isDark ? 'rgba(59,130,246,0.15)' : '#eff6ff' }]}>
            <Text style={[styles.forecastBadgeText, { color: accent }]}>AI</Text>
          </View>
        ) : (
          <View style={[styles.forecastBadge, { backgroundColor: isDark ? 'rgba(148,163,184,0.12)' : '#f1f5f9' }]}>
            <Text style={[styles.forecastBadgeText, { color: subtle }]}>模型</Text>
          </View>
        )}
      </View>
      <Text style={[styles.forecastSub, { color: subtle }]}>{subtitle}</Text>

      <View style={styles.chartBox}>
        <Svg width="100%" height="160" viewBox="0 0 400 200">
          {[180, 130, 80, 30].map((y) => (
            <Line key={y} x1="0" y1={y} x2="400" y2={y} stroke={trackColor} strokeWidth="1" />
          ))}
          {chart.mapped[5] ? (
            <Line
              x1={chart.mapped[5].x}
              y1="18"
              x2={chart.mapped[5].x}
              y2="186"
              stroke={dividerColor}
              strokeDasharray="4 4"
              strokeWidth="1.5"
            />
          ) : null}
          <Path d={chart.historyPath} fill="none" stroke={accent} strokeWidth="3" />
          <Path d={chart.futurePath} fill="none" stroke={accent} strokeDasharray="6 6" strokeWidth="3" />
          <Defs>
            <LinearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0" stopColor={accent} stopOpacity="0.18" />
              <Stop offset="1" stopColor={accent} stopOpacity="0" />
            </LinearGradient>
          </Defs>
          <Path d={chart.areaPath} fill={`url(#${gradId})`} />
          {chart.mapped.map((p, i) => (
            <Circle
              key={i}
              cx={p.x}
              cy={p.y}
              r={i === selectedIndex ? 5.5 : i === 5 || i === chart.mapped.length - 1 ? 4 : 3}
              fill={accent}
              stroke={i === selectedIndex ? surface : 'none'}
              strokeWidth={2}
              onPress={() => onSelectIndex(i)}
            />
          ))}
        </Svg>
        <View style={styles.monthLabels}>
          {(timeline.length > 0 ? timeline : [{ key: 'fb', label: '-', isForecast: false }]).map((item, idx) => (
            <Pressable key={item.key} onPress={() => onSelectIndex(idx)} style={styles.monthLabelBtn}>
              <Text
                style={[
                  styles.monthLabel,
                  idx === selectedIndex && styles.monthLabelSelected,
                  { color: idx === selectedIndex ? accent : item.isForecast ? accent : subtle },
                ]}>
                {item.label}
              </Text>
              {idx === 5 ? (
                <View
                  style={[
                    styles.currentMonthBadge,
                    { backgroundColor: idx === selectedIndex ? accent : isDark ? 'rgba(148,163,184,0.15)' : '#f1f5f9' },
                  ]}>
                  <Text style={[styles.currentMonthBadgeText, { color: idx === selectedIndex ? '#fff' : accent }]}>
                    本月
                  </Text>
                </View>
              ) : null}
            </Pressable>
          ))}
        </View>
      </View>

      <View style={styles.forecastFooter}>
        <View style={styles.forecastFooterLeft}>
          <Text style={[styles.forecastValue, { color: text }]}>{formatCurrency(selectedValue)}</Text>
          <Text style={[styles.forecastChange, { color: changePct >= 0 ? '#059669' : '#f43f5e' }]}>
            {changePct >= 0 ? '+' : ''}
            {changePct.toFixed(1)}%
          </Text>
        </View>
        <Text style={[styles.forecastMeta, { color: subtle }]}>
          {selectedItem
            ? `${selectedItem.label}${selectedItem.isForecast ? '（预测）' : '（历史）'}`
            : '点击月份查看'}
        </Text>
      </View>
    </View>
  );
}

