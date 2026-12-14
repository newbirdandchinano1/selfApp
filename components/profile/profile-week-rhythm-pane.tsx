/**
 * 我的页 · 本周动态节奏（1.E.1）：习惯打卡 / 任务完成 / 日复盘三格 + 节律条。纯展示。
 */
import { AppIcon } from '@/components/ui/app-icon';
import { FoldCountUpText } from '@/hooks/fold-motion';
import { foldFonts } from '@/constants/review-fold-theme';
import type { ProfileWeekRhythm } from '@/lib/profile/profile-hub-stats';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useWeatherAwareFoldTheme as useFoldTheme } from '@/hooks/use-weather-aware-fold-theme';

export type ProfileWeekRhythmPaneProps = {
  weekRange: string;
  week: ProfileWeekRhythm | null;
  animate: boolean;
  onOpenInsights: () => void;
  onPressHabit: () => void;
  onPressTasks: () => void;
  onPressReview: () => void;
  /** 嵌入身份卡时不包分区标题与外层卡片；顶部自带分隔线 */
  embedded?: boolean;
};

export function ProfileWeekRhythmPane({
  weekRange,
  week,
  animate,
  onOpenInsights,
  onPressHabit,
  onPressTasks,
  onPressReview,
  embedded = false,
}: ProfileWeekRhythmPaneProps) {
  const { fold } = useFoldTheme();
  const cardSurface = {
    backgroundColor: fold.card,
    borderColor: fold.line,
  } as const;

  const tasksDelta = week?.tasksDeltaVsLastWeek;
  const tasksDeltaLabel =
    tasksDelta == null
      ? '本周完成 ›'
      : tasksDelta === 0
        ? '与上周持平 ›'
        : tasksDelta > 0
          ? `较上周 +${tasksDelta} ›`
          : `较上周 ${tasksDelta} ›`;

  const rhythmBlock = (
    <>
      <View style={[styles.rowBetween, { marginBottom: 6 }]}>
        <Text style={[styles.cardTitle, { color: fold.ink2 }]}>本周节奏</Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Text style={[styles.cardHint, { color: fold.faint }]}>{weekRange}</Text>
          <Pressable
            onPress={onOpenInsights}
            hitSlop={8}
            style={({ pressed }) => [
              styles.insightChip,
              {
                borderColor: fold.line,
                backgroundColor: fold.paper2,
                opacity: pressed ? 0.88 : 1,
              },
            ]}>
            <AppIcon name="auto-awesome" size={11} color={fold.pine} />
            <Text style={[styles.insightChipText, { color: fold.pine }]}>洞察</Text>
          </Pressable>
        </View>
      </View>
      <View style={styles.rhythmGrid}>
        <Pressable
          onPress={onPressHabit}
          style={[styles.rh, { backgroundColor: fold.paper2 }]}>
          <FoldCountUpText
            value={week?.habitCheckInRatePercent ?? 0}
            animate={animate}
            duration={700}
            delayMs={80}
            textStyle={[styles.rhNum, { color: fold.pine, fontFamily: foldFonts.mono }]}
          />
          <Text style={[styles.rhLabel, { color: fold.muted }]}>习惯打卡率 %</Text>
          <Text style={[styles.rhEm, { color: fold.faint }]}>
            {week?.habitCheckInTotal ?? 0} / {week?.habitExpectedSlots ?? 0} ›
          </Text>
        </Pressable>
        <Pressable
          onPress={onPressTasks}
          style={[styles.rh, { backgroundColor: fold.paper2 }]}>
          <FoldCountUpText
            value={week?.tasksCompleted ?? 0}
            animate={animate}
            duration={700}
            delayMs={120}
            textStyle={[styles.rhNum, { color: fold.pine, fontFamily: foldFonts.mono }]}
          />
          <Text style={[styles.rhLabel, { color: fold.muted }]}>任务完成</Text>
          <Text style={[styles.rhEm, { color: fold.faint }]}>{tasksDeltaLabel}</Text>
        </Pressable>
        <Pressable
          onPress={onPressReview}
          style={[styles.rh, { backgroundColor: fold.paper2 }]}>
          <Text style={[styles.rhNum, { color: fold.pine, fontFamily: foldFonts.mono }]}>
            {week?.dailyReviewDays ?? 0}/{week?.daysElapsedInclusive ?? 1}
          </Text>
          <Text style={[styles.rhLabel, { color: fold.muted }]}>日复盘已写</Text>
          <Text style={[styles.rhEm, { color: fold.faint }]}>
            {week?.weeklyReviewDone ? '含周复盘 ✓ ›' : '写复盘 ›'}
          </Text>
        </Pressable>
      </View>
      <View style={styles.rhStrip}>
        {(week?.dayStrip ?? [false, false, false, false, false, false, false]).map(
          (on, i) => {
            const isToday = week?.todayStripIndex === i;
            return (
              <View
                key={`d${i}`}
                style={[
                  styles.rhDot,
                  {
                    backgroundColor: isToday
                      ? fold.amber
                      : on
                        ? fold.sage
                        : fold.line2,
                  },
                ]}
              />
            );
          },
        )}
      </View>
    </>
  );

  if (embedded) {
    return (
      <View>
        <View style={[styles.divider, { backgroundColor: fold.line }]} />
        {rhythmBlock}
      </View>
    );
  }

  return (
    <>
      <View style={styles.sectionHead}>
        <Text style={[styles.sectionKicker, { color: fold.muted }]}>本周动态</Text>
        <Text style={[styles.sectionHint, { color: fold.faint }]}>习惯 · 任务 · 复盘</Text>
      </View>
      <View style={[styles.card, cardSurface]}>{rhythmBlock}</View>
    </>
  );
}

const styles = StyleSheet.create({
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 4,
    paddingTop: 10,
    marginBottom: -2,
  },
  sectionKicker: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.1,
    textTransform: 'uppercase',
  },
  sectionHint: {
    fontSize: 10,
    fontWeight: '500',
  },
  card: {
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 11,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: { fontSize: 12, fontWeight: '700' },
  cardHint: { fontSize: 10 },
  insightChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    height: 22,
    paddingHorizontal: 8,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  insightChipText: { fontSize: 10, fontWeight: '800' },
  rhythmGrid: {
    flexDirection: 'row',
    gap: 6,
  },
  rh: {
    flex: 1,
    borderRadius: 10,
    paddingVertical: 7,
    paddingHorizontal: 8,
  },
  rhNum: {
    fontSize: 17,
    fontWeight: '700',
    lineHeight: 20,
  },
  rhLabel: { fontSize: 10, marginTop: 2 },
  rhEm: { fontSize: 9, marginTop: 2 },
  rhStrip: {
    marginTop: 8,
    flexDirection: 'row',
    gap: 4,
  },
  rhDot: {
    flex: 1,
    height: 5,
    borderRadius: 2.5,
  },
});
