/**
 * 提醒设置 · 页面频道详情：复盘页体。
 * 纯展示：读取复盘提醒状态，仅通过回调提交写操作。
 */
import { Pressable, Switch, Text, View } from 'react-native';
import type { FoldPalette } from '@/constants/review-fold-theme';
import { readDailyReviewReminderTimeFromDate, readWeeklyReviewReminderTimeFromDate } from '@/hooks/notifications/notification-channel-entity-writes';
import { channelDetailInk, styles } from './notification-channel-detail.styles';

type ReviewPaneProps = {
  fold: FoldPalette;
  busy: boolean;
  reviewEnabled: boolean;
  reviewTime: Date;
  reviewClock: string;
  weeklyReviewEnabled: boolean;
  weeklyReviewTime: Date;
  weeklyReviewClock: string;
  onPersistReview: (next: {
    enabled: boolean;
    hour: number;
    minute: number;
  }) => void;
  onPersistWeeklyReview: (next: {
    enabled: boolean;
    hour: number;
    minute: number;
  }) => void;
  onOpenTimePicker: (kind: string, initial: Date) => void;
  onOpenReviewSettings: () => void;
};

export function NotificationChannelDetailReviewPane({
  fold,
  busy,
  reviewEnabled,
  reviewTime,
  reviewClock,
  weeklyReviewEnabled,
  weeklyReviewTime,
  weeklyReviewClock,
  onPersistReview,
  onPersistWeeklyReview,
  onOpenTimePicker,
  onOpenReviewSettings,
}: ReviewPaneProps) {
  const ink = channelDetailInk(fold);
  const track = { false: fold.trackOff, true: fold.pineButton } as const;

  return (
    <>
      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, ink.sectionTitle]}>日复盘提醒</Text>
          <Text style={[styles.sectionHint, ink.sectionHint]}>{reviewEnabled ? reviewClock : '未开启'}</Text>
        </View>
        <Text style={[styles.desc, ink.desc]}>
          每日固定时刻提醒填写日复盘；已填写或周复盘日会跳过。
        </Text>
        <View style={[styles.toggleRow, { marginTop: 8 }]}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={[styles.rowTitle, ink.rowTitle]}>开启提醒</Text>
            <Text style={[styles.rowHint, ink.rowHint]}>关闭后不再登记日复盘本地通知</Text>
          </View>
          <Switch
            value={reviewEnabled}
            disabled={busy}
            onValueChange={(v) => {
              const { hour, minute } = readDailyReviewReminderTimeFromDate(reviewTime);
              void onPersistReview({ enabled: v, hour, minute });
            }}
            trackColor={track}
            thumbColor="#ffffff"
          />
        </View>
        <Pressable
          disabled={busy || !reviewEnabled}
          onPress={() => onOpenTimePicker('review', reviewTime)}
          style={[styles.linkRow, { opacity: !reviewEnabled ? 0.55 : 1 }]}>
          <Text style={[styles.linkLabel, ink.linkLabel]}>提醒时刻</Text>
          <Text style={[styles.linkValue, { color: fold.amber }]}>{reviewClock} ›</Text>
        </Pressable>
        <Pressable onPress={onOpenReviewSettings} style={styles.linkRow}>
          <Text style={[styles.linkLabel, ink.linkLabel]}>前往复盘设置</Text>
          <Text style={[styles.linkValue, { color: fold.amber }]}>›</Text>
        </Pressable>
      </View>

      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, ink.sectionTitle]}>周复盘提醒</Text>
          <Text style={[styles.sectionHint, ink.sectionHint]}>{weeklyReviewEnabled ? weeklyReviewClock : '未开启'}</Text>
        </View>
        <Text style={[styles.desc, ink.desc]}>
          在已配置的周复盘日固定时刻催写周刊；已填写则跳过。需先在复盘设置选定复盘日。
        </Text>
        <View style={[styles.toggleRow, { marginTop: 8 }]}>
          <View style={{ flex: 1, paddingRight: 10 }}>
            <Text style={[styles.rowTitle, ink.rowTitle]}>开启提醒</Text>
            <Text style={[styles.rowHint, ink.rowHint]}>关闭后不再登记周复盘本地通知</Text>
          </View>
          <Switch
            value={weeklyReviewEnabled}
            disabled={busy}
            onValueChange={(v) => {
              const { hour, minute } = readWeeklyReviewReminderTimeFromDate(weeklyReviewTime);
              void onPersistWeeklyReview({ enabled: v, hour, minute });
            }}
            trackColor={track}
            thumbColor="#ffffff"
          />
        </View>
        <Pressable
          disabled={busy || !weeklyReviewEnabled}
          onPress={() => onOpenTimePicker('weekly-review', weeklyReviewTime)}
          style={[styles.linkRow, { opacity: !weeklyReviewEnabled ? 0.55 : 1 }]}>
          <Text style={[styles.linkLabel, ink.linkLabel]}>提醒时刻</Text>
          <Text style={[styles.linkValue, { color: fold.amber }]}>{weeklyReviewClock} ›</Text>
        </Pressable>
      </View>
    </>
  );
}
