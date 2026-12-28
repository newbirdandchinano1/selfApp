/**
 * 首页周条 + 同步条（正文区，不属于 TabPageHeader）。
 */
import { Spacing } from '@/constants/design-tokens';
import type { HealthHomePalette } from '@/constants/health-home-theme';
import { formatYmd } from '@/lib/datetime';
import { useReducedMotionState } from '@/hooks/use-reduced-motion';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import type { HomeWeekDayItem } from './home-page-header';

export type HomeWeekStripPaneProps = {
  hh: HealthHomePalette;
  weekNavLabel: string;
  canGoNextWeek: boolean;
  weekPagerWidth: number;
  weekDaysPrev: HomeWeekDayItem[];
  weekDaysCurrent: HomeWeekDayItem[];
  weekDaysNext: HomeWeekDayItem[];
  selectedDate: Date;
  today: Date;
  weekRecordYmds: ReadonlySet<string>;
  syncStatusLabel: string;
  weekPagerRef: React.RefObject<React.ElementRef<typeof ScrollView> | null>;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onWeekPagerEnd: (e: NativeSyntheticEvent<NativeScrollEvent>) => void;
  onSelectDay: (date: Date, pageIndex: number) => void;
  onSyncPress: () => void;
};

function normalizeDate(d: Date) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function isFutureDate(d: Date, today: Date) {
  return normalizeDate(d).getTime() > normalizeDate(today).getTime();
}

