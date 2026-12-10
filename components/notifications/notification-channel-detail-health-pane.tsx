/**
 * 提醒设置 · 页面频道详情：健康页体。
 * 纯展示：读取偏好，仅通过回调提交写操作。
 */
import { Pressable, Switch, Text, View } from 'react-native';
import { foldFonts, type FoldPalette } from '@/constants/review-fold-theme';
import {
  dailyReviewReminderTimeToDate,
  getNotificationCategoryMeta,
  HEALTH_INTAKE_FOCUS_KEYS,
  healthFocusKeyLabel,
  healthPeriodsSummaryLine,
  type HealthIntakeFocusKey,
  type NotificationCategoryId,
  type NotificationCenterSettings,
} from '@/hooks/notifications/notification-channel-entity-writes';
import {
  pad2,
  type NotificationChannelTimePickerKind,
} from './notification-channel-detail-shared';
import { channelDetailInk, styles } from './notification-channel-detail.styles';

type HealthPaneProps = {
  fold: FoldPalette;
  health: NotificationCenterSettings['health'];
  categories: NotificationCenterSettings['categories'];
  busy: boolean;
  onToggleFocusKey: (key: HealthIntakeFocusKey) => void;
  onPatchHealth: (health: Partial<NotificationCenterSettings['health']>) => void;
  onCategoryToggle: (categoryId: NotificationCategoryId, enabled: boolean) => void;
  onOpenTimePicker: (
    kind: NotificationChannelTimePickerKind,
    initial: Date,
    mealIndex?: number,
  ) => void;
};

export function NotificationChannelDetailHealthPane({
  fold,
  health,
  categories,
  busy,
  onToggleFocusKey,
  onPatchHealth,
  onCategoryToggle,
  onOpenTimePicker,
}: HealthPaneProps) {
  const ink = channelDetailInk(fold);
  const meta = getNotificationCategoryMeta('health-intake-reminder');
  const aiMeta = getNotificationCategoryMeta('health-ai-supplement-nudge');
  const intakeOn = categories['health-intake-reminder'] !== false;
  const aiOn = categories['health-ai-supplement-nudge'] === true;
  const track = { false: fold.trackOff, true: fold.pineButton } as const;

  return (
    <>
      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, ink.rowTitle]}>时段进度提醒</Text>
            <Text style={[styles.rowHint, ink.rowHint]}>
              {healthPeriodsSummaryLine(health.periods)}
            </Text>
          </View>
          <Switch
            value={intakeOn}
            disabled={busy}
            onValueChange={(v) => void onCategoryToggle('health-intake-reminder', v)}
            trackColor={track}
            thumbColor="#ffffff"
          />
        </View>
        <Text style={[styles.desc, ink.desc, { marginTop: 8 }]}>{meta.description}</Text>
      </View>

      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.rowTitle, ink.rowTitle]}>AI 补充建议</Text>
            <Text style={[styles.rowHint, ink.rowHint]}>约每两小时 · 默认关闭</Text>
          </View>
          <Switch
            value={aiOn}
            disabled={busy}
            onValueChange={(v) => void onCategoryToggle('health-ai-supplement-nudge', v)}
            trackColor={track}
            thumbColor="#ffffff"
          />
        </View>
        <Text style={[styles.desc, ink.desc, { marginTop: 8 }]}>{aiMeta.description}</Text>
      </View>

      {intakeOn ? (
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
            <Text style={[styles.sectionTitle, ink.sectionTitle]}>监测时段</Text>
            <Text style={[styles.sectionHint, ink.sectionHint]}>点按时段改时刻</Text>
          </View>
          <View style={styles.tpillRow}>
            {health.periods.map((p) => (
              <Pressable
                key={p.id}
                disabled={busy}
                onPress={() => {
                  if (!p.enabled) {
                    void onPatchHealth({
                      periods: health.periods.map((x) =>
                        x.id === p.id ? { ...x, enabled: true } : x,
                      ),
                    });
                  }
                  onOpenTimePicker(
                    'health-meal',
                    dailyReviewReminderTimeToDate(p.hour, p.minute),
                    health.periods.findIndex((x) => x.id === p.id),
                  );
                }}
                onLongPress={() => {
                  void onPatchHealth({
                    periods: health.periods.map((x) =>
                      x.id === p.id ? { ...x, enabled: !x.enabled } : x,
                    ),
                  });
                }}
                style={({ pressed }) => [
                  styles.tpill,
                  {
                    backgroundColor: p.enabled ? fold.sage2 : fold.paper2,
                    borderColor: p.enabled ? fold.line2 : fold.line,
                    opacity: busy ? 0.55 : pressed ? 0.88 : 1,
                  },
                ]}>
                <Text
                  style={[
                    styles.tpillText,
                    {
                      color: p.enabled ? fold.pine : fold.muted,
                      fontFamily: foldFonts.mono,
                      fontWeight: p.enabled ? '700' : '600',
                    },
                  ]}>
                  {p.enabled ? '✓ ' : ''}
                  {p.id === 'morning'
                    ? '早'
                    : p.id === 'noon'
                      ? '午'
                      : p.id === 'afternoon'
                        ? '下午'
                        : '晚'}{' '}
                  {pad2(p.hour)}:{pad2(p.minute)}
                </Text>
              </Pressable>
            ))}
          </View>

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
        </View>
      ) : null}
    </>
  );
}
