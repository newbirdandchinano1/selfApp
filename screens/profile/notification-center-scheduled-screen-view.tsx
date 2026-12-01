/**
 * NotificationCenterScheduledScreenView 纯展示（2.G.7）。
 */
// @ts-nocheck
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
import { notificationCenterScheduledScreenStyles as styles } from '@/screens/profile/notification-center-scheduled-screen.styles';
import type { NotificationCenterScheduledScreenModel } from '@/hooks/notifications/use-notification-center-scheduled-screen';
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

export function NotificationCenterScheduledScreenView(model: NotificationCenterScheduledScreenModel) {
  const {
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
  } = model;

  return (
<SafeAreaView style={[styles.safe, {
  backgroundColor: fold.paper
}]} edges={['left', 'right']}>
      <View style={[styles.appBar, {
    paddingTop: insets.top + 4
  }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={({
      pressed
    }) => [styles.iconBtn, {
      borderColor: fold.line,
      backgroundColor: fold.card
    }, pressed && {
      opacity: 0.88
    }]}>
          <AppIcon name="arrow-back" size={18} color={fold.ink2} />
        </Pressable>
        <View style={styles.titleWrap}>
          <Text style={[styles.title, {
        color: fold.ink
      }]}>已预约通知</Text>
          <Text style={[styles.sub, {
        color: fold.muted
      }]} numberOfLines={1}>
            {sub}
          </Text>
        </View>
        <Pressable onPress={onPauseAll} disabled={busy || scheduled.length === 0} style={({
      pressed
    }) => [styles.pillBtn, {
      borderColor: fold.line2,
      backgroundColor: fold.paper2,
      opacity: scheduled.length === 0 ? 0.4 : pressed ? 0.85 : 1
    }]}>
          <Text style={[styles.pillLabel, {
        color: fold.ink2
      }]}>
            {allPaused ? '全部恢复' : '全部暂停'}
          </Text>
        </Pressable>
      </View>

      {loading || !settings ? <View style={styles.centered}>
          <ActivityIndicator color={fold.pine} />
        </View> : <ScrollView contentContainerStyle={[styles.scroll, {
    paddingBottom: Math.max(insets.bottom, 24) + 16
  }]} showsVerticalScrollIndicator={false}>
          {!masterOn ? <View style={[styles.card, {
      backgroundColor: fold.amber2,
      borderColor: fold.line2
    }]}>
              <Text style={{
        fontSize: 11,
        color: fold.aiInk,
        fontWeight: '700'
      }}>
                总开关已关闭 · 列表仍可查看与静音，恢复总开关后才会重新登记
              </Text>
            </View> : null}

          <FoldRiseIn animate={motionOn} index={0} staggerMs={40} fromY={10}>
            <View style={[styles.card, {
        backgroundColor: fold.card,
        borderColor: fold.line
      }]}>
              <View style={styles.nextHead}>
                <Text style={[styles.nextLabel, { color: fold.ink2 }]}>下一次</Text>
                <Text style={[styles.nextValue, {
            color: fold.amber
          }]} numberOfLines={1}>
                  {nextItem ? `${nextItem.fireAtLabel || clockFromIso(nextItem.fireAtIso)} · ${nextItem.title}` : '暂无'}
                </Text>
              </View>
              <View style={[styles.progressTrack, {
          backgroundColor: fold.paper2
        }]}>
                <View style={[styles.progressFill, {
            width: `${Math.round(progress * 100)}%`,
            backgroundColor: fold.amber
          }]} />
              </View>
              <View style={styles.nextFoot}>
                <Text style={[styles.nextMeta, { color: fold.faint }]}>{formatCountdown(nextItem?.fireAtIso ?? null)}</Text>
                <Text style={[styles.nextMeta, { color: fold.faint }]}>共 {channelCount} 个频道</Text>
              </View>
            </View>
          </FoldRiseIn>

          {scheduled.length === 0 ? <View style={[styles.card, {
      backgroundColor: fold.card,
      borderColor: fold.line
    }]}>
              <Text style={[styles.emptyTitle, { color: fold.ink }]}>暂无已预约</Text>
              <Text style={[styles.emptyHint, { color: fold.muted }]}>
                在提醒设置中打开频道与模块提醒后，将出现在此列表。
              </Text>
            </View> : buckets.map((bucket, bIdx) => <View key={bucket.key}>
                <View style={styles.bucketCap}>
                  <Text style={[styles.bucketLabel, { color: fold.muted }]}>{bucket.label}</Text>
                  <Text style={[styles.bucketCount, { color: fold.muted }]}>{bucket.items.length} 条</Text>
                </View>
                {bucket.items.map((item, i) => {
        const muted = item.status === 'muted' || item.status === 'blocked';
        const isRest = bucket.key === 'rest';
        return <FoldRiseIn key={item.identifier} animate={motionOn} index={bIdx * 3 + i} staggerMs={40} fromY={10}>
                      <View style={[styles.schedRow, {
            backgroundColor: muted ? fold.cardSoft : fold.card,
            borderColor: fold.line,
            borderStyle: isRest ? 'dashed' : 'solid',
            opacity: muted ? 0.55 : 1
          }]}>
                        <Text style={[styles.schedTime, {
              color: isRest ? fold.faint : fold.pine,
              fontFamily: foldFonts.mono
            }]}>
                          {isRest && !item.fireAtIso ? '—' : clockFromIso(item.fireAtIso) !== '--:--' ? clockFromIso(item.fireAtIso) : item.fireAtLabel.slice(0, 5)}
                        </Text>
                        <View style={{
              flex: 1,
              minWidth: 0
            }}>
                          <Text style={[styles.schedTitle, {
                color: muted ? fold.muted : fold.ink
              }]} numberOfLines={1}>
                            {item.title}
                          </Text>
                          <Text style={[styles.schedDesc, { color: fold.muted }]} numberOfLines={1}>
                            {muted ? '已静音 · ' : ''}
                            {item.body || item.statusLabel} · {item.sourceLabel}
                          </Text>
                        </View>
                        <Switch value={!muted} disabled={busy} onValueChange={v => void onToggleItem(item, v)} trackColor={switchTrack} thumbColor="#ffffff" />
                      </View>
                    </FoldRiseIn>;
      })}
              </View>)}

          <View style={[styles.card, styles.noteCard, {
      backgroundColor: fold.card,
      borderColor: fold.line
    }]}>
            <AppIcon name="lock" size={12} color={fold.sage} />
            <Text style={[styles.noteText, {
        color: fold.muted
      }]}>
              暂停不会清除预约；恢复后按原时间继续，错过的不会补发。
            </Text>
          </View>
        </ScrollView>}
    </SafeAreaView>
  );
}
