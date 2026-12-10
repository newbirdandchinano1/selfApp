/**
 * useNotificationCenterScreen（2.G.7）：无 JSX。
 */
/**
 * 消息 · 提醒设置：系统权限、总开关、按页面频道入口、已预约入口。
 * 频道按健康 / 财务 / 任务 / 复盘页分组；详情在 `/notification-channel/[id]`。
 */
import { useFoldTheme } from '@/hooks/use-fold-theme';
import { useFoldMotionGate } from '@/hooks/fold-motion';

import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { formatDailyReviewReminderClock, loadDailyReviewReminderSettings, loadNotificationBudgetSnapshot, loadNotificationCenterSettings, loadNotificationHabits, loadNotificationPermissionSnapshot, loadScheduledAppNotifications, openSystemNotificationSettings, patchNotificationCenterPrefs, prefetchNotificationCopy, requestAppNotificationPermission, resyncNotificationPreferences, formatHabitReminderClock, parseHabitReminder, type NotificationBudgetSnapshot, type NotificationCategoryPrefs, type NotificationCenterSettings, type NotificationPermissionSnapshot } from '@/hooks/notifications/notification-center-entity-writes';
import { getCategoriesForPage, isNotificationPageEnabled, NOTIFICATION_CATEGORIES, NOTIFICATION_PAGE_CHANNELS, type NotificationCategoryId, type NotificationPageChannelId } from '@/lib/notifications/notification-catalog';
import type { DeliveryIntensity } from '@/lib/notifications/notification-delivery-policy';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function pad2(n: number) {
  return n < 10 ? `0${n}` : String(n);
}
function permLabel(permission: NotificationPermissionSnapshot | null): string {
  if (!permission) return '检测中…';
  if (permission.sandboxDisabled) return 'Expo Go 沙盒不会展示本地通知';
  if (permission.status === 'granted') return '已允许通知、声音与角标';
  if (permission.status === 'denied') return '已拒绝 · 请到系统设置开启';
  if (Platform.OS === 'web') return 'Web 端不支持本地推送';
  return '尚未决定 · 可请求授权';
}

/** 「立即预热」时每类取样用的一句话上下文与兜底文案 */
/** 「立即预热」时每类取样用的一句话上下文与兜底文案 */
const AI_COPY_SAMPLES: Record<NotificationCategoryId, {
  context: string;
  title: string;
  body: string;
}> = {
  'health-intake-reminder': {
    context: '健康摄入：午餐后蛋白还差约 20g，水分偏少',
    title: '补点蛋白和水',
    body: '下午先来一杯水，晚餐加一份蛋白。'
  },
  'health-ai-supplement-nudge': {
    context: '健康 AI：今日蛋白缺口最大，建议加鸡蛋或鸡胸',
    title: '先补蛋白',
    body: '蛋白还差约 25g，下一餐加一份鸡蛋或鸡胸。'
  },
  'schedule-slot-reminder': {
    context: '日程：15:00 有一格「深度工作」，提前 15 分钟提醒',
    title: '下一格快开始',
    body: '15:00 深度工作，先收一下手头的事。'
  },
  'task-deadline-reminder': {
    context: '待办：季度总结今天截止，仍未完成',
    title: '今天截止',
    body: '季度总结今天到期，优先收口。'
  },
  'project-progress-reminder': {
    context: '项目：Q4 复盘 已 4 天未入格推进',
    title: '项目有点停了',
    body: 'Q4 复盘几天没推进，安排一格吧。'
  },
  'habit-reminder': {
    context: '习惯：晨间拉伸今日还未打卡',
    title: '还差一次打卡',
    body: '今天的拉伸还没做，抽 5 分钟完成。'
  },
  'daily-review-reminder': {
    context: '日复盘：今天还没写',
    title: '写两句今天',
    body: '花 3 分钟记下今天的关键一点。'
  },
  'weekly-review-reminder': {
    context: '周复盘：本周还没写',
    title: '收一收这一周',
    body: '周末用 10 分钟把这一周理一遍。'
  },
  'auto-ledger': {
    context: '截图记账：刚识别到一笔 28 元餐饮',
    title: '已记一笔',
    body: '识别到 28 元餐饮，已帮你记上。'
  },
  'finance-scheduled-expense-reminder': {
    context: '定时支出：每月 1 号房贷 5200 待入账',
    title: '该记定时支出',
    body: '房贷 5200 今天应记，别忘了。'
  },
  'finance-budget-threshold-reminder': {
    context: '预算：本月已用 82%',
    title: '预算快满了',
    body: '本月预算已用 82%，留意接下来的开销。'
  },
  'finance-savings-nudge-reminder': {
    context: '储蓄目标：距离目标还差 12000',
    title: '存一笔吧',
    body: '离储蓄目标还差 12000，本周存一点。'
  },
  'finance-ledger-wrap-reminder': {
    context: '记账：今天还没有流水',
    title: '今天还没记账',
    body: '如果今天有支出，顺手记一笔。'
  }
};
type NotificationCenterScreenProps = {
  /** 嵌入消息模块时隐藏自有顶栏 */
  embedded?: boolean;
  onMasterEnabledChange?: (enabled: boolean) => void;
};

