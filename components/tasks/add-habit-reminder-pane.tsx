import { AppCard } from '@/components/ui';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { Spacing, Typography } from '@/constants/design-tokens';

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function AddHabitReminderPane({
  schedulePlacementHint,
  reminderEnabled,
  onToggleReminderEnabled,
  reminderTime,
  onOpenReminderTimePicker,
  reminderIntensity,
  onSetReminderIntensity,
  colors,
}: {
  schedulePlacementHint: string | null;
  reminderEnabled: boolean;
  onToggleReminderEnabled: () => void;
  reminderTime: Date;
  onOpenReminderTimePicker: () => void;
  reminderIntensity: 'soft' | 'normal' | 'strong';
  onSetReminderIntensity: (value: 'soft' | 'normal' | 'strong') => void;
  colors: {
    text: string;
    textSecondary: string;
    primary: string;
    primaryMuted: string;
    surfaceSubtle: string;
    successSwitch: string;
    capsule: string;
    outline: string;
  };
}) {
  return (
    <AppCard variant="default" padded={false} style={styles.sectionCardInner}>
      <View style={styles.quantifyTop}>
        <View style={styles.reminderIntro}>
          <Text style={[Typography.bodyStrong, styles.quantifyTitle, { color: colors.text }]}>打卡提醒</Text>
          <Text style={[Typography.caption, styles.quantifyHint, { color: colors.textSecondary }]}>
            开启后按设定时刻推送打卡提醒；日程入格请在量化记录「执行时间」指定时间段（默认全天不入格）
            {Platform.OS === 'web' ? '；网页版不会登记系统提醒' : ''}
          </Text>
        </View>
        <Pressable
          onPress={onToggleReminderEnabled}
          style={[styles.switchTrack, { backgroundColor: reminderEnabled ? colors.successSwitch : colors.capsule }]}>
          <View style={[styles.switchDot, reminderEnabled && styles.switchDotOn]} />
        </Pressable>
      </View>

      {schedulePlacementHint ? (
        <Text
          style={[
            Typography.caption,
            { color: colors.textSecondary, paddingHorizontal: Spacing.md, paddingBottom: Spacing.sm },
          ]}>
          {schedulePlacementHint}
        </Text>
      ) : null}

      {reminderEnabled ? (
        <View style={[styles.quantifyBody, { borderTopColor: colors.outline }]}>
          <Pressable
            onPress={() => {
              if (Platform.OS === 'web') return;
              onOpenReminderTimePicker();
            }}
            style={[
              styles.reminderTimeRow,
              { borderColor: colors.outline, backgroundColor: colors.surfaceSubtle },
              Platform.OS === 'web' && { opacity: 0.65 },
            ]}>
            <Text style={[Typography.bodyStrong, styles.numberLabel, { color: colors.text }]}>提醒时间</Text>
            <View style={styles.reminderTimeRight}>
              <Text style={[Typography.title, styles.reminderTimeValue, { color: colors.text }]}>
                {pad2(reminderTime.getHours())}:{pad2(reminderTime.getMinutes())}
              </Text>
              {Platform.OS !== 'web' ? (
                <MaterialIcons name="schedule" size={20} color={colors.textSecondary} />
              ) : null}
            </View>
          </Pressable>
          <View style={{ paddingHorizontal: Spacing.md, paddingBottom: Spacing.sm, gap: 8 }}>
            <Text style={[Typography.caption, { color: colors.textSecondary }]}>
              强度：轻=到点一次 · 标准=+傍晚收口 · 强=强提醒
            </Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {(
                [
                  { id: 'soft' as const, label: '轻' },
                  { id: 'normal' as const, label: '标准' },
                  { id: 'strong' as const, label: '强' },
                ] as const
              ).map((opt) => {
                const on = reminderIntensity === opt.id;
                return (
                  <Pressable
                    key={opt.id}
                    onPress={() => onSetReminderIntensity(opt.id)}
                    style={{
                      paddingHorizontal: 12,
                      paddingVertical: 6,
                      borderRadius: 999,
                      borderWidth: 1,
                      borderColor: on ? colors.primary : colors.outline,
                      backgroundColor: on ? colors.primaryMuted : colors.surfaceSubtle,
                    }}>
                    <Text
                      style={[
                        Typography.caption,
                        { color: on ? colors.primary : colors.textSecondary, fontWeight: '700' },
                      ]}>
                      {opt.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        </View>
      ) : null}
    </AppCard>
  );
}

const styles = {
  sectionCardInner: { padding: 16, gap: 16 },
  quantifyTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  reminderIntro: { flex: 1, paddingRight: 16 },
  quantifyTitle: { fontSize: 15 },
  quantifyHint: { marginTop: 2 },
  switchTrack: { width: 48, height: 26, borderRadius: 13, paddingHorizontal: 3, justifyContent: 'center' },
  switchDot: { width: 20, height: 20, borderRadius: 10, backgroundColor: '#fff' },
  switchDotOn: { alignSelf: 'flex-end' },
  quantifyBody: { borderTopWidth: 1, marginTop: 8, paddingTop: 16, gap: 2 },
  reminderTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  reminderTimeRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  reminderTimeValue: { fontVariant: ['tabular-nums'] },
  numberLabel: { fontSize: 14 },
};