export function HomeWeekStripPane({
  hh,
  weekNavLabel,
  canGoNextWeek,
  weekPagerWidth,
  weekDaysPrev,
  weekDaysCurrent,
  weekDaysNext,
  selectedDate,
  today,
  weekRecordYmds,
  syncStatusLabel,
  weekPagerRef,
  onPrevWeek,
  onNextWeek,
  onWeekPagerEnd,
  onSelectDay,
  onSyncPress,
}: HomeWeekStripPaneProps) {
  const { enabled: motionReduced } = useReducedMotionState();
  const selectedDayPopAnim = React.useRef(new Animated.Value(1)).current;

  const handleSelectDay = React.useCallback(
    (normalizedItemDate: Date, pageIndex: number, disabled: boolean) => {
      if (disabled) return;
      if (motionReduced) {
        selectedDayPopAnim.setValue(1);
      } else {
        Animated.sequence([
          Animated.spring(selectedDayPopAnim, {
            toValue: 0.92,
            speed: 24,
            bounciness: 0,
            useNativeDriver: true,
          }),
          Animated.spring(selectedDayPopAnim, {
            toValue: 1,
            speed: 20,
            bounciness: 9,
            useNativeDriver: true,
          }),
        ]).start();
      }
      onSelectDay(normalizedItemDate, pageIndex);
    },
    [motionReduced, onSelectDay, selectedDayPopAnim],
  );

  return (
    <View style={[styles.wrap, { backgroundColor: 'transparent' }]}>
      <View style={styles.weekNavRow}>
        <Pressable
          onPress={onPrevWeek}
          hitSlop={10}
          style={({ pressed }) => [styles.weekNavBtn, { opacity: pressed ? 0.55 : 1 }]}
          accessibilityRole="button"
          accessibilityLabel="上一周">
          <MaterialIcons name="chevron-left" size={18} color={hh.inkSoft} />
        </Pressable>
        <Text style={[styles.weekNavLabel, { color: hh.ink }]} numberOfLines={1}>
          {weekNavLabel}
        </Text>
        <Pressable
          onPress={onNextWeek}
          disabled={!canGoNextWeek}
          hitSlop={10}
          style={({ pressed }) => [
            styles.weekNavBtn,
            { opacity: !canGoNextWeek ? 0.28 : pressed ? 0.55 : 1 },
          ]}
          accessibilityRole="button"
          accessibilityLabel="下一周"
          accessibilityState={{ disabled: !canGoNextWeek }}>
          <MaterialIcons name="chevron-right" size={18} color={hh.inkSoft} />
        </Pressable>
      </View>

      <ScrollView
        ref={weekPagerRef}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onMomentumScrollEnd={onWeekPagerEnd}>
        {[weekDaysPrev, weekDaysCurrent, weekDaysNext].map((week, pageIndex) => (
          <View key={pageIndex} style={[styles.weekPage, { width: weekPagerWidth }]}>
            <View style={styles.weekStripContent}>
              {week.map((item) => {
                const normalizedItemDate = normalizeDate(item.date);
                const isActive = normalizedItemDate.getTime() === selectedDate.getTime();
                const disabled = isFutureDate(normalizedItemDate, today);
                const hasRecord = weekRecordYmds.has(formatYmd(normalizedItemDate));

                return (
                  <TouchableOpacity
                    key={item.key}
                    activeOpacity={0.85}
                    disabled={disabled}
                    onPress={() => handleSelectDay(normalizedItemDate, pageIndex, disabled)}
                    style={[
                      styles.weekDayItem,
                      {
                        backgroundColor: isActive ? hh.pine : 'transparent',
                        opacity: disabled ? 0.4 : 1,
                      },
                    ]}>
                    <Animated.View
                      style={[
                        styles.weekDayContent,
                        isActive ? { transform: [{ scale: selectedDayPopAnim }] } : undefined,
                      ]}>
                      <Text style={[styles.weekDayLabel, { color: isActive ? hh.onPine : hh.muted }]}>
                        {item.label}
                      </Text>
                      <Text style={[styles.weekDayDate, { color: isActive ? hh.onPine : hh.ink }]}>
                        {item.day}
                      </Text>
                      <View
                        style={[
                          styles.weekDayDot,
                          {
                            backgroundColor: isActive
                              ? hh.amber
                              : hasRecord
                                ? hh.sage
                                : 'transparent',
                          },
                        ]}
                      />
                    </Animated.View>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}
      </ScrollView>

      <View style={styles.syncStatusRow}>
        <Pressable
          onPress={onSyncPress}
          hitSlop={8}
          style={({ pressed }) => [styles.syncStatusLeft, { opacity: pressed ? 0.65 : 1 }]}
          accessibilityRole="button"
          accessibilityLabel="同步健康数据">
          <MaterialIcons name="sync" size={12} color={hh.muted} />
          <Text style={[styles.syncStatusText, { color: hh.muted }]} numberOfLines={1}>
            {syncStatusLabel}
          </Text>
        </Pressable>
        <Text style={[styles.syncStatusHint, { color: hh.faint }]}>下拉刷新</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
  },
  weekNavRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
    paddingHorizontal: 2,
    gap: 8,
  },
  weekNavBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weekNavLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.2,
  },
  syncStatusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.sm,
    paddingHorizontal: 2,
    gap: 10,
  },
  syncStatusLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexShrink: 1,
    minWidth: 0,
  },
  syncStatusText: {
    fontSize: 11,
    fontWeight: '500',
    flexShrink: 1,
  },
  syncStatusHint: {
    fontSize: 11,
    fontWeight: '500',
  },
  weekPage: {
    paddingRight: 0,
    overflow: 'visible',
  },
  weekStripContent: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    gap: 4,
  },
  weekDayItem: {
    flex: 1,
    minWidth: 40,
    borderRadius: 16,
    paddingVertical: 8,
    paddingHorizontal: 4,
    alignItems: 'center',
    zIndex: 3,
  },
  weekDayContent: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 26,
    gap: 2,
  },
  weekDayDate: {
    fontSize: 15,
    fontWeight: '700',
    lineHeight: 18,
    textAlign: 'center',
  },
  weekDayLabel: {
    fontSize: 11,
    fontWeight: '600',
    lineHeight: 13,
    textAlign: 'center',
  },
  weekDayDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    marginTop: 2,
  },
});
