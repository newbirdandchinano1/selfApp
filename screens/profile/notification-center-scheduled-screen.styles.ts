/**
 * notificationCenterScheduledScreenStyles（2.G.7）。
 */
/**
 * 提醒设置 · 已预约通知：按天分组、单条静音开关、全部暂停。
 * 对齐设计稿 10。
 */
import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { AppIcon } from '@/components/ui';
import { foldFonts } from '@/constants/review-fold-theme';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { deleteScheduledNotification, loadNotificationCenterSettings, loadScheduledAppNotifications, restoreMutedNotification, type NotificationCenterSettings, type ScheduledAppNotificationItem } from '@/hooks/notifications/notification-center-entity-writes';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFoldTheme } from '@/hooks/use-fold-theme';

const notificationCenterScheduledScreenStyles = StyleSheet.create({
  safe: {
    flex: 1
  },
  appBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 8,
    gap: 10
  },
  iconBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center'
  },
  titleWrap: {
    flex: 1,
    minWidth: 0
  },
  title: {
    fontSize: 15,
    fontWeight: '700'
  },
  sub: {
    fontSize: 10,
    marginTop: 2
  },
  pillBtn: {
    height: 28,
    paddingHorizontal: 11,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center'
  },
  pillLabel: {
    fontSize: 10,
    fontWeight: '650' as never
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center'
  },
  scroll: {
    paddingHorizontal: 15,
    gap: 8
  },
  card: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 9
  },
  nextHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8
  },
  nextLabel: {
    fontSize: 11
  },
  nextValue: {
    flex: 1,
    textAlign: 'right',
    fontSize: 11,
    fontWeight: '700'
  },
  progressTrack: {
    height: 3,
    borderRadius: 3,
    marginTop: 6,
    overflow: 'hidden'
  },
  progressFill: {
    height: '100%',
    borderRadius: 3
  },
  nextFoot: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4
  },
  nextMeta: {
    fontSize: 9
  },
  bucketCap: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    marginBottom: 6,
    paddingHorizontal: 1
  },
  bucketLabel: {
    fontSize: 10
  },
  bucketCount: {
    fontSize: 10
  },
  schedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingHorizontal: 9,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 5
  },
  schedTime: {
    fontSize: 13,
    fontWeight: '700',
    width: 42
  },
  schedTitle: {
    fontSize: 12,
    fontWeight: '700'
  },
  schedDesc: {
    fontSize: 10,
    marginTop: 1
  },
  emptyTitle: {
    fontSize: 13,
    fontWeight: '700'
  },
  emptyHint: {
    fontSize: 11,
    marginTop: 4,
    lineHeight: 16
  },
  noteCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 4
  },
  noteText: {
    flex: 1,
    fontSize: 10,
    lineHeight: 15
  }
});

export { notificationCenterScheduledScreenStyles };
