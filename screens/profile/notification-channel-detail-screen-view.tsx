/**
 * NotificationChannelDetailScreenView 纯展示（2.G.7）。
 */
// @ts-nocheck
/**
 * 提醒设置 · 页面频道详情：健康 / 财务 / 任务 / 复盘。
 * 旧类别 id 深链会解析到对应页面。
 * 业务读写统一走 hooks/notifications/notification-channel-entity-writes，展示组件在 components/notifications/。
 */
import { NotificationChannelDetailAppBar, NotificationChannelEnableToggle, NotificationChannelTimePickerModal } from '@/components/notifications/notification-channel-detail-chrome';
import { NotificationChannelDetailFinancePane } from '@/components/notifications/notification-channel-detail-finance-pane';
import { NotificationChannelDetailHabitPane } from '@/components/notifications/notification-channel-detail-habit-pane';
import { NotificationChannelDetailHealthPane } from '@/components/notifications/notification-channel-detail-health-pane';
import { NotificationChannelDetailReviewPane } from '@/components/notifications/notification-channel-detail-review-pane';
import { NotificationChannelDetailSchedulePane } from '@/components/notifications/notification-channel-detail-schedule-pane';
import type { NotificationChannelTimePickerTarget } from '@/components/notifications/notification-channel-detail-shared';
import { styles } from '@/components/notifications/notification-channel-detail.styles';
import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { useFoldTheme } from '@/hooks/use-fold-theme';

import { dailyReviewReminderTimeToDate, formatDailyReviewReminderClock, formatWeeklyReviewReminderClock, getNotificationPageChannelMeta, isNotificationPageEnabled, loadNotificationChannelDetail, patchFinancePreferences, patchHealthPreferences, patchScheduleAdvanceByKindPreferences, patchScheduleAdvancePreferences, patchSchedulePolicyPreferences, readDailyReviewReminderTimeFromDate, readWeeklyReviewReminderTimeFromDate, resolveNotificationPageChannelId, resyncNotificationPreferences, saveDailyReviewReminder, saveHabitReminder, saveWeeklyReviewReminder, toggleNotificationCategory, togglePageNotificationChannel, weeklyReviewReminderTimeToDate, type HabitReminderRowUi, type HealthIntakeFocusKey, type NotificationCategoryId, type NotificationCenterSettings, type NotificationPageChannelId, type ScheduleSlotSubjectKind } from '@/hooks/notifications/notification-channel-entity-writes';
import { toast, toUserMessage } from '@/lib/app-feedback';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NotificationChannelDetailScreenModel } from '@/hooks/notifications/use-notification-channel-detail-screen';

type NotificationChannelDetailScreenProps = {
  /** 页面频道 id，或兼容旧类别 id */
  categoryId: string;
};

