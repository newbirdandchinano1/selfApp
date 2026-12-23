/** 周复盘网格纯展示（1.F.1b）。数据与回调来自 useWeeklyReviewGrid。 */
import { ReviewAiAnalysisScreen } from '@/components/review/review-ai-analysis-screen';
import {
  FoldCountUpText,
  FoldGrowX,
  FoldPopIn,
  FoldRiseIn,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import {
  FoldCard,
  FoldDimensionGrid,
  FoldSectionHeader,
  useFoldTheme,
} from '@/components/review/fold-ui';
import { WeeklyReviewLockedView } from '@/components/review/weekly-review-locked-view';
import { glassTabBarContentInset } from '@/components/recipe/recipe-glass-tab-bar';
import { ReviewGridSkeleton } from '@/components/skeletons/review';
import type { WeeklyReviewGridModel } from '@/hooks/review/use-weekly-review-grid';
import { reviewAiPreviewTitle } from '@/hooks/bridges/review-ai-sections';
import { reportTabBarScroll } from '@/lib/tab-bar-auto-hide';
import { clockLabel, ymdDayNumber, ymdWeekdayLabel } from '@/screens/review/weekly-review-grid-helpers';
import { monoText, styles } from '@/screens/review/weekly-review-grid.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import type { RefreshControlProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type WeeklyReviewGridViewProps = WeeklyReviewGridModel & {
  refreshControl?: React.ReactElement<RefreshControlProps>;
  onSwitchToMonthly?: () => void;
};

