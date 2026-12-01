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

export function FoldDayAppBar({
  title,
  subtitle,
  onBack,
  onMore,
  topInset,
}: {
  title: string;
  subtitle: string;
  onBack: () => void;
  onMore?: () => void;
  topInset: number;
}) {
  const { palette } = useFoldTheme();
  return (
    <View style={[styles.appbar, { paddingTop: topInset + 6 }]}>
      <FoldIconButton icon="arrow-back" onPress={onBack} accessibilityLabel="返回" />
      <View style={styles.appbarCenter}>
        <Text style={[styles.appbarTitle, { color: palette.ink }]} maxFontSizeMultiplier={1.35}>
          {title}
        </Text>
        <Text
          style={[styles.appbarSub, { color: palette.faint }]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.35}>
          {subtitle}
        </Text>
      </View>
      {onMore ? (
        <FoldIconButton icon="more-horiz" onPress={onMore} accessibilityLabel="更多操作" variant="soft" />
      ) : (
        <View style={styles.appbarSpacer} />
      )}
    </View>
  );
}

export function FoldDateTitle({
  dateLabel,
  weekdayLabel,
  subLabel,
  saveLabel,
}: {
  dateLabel: string;
  weekdayLabel: string;
  subLabel: string;
  saveLabel: string;
}) {
  const { palette } = useFoldTheme();
  return (
    <View style={styles.dateTitle}>
      <View style={styles.dateTitleLeft}>
        <View style={styles.dateTitleRow}>
          <Text style={[styles.dateBig, { color: palette.ink }]} maxFontSizeMultiplier={1.35}>
            {dateLabel}
          </Text>
          <Text style={[styles.dateWeekday, { color: palette.muted }]} maxFontSizeMultiplier={1.35}>
            {weekdayLabel}
          </Text>
        </View>
        <Text style={[styles.dateSub, { color: palette.muted }]} maxFontSizeMultiplier={1.35}>
          {subLabel}
        </Text>
      </View>
      <View style={styles.saveState}>
        <View style={[styles.saveDot, { backgroundColor: palette.sage }]} />
        <Text style={[styles.saveText, { color: palette.muted }]} maxFontSizeMultiplier={1.35}>
          {saveLabel}
        </Text>
      </View>
    </View>
  );
}

export function FoldBoundaryBanner({
  variant,
  onPress,
  title,
  body,
  actionLabel,
}: {
  variant: 'weekly' | 'locked';
  onPress?: () => void;
  title: string;
  body: string;
  actionLabel?: string;
}) {
  const { palette } = useFoldTheme();
  const locked = variant === 'locked';
  return (
    <View
      style={[
        styles.banner,
        {
          backgroundColor: locked ? palette.paperAlt : palette.amberSoft,
          borderColor: locked ? palette.line : palette.amber + '88',
        },
      ]}>
      <View style={[styles.bannerIcon, { backgroundColor: locked ? palette.paper : '#FFFFFF88' }]}>
        <MaterialIcons
          name={locked ? 'lock-outline' : 'event-available'}
          size={18}
          color={locked ? palette.muted : palette.amberInk}
        />
      </View>
      <View style={styles.bannerCopy}>
        <Text style={[styles.bannerTitle, { color: locked ? palette.inkSoft : palette.amberInk }]} maxFontSizeMultiplier={1.35}>
          {title}
        </Text>
        <Text style={[styles.bannerBody, { color: palette.muted }]} maxFontSizeMultiplier={1.35}>
          {body}
        </Text>
      </View>
      {actionLabel && onPress ? (
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={actionLabel}
          style={({ pressed }) => [styles.bannerAction, pressed && { opacity: 0.7 }]}>
          <Text style={[styles.bannerActionText, { color: palette.amberInk }]} maxFontSizeMultiplier={1.35}>
            {actionLabel}
          </Text>
          <MaterialIcons name="chevron-right" size={16} color={palette.amberInk} />
        </Pressable>
      ) : null}
    </View>
  );
}

