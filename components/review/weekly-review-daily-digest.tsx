/** 周复盘表单：周指标参考、日复盘参考与留言卡（1.F.2b 日复盘摘要块）。 */
import { FoldCard, useFoldTheme } from '@/components/review/fold-ui';
import { MaterialIcons } from '@expo/vector-icons';
import type { ReviewColumnTemplate } from '@/lib/repositories/insights/review-template.types';
import {
  previewTextFromFields,
  type ReviewFieldValues,
} from '@/hooks/bridges/repositories/insights/review-journal-body';
import type { WeeklyReviewMetrics } from '@/lib/repositories/insights/weekly-review';
import { monthDayLabel } from '@/hooks/review/weekly-review-form-helpers';
import { styles } from '@/screens/review/weekly-review-form.styles';
import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

type DailyEntryRef = { ymd: string; fields: ReviewFieldValues };

export type WeeklyReviewDailyDigestProps = {
  metrics: WeeklyReviewMetrics | null;
  weekRangeLabel: string;
  metricsOpen: boolean;
  onToggleMetrics: () => void;
  dailyFilledCount: number;
  editableDayTotal: number;
  dayDots: { ymd: string; label: string; skipped: boolean; filled: boolean; today: boolean }[];
  goDailyReview: (ymd: string) => void;
  referenceEntries: DailyEntryRef[];
  filledDailyEntries: DailyEntryRef[];
  dailyReviewsOpen: boolean;
  onToggleDailyRefs: () => void;
  allDailyColumns: ReviewColumnTemplate[];
  onOpenDailyList: () => void;
  quoteColumnId: string | null;
  quoteValue: string;
  onChangeQuote: (text: string) => void;
  canEdit: boolean;
};

