/**
 * 提醒设置 · 页面频道详情：健康页体。
 * 纯展示：读取偏好，仅通过回调提交写操作。
 */
import { Pressable, Text, View } from 'react-native';
import { foldFonts, type FoldPalette } from '@/constants/review-fold-theme';
import {
  dailyReviewReminderTimeToDate,
  getNotificationCategoryMeta,
  HEALTH_INTAKE_FOCUS_KEYS,
  healthFocusKeyLabel,
  healthReminderModeLabel,
  type HealthIntakeFocusKey,
  type HealthIntakeReminderMode,
  type NotificationCenterSettings,
} from '@/hooks/notifications/notification-channel-entity-writes';
import {
  HEALTH_INTERVAL_OPTIONS,
  pad2,
  type NotificationChannelTimePickerKind,
} from './notification-channel-detail-shared';
import { channelDetailInk, styles } from './notification-channel-detail.styles';

type HealthPaneProps = {
  fold: FoldPalette;
  health: NotificationCenterSettings['health'];
  busy: boolean;
  onToggleFocusKey: (key: HealthIntakeFocusKey) => void;
  onPatchHealth: (health: Partial<NotificationCenterSettings['health']>) => void;
  onOpenTimePicker: (
    kind: NotificationChannelTimePickerKind,
    initial: Date,
    mealIndex?: number,
  ) => void;
};