export function WeeklyReviewGridView({
  loading: _loading,
  showSkeleton,
  saving,
  todayYmd,
  canEdit,
  fields,
  weeklyTemplate,
  facts,
  dailyEntries,
  configuredDow,
  configuredDowLabel,
  periodStartYmd,
  reviewCycleEndYmd,
  weekRangeLabel,
  summarizedAt,
  aiCoaching,
  aiOpen,
  skippedYmds,
  weekNo,
  weekYear,
  stats,
  filledDimensionCount,
  firstOpenDimensionId,
  openDimension,
  openDay,
  openSettings,
  openWeeklyForm,
  openCalendar,
  onOpenAi,
  onCloseAi,
  persistAiText,
  entryHasContent,
  goPrevWeek,
  goNextWeek,
  goCurrentWeek,
  canGoNextWeek,
  isCurrentWeek,
  refreshControl,
  onSwitchToMonthly,
}: WeeklyReviewGridViewProps) {
  const insets = useSafeAreaInsets();
  const { fold } = useFoldTheme();
  const { animate: motionOn } = useFoldMotionGate();
  const weekTitle =
    weekYear > 0 && weekNo > 0 ? `${weekYear} 年 第 ${weekNo} 周` : weekRangeLabel || '本周';
  const weekSub = '7 天';

  if (showSkeleton) {
    return <ReviewGridSkeleton />;
  }

  return (
    <>
      <ScrollView
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scroll,
          { paddingBottom: 72 + glassTabBarContentInset(insets.bottom) },
        ]}
        onScroll={e => reportTabBarScroll(e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}>
        <View style={styles.page}>
          <FoldRiseIn animate={motionOn} index={0} duration={420}>
            <FoldCard style={styles.weekNavCard} padded={false}>
              <View style={styles.weekTitleRow}>
                <View style={styles.weekTitleCopy}>
                  <Text style={[styles.weekTitle, { color: fold.pine }]} maxFontSizeMultiplier={1.25}>
                    {weekTitle}
                  </Text>
                  <Text style={[styles.weekDays, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
                    {weekSub}
                  </Text>
                </View>
                <View style={styles.weekNav}>
                  <Pressable
                    onPress={goPrevWeek}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="上一周"
                    style={({ pressed }) => [
                      styles.navIconBtn,
                      { borderColor: fold.line, backgroundColor: fold.cardSoft, opacity: pressed ? 0.7 : 1 },
                    ]}>
                    <MaterialIcons name="chevron-left" size={20} color={fold.muted} />
                  </Pressable>
                  <Pressable
                    onPress={goCurrentWeek}
                    disabled={isCurrentWeek}
                    accessibilityRole="button"
                    accessibilityLabel="回到本周"
                    accessibilityState={{ disabled: isCurrentWeek }}
                    style={({ pressed }) => [
                      styles.navWeekPill,
                      {
                        borderColor: fold.line,
                        backgroundColor: fold.cardSoft,
                        opacity: isCurrentWeek ? 0.55 : pressed ? 0.8 : 1,
                      },
                    ]}>
                    <Text style={[styles.navWeekText, { color: fold.ink2 }]}>本周</Text>
                  </Pressable>
                  <Pressable
                    onPress={goNextWeek}
                    disabled={!canGoNextWeek}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel="下一周"
                    accessibilityState={{ disabled: !canGoNextWeek }}
                    style={({ pressed }) => [
                      styles.navIconBtn,
                      {
                        borderColor: fold.line,
                        backgroundColor: fold.cardSoft,
                        opacity: !canGoNextWeek ? 0.3 : pressed ? 0.7 : 1,
                      },
                    ]}>
                    <MaterialIcons name="chevron-right" size={20} color={fold.muted} />
                  </Pressable>
                </View>
              </View>
            </FoldCard>
          </FoldRiseIn>

          {!canEdit ? (
            <WeeklyReviewLockedView
              weekNo={weekNo}
              weekRangeLabel={weekRangeLabel || '本周期'}
              configuredDow={configuredDow}
              configuredDowLabel={configuredDowLabel}
              reviewCycleEndYmd={reviewCycleEndYmd}
              todayYmd={todayYmd}
              dimensions={weeklyTemplate}
              fields={fields}
              facts={facts}
              onOpenDimension={openDimension}
              onOpenDay={openDay}
              onOpenSettings={openSettings}
            />
          ) : null}

          {canEdit ? (
            <>
              <FoldRiseIn animate={motionOn} index={1} staggerMs={70} duration={420}>
                <FoldCard style={styles.storyCard}>
                  <View style={[styles.storyOrb, { borderColor: fold.sage2 }]} pointerEvents="none" />
                  <View style={styles.storyHead}>
                    <Text
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.25}
                      style={[styles.storyKicker, { color: fold.ink2 }]}>
                      周故事 · Story of the week
                    </Text>
                    <Text
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.2}
                      style={[styles.storyMeta, monoText, { color: fold.muted }]}>
                      {weekYear} / W{weekNo}
                    </Text>
                  </View>

                  <View style={styles.statsRow}>
                    {stats.map((stat, index) => (
                      <React.Fragment key={stat.unit}>
                        {index > 0 ? <View style={[styles.statDivider, { backgroundColor: fold.line }]} /> : null}
                        <View style={styles.statCell}>
                          {stat.value == null ? (
                            <Text
                              numberOfLines={1}
                              maxFontSizeMultiplier={1.15}
                              style={[styles.statValue, monoText, { color: fold.pine }]}>
                              {stat.prefix}—
                            </Text>
                          ) : (
                            <View style={styles.statValueRow}>
                              {stat.prefix ? (
                                <Text style={[styles.statValue, monoText, { color: fold.pine }]}>{stat.prefix}</Text>
                              ) : null}
                              <FoldCountUpText
                                value={stat.value}
                                animate={motionOn}
                                delayMs={120 + index * 80}
                                duration={800}
                                textStyle={[styles.statValue, monoText, { color: fold.pine }]}
                              />
                            </View>
                          )}
                          <Text
                            numberOfLines={1}
                            maxFontSizeMultiplier={1.25}
                            style={[styles.statUnit, { color: fold.muted }]}>
                            {stat.unit}
                          </Text>
                        </View>
                      </React.Fragment>
                    ))}
                  </View>

                  <View style={styles.timeline}>
                    <View style={styles.timelineLineTrack}>
                      <FoldGrowX
                        animate={motionOn}
                        color={fold.line2}
                        delayMs={100}
                        duration={520}
                        style={styles.timelineLineFill}
                      />
                    </View>
                    {dailyEntries.map((entry, index) => {
                      const skipped = skippedYmds.has(entry.ymd);
                      const filled = !skipped && entryHasContent(entry);
                      const isToday = entry.ymd === todayYmd;
                      return (
                        <View key={entry.ymd} style={styles.timelineItem}>
                          <FoldPopIn animate={motionOn} index={index} staggerMs={65} delayMs={150}>
                            <View
                              style={[
                                styles.timelineNodeHalo,
                                skipped ? { backgroundColor: 'rgba(35,68,58,0.09)' } : null,
                              ]}>
                              <View
                                style={[
                                  styles.timelineNode,
                                  skipped
                                    ? { backgroundColor: fold.pine, borderColor: fold.pine }
                                    : filled
                                      ? { backgroundColor: fold.sage2, borderColor: '#B9D1C2' }
                                      : { backgroundColor: fold.paper2, borderColor: fold.line2 },
                                ]}>
                                {skipped ? (
                                  <MaterialIcons name="auto-awesome" size={10} color={fold.onPineButton} />
                                ) : filled ? (
                                  <MaterialIcons name="check" size={12} color={fold.pine2} />
                                ) : (
                                  <Text style={[styles.timelineMiss, { color: fold.faint }]}>·</Text>
                                )}
                              </View>
                            </View>
                          </FoldPopIn>
                          <Text
                            maxFontSizeMultiplier={1.2}
                            style={[
                              styles.timelineDow,
                              { color: skipped ? fold.pine : isToday ? fold.clay : fold.muted },
                              skipped ? { fontWeight: '800' } : null,
                            ]}>
                            {ymdWeekdayLabel(entry.label)}
                          </Text>
                          <Text
                            maxFontSizeMultiplier={1.2}
                            style={[
                              styles.timelineDay,
                              monoText,
                              { color: skipped ? fold.pine : fold.ink2, fontWeight: skipped ? '800' : '600' },
                            ]}>
                            {ymdDayNumber(entry.ymd)}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </FoldCard>
              </FoldRiseIn>

              <FoldRiseIn animate={motionOn} index={2} staggerMs={70} duration={400}>
                <View style={styles.summaryRow}>
                  <MaterialIcons name="auto-awesome" size={11} color={fold.sage} />
                  <Text maxFontSizeMultiplier={1.3} style={[styles.summaryText, { color: fold.muted }]}>
                    输入框默认空白；上方数据卡展示本周事实，感想请手写或用「写入本周数据」
                  </Text>
                </View>
              </FoldRiseIn>

              <FoldRiseIn animate={motionOn} index={3} staggerMs={70} duration={400}>
                <FoldSectionHeader
                  title="维度预览"
                  hint={`${weeklyTemplate.length} 维 · ${filledDimensionCount} 维已填`}
                />
              </FoldRiseIn>

              {weeklyTemplate.length === 0 ? (
                <FoldRiseIn animate={motionOn} index={4} staggerMs={70} duration={420}>
                  <FoldCard tone="muted">
                    <Text style={[styles.emptyTitle, { color: fold.ink2 }]}>尚未配置周复盘维度</Text>
                    <Text style={[styles.emptyText, { color: fold.muted }]}>
                      点右上角「模板」按钮，编辑标题与栏目。
                    </Text>
                  </FoldCard>
                </FoldRiseIn>
              ) : (
                <FoldDimensionGrid
                  scope="weekly"
                  dimensions={weeklyTemplate}
                  fields={fields}
                  canEdit={canEdit}
                  onOpenDimension={openDimension}
                  animate={motionOn}
                  staggerDelayMs={220}
                  facts={facts}
                />
              )}

              <FoldRiseIn animate={motionOn} index={5} staggerMs={70} duration={420}>
                <Pressable
                  onPress={onOpenAi}
                  accessibilityRole="button"
                  accessibilityLabel="AI 周教练 · 本周建议"
                  style={({ pressed }) => [
                    styles.aiCard,
                    {
                      backgroundColor: fold.aiBg,
                      borderColor: fold.aiBorder,
                      opacity: pressed ? 0.92 : 1,
                    },
                  ]}>
                  <View style={styles.aiRow}>
                    <View style={[styles.aiBadge, { backgroundColor: fold.pineButton }]}>
                      <MaterialIcons name="auto-awesome" size={14} color={fold.badgeText} />
                    </View>
                    <View style={styles.aiBody}>
                      <View style={styles.aiHead}>
                        <Text
                          numberOfLines={1}
                          maxFontSizeMultiplier={1.3}
                          style={[styles.aiTitle, { color: fold.ink }]}>
                          AI 周教练 · 本周建议
                        </Text>
                        <MaterialIcons name="north-east" size={13} color="#9A8D77" />
                      </View>
                      {(aiCoaching ?? '').trim() ? (
                        <Text
                          numberOfLines={2}
                          maxFontSizeMultiplier={1.3}
                          style={[styles.aiBodyText, { color: fold.ink2 }]}>
                          {reviewAiPreviewTitle(aiCoaching) || aiCoaching}
                        </Text>
                      ) : (
                        <Text
                          numberOfLines={2}
                          maxFontSizeMultiplier={1.3}
                          style={[styles.aiBodyText, { color: fold.muted }]}>
                          填写本周复盘后，会基于六个维度生成一份观察与建议。
                        </Text>
                      )}
                      <Text style={[styles.aiAction, { color: fold.aiInk }]}>
                        {(aiCoaching ?? '').trim() ? '写入 ai_coaching ›' : '生成本周建议 ›'}
                      </Text>
                    </View>
                  </View>
                </Pressable>
              </FoldRiseIn>

              <FoldRiseIn animate={motionOn} index={6} staggerMs={70} duration={400}>
                <View style={styles.actions}>
                  <Pressable
                    onPress={() => {
                      if (firstOpenDimensionId) openDimension(firstOpenDimensionId);
                    }}
                    disabled={!firstOpenDimensionId}
                    accessibilityRole="button"
                    accessibilityLabel="填写本周复盘"
                    style={({ pressed }) => [
                      styles.primaryAction,
                      {
                        backgroundColor: fold.pineButton,
                        opacity: !firstOpenDimensionId ? 0.4 : pressed ? 0.88 : 1,
                      },
                    ]}>
                    <Text
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.3}
                      style={[styles.primaryActionText, { color: fold.onPineButton }]}>
                      填写本周复盘
                    </Text>
                    <MaterialIcons name="chevron-right" size={16} color={fold.onPineButton} />
                  </Pressable>
                  <Pressable
                    onPress={openWeeklyForm}
                    accessibilityRole="button"
                    accessibilityLabel="经典表单"
                    style={({ pressed }) => [
                      styles.ghostAction,
                      {
                        borderColor: fold.line2,
                        backgroundColor: fold.cardSoft,
                        opacity: pressed ? 0.82 : 1,
                      },
                    ]}>
                    <Text style={[styles.ghostActionText, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
                      经典表单
                    </Text>
                  </Pressable>
                </View>
              </FoldRiseIn>

              <View style={styles.autoSave}>
                <View
                  style={[
                    styles.autoSaveDot,
                    { backgroundColor: saving ? fold.amber : summarizedAt ? fold.sage : fold.faint },
                  ]}
                />
                <Text maxFontSizeMultiplier={1.25} style={[styles.autoSaveText, { color: fold.faint }]}>
                  {saving
                    ? '保存中…'
                    : summarizedAt
                      ? `已自动保存 · ${clockLabel(summarizedAt)}`
                      : '自动保存已开启'}
                </Text>
              </View>

              <FoldRiseIn animate={motionOn} index={7} staggerMs={70} duration={400}>
                <View style={styles.pageLinks}>
                  <Pressable
                    onPress={onSwitchToMonthly}
                    disabled={!onSwitchToMonthly}
                    accessibilityRole="button"
                    accessibilityLabel="月复盘"
                    style={({ pressed }) => [
                      styles.pageLink,
                      { backgroundColor: fold.card, borderColor: fold.line, opacity: pressed ? 0.75 : 1 },
                    ]}>
                    <Text style={[styles.pageIndex, { color: fold.amber }]}>月</Text>
                    <Text style={[styles.pageLinkText, { color: fold.ink2 }]}>月复盘</Text>
                  </Pressable>
                  <Pressable
                    onPress={openCalendar}
                    accessibilityRole="button"
                    accessibilityLabel="复盘日历"
                    style={({ pressed }) => [
                      styles.pageLink,
                      { backgroundColor: fold.card, borderColor: fold.line, opacity: pressed ? 0.75 : 1 },
                    ]}>
                    <MaterialIcons name="calendar-today" size={12} color={fold.sage} />
                    <Text style={[styles.pageLinkText, { color: fold.ink2 }]}>日历</Text>
                  </Pressable>
                  <Pressable
                    onPress={openSettings}
                    accessibilityRole="button"
                    accessibilityLabel="复盘设置"
                    style={({ pressed }) => [
                      styles.pageLink,
                      styles.pageLinkLast,
                      { backgroundColor: fold.sage2, borderColor: '#D8DECD', opacity: pressed ? 0.75 : 1 },
                    ]}>
                    <MaterialIcons name="settings" size={12} color={fold.pine} />
                    <Text style={[styles.pageLinkText, { color: fold.pine }]}>设置</Text>
                  </Pressable>
                </View>
              </FoldRiseIn>
            </>
          ) : null}
        </View>
      </ScrollView>
      <ReviewAiAnalysisScreen
        visible={aiOpen}
        onClose={onCloseAi}
        scope="weekly"
        scopeLabel="周复盘"
        weekNo={weekNo}
        periodLabel={weekRangeLabel || periodStartYmd}
        weekStartYmd={periodStartYmd}
        periodYmd={periodStartYmd}
        template={weeklyTemplate}
        fields={fields}
        dailyEntries={dailyEntries}
        initialText={aiCoaching}
        canEdit={canEdit}
        onPersist={persistAiText}
      />
    </>
  );
}