/**
 * 复盘首页 ·「我的复盘」日/周/月卡体
 * （对齐设计稿 user-card：预览文案 + 周期脚注）。
 */
import { useFoldTheme } from '@/components/review/fold-ui';
import type { ReviewFactsScope } from '@/hooks/bridges/review-day-facts';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

function footLeft(scope: ReviewFactsScope): string {
  if (scope === 'weekly') return '本周汇总 · 主题与变化';
  if (scope === 'monthly') return '本月回顾 · 阶段结论';
  return '把各个维度串联起来';
}

function footRight(scope: ReviewFactsScope, hasContent: boolean): string {
  if (hasContent) return '查看 / 继续 →';
  if (scope === 'weekly') return '开始周复盘 →';
  if (scope === 'monthly') return '开始月复盘 →';
  return '开始复盘 →';
}

export function ReviewMyReviewOverview({
  preview,
  hasContent,
  scope = 'daily',
  showFoot = true,
}: {
  /** 卡面预览（已截断或空态文案） */
  preview: string;
  hasContent: boolean;
  scope?: ReviewFactsScope;
  showFoot?: boolean;
}) {
  const { fold } = useFoldTheme();

  return (
    <View style={styles.root}>
      <View style={[styles.previewBox, { backgroundColor: fold.paper2 }]}>
        <Text
          style={[styles.preview, { color: hasContent ? fold.ink2 : fold.muted }]}
          numberOfLines={2}
          maxFontSizeMultiplier={1.3}>
          {preview}
        </Text>
      </View>
      {showFoot ? (
        <View style={styles.meta}>
          <Text style={[styles.metaLeft, { color: fold.muted }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {footLeft(scope)}
          </Text>
          <Text style={[styles.metaRight, { color: fold.pine }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {footRight(scope, hasContent)}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 0, marginTop: 2 },
  previewBox: {
    borderRadius: 11,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  preview: {
    fontSize: 11,
    lineHeight: 18,
    fontWeight: '500',
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    gap: 8,
  },
  metaLeft: { fontSize: 9, flexShrink: 1 },
  metaRight: { fontSize: 9, fontWeight: '700', flexShrink: 0 },
});