export function NotificationChannelDetailHealthPane({
  fold,
  health,
  busy,
  onToggleFocusKey,
  onPatchHealth,
  onOpenTimePicker,
}: HealthPaneProps) {
  const ink = channelDetailInk(fold);
  const meta = getNotificationCategoryMeta('health-intake-reminder');
  const modeOptions: { id: HealthIntakeReminderMode; label: string }[] = [
    { id: 'meal_windows', label: healthReminderModeLabel('meal_windows') },
    { id: 'evening_wrap', label: healthReminderModeLabel('evening_wrap') },
    { id: 'hydration_interval', label: healthReminderModeLabel('hydration_interval') },
  ];

  return (
    <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
      <View style={styles.sectionHead}>
        <Text style={[styles.sectionTitle, ink.sectionTitle]}>我关心</Text>
        <Text style={[styles.sectionHint, ink.sectionHint]}>只催勾选项</Text>
      </View>
      <View style={styles.tpillRow}>
        {HEALTH_INTAKE_FOCUS_KEYS.map((key) => {
          const on = health.focusKeys.includes(key);
          return (
            <Pressable
              key={key}
              disabled={busy}
              onPress={() => onToggleFocusKey(key)}
              style={[
                styles.tpill,
                {
                  backgroundColor: on ? fold.sage2 : fold.paper2,
                  borderColor: on ? fold.line2 : fold.line,
                  opacity: busy ? 0.55 : 1,
                },
              ]}>
              <Text
                style={[
                  styles.tpillText,
                  { color: on ? fold.pine : fold.muted, fontWeight: on ? '700' : '600' },
                ]}>
                {on ? '✓ ' : ''}
                {healthFocusKeyLabel(key)}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={[styles.sectionHead, { marginTop: 12 }]}>
        <Text style={[styles.sectionTitle, ink.sectionTitle]}>提醒时机</Text>
        <Text style={[styles.sectionHint, ink.sectionHint]}>每日最多 2 条</Text>
      </View>
      <View style={styles.pillRow}>
        {modeOptions.map((opt) => {
          const on = health.mode === opt.id;
          return (
            <Pressable
              key={opt.id}
              disabled={busy}
              onPress={() => void onPatchHealth({ mode: opt.id })}
              style={({ pressed }) => [
                styles.pill2,
                {
                  backgroundColor: on ? fold.pineButton : fold.paper2,
                  borderColor: on ? fold.pineButton : fold.line,
                  opacity: busy ? 0.55 : pressed ? 0.92 : 1,
                },
              ]}>
              <Text
                style={[
                  styles.pill2Text,
                  { color: on ? fold.onPineButton : fold.muted, fontWeight: on ? '700' : '600' },
                ]}>
                {opt.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {health.mode === 'meal_windows' ? (
        <View style={{ gap: 6 }}>
          <Text style={[styles.rowHint, ink.rowHint]}>餐次窗口内若仍缺关注项则提醒，傍晚再收口一条</Text>
          <View style={styles.tpillRow}>
            {health.mealWindows.map((w, idx) => (
              <Pressable
                key={`meal-${idx}`}
                disabled={busy}
                onPress={() =>
                  onOpenTimePicker(
                    'health-meal',
                    dailyReviewReminderTimeToDate(w.hour, w.minute),
                    idx,
                  )
                }
                style={({ pressed }) => [
                  styles.tpill,
                  {
                    backgroundColor: fold.sage2,
                    borderColor: fold.line2,
                    opacity: busy ? 0.55 : pressed ? 0.88 : 1,
                  },
                ]}>
                <Text style={[styles.tpillText, { color: fold.pine, fontFamily: foldFonts.mono }]}>
                  {idx === 0 ? '午 ' : idx === 1 ? '晚 ' : `${idx + 1} `}
                  {pad2(w.hour)}:{pad2(w.minute)}
                </Text>
              </Pressable>
            ))}
            <Pressable
              disabled={busy}
              onPress={() =>
                onOpenTimePicker(
                  'health-wrap',
                  dailyReviewReminderTimeToDate(health.wrapHour, health.wrapMinute),
                )
              }
              style={({ pressed }) => [
                styles.tpill,
                {
                  backgroundColor: fold.amber2,
                  borderColor: fold.line2,
                  opacity: busy ? 0.55 : pressed ? 0.88 : 1,
                },
              ]}>
              <Text style={[styles.tpillText, { color: fold.aiInk, fontFamily: foldFonts.mono }]}>
                收口 {pad2(health.wrapHour)}:{pad2(health.wrapMinute)}
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {health.mode === 'evening_wrap' ? (
        <Pressable
          disabled={busy}
          onPress={() =>
            onOpenTimePicker(
              'health-wrap',
              dailyReviewReminderTimeToDate(health.wrapHour, health.wrapMinute),
            )
          }
          style={({ pressed }) => [
            styles.tpill,
            {
              backgroundColor: fold.sage2,
              borderColor: fold.line2,
              opacity: busy ? 0.55 : pressed ? 0.88 : 1,
            },
          ]}>
          <Text style={[styles.tpillText, { color: fold.pine, fontFamily: foldFonts.mono }]}>
            ✓ {pad2(health.wrapHour)}:{pad2(health.wrapMinute)}
          </Text>
        </Pressable>
      ) : null}

      {health.mode === 'hydration_interval' ? (
        <View style={{ gap: 6 }}>
          <Text style={[styles.rowHint, ink.rowHint]}>仅催水分；从最近一次摄入起算间隔</Text>
          <View style={styles.tpillRow}>
            {HEALTH_INTERVAL_OPTIONS.map((mins) => {
              const on = health.intervalMinutes === mins;
              return (
                <Pressable
                  key={mins}
                  disabled={busy}
                  onPress={() => void onPatchHealth({ intervalMinutes: mins })}
                  style={[
                    styles.tpill,
                    {
                      backgroundColor: on ? fold.sage2 : fold.paper2,
                      borderColor: on ? fold.line2 : fold.line,
                      opacity: busy ? 0.55 : 1,
                    },
                  ]}>
                  <Text
                    style={[
                      styles.tpillText,
                      { color: on ? fold.pine : fold.muted, fontWeight: on ? '700' : '600' },
                    ]}>
                    {on ? '✓ ' : ''}
                    {mins} 分
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      ) : null}

      <View style={[styles.quietRow, { marginTop: 10 }]}>
        <Pressable
          disabled={busy}
          onPress={() =>
            onOpenTimePicker(
              'health-quiet-start',
              dailyReviewReminderTimeToDate(health.quietStartHour, health.quietStartMinute),
            )
          }>
          <Text style={[styles.quietText, ink.quietText]}>
            免打扰 {pad2(health.quietStartHour)}:{pad2(health.quietStartMinute)}
          </Text>
        </Pressable>
        <Text style={[styles.quietText, ink.quietText]}> – </Text>
        <Pressable
          disabled={busy}
          onPress={() =>
            onOpenTimePicker(
              'health-quiet-end',
              dailyReviewReminderTimeToDate(health.quietEndHour, health.quietEndMinute),
            )
          }>
          <Text style={[styles.quietText, ink.quietText]}>
            {pad2(health.quietEndHour)}:{pad2(health.quietEndMinute)}
          </Text>
        </Pressable>
      </View>
      <Text style={[styles.desc, ink.desc, { marginTop: 10 }]}>{meta.description}</Text>
    </View>
  );
}
