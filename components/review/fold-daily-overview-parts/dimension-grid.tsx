import { FoldCard, FoldTag, useFoldTheme } from '@/components/review/fold-ui';
import { ReviewFinanceOverview } from '@/components/review/review-finance-overview';
import { ReviewHealthOverview } from '@/components/review/review-health-overview';
import { ReviewLifeRoadOverview } from '@/components/review/review-life-road-overview';
import { ReviewMyReviewOverview } from '@/components/review/review-my-review-overview';
import { ReviewTasksOverview } from '@/components/review/review-tasks-overview';
import { emptyReviewDayHealth, emptyReviewLifeRoadFacts } from '@/hooks/bridges/review-day-facts';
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

const EMPTY_FINANCE: ReviewDayFacts['finance'] = { income: 0, expense: 0, net: 0, txns: [] };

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
      dimensions
        .map(dim => {
          const moduleKey = resolveReviewBuiltinModuleKey('daily', dim.id, dim.title);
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
        })
        // 日复盘首页暂不展示「我的道路」卡（周/月仍保留）
        .filter(item => item.moduleKey !== 'life_road'),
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
            : preview.tagTone === 'clay'
              ? 'clay'
              : preview.tagTone === 'green'
                ? 'green'
                : 'gray';
        // 健康 / 任务 / 财务维始终走新卡结构（facts 未到也用空态），避免看起来「刷新没效果」
        const showHealthOverview = moduleKey === 'health';
        const showTasksOverview = moduleKey === 'tasks';
        const showFinanceOverview = moduleKey === 'finance';
        const showLifeRoadOverview = moduleKey === 'life_road';
        const showMyReviewOverview = moduleKey === 'my_review';
        const showFactOverview =
          showHealthOverview ||
          showTasksOverview ||
          showFinanceOverview ||
          showLifeRoadOverview ||
          showMyReviewOverview;
        const health = facts?.health ?? emptyReviewDayHealth();
        const finance = facts?.finance ?? EMPTY_FINANCE;
        const lifeRoad = facts?.lifeRoad ?? emptyReviewLifeRoadFacts();
        const subtitle = showHealthOverview
          ? 'BODY & NUTRITION'
          : showTasksOverview
            ? 'FOCUS & EXECUTION'
            : showFinanceOverview
              ? 'MONEY FLOW'
              : showLifeRoadOverview
                ? 'DIRECTION & PROGRESS'
                : showMyReviewOverview
                  ? 'PERSONAL REFLECTION · 总结与反思'
                  : null;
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
                showFactOverview ? styles.dimCardHealth : null,
                highlighted ? { borderColor: palette.pine, borderWidth: 1.5 } : null,
              ]}>
              <View style={styles.dimHead}>
                <View style={styles.dimNameRow}>
                  <View
                    style={[
                      styles.dimGlyph,
                      showFactOverview ? styles.dimGlyphHealth : null,
                      { backgroundColor: palette[tint] as string },
                    ]}>
                    <Text
                      style={[
                        styles.dimGlyphText,
                        showFactOverview ? styles.dimGlyphTextHealth : null,
                        { color: palette.inkSoft },
                      ]}
                      maxFontSizeMultiplier={1.2}>
                      {glyph}
                    </Text>
                  </View>
                  <View style={styles.dimTitleBlock}>
                    <Text
                      style={[styles.dimTitle, { color: palette.ink }]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.35}>
                      {item.dim.title}
                    </Text>
                    {subtitle ? (
                      <Text
                        style={[styles.dimSubtitle, { color: palette.muted }]}
                        numberOfLines={1}
                        maxFontSizeMultiplier={1.2}>
                        {subtitle}
                      </Text>
                    ) : null}
                  </View>
                </View>
                <FoldTag tone={tagTone}>{highlighted && preview.kind === 'reflection' ? '先写' : preview.tag}</FoldTag>
              </View>
              {showHealthOverview ? (
                <ReviewHealthOverview health={health} scope="daily" compact showFoot />
              ) : showTasksOverview ? (
                <ReviewTasksOverview facts={facts} scope="daily" compact showFoot />
              ) : showFinanceOverview ? (
                <ReviewFinanceOverview finance={finance} scope="daily" compact showFoot />
              ) : showLifeRoadOverview ? (
                <ReviewLifeRoadOverview lifeRoad={lifeRoad} scope="daily" compact showFoot />
              ) : showMyReviewOverview ? (
                <ReviewMyReviewOverview
                  preview={preview.primary}
                  hasContent={preview.hasContent}
                  scope="daily"
                  showFoot
                />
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
                  <View style={styles.dimCorner}>
                    <MaterialIcons name="chevron-right" size={14} color={palette.faint} />
                  </View>
                </>
              )}
              {preview.note ? (
                <View style={[styles.dimNoteBox, { backgroundColor: palette.paperAlt }]}>
                  <Text
                    style={[styles.dimNote, { color: palette.inkSoft }]}
                    numberOfLines={2}
                    maxFontSizeMultiplier={1.3}>
                    {preview.note}
                  </Text>
                </View>
              ) : null}
            </FoldCard>
          </Pressable>
        );
      })}
    </View>
  );
}