export type NotificationCenterScreenModel = Record<string, any>;

export function useNotificationCenterScreen({
  embedded = false,
  onMasterEnabledChange
}: NotificationCenterScreenProps): NotificationCenterScreenModel {
const router = useRouter();
const {
  fold
} = useFoldTheme();
const {
  animate: motionOn
} = useFoldMotionGate();
const [loading, setLoading] = useState(true);
const [busy, setBusy] = useState(false);
const [settings, setSettings] = useState<NotificationCenterSettings | null>(null);
const [permission, setPermission] = useState<NotificationPermissionSnapshot | null>(null);
const [habitSummary, setHabitSummary] = useState('未开启');
const [reviewSummary, setReviewSummary] = useState('未开启');
const [scheduledCount, setScheduledCount] = useState(0);
const [nextFireLabel, setNextFireLabel] = useState<string | null>(null);
const [aiPrefetching, setAiPrefetching] = useState(false);
const [budget, setBudget] = useState<NotificationBudgetSnapshot | null>(null);
const reload = useCallback(async () => {
  setLoading(true);
  try {
    const [nextSettings, nextPerm, habitRows, review, scheduled, nextBudget] = await Promise.all([loadNotificationCenterSettings(), loadNotificationPermissionSnapshot(), loadNotificationHabits().catch(() => []), loadDailyReviewReminderSettings(), loadScheduledAppNotifications().catch(() => []), loadNotificationBudgetSnapshot().catch(() => null)]);
    setSettings(nextSettings);
    setPermission(nextPerm);
    setBudget(nextBudget);
    const enabledHabits = habitRows.map(h => {
      const rem = parseHabitReminder(h.extra_data);
      return rem.enabled ? {
        hour: rem.hour,
        minute: rem.minute
      } : null;
    }).filter((x): x is {
      hour: number;
      minute: number;
    } => !!x);
    if (enabledHabits.length === 0) {
      setHabitSummary('未开启');
    } else {
      const first = enabledHabits[0]!;
      const clock = formatHabitReminderClock({
        enabled: true,
        hour: first.hour,
        minute: first.minute
      });
      setHabitSummary(enabledHabits.length === 1 ? clock : `${clock} · ${enabledHabits.length} 个`);
    }
    setReviewSummary(review.enabled ? formatDailyReviewReminderClock(review.hour, review.minute) : '未开启');
    setScheduledCount(scheduled.length);
    const next = scheduled.find(s => s.status === 'active' && s.fireAtLabel);
    setNextFireLabel(next?.fireAtLabel ?? null);
    onMasterEnabledChange?.(nextSettings.masterEnabled !== false);
  } catch (e) {
    console.warn('加载通知管理失败', e);
  } finally {
    setLoading(false);
  }
}, [onMasterEnabledChange]);
useFocusEffect(useCallback(() => {
  void reload();
}, [reload]));
useEffect(() => {
  if (settings) onMasterEnabledChange?.(settings.masterEnabled !== false);
}, [onMasterEnabledChange, settings]);
const applySettings = useCallback(async (next: NotificationCenterSettings) => {
  setSettings(next);
  onMasterEnabledChange?.(next.masterEnabled !== false);
  setBusy(true);
  try {
    await resyncNotificationPreferences(next);
  } catch (e) {
    console.warn('应用通知偏好失败', e);
    Alert.alert('同步失败', '通知偏好已保存，但重新登记提醒时出错，请稍后重试。');
  } finally {
    setBusy(false);
  }
}, [onMasterEnabledChange]);
const onMasterToggle = useCallback(async (enabled: boolean) => {
  if (!settings) return;
  setBusy(true);
  try {
    if (enabled && Platform.OS !== 'web' && permission?.status !== 'granted') {
      const perm = await requestAppNotificationPermission();
      setPermission(perm);
      if (perm.status !== 'granted') {
        if (perm.sandboxDisabled) {
          Alert.alert('Expo Go 沙盒提示', '沙盒环境不会展示本地通知，但提醒偏好仍可保存；真机开发构建或正式包才会送达。');
        } else {
          Alert.alert('需要通知权限', '请在系统设置中为本应用开启通知后，再打开总开关。', [{
            text: '取消',
            style: 'cancel'
          }, {
            text: '打开系统设置',
            onPress: () => void openSystemNotificationSettings()
          }]);
          setBusy(false);
          return;
        }
      }
    }
    const next = await patchNotificationCenterPrefs({
      masterEnabled: enabled
    });
    await applySettings(next);
  } catch (e) {
    console.warn('切换通知总开关失败', e);
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
    setBusy(false);
  }
}, [applySettings, permission?.status, settings]);
const onPageToggle = useCallback(async (pageId: NotificationPageChannelId, enabled: boolean) => {
  setBusy(true);
  try {
    const patch: Partial<NotificationCategoryPrefs> = {};
    for (const id of getCategoriesForPage(pageId)) {
      patch[id] = enabled;
    }
    const next = await patchNotificationCenterPrefs({
      categories: patch
    });
    await applySettings(next);
  } catch (e) {
    console.warn('切换页面频道失败', e);
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
    setBusy(false);
  }
}, [applySettings]);
const onAiNaturalCopyToggle = useCallback(async (enabled: boolean) => {
  try {
    const next = await patchNotificationCenterPrefs({
      aiNaturalCopyEnabled: enabled
    });
    setSettings(next);
  } catch (e) {
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
  }
}, []);
const onInboxOnlyToggle = useCallback(async (enabled: boolean) => {
  setBusy(true);
  try {
    const next = await patchNotificationCenterPrefs({
      delivery: {
        inboxOnly: enabled
      }
    });
    setSettings(next);
    setBudget(prev => prev ? {
      ...prev,
      inboxOnly: enabled
    } : prev);
  } catch (e) {
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
  } finally {
    setBusy(false);
  }
}, []);
const onIntensityChange = useCallback(async (intensity: DeliveryIntensity) => {
  if (!settings || settings.delivery.intensity === intensity) return;
  setBusy(true);
  try {
    const next = await patchNotificationCenterPrefs({
      delivery: {
        intensity
      }
    });
    await applySettings(next);
  } catch (e) {
    toast.error(toUserMessage(e, '保存失败，请稍后再试'));
    setBusy(false);
  }
}, [applySettings, settings]);
const buildAiCopySamples = useCallback(() => {
  if (!settings) return [];
  return NOTIFICATION_CATEGORIES.filter(cat => settings.categories[cat.id] !== false).map(cat => {
    const sample = AI_COPY_SAMPLES[cat.id];
    return {
      identifier: `ai-prefetch:${cat.id}`,
      fingerprint: 'sample-v1',
      contextBlock: sample.context,
      fallbackTitle: sample.title,
      fallbackBody: sample.body
    };
  }).slice(0, 10);
}, [settings]);
const onPrefetchAiCopy = useCallback(async () => {
  const items = buildAiCopySamples();
  if (!items.length) {
    toast.info('没有已开启的频道可预热');
    return;
  }
  setAiPrefetching(true);
  try {
    const r = await prefetchNotificationCopy(items);
    if (r.ok) toast.success(`已预热 ${r.written} 条文案`);else toast.error(r.error || '预热失败');
  } catch (e) {
    toast.error(toUserMessage(e, '预热失败'));
  } finally {
    setAiPrefetching(false);
  }
}, [buildAiCopySamples]);
const masterOn = settings?.masterEnabled !== false;
const health = settings?.health;
const advance = settings?.schedule.advanceMinutes ?? 15;
const pageHints = useMemo(() => {
  const healthHint = health ? (() => {
    const on = health.periods.filter(p => p.enabled);
    if (on.length === 0) return '四时段均已关闭';
    if (on.length <= 2) {
      return on.map(p => `${pad2(p.hour)}:${pad2(p.minute)}`).join(' · ');
    }
    return `四时段监测 · 已开 ${on.length} 段`;
  })() : '摄入提醒';
  return {
    health: healthHint,
    finance: '截图记账通知',
    tasks: `入格提前 ${advance} 分 · 截止/习惯`,
    review: reviewSummary
  } as Record<NotificationPageChannelId, string>;
}, [advance, habitSummary, health, reviewSummary]);
const switchTrack = {
  false: fold.trackOff,
  true: fold.pineButton
} as const;
const openPageDetail = (id: NotificationPageChannelId) => {
  router.push(`/notification-channel/${id}` as never);
};

  return {
    advance,
    aiPrefetching,
    applySettings,
    budget,
    buildAiCopySamples,
    busy,
    embedded,
    fold,
    habitSummary,
    health,
    loading,
    masterOn,
    motionOn,
    nextFireLabel,
    onAiNaturalCopyToggle,
    onInboxOnlyToggle,
    onIntensityChange,
    onMasterEnabledChange,
    onMasterToggle,
    onPageToggle,
    onPrefetchAiCopy,
    openPageDetail,
    pageHints,
    permission,
    reload,
    reviewSummary,
    router,
    scheduledCount,
    setAiPrefetching,
    setBudget,
    setBusy,
    setHabitSummary,
    setLoading,
    setNextFireLabel,
    setPermission,
    setReviewSummary,
    setScheduledCount,
    setSettings,
    settings,
    switchTrack,
  };
}
