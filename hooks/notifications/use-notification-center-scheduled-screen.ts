/**
 * useNotificationCenterScheduledScreen（2.G.7）：无 JSX。
 */
/**
 * 提醒设置 · 已预约通知：按天分组、单条静音开关、全部暂停。
 * 对齐设计稿 10。
 */
import { foldFonts } from '@/constants/review-fold-theme';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { deleteScheduledNotification, loadNotificationCenterSettings, loadScheduledAppNotifications, restoreMutedNotification, type NotificationCenterSettings, type ScheduledAppNotificationItem } from '@/hooks/notifications/notification-center-entity-writes';
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFoldTheme } from '@/hooks/use-fold-theme';

type DayBucket = {
  key: string;
  label: string;
  items: ScheduledAppNotificationItem[];
};
function startOfLocalDay(d: Date): number {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
function pad2(n: number) {
  return n < 10 ? `0${n}` : String(n);
}
function clockFromIso(iso: string | null): string {
  if (!iso) return '--:--';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '--:--';
  return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}
function formatBucketLabel(dayStart: number, todayStart: number): string {
  const d = new Date(dayStart);
  const md = `${d.getMonth() + 1}月${d.getDate()}日`;
  if (dayStart === todayStart) return `今天 · ${md}`;
  if (dayStart === todayStart + 86_400_000) return `明天 · ${md}`;
  if (dayStart > todayStart && dayStart < todayStart + 7 * 86_400_000) {
    const wd = ['日', '一', '二', '三', '四', '五', '六'][d.getDay()];
    return `周${wd} · ${md}`;
  }
  return md;
}
function groupByDay(items: ScheduledAppNotificationItem[]): DayBucket[] {
  const todayStart = startOfLocalDay(new Date());
  const weekEnd = todayStart + 7 * 86_400_000;
  const map = new Map<string, ScheduledAppNotificationItem[]>();
  const rest: ScheduledAppNotificationItem[] = [];
  for (const item of items) {
    const ms = item.fireAtIso ? Date.parse(item.fireAtIso) : NaN;
    if (!Number.isFinite(ms)) {
      rest.push(item);
      continue;
    }
    const day = startOfLocalDay(new Date(ms));
    if (day >= weekEnd) {
      rest.push(item);
      continue;
    }
    const key = String(day);
    const list = map.get(key) ?? [];
    list.push(item);
    map.set(key, list);
  }
  const buckets: DayBucket[] = [...map.entries()].sort((a, b) => Number(a[0]) - Number(b[0])).map(([key, list]) => ({
    key,
    label: formatBucketLabel(Number(key), todayStart),
    items: list.sort((a, b) => {
      const ta = a.fireAtIso ? Date.parse(a.fireAtIso) : 0;
      const tb = b.fireAtIso ? Date.parse(b.fireAtIso) : 0;
      return ta - tb;
    })
  }));
  if (rest.length > 0) {
    buckets.push({
      key: 'rest',
      label: '本周其余 / 更晚',
      items: rest
    });
  }
  return buckets;
}
function formatCountdown(iso: string | null): string {
  if (!iso) return '时间待定';
  const ms = Date.parse(iso) - Date.now();
  if (!Number.isFinite(ms)) return '时间待定';
  if (ms <= 0) return '即将触发';
  const mins = Math.floor(ms / 60_000);
  if (mins < 60) return `距现在 ${mins} 分`;
  const hours = Math.floor(mins / 60);
  const rem = mins % 60;
  if (hours < 24) return `距现在 ${hours} 小时 ${rem} 分`;
  const days = Math.floor(hours / 24);
  return `距现在 ${days} 天`;
}
function nextProgress(iso: string | null): number {
  if (!iso) return 0;
  const fire = Date.parse(iso);
  if (!Number.isFinite(fire)) return 0;
  const span = 6 * 60 * 60 * 1000;
  const start = fire - span;
  const now = Date.now();
  if (now <= start) return 0.08;
  if (now >= fire) return 1;
  return Math.max(0.08, Math.min(1, (now - start) / span));
}

export type NotificationCenterScheduledScreenModel = Record<string, any>;

export function useNotificationCenterScheduledScreen(): NotificationCenterScheduledScreenModel {
const router = useRouter();
const insets = useSafeAreaInsets();
const {
  fold
} = useFoldTheme();
const {
  animate: motionOn
} = useFoldMotionGate();
const [loading, setLoading] = useState(true);
const [busy, setBusy] = useState(false);
const [settings, setSettings] = useState<NotificationCenterSettings | null>(null);
const [scheduled, setScheduled] = useState<ScheduledAppNotificationItem[]>([]);
const reload = useCallback(async () => {
  setLoading(true);
  try {
    const [nextSettings, nextScheduled] = await Promise.all([loadNotificationCenterSettings(), loadScheduledAppNotifications()]);
    setSettings(nextSettings);
    setScheduled(nextScheduled);
  } catch (e) {
    console.warn('加载已预约通知失败', e);
  } finally {
    setLoading(false);
  }
}, []);
useFocusEffect(useCallback(() => {
  void reload();
}, [reload]));
const buckets = useMemo(() => groupByDay(scheduled), [scheduled]);
const activeItems = useMemo(() => scheduled.filter(s => s.status === 'active'), [scheduled]);
const nextItem = useMemo(() => {
  const withTime = activeItems.filter(s => s.fireAtIso).sort((a, b) => Date.parse(a.fireAtIso!) - Date.parse(b.fireAtIso!));
  return withTime[0] ?? activeItems[0] ?? null;
}, [activeItems]);
const channelCount = useMemo(() => {
  const set = new Set(scheduled.map(s => s.category).filter(Boolean));
  return set.size;
}, [scheduled]);
const allPaused = scheduled.length > 0 && scheduled.every(s => s.status === 'muted' || s.status === 'blocked');
const onToggleItem = useCallback(async (item: ScheduledAppNotificationItem, enable: boolean) => {
  setBusy(true);
  try {
    if (enable) {
      await restoreMutedNotification(item.identifier);
    } else {
      await deleteScheduledNotification(item.identifier);
    }
    const [nextSettings, nextScheduled] = await Promise.all([loadNotificationCenterSettings(), loadScheduledAppNotifications()]);
    setSettings(nextSettings);
    setScheduled(nextScheduled);
  } catch (e) {
    console.warn('切换预约通知失败', e);
    toast.error(toUserMessage(e, '操作失败，请稍后再试'));
  } finally {
    setBusy(false);
  }
}, []);
const onPauseAll = useCallback(() => {
  if (scheduled.length === 0) return;
  const pause = !allPaused;
  Alert.alert(pause ? '全部暂停' : '全部恢复', pause ? '将静音本页全部预约；恢复后按原时间继续，错过的不会补发。' : '将重新允许这些预约写入系统队列。', [{
    text: '取消',
    style: 'cancel'
  }, {
    text: pause ? '暂停' : '恢复',
    style: pause ? 'destructive' : 'default',
    onPress: () => {
      void (async () => {
        setBusy(true);
        try {
          if (pause) {
            for (const item of scheduled) {
              if (item.status !== 'muted') {
                await deleteScheduledNotification(item.identifier);
              }
            }
          } else {
            for (const item of scheduled) {
              if (item.status === 'muted') {
                await restoreMutedNotification(item.identifier);
              }
            }
          }
          const [nextSettings, nextScheduled] = await Promise.all([loadNotificationCenterSettings(), loadScheduledAppNotifications()]);
          setSettings(nextSettings);
          setScheduled(nextScheduled);
          toast.success(pause ? '本地预约已全部暂停' : '本地预约已恢复');
        } catch (e) {
          toast.error(toUserMessage(e, '操作失败'));
        } finally {
          setBusy(false);
        }
      })();
    }
  }]);
}, [allPaused, scheduled]);
const masterOn = settings?.masterEnabled !== false;
const progress = nextProgress(nextItem?.fireAtIso ?? null);
const sub = scheduled.length > 0 ? `${scheduled.length} 条${nextItem?.fireAtLabel ? ` · 最近 ${nextItem.fireAtLabel}` : ''}` : '暂无预约';
const switchTrack = {
  false: fold.trackOff,
  true: fold.pineButton
} as const;

  return {
    activeItems,
    allPaused,
    buckets,
    busy,
    channelCount,
    fold,
    insets,
    loading,
    masterOn,
    motionOn,
    nextItem,
    onPauseAll,
    onToggleItem,
    progress,
    reload,
    router,
    scheduled,
    setBusy,
    setLoading,
    setScheduled,
    setSettings,
    settings,
    sub,
    switchTrack,
  };
}
