/**
 * 提醒设置 · 页面频道详情：日程表页体。
 * 纯展示：读取偏好，仅通过回调提交写操作。
 */
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import type { FoldPalette } from '@/constants/review-fold-theme';
import {
  type ScheduleSlotSubjectKind,
  type NotificationCenterSettings,
  type NotificationCategoryId,
  getNotificationCategoryMeta,
} from '@/hooks/notifications/notification-channel-entity-writes';
import { SCHEDULE_ADVANCE_OPTIONS } from './notification-channel-detail-shared';
import { channelDetailInk, styles } from './notification-channel-detail.styles';

type SchedulePaneProps = {
  fold: FoldPalette;
  busy: boolean;
  scheduleOn: boolean;
  deadlineOn: boolean;
  projectProgressOn: boolean;
  advance: number;
  advanceByKind: NonNullable<NotificationCenterSettings['schedule']['advanceByKind']>;
  dueSoonWindowDays: number;
  projectStaleDays: number;
  overdueStickyEnabled: boolean;
  onCategoryToggle: (id: NotificationCategoryId, enabled: boolean) => void;
  onPatchScheduleAdvance: (minutes: number) => void;
  onPatchScheduleAdvanceByKind: (kind: ScheduleSlotSubjectKind, minutes: number) => void;
  onPatchSchedulePolicy: (patch: Partial<NotificationCenterSettings['schedule']>) => void;
};

