/**
 * 提醒设置 · 页面频道详情：习惯卡片页体。
 * 纯展示：读取习惯列表与开关，仅通过回调提交写操作。
 */
import { Pressable, Switch, Text, View } from 'react-native';
import type { FoldPalette } from '@/constants/review-fold-theme';
import { formatHabitReminderClock, type HabitReminderRowUi } from '@/hooks/notifications/notification-channel-entity-writes';
import {
  dailyReviewReminderTimeToDate,
  type NotificationChannelTimePickerKind,
} from './notification-channel-detail-shared';
import { channelDetailInk, styles } from './notification-channel-detail.styles';

type HabitPaneProps = {
  fold: FoldPalette;
  busy: boolean;
  habitChannelOn: boolean;
  habits: HabitReminderRowUi[];
  habitEnabledCount: number;
  onCategoryToggle: (enabled: boolean) => void;
  onOpenTimePicker: (
    kind: NotificationChannelTimePickerKind,
    initial: Date,
    habitId?: string,
  ) => void;
  onPersistHabitReminder: (
    habitId: string,
    reminder: { enabled: false } | { enabled: true; hour: number; minute: number },
  ) => void;
};

export function NotificationChannelDetailHabitPane({
  fold,
  busy,
  habitChannelOn,
  habits,
  habitEnabledCount,
  onCategoryToggle,
  onOpenTimePicker,
  onPersistHabitReminder,
}: HabitPaneProps) {
  const ink = channelDetailInk(fold);
  const track = { false: fold.trackOff, true: fold.pineButton } as const;

  return (
    <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
      <View style={styles.toggleRow}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={[styles.rowTitle, ink.rowTitle]}>习惯提醒</Text>
          <Text style={[styles.rowHint, ink.rowHint]}>
            {habitEnabledCount > 0 ? `已开 ${habitEnabledCount} 个` : '按习惯单独设时刻'}
          </Text>
        </View>
        <Switch
          value={habitChannelOn}
          disabled={busy}
          onValueChange={(v) => void onCategoryToggle(v)}
          trackColor={track}
          thumbColor="#ffffff"
        />
      </View>
      <View style={[styles.habitList, { marginTop: 4, opacity: habitChannelOn ? 1 : 0.55 }]}>
        {habits.length === 0 ? (
          <Text style={[styles.rowHint, ink.rowHint]}>暂无习惯</Text>
        ) : (
          habits.map((h) => (
            <View key={h.id} style={[styles.habitRow, { borderTopColor: fold.line }]}>
              <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, ink.rowTitle]} numberOfLines={1}>
                  {h.name}
                </Text>
                {h.enabled ? (
                  <Pressable
                    disabled={busy || !habitChannelOn}
                    onPress={() =>
                      onOpenTimePicker(
                        'habit',
                        dailyReviewReminderTimeToDate(h.hour, h.minute),
                        h.id,
                      )
                    }>
                    <Text style={[styles.rowHint, { color: fold.amber }]}>
                      每日{' '}
                      {formatHabitReminderClock({
                        enabled: true,
                        hour: h.hour,
                        minute: h.minute,
                      })}
                    </Text>
                  </Pressable>
                ) : (
                  <Text style={[styles.rowHint, ink.rowHint]}>未开启</Text>
                )}
              </View>
              <Switch
                value={h.enabled}
                disabled={busy || !habitChannelOn}
                onValueChange={(v) => {
                  void onPersistHabitReminder(
                    h.id,
                    v
                      ? { enabled: true, hour: h.hour, minute: h.minute }
                      : { enabled: false },
                  );
                }}
                trackColor={track}
                thumbColor="#ffffff"
              />
            </View>
          ))
        )}
      </View>
    </View>
  );
}
