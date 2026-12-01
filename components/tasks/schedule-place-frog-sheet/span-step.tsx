import { FoldPopIn } from '@/hooks/fold-motion';
import type { TaskFoldPalette } from '@/constants/task-fold-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';
import { toast } from '@/lib/app-feedback';
import {
  axisTimeDisplayValue,
  candidateSubline,
  quickPeriodChipLabel,
} from './helpers';
import { styles } from './styles';
import type { DisplayCandidate, ScheduleMinuteAxis } from './types';
import { AxisTimeField, FrogMark } from './ui-parts';

export type SchedulePlaceSpanStepProps = {
  items: DisplayCandidate[];
  tf: TaskFoldPalette;
  fonts: ReturnType<typeof useTaskFoldTheme>['fonts'];
  isDark: boolean;
  animate: boolean;
  minuteMode: boolean;
  allDay: boolean;
  span: number;
  maxSpan: number;
  canAssignAllDay: boolean;
  fullDaySlots: number;
  batchPackError: string | null;
  quickPeriods: { key: string; label: string; startMinutes: number; endMinutes: number }[];
  quickDurations: { key: string; label: string; minutes: number }[];
  startM: number;
  endM: number;
  setStartM: React.Dispatch<React.SetStateAction<number>>;
  setEndM: React.Dispatch<React.SetStateAction<number>>;
  setAllDay: React.Dispatch<React.SetStateAction<boolean>>;
  setSpan: React.Dispatch<React.SetStateAction<number>>;
  axis: ScheduleMinuteAxis | null | undefined;
  axisStart: number;
  axisEnd: number;
  minuteConflictLabel: string;
  minuteDurationLabel: string;
  quotaBlockMessage: string | null;
  canConfirm: boolean;
  saving: boolean;
  pickedCount: number;
  preselected: unknown;
  onClose: () => void;
  setPickedItems: React.Dispatch<React.SetStateAction<DisplayCandidate[] | null>>;
  submit: () => void;
};