export function NotificationChannelDetailScreenView(model: NotificationChannelDetailScreenModel) {
  const {
    advance,
    advanceByKind,
    applyFinanceClock,
    applyHealthClock,
    applySettings,
    busy,
    commitTimePicker,
    deadlineOn,
    deliveryOn,
    draftTime,
    dueSoonWindowDays,
    fold,
    habitChannelOn,
    habitEnabledCount,
    habits,
    health,
    loading,
    masterOn,
    motionOn,
    onCategoryToggle,
    onPageToggle,
    onTimeChange,
    openTimePicker,
    overdueStickyEnabled,
    pageId,
    pageMeta,
    pageOn,
    patchFinance,
    patchHealth,
    patchScheduleAdvance,
    patchScheduleAdvanceByKind,
    patchSchedulePolicy,
    persistHabitReminder,
    persistReview,
    persistWeeklyReview,
    pickerOpen,
    projectProgressOn,
    projectStaleDays,
    rawId,
    reload,
    reviewClock,
    reviewEnabled,
    reviewTime,
    router,
    scheduleOn,
    setBusy,
    setDraftTime,
    setHabits,
    setLoading,
    setReviewEnabled,
    setReviewTime,
    setSettings,
    setTimePicker,
    setWeeklyReviewEnabled,
    setWeeklyReviewTime,
    settings,
    timePicker,
    toggleFocusKey,
    weeklyReviewClock,
    weeklyReviewEnabled,
    weeklyReviewTime,
  } = model;

const renderPageSections = (id: NotificationPageChannelId) => {
  if (id === 'health') {
    if (!health) return null;
    return <NotificationChannelDetailHealthPane fold={fold} health={health} categories={settings!.categories} busy={busy} onToggleFocusKey={toggleFocusKey} onPatchHealth={patch => void patchHealth(patch)} onCategoryToggle={(categoryId, enabled) => void onCategoryToggle(categoryId, enabled)} onOpenTimePicker={openTimePicker} />;
  }
  if (id === 'finance') {
    if (!settings) return null;
    return <NotificationChannelDetailFinancePane fold={fold} busy={busy} finance={settings.finance} categories={settings.categories} onCategoryToggle={(categoryId, enabled) => void onCategoryToggle(categoryId, enabled)} onPatchFinance={patch => void patchFinance(patch)} onOpenTimePicker={openTimePicker} onOpenAutoLedger={() => router.push('/auto-ledger' as never)} onOpenScheduledExpenses={() => router.push('/scheduled-expenses' as never)} />;
  }
  if (id === 'tasks') {
    return <>
          <NotificationChannelDetailSchedulePane fold={fold} busy={busy} scheduleOn={scheduleOn} deadlineOn={deadlineOn} projectProgressOn={projectProgressOn} advance={advance} advanceByKind={advanceByKind} dueSoonWindowDays={dueSoonWindowDays} projectStaleDays={projectStaleDays} overdueStickyEnabled={overdueStickyEnabled} onCategoryToggle={(categoryId, enabled) => void onCategoryToggle(categoryId, enabled)} onPatchScheduleAdvance={minutes => void patchScheduleAdvance(minutes)} onPatchScheduleAdvanceByKind={(kind, minutes) => void patchScheduleAdvanceByKind(kind, minutes)} onPatchSchedulePolicy={patch => void patchSchedulePolicy(patch)} />
          <NotificationChannelDetailHabitPane fold={fold} busy={busy} habitChannelOn={habitChannelOn} habits={habits} habitEnabledCount={habitEnabledCount} onCategoryToggle={enabled => void onCategoryToggle('habit-reminder', enabled)} onOpenTimePicker={openTimePicker} onPersistHabitReminder={(habitId, reminder) => void persistHabitReminder(habitId, reminder)} />
        </>;
  }
  return <NotificationChannelDetailReviewPane fold={fold} busy={busy} reviewEnabled={reviewEnabled} reviewTime={reviewTime} reviewClock={reviewClock} weeklyReviewEnabled={weeklyReviewEnabled} weeklyReviewTime={weeklyReviewTime} weeklyReviewClock={weeklyReviewClock} onPersistReview={next => void persistReview(next)} onPersistWeeklyReview={next => void persistWeeklyReview(next)} onOpenTimePicker={openTimePicker} onOpenReviewSettings={() => router.push('/review-settings' as never)} />;
};

  return (
<SafeAreaView style={[styles.root, {
  backgroundColor: fold.paper
}]} edges={['top']}>
      <NotificationChannelDetailAppBar fold={fold} title={pageMeta ? `${pageMeta.emoji} ${pageMeta.title}` : '频道详情'} hint={pageMeta?.hint ?? '具体提醒设置'} statusText={!masterOn ? '总开关关' : pageOn ? '已开启' : '已关闭'} statusOn={pageOn && masterOn} onBack={() => router.back()} />

      {!pageId ? <View style={styles.centered}>
          <Text style={[styles.rowHint, { color: fold.muted }]}>未知频道</Text>
        </View> : loading || !settings ? <View style={styles.centered}>
          <ActivityIndicator color={fold.pine} />
        </View> : <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <FoldRiseIn animate={motionOn} index={0} staggerMs={45} fromY={12}>
            <NotificationChannelEnableToggle fold={fold} busy={busy} value={pageOn} deliveryOn={deliveryOn} masterOn={masterOn} onChange={v => void onPageToggle(v)} />
          </FoldRiseIn>

          <View style={{
      opacity: deliveryOn ? 1 : 0.88,
      gap: 7
    }}>
            <FoldRiseIn animate={motionOn} index={1} staggerMs={45} fromY={12}>
              <View style={{
          gap: 7
        }}>{renderPageSections(pageId)}</View>
            </FoldRiseIn>
          </View>

          <View style={{
      height: 28
    }} />
        </ScrollView>}

      <NotificationChannelTimePickerModal fold={fold} open={pickerOpen} draftTime={draftTime} onChange={onTimeChange} onCancel={() => setTimePicker(null)} onConfirm={commitTimePicker} />
    </SafeAreaView>
  );
}
