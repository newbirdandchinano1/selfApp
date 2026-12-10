/**
 * NotificationCenterScreenView 纯展示（2.G.7）。
 */
// @ts-nocheck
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
import { notificationCenterScreenStyles as styles } from '@/screens/profile/notification-center-screen.styles';
import type { NotificationCenterScreenModel } from '@/hooks/notifications/use-notification-center-screen';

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

export function NotificationCenterScreenView(model: NotificationCenterScreenModel) {
  const {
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
  } = model;

const body = <>
      {!embedded ? <View style={[styles.appBar, {
    borderBottomColor: fold.line
  }]}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={({
      pressed
    }) => [styles.iconBtn, {
      borderColor: fold.line,
      backgroundColor: fold.card
    }, pressed && {
      opacity: 0.88
    }]}>
            <AppIcon name="arrow-back" size={18} color={fold.ink2} />
          </Pressable>
          <View style={styles.appBarTitle}>
            <Text style={[styles.title, {
        color: fold.ink
      }]}>提醒设置</Text>
            <Text style={[styles.sub, {
        color: fold.muted
      }]}>本地调度 · 不上传服务器</Text>
          </View>
          <View style={[styles.statusTag, {
      backgroundColor: masterOn ? fold.sage2 : fold.paper2
    }]}>
            <Text style={{
        fontSize: 10,
        fontWeight: '700',
        color: masterOn ? fold.pine : fold.muted
      }}>
              {masterOn ? '已开启' : '已关闭'}
            </Text>
          </View>
        </View> : null}

      {loading || !settings ? <View style={styles.centered}>
          <ActivityIndicator color={fold.pine} />
        </View> : <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
          <FoldRiseIn animate={motionOn} index={0} staggerMs={45} fromY={12}>
            <View style={[styles.card, styles.permCard, {
        backgroundColor: fold.card,
        borderColor: fold.line
      }]}>
              <View style={[styles.permIcon, {
          backgroundColor: fold.sage2
        }]}>
                <AppIcon name="notifications" size={14} color={fold.pine} />
              </View>
              <View style={{
          flex: 1,
          minWidth: 0
        }}>
                <Text style={[styles.rowTitle, { color: fold.ink }]}>系统通知权限</Text>
                <Text style={[styles.rowHint, { color: fold.muted }]}>{permLabel(permission)}</Text>
              </View>
              <Pressable onPress={() => {
          void (async () => {
            if (permission?.status !== 'granted') {
              const perm = await requestAppNotificationPermission();
              setPermission(perm);
              if (perm.status !== 'granted') await openSystemNotificationSettings();
            } else {
              await openSystemNotificationSettings();
            }
          })();
        }} style={({
          pressed
        }) => [styles.pillBtn, {
          borderColor: fold.line2,
          backgroundColor: fold.paper2,
          opacity: pressed ? 0.85 : 1
        }]}>
                <Text style={[styles.pillLabel, {
            color: fold.ink2
          }]}>去设置 ›</Text>
              </Pressable>
            </View>
          </FoldRiseIn>

          <FoldRiseIn animate={motionOn} index={1} staggerMs={45} fromY={12}>
            <View style={[styles.card, {
        backgroundColor: fold.card,
        borderColor: fold.line,
        paddingVertical: 8
      }]}>
              <View style={styles.toggleRow}>
                <View style={{
            flex: 1,
            paddingRight: 10
          }}>
                  <Text style={[styles.rowTitle, { color: fold.ink }]}>允许折页提醒我</Text>
                  <Text style={[styles.rowHint, { color: fold.muted }]}>关闭后所有本地通知静默，不删除已预约</Text>
                </View>
                <Switch value={masterOn} disabled={busy || Platform.OS === 'web'} onValueChange={v => void onMasterToggle(v)} trackColor={switchTrack} thumbColor="#ffffff" />
              </View>
            </View>
          </FoldRiseIn>

          <FoldRiseIn animate={motionOn} index={2} staggerMs={45} fromY={12}>
            <View style={[styles.card, {
        backgroundColor: fold.card,
        borderColor: fold.line,
        paddingVertical: 8
      }]}>
              <View style={styles.toggleRow}>
                <View style={{
            flex: 1,
            paddingRight: 10
          }}>
                  <Text style={[styles.rowTitle, { color: fold.ink }]}>更自然的通知文案</Text>
                  <Text style={[styles.rowHint, { color: fold.muted }]}>
                    {settings.aiNaturalCopyEnabled ? '开启后仅手动预热时生成；登记提醒时只读缓存，不联网' : '默认关闭 · 开启后可按需预先生成文案'}
                  </Text>
                </View>
                <Switch value={settings.aiNaturalCopyEnabled} disabled={busy} onValueChange={v => void onAiNaturalCopyToggle(v)} trackColor={switchTrack} thumbColor="#ffffff" />
              </View>
              {settings.aiNaturalCopyEnabled ? <Pressable disabled={aiPrefetching || busy} onPress={() => void onPrefetchAiCopy()} style={({
          pressed
        }) => [styles.prefetchBtn, {
          borderColor: fold.line2,
          backgroundColor: fold.sage2,
          opacity: pressed || aiPrefetching ? 0.85 : 1
        }]}>
                  <AppIcon name="auto-awesome" size={13} color={fold.pine} />
                  <Text style={[styles.prefetchText, {
            color: fold.pine
          }]}>
                    {aiPrefetching ? '预热中…' : '立即预热'}
                  </Text>
                  <Text style={[styles.prefetchHint, {
            color: fold.muted
          }]}>
                    从已开启频道取样（≤10）
                  </Text>
                </Pressable> : null}
            </View>
          </FoldRiseIn>

          <FoldRiseIn animate={motionOn} index={3} staggerMs={45} fromY={12}>
            <View style={[styles.card, {
        backgroundColor: fold.card,
        borderColor: fold.line,
        paddingVertical: 8
      }]}>
              <View style={styles.sectionHead}>
                <Text style={[styles.sectionTitle, { color: fold.ink2 }]}>送达</Text>
                <Text style={[styles.sectionHint, { color: fold.faint }]}>
                  {budget ? `今日已推 ${budget.deliveredCount} · 剩余 ${budget.remaining}/${budget.maxSystemPerDay}` : `日上限 ${settings.delivery.maxSystemPerDay} 条`}
                </Text>
              </View>
              <View style={styles.toggleRow}>
                <View style={{
            flex: 1,
            paddingRight: 10
          }}>
                  <Text style={[styles.rowTitle, { color: fold.ink }]}>安静模式</Text>
                  <Text style={[styles.rowHint, { color: fold.muted }]}>只记 Inbox，不弹系统横幅与声音</Text>
                </View>
                <Switch value={settings.delivery.inboxOnly === true} disabled={busy} onValueChange={v => void onInboxOnlyToggle(v)} trackColor={switchTrack} thumbColor="#ffffff" />
              </View>
              <View style={{
          marginTop: 6
        }}>
                <Text style={[styles.rowTitle, { color: fold.ink }]}>提醒强度</Text>
                <Text style={[styles.rowHint, {
            marginBottom: 6,
            color: fold.muted,
          }]}>
                  轻=不升级 · 标准=仅显式强提醒 · 强=可强频道默认升级
                </Text>
                <View style={styles.intensityRow}>
                  {([{
              id: 'soft' as const,
              label: '轻'
            }, {
              id: 'normal' as const,
              label: '标准'
            }, {
              id: 'strong' as const,
              label: '强'
            }] as const).map(opt => {
              const active = settings.delivery.intensity === opt.id;
              return <Pressable key={opt.id} disabled={busy} onPress={() => void onIntensityChange(opt.id)} style={({
                pressed
              }) => [styles.intensityChip, {
                borderColor: active ? fold.pine : fold.line2,
                backgroundColor: active ? fold.sage2 : fold.paper2,
                opacity: pressed || busy ? 0.85 : 1
              }]}>
                        <Text style={[styles.intensityLabel, {
                  color: active ? fold.pine : fold.ink2
                }]}>
                          {opt.label}
                        </Text>
                      </Pressable>;
            })}
                </View>
              </View>
            </View>
          </FoldRiseIn>

          <FoldRiseIn animate={motionOn} index={4} staggerMs={45} fromY={12}>
            <View style={[styles.card, {
        backgroundColor: fold.card,
        borderColor: fold.line
      }]}>
              <View style={styles.sectionHead}>
                <Text style={[styles.sectionTitle, { color: fold.ink2 }]}>频道</Text>
                <Text style={[styles.sectionHint, { color: fold.faint }]}>
                  {masterOn ? '按页面分组 · 点标题进详情' : '总开关已关 · 仍可进详情预配置'}
                </Text>
              </View>
              {NOTIFICATION_PAGE_CHANNELS.map(page => {
          const enabled = isNotificationPageEnabled(page.id, settings.categories);
          return <View key={page.id} style={[styles.toggleRow, !masterOn && {
            opacity: 0.72
          }]}>
                    <Pressable onPress={() => openPageDetail(page.id)} style={({
              pressed
            }) => [styles.channelMain, pressed && {
              opacity: 0.82
            }]} accessibilityRole="button" accessibilityLabel={`${page.title}详情`}>
                      <Text style={styles.ti}>{page.emoji}</Text>
                      <View style={{
                flex: 1,
                minWidth: 0
              }}>
                        <View style={styles.channelTitleRow}>
                          <Text style={[styles.rowTitle, { color: fold.ink }]}>{page.title}</Text>
                          <Text style={[styles.chevron, { color: fold.faint }]}>›</Text>
                        </View>
                        <Text style={[styles.rowHint, { color: fold.muted }]} numberOfLines={1}>
                          {pageHints[page.id]}
                        </Text>
                      </View>
                    </Pressable>
                    <Switch value={enabled} disabled={busy} onValueChange={v => void onPageToggle(page.id, v)} trackColor={switchTrack} thumbColor="#ffffff" />
                  </View>;
        })}
            </View>
          </FoldRiseIn>

          <FoldRiseIn animate={motionOn} index={5} staggerMs={45} fromY={12}>
            <Pressable onPress={() => router.push('/notification-center-scheduled' as never)} style={({
        pressed
      }) => [styles.card, styles.schedEntry, {
        backgroundColor: fold.card,
        borderColor: fold.line,
        opacity: pressed ? 0.9 : 1,
        transform: [{
          scale: pressed ? 0.985 : 1
        }]
      }]}>
              <AppIcon name="access-time" size={16} color={fold.ink2} />
              <View style={{
          flex: 1
        }}>
                <Text style={[styles.rowTitle, { color: fold.ink }]}>已预约通知</Text>
                <Text style={[styles.rowHint, { color: fold.muted }]}>
                  {scheduledCount > 0 ? `${scheduledCount} 条${nextFireLabel ? ` · 最近 ${nextFireLabel}` : ''}` : '暂无预约 · 开启频道后自动登记'}
                </Text>
              </View>
              <Text style={{
          color: fold.faint,
          fontSize: 14
        }}>›</Text>
            </Pressable>
          </FoldRiseIn>

          <View style={styles.footNote}>
            <View style={[styles.dot, {
        backgroundColor: fold.sage
      }]} />
            <Text style={[styles.footText, {
        color: fold.muted
      }]}>
              全部在本地调度 · 可随时一键暂停
            </Text>
          </View>
          <View style={{
      height: 28
    }} />
        </ScrollView>}
    </>;
if (embedded) {
  return <View style={styles.root}>{body}</View>;
}

  return (
<SafeAreaView style={[styles.root, {
  backgroundColor: fold.paper
}]} edges={['top']}>
      {body}
    </SafeAreaView>
  );
}
