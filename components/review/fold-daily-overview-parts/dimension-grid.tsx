import { FoldCard, FoldTag, useFoldTheme } from '@/components/review/fold-ui';
import { ReviewHealthOverview } from '@/components/review/review-health-overview';
import type { ReviewDayFacts } from '@/lib/review/review-day-facts';
import {
  buildReviewDimensionCardPreview,
  resolveReviewBuiltinModuleKey,
} from '@/hooks/review/review-dimension-card-preview';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';

import { styles } from './styles';
import { dimensionGlyph } from './helpers';

export function FoldDimensionGrid({
  dimensions,
  fields,
  canEdit,
  onOpenDimension,
  highlightDimensionId = null,
  facts = null,
}: {
  dimensions: ReviewDimensionTemplate[];
  fields: Record<string, string>;
  canEdit: boolean;
  onOpenDimension: (dimensionId: string) => void;
  /** 通知落地时轻量强调待填维度 */
  highlightDimensionId?: string | null;
  /** 日事实；事实卡预览吃结构化字段 */
  facts?: ReviewDayFacts | null;
}) {
  const { palette } = useFoldTheme();

  const rows = useMemo(
    () =>
      dimensions.map(dim => {
        const moduleKey = resolveReviewBuiltinModuleKey('daily', dim.id);
        const highlighted = highlightDimensionId != null && dim.id === highlightDimensionId;
        const preview = buildReviewDimensionCardPreview({
          scope: 'daily',
          moduleKey,
          fields,
          columnIds: dim.columns.map(c => c.id),
          facts,
          highlight: highlighted,
          placeholder: dim.columns[0]?.placeholder || '写两句今天的观察…',
        });
        return { dim, moduleKey, preview, highlighted };
      }),
    [dimensions, fields, facts, highlightDimensionId],
  );

  return (
    <View style={styles.dimGrid}>
      {rows.map(item => {
        const { glyph, tint } = dimensionGlyph(item.dim.title);
        const { preview, highlighted, moduleKey } = item;
        const tagTone =
          highlighted || preview.tagTone === 'amber'
            ? 'amber'
            : preview.tagTone === 'green'
              ? 'green'
              : 'gray';
        const showHealthOverview = moduleKey === 'health' && facts != null;
        return (
          <Pressable
            key={item.dim.id}
            onPress={() => onOpenDimension(item.dim.id)}
            accessibilityRole="button"
            accessibilityLabel={`${item.dim.title}，${preview.tag}${highlighted ? '，建议先写' : ''}，点击${
              preview.kind === 'fact' ? '查看汇总' : canEdit ? '进入编辑' : '查看'
            }`}
            style={({ pressed }) => [pressed && { opacity: 0.9 }]}>
            <FoldCard
              style={[
                styles.dimCard,
                showHealthOverview ? styles.dimCardHealth : null,
                highlighted ? { borderColor: palette.pine, borderWidth: 1.5 } : null,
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
                <FoldTag tone={tagTone}>{highlighted && preview.kind === 'reflection' ? '先写' : preview.tag}</FoldTag>
              </View>
              {showHealthOverview ? (
                <ReviewHealthOverview health={facts.health} scope="daily" compact />
              ) : (
                <>
                  <Text
                    style={[
                      styles.dimPreview,
                      styles.dimPrimary,
                      { color: preview.hasContent ? palette.ink : palette.faint },
                    ]}
                    numberOfLines={preview.secondary ? 1 : 2}
                    maxFontSizeMultiplier={1.35}>
                    {preview.primary}
                  </Text>
                  {preview.secondary ? (
                    <Text
                      style={[styles.dimPreview, { color: palette.muted }]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.3}>
                      {preview.secondary}
                    </Text>
                  ) : null}
                </>
              )}
              <View style={styles.dimCorner}>
                <MaterialIcons name="chevron-right" size={14} color={palette.faint} />
              </View>
            </FoldCard>
          </Pressable>
        );
      })}
    </View>
  );
}
