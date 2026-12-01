/**
 * notificationCenterScreenStyles（2.G.7）。
 */
/**
 * 消息 · 提醒设置：系统权限、总开关、按页面频道入口、已预约入口。
 * 频道按健康 / 财务 / 任务 / 复盘页分组；详情在 `/notification-channel/[id]`。
 */
import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { AppIcon } from '@/components/ui';
import { useFoldTheme } from '@/hooks/use-fold-theme';

import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { formatDailyReviewReminderClock, loadDailyReviewReminderSettings, loadNotificationBudgetSnapshot, loadNotificationCenterSettings, loadNotificationHabits, loadNotificationPermissionSnapshot, loadScheduledAppNotifications, openSystemNotificationSettings, patchNotificationCenterPrefs, prefetchNotificationCopy, requestAppNotificationPermission, resyncNotificationPreferences, formatHabitReminderClock, parseHabitReminder, type NotificationBudgetSnapshot, type NotificationCategoryPrefs, type NotificationCenterSettings, type NotificationPermissionSnapshot } from '@/hooks/notifications/notification-center-entity-writes';
import { getCategoriesForPage, isNotificationPageEnabled, NOTIFICATION_CATEGORIES, NOTIFICATION_PAGE_CHANNELS, type NotificationCategoryId, type NotificationPageChannelId } from '@/hooks/bridges/notification-catalog';
import type { DeliveryIntensity } from '@/lib/notifications/notification-delivery-policy';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

const notificationCenterScreenStyles = StyleSheet.create({
  root: {
    flex: 1
  },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center'
  },
  appBarTitle: {
    flex: 1
  },
  title: {
    fontSize: 15,
    fontWeight: '700'
  },
  sub: {
    fontSize: 10,
    marginTop: 2
  },
  statusTag: {
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center'
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  scroll: {
    paddingBottom: 16,
    gap: 7
  },
  card: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 9
  },
  permCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9
  },
  permIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center'
  },
  pillBtn: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center'
  },
  pillLabel: {
    fontSize: 10,
    fontWeight: '650' as never
  },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minHeight: 34,
    paddingVertical: 4
  },
  prefetchBtn: {
    marginTop: 6,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 9,
    borderWidth: StyleSheet.hairlineWidth
  },
  prefetchText: {
    fontSize: 12,
    fontWeight: '800'
  },
  prefetchHint: {
    fontSize: 10,
    marginLeft: 'auto'
  },
  channelMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    minWidth: 0
  },
  channelTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4
  },
  chevron: {
    fontSize: 13,
    marginTop: -1
  },
  ti: {
    fontSize: 14,
    width: 22,
    textAlign: 'center'
  },
  rowTitle: {
    fontSize: 12,
    fontWeight: '700'
  },
  rowHint: {
    fontSize: 10,
    marginTop: 1,
    lineHeight: 14
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4
  },
  sectionTitle: {
    fontSize: 11,
    fontWeight: '700'
  },
  sectionHint: {
    fontSize: 9
  },
  intensityRow: {
    flexDirection: 'row',
    gap: 6
  },
  intensityChip: {
    flex: 1,
    height: 30,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center'
  },
  intensityLabel: {
    fontSize: 12,
    fontWeight: '700'
  },
  schedEntry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8
  },
  footNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
    marginTop: 4
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3
  },
  footText: {
    fontSize: 10
  }
});

export { notificationCenterScreenStyles };
