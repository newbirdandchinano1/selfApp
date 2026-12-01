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

export function FoldAiMini({
  text,
  busy,
  insightCount,
  onOpen,
  ready = true,
  readyHint,
}: {
  text: string | null | undefined;
  busy?: boolean;
  /** 摘要旁展示的洞察条数，缺省按正文粗估 */
  insightCount?: number;
  onOpen: () => void;
  /** false 时仍可点，但文案提示需先写完格子 */
  ready?: boolean;
  readyHint?: string;
}) {
  const { palette } = useFoldTheme();
  const body = (text ?? '').trim();
  const hasBody = body.length > 0;
  const structuredTitle = useMemo(() => {
    if (!body.startsWith('{')) return '';
    try {
      const parsed = JSON.parse(body) as { title?: unknown };
      return typeof parsed.title === 'string' ? parsed.title.trim() : '';
    } catch {
      return '';
    }
  }, [body]);
  const summary = busy
    ? '正在阅读今天的记录…'
    : hasBody
      ? structuredTitle || body.split(/\n|。|\. /).map(s => s.trim()).filter(Boolean)[0] || ''
      : ready
        ? '写完各维度后，点下方按钮生成总结、概览与建议。'
        : readyHint || '先写完今日全部复盘格子，再生成 AI 分析。';
  const count =
    insightCount ??
    (body
      ? (() => {
          if (body.startsWith('{')) {
            try {
              const parsed = JSON.parse(body) as { suggestions?: unknown };
              return Array.isArray(parsed.suggestions) ? Math.max(1, parsed.suggestions.length) : 1;
            } catch {
              /* fall through */
            }
          }
          return Math.max(
            1,
            body.split(/\n+/).map(s => s.trim()).filter(s => s.startsWith('·') || s.length > 8).length,
          );
        })()
      : 0);
  const sub =
    hasBody && !busy
      ? `${summary.slice(0, 36)}${summary.length > 36 ? '…' : ''} · ${count} 条建议`
      : summary;
  const ctaLabel = busy ? '分析中…' : hasBody ? '查看 / 重新分析' : '生成 AI 分析';

  return (
    <Pressable
      onPress={onOpen}
      disabled={busy}
      accessibilityRole="button"
      accessibilityLabel={ctaLabel}
      accessibilityState={{ busy: !!busy, disabled: !!busy }}
      style={({ pressed }) => [{ opacity: busy ? 0.85 : pressed ? 0.94 : 1 }]}>
      <FoldCard tone="pine" style={styles.aiCard}>
        <View style={styles.aiHead}>
          <View style={[styles.aiOrb, { backgroundColor: palette.aiOrb }]}>
            <MaterialIcons name="auto-awesome" size={18} color={palette.pineSolid} />
          </View>
          <View style={styles.aiCopy}>
            <Text style={[styles.aiTitle, { color: palette.aiInk }]} maxFontSizeMultiplier={1.35}>
              AI 复盘分析
            </Text>
            <Text
              style={[styles.aiSummary, { color: palette.aiSoft }]}
              numberOfLines={2}
              maxFontSizeMultiplier={1.35}>
              {sub}
            </Text>
          </View>
        </View>
        <View
          style={[
            styles.aiCta,
            {
              backgroundColor: ready || hasBody ? palette.onPine : 'rgba(255,255,255,0.22)',
              opacity: busy ? 0.7 : 1,
            },
          ]}>
          <MaterialIcons
            name="auto-awesome"
            size={15}
            color={ready || hasBody ? palette.pineSolid : palette.aiSoft}
          />
          <Text
            style={[
              styles.aiCtaText,
              { color: ready || hasBody ? palette.pineSolid : palette.aiSoft },
            ]}
            maxFontSizeMultiplier={1.3}>
            {ctaLabel}
          </Text>
        </View>
      </FoldCard>
    </Pressable>
  );
}

