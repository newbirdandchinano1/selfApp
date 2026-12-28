/**
 * 首页顶栏：统一 TabPageHeader（日期 / 天气 / 设置）。
 * 周条与同步条见 HomeWeekStripPane（正文区）。
 */
import { TabPageHeader } from '@/components/ui/tab-page-header';
import { HealthPulseDot } from '@/hooks/health/health-motion';
import { InboxSourceDot } from '@/components/ui/inbox-source-dot';
import type { HealthHomePalette } from '@/constants/health-home-theme';
import { formatPageDateParts } from '@/lib/datetime';
import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

export type HomeWeekDayItem = {
  key: string;
  date: Date;
  day: number;
  label: string;
};

export type HomePageHeaderProps = {
  hh: HealthHomePalette;
  serifFontFamily: string;
  pageBackground: string;
  statusLine: string;
  statusDotColor: string;
  statusPulseActive: boolean;
  statusPressEnabled: boolean;
  statusAccessibilityLabel?: string;
  showHealthInboxDot: boolean;
  selectedDate: Date;
  onStatusPress: () => void;
  onOpenSettings: () => void;
};

/** 首页头区日期标题格式：`3月26日 周四`（兼容旧拼接） */
export function formatHomeHeaderDate(d: Date) {
  const { dateLabel, weekdayLabel } = formatPageDateParts(d);
  return weekdayLabel ? `${dateLabel} ${weekdayLabel}` : dateLabel;
}

export function HomePageHeader({
  hh,
  serifFontFamily,
  pageBackground,
  statusLine,
  statusDotColor,
  statusPulseActive,
  statusPressEnabled,
  statusAccessibilityLabel,
  showHealthInboxDot,
  selectedDate,
  onStatusPress,
  onOpenSettings,
}: HomePageHeaderProps) {
  const { dateLabel, weekdayLabel } = formatPageDateParts(selectedDate);

  return (
    <TabPageHeader
      tab="home"
      dateLabel={dateLabel}
      weekdayLabel={weekdayLabel}
      ink={hh.ink}
      muted={hh.muted}
      serifFontFamily={serifFontFamily}
      pageBackground={pageBackground}
      borderColor={hh.line}
      iconColor={hh.ink}
      onSettingsPress={onOpenSettings}
      sub={
        <Pressable
          onPress={onStatusPress}
          disabled={!statusPressEnabled}
          style={styles.headerStatusRow}
          accessibilityRole="button"
          accessibilityLabel={statusAccessibilityLabel}>
          <HealthPulseDot
            color={statusDotColor}
            active={statusPulseActive}
            size={6}
            style={styles.headerStatusDot}
          />
          <Text style={[styles.headerStatusText, { color: hh.inkSoft }]} numberOfLines={1}>
            {statusLine}
          </Text>
          <InboxSourceDot
            visible={showHealthInboxDot}
            size={7}
            style={{ position: 'relative', top: 0, right: 0, marginLeft: 4 }}
          />
        </Pressable>
      }
    />
  );
}

const styles = StyleSheet.create({
  headerStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 3,
  },
  headerStatusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  headerStatusText: {
    flex: 1,
    fontSize: 11,
    fontWeight: '500',
    lineHeight: 16,
  },
});
