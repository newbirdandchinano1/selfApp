import type { WeeklyReviewMetrics } from '@/lib/repositories/insights/weekly-review';
import {
  getFilledFieldsFromTemplate,
  type ReviewFieldValues,
} from '@/hooks/bridges/repositories/insights/review-journal-body';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import { useAppTheme } from '@/hooks/use-app-theme';
import { Radius, Shadows } from '@/constants/design-tokens';
import { MaterialIcons } from '@expo/vector-icons';
import React, { type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { formatMetricInt, formatMetricMoney } from '@/components/review/review-utils';

import { DailyReviewContentCard } from './content-card';
import { ReviewWeekStrip } from './week-strip';
import { styles } from './styles';

export function WeeklyDailyReviewsReferenceCard({
  open,
  onToggle,
  entries,
  dailyTemplate,
  todayYmd,
  yesterdayYmd,
  filledCount,
  editableCount,
  isSkipped,
  digestPreview,
  hasDigest,
  isDark,
  surface,
  text,
  outline,
  outlineVariant,
  primary,
  secondary,
  onDayPress,
  onListPress,
  onCopyDigest,
  onInsertDigest,
  showEntryCards = true,
}: {
  open: boolean;
  onToggle: () => void;
  entries: { ymd: string; label: string; fields: ReviewFieldValues }[];
  dailyTemplate: ReviewDimensionTemplate[];
  todayYmd: string;
  yesterdayYmd: string;
  filledCount: number;
  editableCount: number;
  isSkipped: (ymd: string) => boolean;
  digestPreview: string;
  hasDigest: boolean;
  isDark: boolean;
  surface: string;
  text: string;
  outline: string;
  outlineVariant: string;
  primary: string;
  secondary: string;
  onDayPress: (ymd: string) => void;
  onListPress: () => void;
  onCopyDigest: () => void;
  onInsertDigest: () => void;
  /** false 时仅展示周期条与摘要，不渲染逐日大卡（周复盘页用） */
  showEntryCards?: boolean;
}) {
  const { colors } = useAppTheme();
  const cardBg = isDark ? colors.surface : surface;
  const preview =
    filledCount === 0
      ? '点开展开 · 本周期尚无已填写的日复盘'
      : `${filledCount}/${editableCount || entries.length} 天已填写 · 点开展开逐日查看`;

  return (
    <View
      style={[
        styles.metricsCard,
        Shadows.card,
        {
          backgroundColor: cardBg,
          borderColor: outlineVariant,
          shadowColor: isDark ? '#000' : secondary,
        },
      ]}>
      <View style={[styles.metricsCardAccent, { backgroundColor: secondary }]} />
      <View style={styles.metricsCardInner}>
        <Pressable
          onPress={onToggle}
          style={({ pressed }) => [styles.metricsCardHead, { opacity: pressed ? 0.88 : 1 }]}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={open ? '收起本周期日复盘' : '展开本周期日复盘'}>
          <View
            style={{
              width: 40,
              height: 40,
              borderRadius: Radius.md,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: isDark ? `${secondary}28` : `${secondary}14`,
            }}>
            <MaterialIcons name="menu-book" size={22} color={secondary} />
          </View>
          <View style={styles.metricsCardHeadText}>
            <Text style={[styles.metricsCardTitle, { color: text }]}>本周期日复盘</Text>
            <Text style={[styles.metricsCardSubtitle, { color: outline }]} numberOfLines={open ? 2 : 1}>
              {open ? '对照下方每日记录撰写周复盘；可一键复制或插入摘要。' : preview}
            </Text>
          </View>
          <View style={[styles.metricsChevronWrap, { backgroundColor: colors.primaryMuted }]}>
            <MaterialIcons name={open ? 'expand-less' : 'expand-more'} size={26} color={secondary} />
          </View>
        </Pressable>

        {open ? (
          <View style={[styles.metricsExpanded, { borderTopColor: outlineVariant }]}>
            <ReviewWeekStrip
              entries={entries}
              todayYmd={todayYmd}
              yesterdayYmd={yesterdayYmd}
              filledCount={filledCount}
              editableCount={editableCount}
              isDark={isDark}
              isSkipped={isSkipped}
              colors={{
                primary,
                success: secondary,
                text,
                textMuted: outline,
                outline: outlineVariant,
                surface,
              }}
              onDayPress={onDayPress}
              onListPress={onListPress}
            />

            {showEntryCards
              ? entries.map(entry => {
                  const skipped = isSkipped(entry.ymd);
                  if (skipped) return null;
                  const hasContent = Object.values(entry.fields).some(v => (v ?? '').trim().length > 0);
                  const isToday = entry.ymd === todayYmd;
                  const isYesterday = entry.ymd === yesterdayYmd;
                  return (
                    <DailyReviewContentCard
                      key={entry.ymd}
                      dateLabel={entry.label}
                      tagLabel={isToday ? '今天' : isYesterday ? '昨天' : undefined}
                      fields={entry.fields}
                      template={dailyTemplate}
                      hasContent={hasContent}
                      emptyHint="这一天还没有写下复盘，点这里补记"
                      accentColor={isToday ? secondary : isYesterday ? primary : outline}
                      isDark={isDark}
                      surface={surface}
                      textColor={text}
                      mutedColor={outline}
                      borderColor={outlineVariant}
                      onPress={() => onDayPress(entry.ymd)}
                    />
                  );
                })
              : (
                <Pressable onPress={onListPress} style={({ pressed }) => [{ opacity: pressed ? 0.88 : 1 }]}>
                  <Text style={[styles.dailyStripHint, { color: primary }]}>
                    点周期条上的日期可补记/查看；查看全部日复盘 →
                  </Text>
                </Pressable>
              )}

            {hasDigest ? (
              <View style={[styles.dailyDigestBox, { backgroundColor: isDark ? colors.input : colors.primaryMuted, borderColor: outlineVariant }]}>
                <Text style={[styles.dailyDigestTitle, { color: text }]}>本周期摘要预览</Text>
                <Text style={[styles.dailyDigestBody, { color: outline }]} numberOfLines={6}>
                  {digestPreview}
                </Text>
                <View style={styles.dailyDigestActions}>
                  <Pressable
                    onPress={onCopyDigest}
                    style={({ pressed }) => [
                      styles.dailyDigestBtn,
                      { borderColor: outlineVariant, opacity: pressed ? 0.88 : 1 },
                    ]}>
                    <MaterialIcons name="content-copy" size={16} color={primary} />
                    <Text style={[styles.dailyDigestBtnText, { color: primary }]}>复制摘要</Text>
                  </Pressable>
                  <Pressable
                    onPress={onInsertDigest}
                    style={({ pressed }) => [
                      styles.dailyDigestBtn,
                      { borderColor: outlineVariant, backgroundColor: isDark ? `${secondary}22` : `${secondary}12`, opacity: pressed ? 0.88 : 1 },
                    ]}>
                    <MaterialIcons name="playlist-add" size={16} color={secondary} />
                    <Text style={[styles.dailyDigestBtnText, { color: secondary }]}>插入首个空白栏</Text>
                  </Pressable>
                </View>
              </View>
            ) : (
              <View style={[styles.metricsEmpty, { borderColor: outlineVariant }]}>
                <MaterialIcons name="edit-note" size={32} color={outline} />
                <Text style={[styles.metricsEmptyText, { color: outline }]}>
                  本周期还没有已填写的日复盘，可点上方日期补记后再回来写周复盘
                </Text>
              </View>
            )}
          </View>
        ) : null}
      </View>
    </View>
  );
}

