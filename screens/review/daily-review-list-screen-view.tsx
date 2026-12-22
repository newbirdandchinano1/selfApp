/** 日复盘列表页纯展示（1.F.2a）。数据与回调来自 useDailyReviewListScreen。 */
import {
  dailyEntryHasContent,
  isDailyReviewEditableYmd,
  isDailySkipped,
  type DailyEntry,
} from '@/hooks/review/review-utils';
import { ReviewListSkeleton } from '@/components/skeletons/review';
import { ScreenHeader } from '@/components/ui';
import { Spacing, Typography, Shadows } from '@/constants/design-tokens';
import { useAppTheme } from '@/hooks/use-app-theme';
import type { DailyReviewListScreenModel } from '@/hooks/review/use-daily-review-list-screen';
import { previewTextFromFields } from '@/hooks/bridges/repositories/insights/review-journal-body';
import { styles } from '@/screens/review/daily-review-list-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

export type DailyReviewListScreenViewProps = DailyReviewListScreenModel;

export function DailyReviewListScreenView({
  loading,
  dailyEntries,
  dailyTemplate,
  dailyPeriodLabel,
  reviewCycleEndYmd,
  configuredDow,
  todayYmd,
  yesterdayYmd,
  openClock,
  openTick,
  refreshControl,
  openDay,
  goBack,
}: DailyReviewListScreenViewProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useAppTheme();
  const allDailyCols = useMemo(() => dailyTemplate.flatMap(d => d.columns), [dailyTemplate]);
  void openTick;

  const renderChip = (entry: DailyEntry) => {
    const skipped = isDailySkipped(entry.ymd, reviewCycleEndYmd, configuredDow);
    const filled = !skipped && dailyEntryHasContent(entry.fields);
    const isToday = entry.ymd === todayYmd;
    const isYesterday = entry.ymd === yesterdayYmd;
    const shortDow = (entry.label.split(' ')[1] ?? '').replace('星期', '周');
    const dayNum = String(Number(entry.ymd.slice(8, 10)));
    const statusLabel = skipped ? '周复盘日' : filled ? '已填' : '待填';
    const dayHint = isToday ? '今天' : isYesterday ? '昨天' : '';
    return (
      <Pressable
        key={`chip-${entry.ymd}`}
        onPress={() => openDay(entry.ymd)}
        accessibilityRole="button"
        accessibilityLabel={`${entry.label}${dayHint ? `，${dayHint}` : ''}，${statusLabel}`}
        style={({ pressed }) => [
          styles.dayChip,
          {
            borderColor: isToday ? colors.success : colors.outline,
            backgroundColor: isToday ? colors.primaryMuted : colors.surface,
            opacity: pressed ? 0.88 : 1,
          },
        ]}>
        <Text style={[styles.dayChipDow, { color: colors.textMuted }]} maxFontSizeMultiplier={1.35}>
          {shortDow}
        </Text>
        <Text style={[styles.dayChipNum, { color: colors.text }]} maxFontSizeMultiplier={1.35}>
          {dayNum}
        </Text>
        {skipped ? (
          <MaterialIcons name="event-available" size={14} color={colors.primary} />
        ) : (
          <View
            style={[
              styles.dayChipDot,
              {
                backgroundColor: filled ? colors.success : colors.outlineStrong,
              },
            ]}
          />
        )}
        {isToday ? (
          <Text style={[styles.dayChipTag, { color: colors.success }]} maxFontSizeMultiplier={1.35}>
            今
          </Text>
        ) : isYesterday ? (
          <Text style={[styles.dayChipTag, { color: colors.primary }]} maxFontSizeMultiplier={1.35}>
            昨
          </Text>
        ) : null}
      </Pressable>
    );
  };

  const renderRow = (entry: DailyEntry) => {
    const skipped = isDailySkipped(entry.ymd, reviewCycleEndYmd, configuredDow);
    const canEdit = !skipped && isDailyReviewEditableYmd(entry.ymd, todayYmd, { openClock });
    const lockedBeforeOpen = !canEdit && entry.ymd === todayYmd;
    const filled = !skipped && dailyEntryHasContent(entry.fields);
    const previewRaw = previewTextFromFields(entry.fields, allDailyCols);
    const previewShort = previewRaw.length > 56 ? `${previewRaw.slice(0, 56)}…` : previewRaw || '（未填写）';

    return (
      <Pressable
        key={entry.ymd}
        onPress={() => openDay(entry.ymd)}
        accessibilityRole="button"
        accessibilityLabel={`${entry.label}，${
          skipped
            ? '周复盘日'
            : lockedBeforeOpen
              ? '尚未到开放时间'
              : !canEdit
                ? '未来'
                : filled
                  ? '已填'
                  : '待填'
        }`}
        style={({ pressed }) => [
          styles.row,
          Shadows.card,
          {
            backgroundColor: colors.surface,
            borderColor: entry.ymd === todayYmd ? colors.success : colors.outline,
            opacity: pressed ? 0.9 : 1,
          },
        ]}>
        <View style={{ flex: 1, minWidth: 0, gap: 6 }}>
          <View style={styles.rowHead}>
            <Text style={[Typography.title, { color: colors.text }]} maxFontSizeMultiplier={1.35}>
              {entry.label}
            </Text>
            {entry.ymd === todayYmd ? (
              <View style={[styles.tag, { backgroundColor: colors.primaryMuted }]}>
                <Text style={[Typography.label, { color: colors.success }]} maxFontSizeMultiplier={1.35}>
                  今天
                </Text>
              </View>
            ) : entry.ymd === yesterdayYmd ? (
              <View style={[styles.tag, { backgroundColor: colors.primaryMuted }]}>
                <Text style={[Typography.label, { color: colors.primary }]} maxFontSizeMultiplier={1.35}>
                  昨天
                </Text>
              </View>
            ) : null}
            {skipped ? (
              <Text style={[Typography.caption, { color: colors.primary }]} maxFontSizeMultiplier={1.35}>
                周复盘日
              </Text>
            ) : lockedBeforeOpen ? (
              <Text style={[Typography.caption, { color: colors.textMuted }]} maxFontSizeMultiplier={1.35}>
                未开放
              </Text>
            ) : !canEdit ? (
              <Text style={[Typography.caption, { color: colors.textMuted }]} maxFontSizeMultiplier={1.35}>
                未来
              </Text>
            ) : filled ? (
              <Text style={[Typography.caption, { color: colors.success }]} maxFontSizeMultiplier={1.35}>
                已填
              </Text>
            ) : (
              <Text style={[Typography.caption, { color: colors.textMuted }]} maxFontSizeMultiplier={1.35}>
                待填
              </Text>
            )}
          </View>
          <Text style={[Typography.body, { color: colors.textMuted }]} numberOfLines={2} maxFontSizeMultiplier={1.35}>
            {skipped ? '请填写每周复盘' : previewShort}
          </Text>
        </View>
        <MaterialIcons name="chevron-right" size={22} color={colors.textMuted} />
      </Pressable>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['left', 'right']}>
      <ScreenHeader title="每日复盘" subtitle={dailyPeriodLabel || undefined} onBack={goBack} />

      {loading ? (
        <ReviewListSkeleton />
      ) : (
        <ScrollView
          refreshControl={refreshControl}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: Spacing['6xl'] + Math.max(insets.bottom, Spacing.xl) },
          ]}>
          <Text style={[Typography.body, { color: colors.textMuted, lineHeight: 21 }]}>
            本周期 7 天列表。点某一天查看当日复盘，进入维度详情后可编辑；周复盘日无需日复盘。
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.dayStrip}
            style={styles.dayStripScroll}>
            {dailyEntries.map(renderChip)}
          </ScrollView>

          <View style={styles.list}>{dailyEntries.map(renderRow)}</View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}