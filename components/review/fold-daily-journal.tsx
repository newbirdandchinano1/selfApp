import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { FoldCard, FoldSectionHeader, FoldTag, foldFonts, useFoldTheme } from '@/components/review/fold-ui';
import {
  dailyEntryHasContent,
  formatClockFromDatetime,
  isDailyReviewEditableYmd,
  isDailySkipped,
  splitEntryLabel,
  type DailyEntry,
} from '@/hooks/review/review-utils';
import { Typography } from '@/constants/design-tokens';
import { reviewContentToPlainDisplay } from '@/lib/review/review-journal-format';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type RefreshControlProps,
} from 'react-native';

const WEEKDAY_SHORT = ['日', '一', '二', '三', '四', '五', '六'] as const;

function cleanLine(raw: string): string {
  return raw
    .replace(/^[\s#>*-]+/, '')
    .replace(/^\[[^\]]{1,8}\]\s*/, '')
    .replace(/^【[^】]{1,12}】\s*/, '')
    .trim();
}

function summarize(
  fields: Record<string, string>,
  template: ReviewDimensionTemplate[],
): { title: string; preview: string; filledDims: number } {
  const lines: string[] = [];
  let filledDims = 0;
  for (const dim of template) {
    let dimFilled = false;
    for (const col of dim.columns) {
      const plain = reviewContentToPlainDisplay(fields[col.id] ?? '');
      for (const line of plain.split('\n')) {
        const clean = cleanLine(line);
        if (!clean) continue;
        dimFilled = true;
        lines.push(clean);
      }
    }
    if (dimFilled) filledDims += 1;
  }
  const title = (lines[0] ?? '').slice(0, 16);
  const preview = lines.slice(1).join(' · ');
  return { title, preview, filledDims };
}

type DayChipState = 'filled' | 'missing' | 'week';

/** 本周日期条：Hub 一级页与日刊列表共用。 */
export function FoldDailyDayStrip({
  entries,
  todayYmd,
  selectedYmd,
  reviewCycleEndYmd,
  configuredDow,
  onSelectDay,
  animate,
}: {
  entries: DailyEntry[];
  todayYmd: string;
  selectedYmd: string;
  reviewCycleEndYmd: string;
  configuredDow: number | null;
  onSelectDay: (ymd: string) => void;
  animate: boolean;
}) {
  const { palette } = useFoldTheme();
  return (
    <View style={styles.strip}>
      {entries.map((entry, index) => {
        const isToday = entry.ymd === todayYmd;
        const isSelected = entry.ymd === selectedYmd;
        const skipped = isDailySkipped(entry.ymd, reviewCycleEndYmd, configuredDow);
        const filled = !skipped && dailyEntryHasContent(entry.fields);
        const state: DayChipState = skipped ? 'week' : filled ? 'filled' : 'missing';
        const date = Number(entry.ymd.slice(8, 10));
        const dow = new Date(Number(entry.ymd.slice(0, 4)), Number(entry.ymd.slice(5, 7)) - 1, date).getDay();
        const weekend = dow === 0 || dow === 6;
        const dotColor =
          state === 'week' ? palette.amber : state === 'filled' ? palette.sage : palette.lineStrong;
        const statusLabel = state === 'week' ? '周复盘日' : filled ? '已填' : '待填';

        return (
          <FoldRiseIn key={entry.ymd} animate={animate} index={index} staggerMs={55} duration={420} style={styles.dayCapWrap}>
            <Pressable
              onPress={() => onSelectDay(entry.ymd)}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected }}
              accessibilityLabel={`${entry.label}${isToday ? '，今天' : ''}，${statusLabel}${isSelected ? '，当前查看' : ''}`}
              style={({ pressed }) => [
                styles.dayCap,
                isSelected && { backgroundColor: palette.pineSolid, borderColor: palette.pineSolid },
                !isSelected && isToday && { borderColor: palette.pine + '66' },
                pressed && { opacity: 0.85 },
              ]}>
              <Text
                style={[
                  styles.dayCapDow,
                  { color: isSelected ? palette.onPine : weekend ? palette.clay : palette.muted },
                ]}
                maxFontSizeMultiplier={1.35}>
                {WEEKDAY_SHORT[dow]}
              </Text>
              <Text
                style={[styles.dayCapNum, { color: isSelected ? palette.onPine : palette.inkSoft }]}
                maxFontSizeMultiplier={1.35}>
                {String(date).padStart(2, '0')}
              </Text>
              <View style={[styles.dayCapDot, { backgroundColor: isSelected ? palette.onPine : dotColor }]} />
            </Pressable>
          </FoldRiseIn>
        );
      })}
    </View>
  );
}

