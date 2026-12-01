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

function StatBlock({
  label,
  value,
  unit,
  hint,
  accent,
}: {
  label: string;
  value: string;
  unit: string;
  hint: React.ReactNode;
  accent?: boolean;
}) {
  const { palette } = useFoldTheme();
  return (
    <View style={styles.stat}>
      <Text style={[styles.statLabel, { color: palette.muted }]} maxFontSizeMultiplier={1.35}>
        {label}
      </Text>
      <View style={styles.statValueRow}>
        <Text
          style={[styles.statValue, { color: accent ? palette.pine : palette.ink }]}
          maxFontSizeMultiplier={1.2}>
          {value}
        </Text>
        <Text style={[styles.statUnit, { color: palette.muted }]} maxFontSizeMultiplier={1.35}>
          {unit}
        </Text>
      </View>
      {hint}
    </View>
  );
}

export function FoldProgressCard({
  filledDims,
  totalDims,
  weekFilled,
  weekTotal,
  streak,
}: {
  filledDims: number;
  totalDims: number;
  weekFilled: number;
  weekTotal: number;
  streak: number;
}) {
  const { palette } = useFoldTheme();
  const missing = Math.max(0, weekTotal - weekFilled);
  return (
    <FoldCard style={styles.progressCard}>
      <StatBlock
        label="今日已写"
        value={String(filledDims)}
        unit={` / ${totalDims} 维`}
        hint={
          <Text style={[styles.statHint, { color: palette.faint }]} maxFontSizeMultiplier={1.35}>
            写满任意一栏即完成
          </Text>
        }
      />
      <View style={[styles.statDivider, { backgroundColor: palette.line }]} />
      <StatBlock
        label="本周日刊"
        value={String(weekFilled)}
        unit={` / ${weekTotal}`}
        hint={
          <Text style={[styles.statHint, { color: palette.faint }]} maxFontSizeMultiplier={1.35}>
            {missing > 0 ? `还差 ${missing} 天` : '本周已写满'}
          </Text>
        }
      />
      <View style={[styles.statDivider, { backgroundColor: palette.line }]} />
      <StatBlock
        label="连续记录"
        value={String(streak)}
        unit=" 天"
        accent={streak > 0}
        hint={
          <View style={[styles.streakChip, { backgroundColor: palette.amberSoft }]}>
            <MaterialIcons name="local-fire-department" size={11} color={palette.amber} />
            <Text style={[styles.streakText, { color: palette.amberInk }]} maxFontSizeMultiplier={1.35}>
              {streak > 0 ? '保持中' : '从今天开始'}
            </Text>
          </View>
        }
      />
    </FoldCard>
  );
}

