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
import { dimensionGlyph } from './helpers';

export function FoldDimensionGrid({
  dimensions,
  fields,
  canEdit,
  onOpenDimension,
  highlightDimensionId = null,
}: {
  dimensions: ReviewDimensionTemplate[];
  fields: Record<string, string>;
  canEdit: boolean;
  onOpenDimension: (dimensionId: string) => void;
  /** 通知落地时轻量强调待填维度 */
  highlightDimensionId?: string | null;
}) {
  const { palette } = useFoldTheme();

  const rows = useMemo(
    () =>
      dimensions.map(dim => {
        const previews: string[] = [];
        let hasAny = false;
        for (const col of dim.columns) {
          const plain = reviewContentToPlainDisplay(fields[col.id] ?? '').trim();
          if (!plain) continue;
          hasAny = true;
          previews.push(plain.replace(/\s*\n\s*/g, ' '));
        }
        const placeholder = dim.columns[0]?.placeholder || '写两句今天的观察…';
        return { dim, hasAny, preview: previews.join(' · ') || placeholder };
      }),
    [dimensions, fields],
  );

  const paired: Array<Array<(typeof rows)[number]>> = [];
  for (let i = 0; i < rows.length; i += 2) paired.push(rows.slice(i, i + 2));

  return (
    <View style={styles.dimGrid}>
      {paired.map((pair, index) => (
        <View key={`row-${index}`} style={styles.dimRow}>
          {pair.map(item => {
            const { glyph, tint } = dimensionGlyph(item.dim.title);
            const highlighted = highlightDimensionId != null && item.dim.id === highlightDimensionId;
            return (
              <Pressable
                key={item.dim.id}
                onPress={() => onOpenDimension(item.dim.id)}
                accessibilityRole="button"
                accessibilityLabel={`${item.dim.title}，${item.hasAny ? '已填' : '待填'}${highlighted ? '，建议先写' : ''}，点击${canEdit ? '进入编辑' : '查看'}`}
                style={({ pressed }) => [styles.dimPress, pressed && { opacity: 0.9 }]}>
                <FoldCard
                  style={[
                    styles.dimCard,
                    highlighted
                      ? { borderColor: palette.pine, borderWidth: 1.5 }
                      : null,
                  ]}>
                  <View style={styles.dimHead}>
                    <View style={styles.dimNameRow}>
                      <View style={[styles.dimGlyph, { backgroundColor: palette[tint] as string }]}>
                        <Text style={[styles.dimGlyphText, { color: palette.inkSoft }]} maxFontSizeMultiplier={1.2}>
                          {glyph}
                        </Text>
                      </View>
                      <Text
                        style={[styles.dimTitle, { color: palette.ink }]}
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.35}>
                        {item.dim.title}
                      </Text>
                    </View>
                    <FoldTag tone={highlighted ? 'amber' : item.hasAny ? 'green' : 'gray'}>
                      {highlighted ? '先写' : item.hasAny ? '已填' : '待填'}
                    </FoldTag>
                  </View>
                  <Text
                    style={[
                      styles.dimPreview,
                      { color: item.hasAny ? palette.muted : palette.faint },
                    ]}
                    numberOfLines={2}
                    maxFontSizeMultiplier={1.35}>
                    {item.preview}
                  </Text>
                  <View style={styles.dimCorner}>
                    <MaterialIcons name="chevron-right" size={14} color={palette.faint} />
                  </View>
                </FoldCard>
              </Pressable>
            );
          })}
          {pair.length === 1 ? <View style={styles.dimPress} /> : null}
        </View>
      ))}
    </View>
  );
}

/** 日复盘 AI 入口：靠前展示，主按钮直达分析全屏（screen 11） */
