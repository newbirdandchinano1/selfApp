import { FoldCard, FoldIconButton, FoldTag, foldFonts } from '@/components/review/fold-ui';
import { DAILY_REVIEW_MOOD_OPTIONS, DAILY_REVIEW_WEATHER_OPTIONS } from '@/components/review/daily-review-grid-parts';
import { Typography } from '@/constants/design-tokens';
import { type FoldSemanticPalette } from '@/constants/review-fold-theme';
import type { ReviewDayFacts } from '@/lib/review/review-day-facts';
import { reviewContentToPlainDisplay } from '@/lib/review/review-journal-format';
import type { ReviewJournalMeta } from '@/lib/repositories/insights/review-journal-body';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFoldTheme } from '@/hooks/use-fold-theme';

import { styles } from './styles';
import { MOOD_LABEL } from './constants';

function PickerChip({
  active,
  label,
  onPress,
  children,
}: {
  active: boolean;
  label: string;
  onPress: () => void;
  children: React.ReactNode;
}) {
  const { palette } = useFoldTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="radio"
      accessibilityState={{ selected: active }}
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.pickerChip,
        {
          borderColor: active ? palette.pine : palette.line,
          backgroundColor: active ? palette.sageSoft : palette.card,
        },
        pressed && { opacity: 0.8 },
      ]}>
      {children}
    </Pressable>
  );
}

export function FoldDayMetaStrip({
  meta,
  canEdit,
  onMetaChange,
  reminderEnabled,
  reminderTimeLabel,
  onOpenReminderSettings,
  onPrevDay,
  onNextDay,
  canGoNext,
}: {
  meta: ReviewJournalMeta;
  canEdit: boolean;
  onMetaChange: (patch: Partial<ReviewJournalMeta>) => void;
  reminderEnabled: boolean;
  reminderTimeLabel: string | null;
  onOpenReminderSettings: () => void;
  onPrevDay: () => void;
  onNextDay: () => void;
  canGoNext: boolean;
}) {
  const { palette } = useFoldTheme();
  const [picker, setPicker] = useState<'weather' | 'mood' | null>(null);

  const weather = DAILY_REVIEW_WEATHER_OPTIONS.find(w => w.id === meta.weather);
  const mood = meta.mood || '🙂';

  const toggle = (kind: 'weather' | 'mood') => {
    if (!canEdit) return;
    setPicker(prev => (prev === kind ? null : kind));
  };

  return (
    <FoldCard style={styles.metaCard} padded={false}>
      <View style={styles.metaRow}>
        <Pressable
          onPress={() => toggle('weather')}
          disabled={!canEdit}
          accessibilityRole="button"
          accessibilityLabel={`天气：${weather?.label ?? '未设置'}`}
          style={({ pressed }) => [styles.metaItem, pressed && { opacity: 0.65 }]}>
          <MaterialIcons name={weather?.icon ?? 'wb-sunny'} size={16} color={palette.sage} />
          <Text style={[styles.metaText, { color: palette.inkSoft }]} maxFontSizeMultiplier={1.35}>
            {weather?.label ?? '天气'}
          </Text>
        </Pressable>
        <View style={[styles.metaDivider, { backgroundColor: palette.line }]} />
        <Pressable
          onPress={() => toggle('mood')}
          disabled={!canEdit}
          accessibilityRole="button"
          accessibilityLabel={`心情：${MOOD_LABEL[mood] ?? '平静'}`}
          style={({ pressed }) => [styles.metaItem, pressed && { opacity: 0.65 }]}>
          <Text style={styles.moodEmoji} maxFontSizeMultiplier={1.2}>
            {mood}
          </Text>
          <Text style={[styles.metaText, { color: palette.inkSoft }]} maxFontSizeMultiplier={1.35}>
            {MOOD_LABEL[mood] ?? '平静'}
          </Text>
        </Pressable>
        <View style={[styles.metaDivider, { backgroundColor: palette.line }]} />
        <Pressable
          onPress={onOpenReminderSettings}
          accessibilityRole="button"
          accessibilityLabel={reminderEnabled && reminderTimeLabel ? `每日 ${reminderTimeLabel} 提醒` : '设置复盘提醒'}
          style={({ pressed }) => [styles.metaItem, pressed && { opacity: 0.65 }]}>
          <MaterialIcons
            name={reminderEnabled ? 'notifications-active' : 'notifications-none'}
            size={16}
            color={palette.sage}
          />
          <Text style={[styles.metaText, { color: palette.inkSoft }]} maxFontSizeMultiplier={1.35}>
            {reminderEnabled && reminderTimeLabel ? reminderTimeLabel : '提醒'}
          </Text>
        </Pressable>

        <View style={styles.metaArrows}>
          <Pressable
            onPress={onPrevDay}
            accessibilityRole="button"
            accessibilityLabel="上一天"
            hitSlop={6}
            style={({ pressed }) => [
              styles.arrowBtn,
              { borderColor: palette.line },
              pressed && { opacity: 0.6 },
            ]}>
            <MaterialIcons name="chevron-left" size={16} color={palette.muted} />
          </Pressable>
          <Pressable
            onPress={onNextDay}
            disabled={!canGoNext}
            accessibilityRole="button"
            accessibilityLabel="下一天"
            accessibilityState={{ disabled: !canGoNext }}
            hitSlop={6}
            style={({ pressed }) => [
              styles.arrowBtn,
              { borderColor: palette.line, opacity: canGoNext ? 1 : 0.35 },
              pressed && { opacity: 0.6 },
            ]}>
            <MaterialIcons name="chevron-right" size={16} color={palette.muted} />
          </Pressable>
        </View>
      </View>

      {picker === 'weather' && canEdit ? (
        <View style={styles.pickerRow} accessibilityRole="radiogroup" accessibilityLabel="选择天气">
          {DAILY_REVIEW_WEATHER_OPTIONS.map(opt => (
            <PickerChip
              key={opt.id}
              active={meta.weather === opt.id}
              label={opt.label}
              onPress={() => {
                onMetaChange({ weather: opt.id });
                setPicker(null);
              }}>
              <MaterialIcons
                name={opt.icon}
                size={16}
                color={meta.weather === opt.id ? palette.pine : palette.muted}
              />
              <Text style={[styles.pickerText, { color: palette.muted }]} maxFontSizeMultiplier={1.35}>
                {opt.label}
              </Text>
            </PickerChip>
          ))}
        </View>
      ) : null}

      {picker === 'mood' && canEdit ? (
        <View style={styles.pickerRow} accessibilityRole="radiogroup" accessibilityLabel="选择心情">
          {DAILY_REVIEW_MOOD_OPTIONS.map(emoji => (
            <PickerChip
              key={emoji}
              active={meta.mood === emoji}
              label={MOOD_LABEL[emoji] ?? emoji}
              onPress={() => {
                onMetaChange({ mood: emoji });
                setPicker(null);
              }}>
              <Text style={styles.pickerEmoji} maxFontSizeMultiplier={1.2}>
                {emoji}
              </Text>
            </PickerChip>
          ))}
        </View>
      ) : null}
    </FoldCard>
  );
}