export function SchedulePlaceSpanStep({
  items,
  tf,
  fonts,
  isDark,
  animate,
  minuteMode,
  allDay,
  span,
  maxSpan,
  canAssignAllDay,
  fullDaySlots,
  batchPackError,
  quickPeriods,
  quickDurations,
  startM,
  endM,
  setStartM,
  setEndM,
  setAllDay,
  setSpan,
  axis,
  axisStart,
  axisEnd,
  minuteConflictLabel,
  minuteDurationLabel,
  quotaBlockMessage,
  canConfirm,
  saving,
  pickedCount,
  preselected,
  onClose,
  setPickedItems,
  submit,
}: SchedulePlaceSpanStepProps) {
  const primary = items[0];
  const isBatch = items.length > 1;
  if (!primary) return null;
      return (
    <View style={styles.spanStep}>
      <FoldPopIn animate={animate} delayMs={40} duration={360}>
        <View
          style={[
            styles.previewCard,
            {
              backgroundColor: isDark ? 'rgba(232,239,217,0.12)' : 'rgba(232,239,217,0.42)',
              borderColor: isDark ? tf.line2 : '#C8D8B1',
            },
          ]}>
          <FrogMark tf={tf} size={27} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.previewTitle, { color: tf.ink2 }]} numberOfLines={2}>
              {isBatch ? `批量指派 ${items.length} 项` : primary.title}
            </Text>
            <Text style={[styles.previewSub, { color: tf.muted }]} numberOfLines={isBatch ? 3 : 1}>
              {isBatch
                ? items.map((it) => it.title).join(' · ')
                : `${candidateSubline(primary)}${
                    primary.rewardPoints > 0 ? ` · 完成 +${primary.rewardPoints} 积分` : ''
                  }`}
            </Text>
          </View>
          <View style={[styles.previewTag, { backgroundColor: tf.lily2 }]}>
            <Text style={[styles.previewTagText, { color: tf.frog }]}>
              {isBatch ? `${items.length} 只` : '可放入'}
            </Text>
          </View>
        </View>
      </FoldPopIn>

      <Text style={[styles.spanHint, { color: tf.muted }]}>
        {isBatch
          ? minuteMode
            ? allDay
              ? '全天 · 各项同时铺满当日可排时段'
              : '按所选时长依次顺排；不够装时请缩短或改全天'
            : allDay
              ? '全天 · 各项放入顶部全天格'
              : `每项占 ${span} 格并顺排（从点选格起最多 ${maxSpan} 格）`
          : minuteMode
            ? allDay
              ? '全天 · 铺满当日可排时段'
              : '可点快捷时段，或点时刻微调（精确到分钟）'
            : allDay
              ? '全天 · 放入顶部全天格，不占用时段'
              : `连续占用格数（最多 ${maxSpan}）`}
      </Text>
      {batchPackError ? (
        <Text style={[styles.batchError, { color: tf.rose }]}>{batchPackError}</Text>
      ) : null}

      {minuteMode && !allDay ? (
        <View style={styles.timeFields}>
          {quickPeriods.length > 0 ? (
            <View style={styles.quickBlock}>
              <Text style={[styles.quickLabel, { color: tf.faint }]}>快捷时段</Text>
              <View style={styles.quickChipRow}>
                {quickPeriods.map((p) => {
                  const chipLabel = quickPeriodChipLabel(p.startMinutes, p.label);
                  const active =
                    !allDay && startM === p.startMinutes && endM === p.endMinutes;
                  return (
                    <Pressable
                      key={`${p.key}-${p.startMinutes}`}
                      onPress={() => {
                        setAllDay(false);
                        setStartM(p.startMinutes);
                        setEndM(p.endMinutes);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`快捷时段 ${chipLabel} ${axisTimeDisplayValue(p.startMinutes)}到${axisTimeDisplayValue(p.endMinutes)}`}
                      style={[
                        styles.quickChip,
                        {
                          borderColor: active ? tf.pond : tf.line2,
                          backgroundColor: active ? tf.lily2 : 'transparent',
                        },
                      ]}>
                      <Text
                        style={{
                          color: active ? tf.pond : tf.ink,
                          fontWeight: '700',
                          fontSize: 12,
                        }}>
                        {chipLabel}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
          {quickDurations.length > 0 ? (
            <View style={styles.quickBlock}>
              <Text style={[styles.quickLabel, { color: tf.faint }]}>从起点起</Text>
              <View style={styles.quickChipRow}>
                {quickDurations.map((d) => {
                  const nextEnd = Math.min(axisEnd, startM + d.minutes);
                  const active = !allDay && endM === nextEnd && endM - startM === d.minutes;
                  return (
                    <Pressable
                      key={d.key}
                      onPress={() => {
                        setAllDay(false);
                        setEndM(Math.min(axisEnd, Math.max(startM + 5, startM + d.minutes)));
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                      accessibilityLabel={`时长 ${d.label}`}
                      style={[
                        styles.quickChip,
                        {
                          borderColor: active ? tf.pond : tf.line2,
                          backgroundColor: active ? tf.lily2 : 'transparent',
                        },
                      ]}>
                      <Text
                        style={{
                          color: active ? tf.pond : tf.ink,
                          fontWeight: '700',
                          fontSize: 12,
                          fontFamily: fonts.mono,
                        }}>
                        {d.label}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}
          <AxisTimeField
            label="开始"
            value={startM}
            min={axisStart}
            max={Math.max(axisStart, axisEnd - 5)}
            onChange={(v) => {
              setStartM(v);
              if (v >= endM) setEndM(Math.min(axisEnd, v + 5));
            }}
            tf={tf}
            fonts={fonts}
            isDark={isDark}
          />
          <AxisTimeField
            label="结束"
            value={endM}
            min={Math.min(axisEnd, axisStart + 5)}
            max={axisEnd}
            onChange={(v) => {
              setEndM(v);
              if (v <= startM) setStartM(Math.max(axisStart, v - 5));
            }}
            tf={tf}
            fonts={fonts}
            isDark={isDark}
          />
          <View style={styles.timeHintRow}>
            <MaterialIcons
              name={minuteConflictLabel ? 'error-outline' : 'schedule'}
              size={13}
              color={minuteConflictLabel ? tf.rose : tf.faint}
            />
            <Text
              style={[styles.timeHintText, { color: minuteConflictLabel ? tf.rose : tf.faint }]}
              numberOfLines={2}>
              {minuteConflictLabel ||
                `${minuteDurationLabel ? `${minuteDurationLabel} · ` : ''}${
                  axis
                    ? `可排 ${axisTimeDisplayValue(axisStart)}–${axisTimeDisplayValue(axisEnd)}`
                    : ''
                }`}
            </Text>
          </View>
        </View>
      ) : null}

      <View style={styles.spanRow}>
        {minuteMode ? (
          <Pressable
            onPress={() => setAllDay(false)}
            accessibilityRole="button"
            accessibilityState={{ selected: !allDay }}
            style={[
              styles.spanChip,
              {
                borderColor: !allDay ? tf.pond : tf.line2,
                backgroundColor: !allDay ? tf.lily2 : 'transparent',
              },
            ]}>
            <MaterialIcons name="schedule" size={14} color={!allDay ? tf.pond : tf.muted} />
            <Text style={{ color: !allDay ? tf.pond : tf.ink, fontWeight: '700', fontSize: 13 }}>
              指定时段
            </Text>
          </Pressable>
        ) : null}
        {canAssignAllDay ? (
          <Pressable
            onPress={() => {
              setAllDay(true);
              setSpan(fullDaySlots);
            }}
            accessibilityRole="button"
            accessibilityState={{ selected: allDay }}
            accessibilityLabel="指派全天"
            style={[
              styles.spanChip,
              styles.allDayChip,
              {
                borderColor: allDay ? tf.pond : tf.line2,
                backgroundColor: allDay ? tf.lily2 : 'transparent',
              },
            ]}>
            <MaterialIcons
              name="wb-sunny"
              size={14}
              color={allDay ? tf.pond : tf.muted}
            />
            <Text
              style={{
                color: allDay ? tf.pond : tf.ink,
                fontWeight: '700',
                fontSize: 13,
              }}>
              全天
            </Text>
          </Pressable>
        ) : null}
        {!minuteMode
          ? Array.from({ length: maxSpan }, (_, i) => i + 1).map((n) => {
              const active = !allDay && span === n;
              return (
                <Pressable
                  key={n}
                  onPress={() => {
                    setAllDay(false);
                    setSpan(n);
                  }}
                  style={[
                    styles.spanChip,
                    {
                      borderColor: active ? tf.pond : tf.line2,
                      backgroundColor: active ? tf.lily2 : 'transparent',
                    },
                  ]}>
                  <Text
                    style={{
                      color: active ? tf.pond : tf.ink,
                      fontWeight: '700',
                      fontFamily: fonts.mono,
                    }}>
                    {n}
                  </Text>
                </Pressable>
              );
            })
          : null}
      </View>

      {quotaBlockMessage ? (
        <Text
          style={{
            color: tf.rose,
            fontSize: 12,
            fontWeight: '600',
            paddingHorizontal: 4,
            paddingBottom: 8,
            lineHeight: 17,
          }}>
          {quotaBlockMessage}
        </Text>
      ) : null}
      <View style={styles.foot2}>
        <Pressable
          onPress={() => {
            if (preselected) onClose();
            else setPickedItems(null);
          }}
          style={({ pressed }) => [
            styles.ghostBtn,
            {
              borderColor: tf.line2,
              backgroundColor: isDark ? tf.paper3 : 'rgba(255,252,245,0.55)',
              opacity: pressed ? 0.85 : 1,
            },
          ]}>
          <Text style={[styles.ghostBtnText, { color: tf.ink2 }]}>
            {preselected ? '取消' : '重选'}
          </Text>
        </Pressable>
        <Pressable
          onPress={() => {
            if (quotaBlockMessage) {
              toast.warn(quotaBlockMessage);
              return;
            }
            void submit();
          }}
          disabled={!canConfirm && !quotaBlockMessage}
          style={({ pressed }) => [
            styles.primaryBtn,
            {
              backgroundColor: canConfirm ? tf.pond : tf.faint,
              opacity: pressed && canConfirm ? 0.92 : 1,
              shadowColor: tf.shadow,
            },
          ]}>
          {saving ? (
            <ActivityIndicator color={tf.onPond} />
          ) : (
            <>
              <MaterialIcons name="cruelty-free" size={18} color={tf.onPond} />
              <Text style={[styles.primaryBtnText, { color: tf.onPond }]}>
                {quotaBlockMessage
                  ? '名额已满'
                  : pickedCount > 1
                    ? allDay
                      ? `指派全天 · ${pickedCount}`
                      : `确认入格 · ${pickedCount}`
                    : allDay
                      ? '指派全天'
                      : minuteMode
                        ? '确认时段'
                        : '确认入格'}
              </Text>
            </>
          )}
        </Pressable>
      </View>
    </View>
    );
}