export function NotificationChannelDetailSchedulePane({
  fold,
  busy,
  scheduleOn,
  deadlineOn,
  projectProgressOn,
  advance,
  advanceByKind,
  dueSoonWindowDays,
  projectStaleDays,
  overdueStickyEnabled,
  onCategoryToggle,
  onPatchScheduleAdvance,
  onPatchScheduleAdvanceByKind,
  onPatchSchedulePolicy,
}: SchedulePaneProps) {
  const ink = channelDetailInk(fold);
  const track = { false: fold.trackOff, true: fold.pineButton } as const;

  const renderAdvanceKindRow = (kind: ScheduleSlotSubjectKind, label: string, hint: string) => {
    const value = advanceByKind[kind] ?? 15;
    return (
      <View key={kind} style={{ marginTop: 10 }}>
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionTitle, ink.sectionTitle]}>{label}</Text>
          <Text style={[styles.sectionHint, ink.sectionHint]}>{hint}</Text>
        </View>
        <View style={styles.tpillRow}>
          {SCHEDULE_ADVANCE_OPTIONS.map((mins) => {
            const on = value === mins;
            return (
              <Pressable
                key={`${kind}-${mins}`}
                disabled={busy || !scheduleOn}
                onPress={() => void onPatchScheduleAdvanceByKind(kind, mins)}
                style={[
                  styles.tpill,
                  {
                    backgroundColor: on ? fold.sage2 : fold.paper2,
                    borderColor: on ? fold.line2 : fold.line,
                    opacity: busy || !scheduleOn ? 0.55 : 1,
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
    );
  };

  return (
    <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
      <View style={styles.toggleRow}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={[styles.rowTitle, ink.rowTitle]}>入格提醒</Text>
          <Text style={[styles.rowHint, ink.rowHint]}>已入格占用开始前按类型提前量提醒</Text>
        </View>
        <Switch
          value={scheduleOn}
          disabled={busy}
          onValueChange={(v) => void onCategoryToggle('schedule-slot-reminder', v)}
          trackColor={track}
          thumbColor="#ffffff"
        />
      </View>
      {renderAdvanceKindRow('task', '待办提前', '该做 xxx')}
      {renderAdvanceKindRow('project', '项目提前', '推进 xxx · 默认可更轻')}
      {renderAdvanceKindRow('habit', '习惯时段', '虚入格时段块')}
      <Pressable
        disabled={busy || !scheduleOn}
        onPress={() => {
          Alert.alert(
            '同步三类提前量',
            `将待办 / 习惯设为 ${advance} 分钟，项目不超过 10 分钟。也可在上方分别微调。`,
            [
              { text: '取消', style: 'cancel' },
              {
                text: '按待办同步',
                onPress: () => void onPatchScheduleAdvance(advance),
              },
              advance > 5
                ? {
                    text: '待办 -5',
                    onPress: () => void onPatchScheduleAdvance(Math.max(5, advance - 5)),
                  }
                : undefined,
              advance < 60
                ? {
                    text: '待办 +5',
                    onPress: () => void onPatchScheduleAdvance(Math.min(60, advance + 5)),
                  }
                : undefined,
            ].filter(Boolean) as { text: string; style?: 'cancel'; onPress?: () => void }[],
          );
        }}
        style={[styles.linkRow, { marginTop: 8, opacity: !scheduleOn ? 0.55 : 1 }]}>
        <Text style={[styles.linkLabel, ink.linkLabel]}>快捷同步三类</Text>
        <Text style={[styles.linkValue, { color: fold.amber }]}>待办 {advance} 分 ›</Text>
      </Pressable>

      <View style={[styles.toggleRow, { marginTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: fold.line, paddingTop: 12 }]}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={[styles.rowTitle, ink.rowTitle]}>截止提醒</Text>
          <Text style={[styles.rowHint, ink.rowHint]}>未入格也可按日程截止日推送</Text>
        </View>
        <Switch
          value={deadlineOn}
          disabled={busy}
          onValueChange={(v) => void onCategoryToggle('task-deadline-reminder', v)}
          trackColor={track}
          thumbColor="#ffffff"
        />
      </View>
      <Text style={[styles.desc, ink.desc, { marginTop: 6, opacity: deadlineOn ? 1 : 0.55 }]}>
        {getNotificationCategoryMeta('task-deadline-reminder').description}
      </Text>
      <View style={[styles.sectionHead, { marginTop: 10, opacity: deadlineOn ? 1 : 0.55 }]}>
        <Text style={[styles.sectionTitle, ink.sectionTitle]}>临期窗口</Text>
        <Text style={[styles.sectionHint, ink.sectionHint]}>距截止 ≤ N 天</Text>
      </View>
      <View style={[styles.tpillRow, { opacity: deadlineOn ? 1 : 0.55 }]}>
        {([1, 2, 3] as const).map((days) => {
          const on = dueSoonWindowDays === days;
          return (
            <Pressable
              key={`due-soon-${days}`}
              disabled={busy || !deadlineOn}
              onPress={() => void onPatchSchedulePolicy({ dueSoonWindowDays: days })}
              style={[
                styles.tpill,
                {
                  backgroundColor: on ? fold.sage2 : fold.paper2,
                  borderColor: on ? fold.line2 : fold.line,
                },
              ]}>
              <Text
                style={[
                  styles.tpillText,
                  { color: on ? fold.pine : fold.muted, fontWeight: on ? '700' : '600' },
                ]}>
                {on ? '✓ ' : ''}
                {days} 天
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View style={[styles.toggleRow, { marginTop: 8, opacity: deadlineOn ? 1 : 0.55 }]}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={[styles.rowTitle, ink.rowTitle]}>过期今日滞留</Text>
          <Text style={[styles.rowHint, ink.rowHint]}>过期未完成改推「今日滞留」</Text>
        </View>
        <Switch
          value={overdueStickyEnabled}
          disabled={busy || !deadlineOn}
          onValueChange={(v) => void onPatchSchedulePolicy({ overdueStickyEnabled: v })}
          trackColor={track}
          thumbColor="#ffffff"
        />
      </View>

      <View style={[styles.toggleRow, { marginTop: 14, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: fold.line, paddingTop: 12 }]}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={[styles.rowTitle, ink.rowTitle]}>项目推进</Text>
          <Text style={[styles.rowHint, ink.rowHint]}>无入格滞留催「推进」</Text>
        </View>
        <Switch
          value={projectProgressOn}
          disabled={busy}
          onValueChange={(v) => void onCategoryToggle('project-progress-reminder', v)}
          trackColor={track}
          thumbColor="#ffffff"
        />
      </View>
      <Text style={[styles.desc, ink.desc, { marginTop: 6, opacity: projectProgressOn ? 1 : 0.55 }]}>
        {getNotificationCategoryMeta('project-progress-reminder').description}
      </Text>
      <View style={[styles.sectionHead, { marginTop: 8, opacity: projectProgressOn ? 1 : 0.55 }]}>
        <Text style={[styles.sectionTitle, ink.sectionTitle]}>滞留天数</Text>
        <Text style={[styles.sectionHint, ink.sectionHint]}>无入格超过 N 天</Text>
      </View>
      <View style={[styles.tpillRow, { opacity: projectProgressOn ? 1 : 0.55 }]}>
        {([2, 3, 5, 7] as const).map((days) => {
          const on = projectStaleDays === days;
          return (
            <Pressable
              key={`stale-${days}`}
              disabled={busy || !projectProgressOn}
              onPress={() => void onPatchSchedulePolicy({ projectStaleDays: days })}
              style={[
                styles.tpill,
                {
                  backgroundColor: on ? fold.sage2 : fold.paper2,
                  borderColor: on ? fold.line2 : fold.line,
                },
              ]}>
              <Text
                style={[
                  styles.tpillText,
                  { color: on ? fold.pine : fold.muted, fontWeight: on ? '700' : '600' },
                ]}>
                {on ? '✓ ' : ''}
                {days} 天
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
