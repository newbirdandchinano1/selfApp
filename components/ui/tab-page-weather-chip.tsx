/**
 * Tab 顶栏天气/空气质量简条（只读，点进位置设置）。
 * 数据来自跨页 weather-summary store，不单独打接口。
 */
import { WeatherConditionIcon } from '@/components/weather/WeatherConditionIcon';
import { useWeatherSummary } from '@/hooks/use-weather-summary';
import { router } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

export type TabPageWeatherChipProps = {
  ink: string;
  muted: string;
  borderColor: string;
  backgroundColor?: string;
  style?: StyleProp<ViewStyle>;
  /** @deprecated 可读性改由顶栏遮罩处理 */
  legible?: boolean;
};

function fmtTemp(n: number | null | undefined): string {
  if (n == null || !Number.isFinite(n)) return '—';
  return `${Math.round(n)}°`;
}

function airLabel(air: {
  aqiDisplay?: string | null;
  aqi?: number | null;
  category?: string | null;
} | null | undefined): string | null {
  if (!air) return null;
  const aqi = air.aqiDisplay ?? (air.aqi != null ? String(air.aqi) : null);
  const cat = air.category?.trim() || null;
  if (aqi && cat) return `空气 ${cat} ${aqi}`;
  if (cat) return `空气 ${cat}`;
  if (aqi) return `AQI ${aqi}`;
  return null;
}

export function TabPageWeatherChip({
  ink,
  muted,
  borderColor: _borderColor,
  backgroundColor,
  style,
}: TabPageWeatherChipProps) {
  const { summary, status } = useWeatherSummary();
  const now = summary?.now;
  const air = summary?.air;
  const loading = (status === 'loading' || status === 'idle') && !summary;
  const airText = airLabel(air);

  const a11y = loading
    ? '天气加载中'
    : [
        now?.text ? `${now.text} ${fmtTemp(now.temp)}` : `气温 ${fmtTemp(now?.temp)}`,
        airText,
      ]
        .filter(Boolean)
        .join('，');

  return (
    <Pressable
      onPress={() => router.push('/weather-location' as never)}
      accessibilityRole="button"
      accessibilityLabel={a11y}
      accessibilityHint="打开天气位置设置"
      hitSlop={6}
      style={({ pressed }) => [
        styles.chip,
        {
          backgroundColor: backgroundColor ?? 'transparent',
          opacity: pressed ? 0.82 : 1,
        },
        style,
      ]}>
      {loading ? (
        <Text style={[styles.text, { color: muted }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
          天气…
        </Text>
      ) : (
        <>
          <WeatherConditionIcon icon={now?.icon} text={now?.text} size={16} color={ink} />
          <Text style={[styles.temp, { color: ink }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
            {fmtTemp(now?.temp)}
          </Text>
          {now?.text ? (
            <Text style={[styles.text, { color: muted }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
              {now.text}
            </Text>
          ) : null}
          {airText ? (
            <>
              <View style={[styles.dot, { backgroundColor: muted }]} />
              <Text style={[styles.text, { color: muted }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
                {airText}
              </Text>
            </>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    alignSelf: 'flex-end',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    maxWidth: 168,
    height: 22,
    paddingHorizontal: 2,
    borderRadius: 999,
  },
  temp: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  text: {
    fontSize: 11,
    fontWeight: '600',
    flexShrink: 1,
  },
  dot: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    opacity: 0.55,
  },
});