function StatusHint({
  skipped,
  filled,
  canEdit,
  isToday,
  faintColor,
}: {
  skipped: boolean;
  filled: boolean;
  canEdit: boolean;
  isToday: boolean;
  faintColor: string;
}) {
  if (skipped) return <FoldTag tone="gray">周复盘日</FoldTag>;
  if (filled) return <FoldTag tone="green">已记录</FoldTag>;
  if (isToday || canEdit) return <FoldTag tone="amber">待补</FoldTag>;
  return (
    <Text style={[styles.lockHint, { color: faintColor }]} maxFontSizeMultiplier={1.2}>
      未到
    </Text>
  );
}

export function FoldDailyJournal({
  entries,
  template,
  todayYmd,
  yesterdayYmd,
  filledCount,
  totalCount,
  streak,
  configuredDow,
  reviewCycleEndYmd,
  lastSyncLabel,
  weekNumber,
  onOpenDay,
  onOpenTemplate,
  refreshControl,
}: {
  entries: DailyEntry[];
  template: ReviewDimensionTemplate[];
  todayYmd: string;
  yesterdayYmd: string;
  filledCount: number;
  totalCount: number;
  streak: number;
  configuredDow: number | null;
  reviewCycleEndYmd: string;
  lastSyncLabel: string | null;
  weekNumber: number;
  onOpenDay: (ymd: string) => void;
  onOpenTemplate?: () => void;
  refreshControl?: React.ReactElement<RefreshControlProps>;
}) {
  const { palette } = useFoldTheme();
  const { animate } = useFoldMotionGate();
  const [selectedYmd, setSelectedYmd] = useState(todayYmd);

  useEffect(() => {
    setSelectedYmd(todayYmd);
  }, [todayYmd]);

  useEffect(() => {
    if (entries.length === 0) return;
    if (entries.some(e => e.ymd === selectedYmd)) return;
    const fallback = entries.find(e => e.ymd === todayYmd)?.ymd ?? entries[0]?.ymd;
    if (fallback) setSelectedYmd(fallback);
  }, [entries, selectedYmd, todayYmd]);

  const selectedEntry = useMemo(
    () => entries.find(e => e.ymd === selectedYmd) ?? null,
    [entries, selectedYmd],
  );

  const summary = useMemo(
    () => (selectedEntry ? summarize(selectedEntry.fields, template) : null),
    [selectedEntry, template],
  );

  const skipped = selectedEntry
    ? isDailySkipped(selectedEntry.ymd, reviewCycleEndYmd, configuredDow)
    : false;
  const filled = !!selectedEntry && !skipped && dailyEntryHasContent(selectedEntry.fields);
  const canEdit =
    !!selectedEntry && !skipped && isDailyReviewEditableYmd(selectedEntry.ymd, todayYmd);
  const isToday = selectedEntry?.ymd === todayYmd;
  const isYesterday = selectedEntry?.ymd === yesterdayYmd;
  const { date, weekday } = selectedEntry
    ? splitEntryLabel(selectedEntry.label, selectedEntry.ymd)
    : { date: '', weekday: '' };
  const clock = selectedEntry ? formatClockFromDatetime(selectedEntry.updatedAt) : '';
  const sectionTitle = isToday ? '今日日刊' : isYesterday ? '昨日日刊' : '日刊';

  return (
    <ScrollView
      refreshControl={refreshControl}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={styles.scroll}>
      <FoldDailyDayStrip
        entries={entries}
        todayYmd={todayYmd}
        selectedYmd={selectedYmd}
        reviewCycleEndYmd={reviewCycleEndYmd}
        configuredDow={configuredDow}
        onSelectDay={setSelectedYmd}
        animate={animate}
      />

      <FoldRiseIn animate={animate} index={0} delayMs={120} staggerMs={0} duration={360}>
        <View style={styles.syncLine}>
          <View style={styles.syncLeft}>
            <MaterialIcons name="sync" size={11} color={palette.faint} />
            <Text style={[styles.syncText, { color: palette.faint }]} maxFontSizeMultiplier={1.35}>
              {lastSyncLabel ? `最近同步 ${lastSyncLabel}` : '本地优先'}
            </Text>
          </View>
          <Text style={[styles.syncText, { color: palette.faint }]} maxFontSizeMultiplier={1.35}>
            点顶部日期切换
          </Text>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={1} delayMs={140} staggerMs={0} duration={360}>
        <View style={styles.sectionHead}>
          <FoldSectionHeader
            title={sectionTitle}
            hint={`本周已填 ${filledCount} / ${totalCount}${streak > 0 ? ` · 连续 ${streak} 天` : ''}`}
          />
          {onOpenTemplate ? (
            <Pressable
              onPress={onOpenTemplate}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="编辑复盘模板"
              style={({ pressed }) => [styles.templateLink, { opacity: pressed ? 0.7 : 1 }]}>
              <MaterialIcons name="grid-view" size={14} color={palette.pine} />
              <Text style={[styles.templateLinkText, { color: palette.pine }]} maxFontSizeMultiplier={1.25}>
                模板
              </Text>
            </Pressable>
          ) : null}
        </View>
      </FoldRiseIn>

      {selectedEntry ? (
        <FoldRiseIn key={selectedEntry.ymd} animate={animate} index={0} delayMs={160} staggerMs={0} duration={420}>
          <View
            style={[
              styles.focusCard,
              {
                backgroundColor: isToday ? palette.amberSoft : palette.card,
                borderColor: isToday ? palette.amber + '99' : palette.line,
              },
            ]}>
            <View style={styles.focusHead}>
              <View style={styles.focusDate}>
                <Text
                  style={[styles.focusDateText, { color: isToday ? palette.amberInk : palette.inkSoft }]}
                  maxFontSizeMultiplier={1.35}>
                  {date}
                </Text>
                <Text
                  style={[styles.focusWeekday, { color: isToday ? palette.amberInk : palette.muted }]}
                  maxFontSizeMultiplier={1.3}>
                  {isToday ? '今天' : isYesterday ? '昨天' : weekday}
                </Text>
              </View>
              <View style={styles.focusStatus}>
                <StatusHint
                  skipped={skipped}
                  filled={filled}
                  canEdit={canEdit}
                  isToday={isToday}
                  faintColor={palette.faint}
                />
              </View>
            </View>

            {skipped ? (
              <Pressable
                onPress={() => onOpenDay(selectedEntry.ymd)}
                style={({ pressed }) => [styles.focusBody, { opacity: pressed ? 0.85 : 1 }]}>
                <Text style={[styles.focusHint, { color: palette.muted }]} maxFontSizeMultiplier={1.3}>
                  本周已写 {filledCount} 天 · 点此进入周复盘
                </Text>
              </Pressable>
            ) : filled ? (
              <Pressable
                onPress={() => onOpenDay(selectedEntry.ymd)}
                style={({ pressed }) => [styles.focusBody, { opacity: pressed ? 0.85 : 1 }]}>
                <Text style={[styles.focusTitle, { color: palette.ink }]} numberOfLines={1} maxFontSizeMultiplier={1.35}>
                  {summary?.title || (isToday ? '今日已落笔' : '已写下内容')}
                </Text>
                {summary?.preview ? (
                  <Text style={[styles.focusPreview, { color: palette.muted }]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
                    {summary.preview}
                  </Text>
                ) : null}
                <Text style={[styles.focusMeta, { color: palette.faint }]} maxFontSizeMultiplier={1.25}>
                  {summary?.filledDims ?? 0} 维{clock ? ` · ${clock}` : ''} · 点击继续编辑
                </Text>
              </Pressable>
            ) : (
              <View style={styles.focusBody}>
                <Pressable
                  onPress={() => onOpenDay(selectedEntry.ymd)}
                  accessibilityRole="button"
                  accessibilityLabel="记录做成的一件小事"
                  style={({ pressed }) => [
                    styles.promptRow,
                    { borderColor: palette.line, backgroundColor: palette.card, opacity: pressed ? 0.88 : 1 },
                  ]}>
                  <MaterialIcons name="check-circle-outline" size={16} color={palette.sage} />
                  <Text style={[styles.promptText, { color: palette.inkSoft }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
                    {isToday ? '今天做成的一件小事' : '做成的一件小事'}
                  </Text>
                  <MaterialIcons name="edit" size={14} color={palette.faint} />
                </Pressable>
                <Pressable
                  onPress={() => onOpenDay(selectedEntry.ymd)}
                  accessibilityRole="button"
                  accessibilityLabel="记录一个想微调的地方"
                  style={({ pressed }) => [
                    styles.promptRow,
                    { borderColor: palette.line, backgroundColor: palette.card, opacity: pressed ? 0.88 : 1 },
                  ]}>
                  <MaterialIcons name="tune" size={16} color={palette.amber} />
                  <Text style={[styles.promptText, { color: palette.inkSoft }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
                    一个想微调的地方
                  </Text>
                  <MaterialIcons name="edit" size={14} color={palette.faint} />
                </Pressable>
              </View>
            )}
          </View>
        </FoldRiseIn>
      ) : null}

      <FoldRiseIn animate={animate} index={0} delayMs={220} staggerMs={0} duration={400}>
        <Pressable
          onPress={() => {
            setSelectedYmd(todayYmd);
            onOpenDay(todayYmd);
          }}
          accessibilityRole="button"
          accessibilityLabel="今日折角，把今天折起来留给明天"
          style={({ pressed }) => [{ opacity: pressed ? 0.88 : 1 }]}>
          <FoldCard tone="quote" style={styles.quote}>
            <View style={styles.quoteBody}>
              <Text style={[styles.quoteKicker, { color: palette.amberInk }]} maxFontSizeMultiplier={1.35}>
                TODAY'S FOLD · 今日折角
              </Text>
              <Text style={[styles.quoteText, { color: palette.inkSoft }]} maxFontSizeMultiplier={1.35}>
                把今天折起来，留给明天一页空白。
              </Text>
            </View>
            <View style={styles.quoteAction}>
              <Text style={[styles.quoteWeek, { color: palette.faint }]} maxFontSizeMultiplier={1.35}>
                W{weekNumber}
              </Text>
              <MaterialIcons name="keyboard-arrow-right" size={16} color={palette.amberInk} />
            </View>
          </FoldCard>
        </Pressable>
      </FoldRiseIn>

      <View style={styles.pullHint}>
        <MaterialIcons name="keyboard-arrow-down" size={12} color={palette.faint} />
        <Text style={[styles.pullHintText, { color: palette.faint }]} maxFontSizeMultiplier={1.35}>
          下拉刷新 · 点顶部日期切换
        </Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 120,
  },
  strip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 4,
  },
  dayCapWrap: {
    flex: 1,
  },
  dayCap: {
    alignItems: 'center',
    paddingVertical: 8,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'transparent',
    gap: 3,
  },
  dayCapDow: {
    fontSize: 11,
    fontWeight: '600',
  },
  dayCapNum: {
    fontSize: 16,
    fontWeight: '700',
    fontFamily: foldFonts.mono,
    letterSpacing: -0.3,
  },
  dayCapDot: {
    width: 4,
    height: 4,
    borderRadius: 2,
  },
  syncLine: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 10,
    marginBottom: 12,
  },
  syncLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  syncText: {
    fontSize: 10,
    letterSpacing: 0.2,
  },
  sectionHead: {
    marginBottom: 8,
    paddingHorizontal: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  templateLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    paddingVertical: 4,
    paddingHorizontal: 6,
  },
  templateLinkText: {
    fontSize: 11,
    fontWeight: '700',
  },
  focusCard: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 12,
    gap: 10,
  },
  focusHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  focusDate: {
    width: 44,
    alignItems: 'center',
  },
  focusDateText: {
    fontSize: 15,
    fontWeight: '700',
    fontFamily: foldFonts.mono,
    letterSpacing: -0.3,
  },
  focusWeekday: {
    fontSize: 10,
    marginTop: 2,
  },
  focusStatus: {
    flex: 1,
    alignItems: 'flex-end',
  },
  lockHint: {
    fontSize: 10,
  },
  focusBody: {
    gap: 8,
  },
  focusTitle: {
    ...Typography.bodyStrong,
    fontSize: 14,
  },
  focusPreview: {
    fontSize: 12,
    lineHeight: 17,
  },
  focusHint: {
    fontSize: 12,
    lineHeight: 17,
  },
  focusMeta: {
    fontSize: 10,
    marginTop: 2,
  },
  promptRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 11,
    minHeight: 44,
  },
  promptText: {
    flex: 1,
    fontSize: 13,
    fontWeight: '600',
    minWidth: 0,
  },
  quote: {
    marginTop: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  quoteBody: {
    flex: 1,
    gap: 3,
  },
  quoteKicker: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  quoteText: {
    fontSize: 14,
    lineHeight: 20,
  },
  quoteAction: {
    alignItems: 'flex-end',
    gap: 2,
  },
  quoteWeek: {
    fontSize: 10,
    letterSpacing: 1,
  },
  pullHint: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    marginTop: 14,
  },
  pullHintText: {
    fontSize: 10,
    letterSpacing: 0.4,
  },
});