function MetricTile({ value, label, fold }: { value: string; label: string; fold: ReturnType<typeof useFoldTheme>['fold'] }) {
  return (
    <View style={[styles.metricTile, { backgroundColor: fold.paper2 }]}>
      <Text style={[styles.metricValue, { color: fold.pine }]} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.2}>
        {value}
      </Text>
      <Text style={[styles.metricLabel, { color: fold.muted }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </View>
  );
}

export function WeeklyReviewDailyDigest({
  metrics,
  weekRangeLabel,
  metricsOpen,
  onToggleMetrics,
  dailyFilledCount,
  editableDayTotal,
  dayDots,
  goDailyReview,
  referenceEntries,
  filledDailyEntries,
  dailyReviewsOpen,
  onToggleDailyRefs,
  allDailyColumns,
  onOpenDailyList,
  quoteColumnId,
  quoteValue,
  onChangeQuote,
  canEdit,
}: WeeklyReviewDailyDigestProps) {
  const { fold } = useFoldTheme();

  return (
    <>
      <FoldCard style={styles.metricsCard}>
        <View style={styles.cardTopRow}>
          <Text style={[styles.cardTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
            周指标参考
          </Text>
          <Text style={[styles.cardHint, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            自动汇总 · 不可编辑
          </Text>
        </View>
        <View style={styles.metricRow}>
          <MetricTile value={metrics ? String(Math.round(metrics.tasksCompleted)) : '—'} label="完成任务" fold={fold} />
          <MetricTile value={metrics ? String(Math.round(metrics.habitCheckInTotal)) : '—'} label="习惯打卡" fold={fold} />
          <MetricTile value={metrics ? `¥${Math.round(metrics.savingsWeekTotal).toLocaleString('zh-CN')}` : '—'} label="本周存下" fold={fold} />
          <MetricTile value={metrics ? `¥${Math.round(metrics.financeExpense).toLocaleString('zh-CN')}` : '—'} label="记账支出" fold={fold} />
        </View>
        {metricsOpen ? (
          <>
            <View style={styles.metricRow}>
              <MetricTile value={metrics ? String(Math.round(metrics.tasksCreated)) : '—'} label="新建任务" fold={fold} />
              <MetricTile value={metrics ? `¥${Math.round(metrics.financeIncome).toLocaleString('zh-CN')}` : '—'} label="记账收入" fold={fold} />
            </View>
            <Text style={[styles.metricsNote, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
              统计区间：{metrics?.rangeDisplay || weekRangeLabel || '本周'}。数据来自任务、习惯与财务模块。
            </Text>
          </>
        ) : null}

        <View style={[styles.divider, { backgroundColor: fold.line }]} />
        <View style={styles.dailyRefHead}>
          <Text style={[styles.dailyRefLabel, { color: fold.ink2 }]} maxFontSizeMultiplier={1.25}>
            日复盘参考 · {dailyFilledCount} / {editableDayTotal} 天
          </Text>
          <Pressable onPress={onToggleMetrics} hitSlop={8} accessibilityRole="button">
            <Text style={[styles.linkTiny, { color: fold.muted }]}>{metricsOpen ? '收起 ⌃' : '展开 ⌄'}</Text>
          </Pressable>
        </View>
        <View style={styles.dayDots}>
          {dayDots.map((day) => (
            <Pressable
              key={day.ymd}
              onPress={() => (day.skipped ? undefined : goDailyReview(day.ymd))}
              disabled={day.skipped}
              accessibilityRole="button"
              accessibilityLabel={`${monthDayLabel(day.ymd)} ${day.label}${day.skipped ? ' 周复盘日' : day.filled ? ' 已复盘' : ' 未复盘'}`}
              style={({ pressed }) => [
                styles.dayDot,
                {
                  backgroundColor: day.today ? fold.pineButton : day.skipped ? fold.paper : day.filled ? fold.sage2 : fold.paper2,
                  borderColor: day.today ? fold.pineButton : fold.line,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}>
              <Text style={[styles.dayDotText, { color: day.today ? fold.onPineButton : day.filled ? '#466556' : fold.muted }]}>{day.label}</Text>
            </Pressable>
          ))}
        </View>
      </FoldCard>

      {quoteColumnId ? (
        <View style={[styles.quoteCard, { backgroundColor: fold.aiBg, borderColor: fold.aiBorder }]}>
          <Text style={[styles.quoteMark, { color: fold.line2 }]}>“</Text>
          <Text style={[styles.quoteTitle, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
            留给本周的一句话
          </Text>
          <TextInput
            value={quoteValue}
            onChangeText={onChangeQuote}
            editable={canEdit}
            multiline
            scrollEnabled={false}
            textAlignVertical="top"
            placeholder="不是每一天都要向前。有些日子，只是把自己接住。"
            placeholderTextColor={fold.muted}
            style={[styles.quoteInput, { color: fold.ink2 }]}
            maxFontSizeMultiplier={1.35}
          />
          <Text style={[styles.quoteFoot, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
            已自动保存 · 可稍后回来继续写
          </Text>
        </View>
      ) : null}

      <FoldCard style={styles.dailyCard}>
        <View style={styles.cardTopRow}>
          <Text style={[styles.cardTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
            日复盘参考
          </Text>
          <Pressable onPress={onOpenDailyList} hitSlop={8} accessibilityRole="button">
            <Text style={[styles.cardHint, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
              {dailyFilledCount} / {editableDayTotal} 天 · 点击跳转
            </Text>
          </Pressable>
        </View>
        {referenceEntries.length === 0 ? (
          <Text style={[styles.emptyText, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
            本周期还没有已填写的日复盘。
          </Text>
        ) : (
          referenceEntries.map((entry, index) => (
            <View key={entry.ymd}>
              {index > 0 ? <View style={[styles.divider, { backgroundColor: fold.line }]} /> : null}
              <Pressable
                onPress={() => goDailyReview(entry.ymd)}
                accessibilityRole="button"
                accessibilityLabel={`打开 ${monthDayLabel(entry.ymd)} 日复盘`}
                style={({ pressed }) => [styles.refRow, { opacity: pressed ? 0.75 : 1 }]}>
                <Text style={[styles.refDate, { color: fold.ink2 }]} maxFontSizeMultiplier={1.25}>
                  {monthDayLabel(entry.ymd)}
                </Text>
                <Text style={[styles.refPreview, { color: fold.muted }]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
                  {previewTextFromFields(entry.fields, allDailyColumns) || '已填写'}
                </Text>
                <Text style={[styles.refOpen, { color: fold.muted }]}>打开 ›</Text>
              </Pressable>
            </View>
          ))
        )}
        {filledDailyEntries.length > 3 ? (
          <Pressable onPress={onToggleDailyRefs} hitSlop={8} style={styles.refMore} accessibilityRole="button">
            <Text style={[styles.linkTiny, { color: fold.pine }]}>{dailyReviewsOpen ? '收起日复盘参考' : `展开全部 ${filledDailyEntries.length} 天`}</Text>
          </Pressable>
        ) : null}
      </FoldCard>
    </>
  );
}
