/** 月复盘网格纯展示（1.F.1a）。数据与回调来自 useMonthlyReviewGrid。 */
import { FoldCountUpText, FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { FoldCard, FoldDimensionGrid, FoldSectionHeader, useFoldTheme } from '@/components/review/fold-ui';
import { ReviewPeriodInsightsSheet } from '@/components/review/review-ai-p2-sheets';
import { ReviewPageContent } from '@/components/review/review-shared-ui';
import { glassTabBarContentInset } from '@/components/recipe/recipe-glass-tab-bar';
import { ReviewGridSkeleton } from '@/components/skeletons/review';
import type { MonthlyReviewGridModel } from '@/hooks/review/use-monthly-review-grid';
import { reportTabBarScroll } from '@/lib/tab-bar-auto-hide';
import {
  formatMonthTitle,
  HEAT_COLS,
} from '@/hooks/review/monthly-review-grid-helpers';
import { styles } from '@/screens/review/monthly-review-grid.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
  useWindowDimensions,
  type RefreshControlProps,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type MonthlyReviewGridViewProps = MonthlyReviewGridModel & {
  refreshControl?: React.ReactElement<RefreshControlProps>;
};

export function MonthlyReviewGridView({
  loading,
  saving,
  canEdit,
  canGoNext,
  isCurrentMonth,
  monthStartYmd,
  monthNumber,
  totalDays,
  fields,
  monthlyTemplate,
  heatCells,
  reviewedDays,
  completionRate,
  monthStreak,
  badgeText,
  aiText,
  aiPreview,
  aiReadable,
  aiBusy,
  lastSavedAt,
  insightsOpen,
  insightsBusy,
  insightsError,
  insightsData,
  goPrevMonth,
  goCurrentMonth,
  goNextMonth,
  openDimension,
  openTemplateSettings,
  runAi,
  openPeriodInsights,
  retryPeriodInsights,
  closePeriodInsights,
  onAddInsightSuggestion,
  refreshControl,
}: MonthlyReviewGridViewProps) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { fold, pageBackground, atmosphereActive } = useFoldTheme();
  const { animate: motionOn } = useFoldMotionGate();
  const [aiExpanded, setAiExpanded] = useState(false);
  /** 氛围开启时透出天气层，分页靠各 FoldCard 米白/玻璃面分割，勿铺整页纸底 */
  const scrollBg = atmosphereActive ? pageBackground : fold.paper;

  /** 设计稿 14 列 + 再缩小一档，避免热力区占满首屏 */
  const cellGap = 3;
  const contentMaxWidth = Math.min(width, 460);
  const fullHeatCell = Math.floor((contentMaxWidth - 32 - 32 - cellGap * (HEAT_COLS - 1)) / HEAT_COLS);
  const heatCellSize = Math.max(9, Math.min(14, Math.floor(fullHeatCell * 0.92)));
  const heatLevelColors = [fold.heat0, fold.heat1, fold.heat2, fold.heat3, fold.heat4];
  const heatLabelDays = useMemo(() => {
    const marks = [1, 8, 15, 22, totalDays];
    return [...new Set(marks.filter(d => d >= 1 && d <= totalDays))];
  }, [totalDays]);

  if (loading) {
    return <ReviewGridSkeleton />;
  }

  return (
    <ScrollView
      style={{ backgroundColor: scrollBg }}
      refreshControl={refreshControl}
      showsVerticalScrollIndicator={false}
      contentContainerStyle={[
        styles.scroll,
        { paddingBottom: 32 + glassTabBarContentInset(insets.bottom) },
      ]}
      onScroll={e => reportTabBarScroll(e.nativeEvent.contentOffset.y)}
      scrollEventThrottle={16}>
      <ReviewPageContent style={styles.pageGap}>
        <FoldRiseIn animate={motionOn} index={0} duration={420}>
          <FoldCard style={styles.monthNavCard} padded={false}>
            <View style={styles.monthTitleRow}>
              <View style={styles.monthTitleCopy}>
                <Text style={[styles.monthTitle, { color: fold.pine }]} maxFontSizeMultiplier={1.25}>
                  {formatMonthTitle(monthStartYmd)}
                </Text>
                <Text style={[styles.monthDays, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
                  {totalDays} 天
                </Text>
              </View>
              <View style={styles.monthNav}>
                <Pressable
                  onPress={goPrevMonth}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="上个月"
                  style={({ pressed }) => [
                    styles.navIconBtn,
                    { borderColor: fold.line, backgroundColor: fold.cardSoft, opacity: pressed ? 0.7 : 1 },
                  ]}>
                  <MaterialIcons name="chevron-left" size={20} color={fold.muted} />
                </Pressable>
                <Pressable
                  onPress={goCurrentMonth}
                  disabled={isCurrentMonth}
                  accessibilityRole="button"
                  accessibilityLabel="回到本月"
                  accessibilityState={{ disabled: isCurrentMonth }}
                  style={({ pressed }) => [
                    styles.navMonthPill,
                    {
                      borderColor: fold.line,
                      backgroundColor: fold.cardSoft,
                      opacity: isCurrentMonth ? 0.55 : pressed ? 0.8 : 1,
                    },
                  ]}>
                  <Text style={[styles.navMonthText, { color: fold.ink2 }]}>本月</Text>
                </Pressable>
                <Pressable
                  onPress={goNextMonth}
                  disabled={!canGoNext}
                  hitSlop={8}
                  accessibilityRole="button"
                  accessibilityLabel="下个月"
                  accessibilityState={{ disabled: !canGoNext }}
                  style={({ pressed }) => [
                    styles.navIconBtn,
                    {
                      borderColor: fold.line,
                      backgroundColor: fold.cardSoft,
                      opacity: !canGoNext ? 0.3 : pressed ? 0.7 : 1,
                    },
                  ]}>
                  <MaterialIcons name="chevron-right" size={20} color={fold.muted} />
                </Pressable>
              </View>
            </View>
          </FoldCard>
        </FoldRiseIn>

        <FoldRiseIn animate={motionOn} index={1} staggerMs={70} duration={420}>
          <FoldCard style={styles.summaryCard}>
            <View style={styles.summaryTop}>
              <Text style={[styles.summaryEyebrow, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
                MONTH IN REVIEW · {monthNumber} 月的折页
              </Text>
              <View
                style={[
                  styles.summaryBadge,
                  { backgroundColor: fold.amber2, borderColor: fold.line },
                ]}>
                <MaterialIcons name="auto-awesome" size={11} color={fold.amber} />
                <Text style={[styles.summaryBadgeText, { color: fold.amber }]} maxFontSizeMultiplier={1.15}>
                  {badgeText}
                </Text>
              </View>
            </View>
            <View style={styles.summaryStats}>
              <View style={styles.summaryStat}>
                <FoldCountUpText
                  value={reviewedDays}
                  animate={motionOn}
                  delayMs={160}
                  textStyle={[styles.summaryValue, { color: fold.pine }]}
                />
                <Text style={[styles.summaryLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
                  天已复盘
                </Text>
              </View>
              <View style={[styles.summaryDivider, { backgroundColor: fold.line }]} />
              <View style={styles.summaryStat}>
                <FoldCountUpText
                  value={monthStreak}
                  animate={motionOn}
                  delayMs={240}
                  textStyle={[styles.summaryValue, { color: fold.pine }]}
                />
                <Text style={[styles.summaryLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
                  个月连续
                </Text>
              </View>
              <View style={[styles.summaryDivider, { backgroundColor: fold.line }]} />
              <View style={styles.summaryStat}>
                <FoldCountUpText
                  value={completionRate}
                  animate={motionOn}
                  delayMs={320}
                  formatter={n => `${Math.round(n)}%`}
                  textStyle={[styles.summaryValue, { color: fold.pine }]}
                />
                <Text style={[styles.summaryLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
                  完成率
                </Text>
              </View>
            </View>
          </FoldCard>
        </FoldRiseIn>

        {!canEdit ? (
          <FoldRiseIn animate={motionOn} index={2} staggerMs={70} duration={360}>
            <FoldCard style={styles.noticeCard}>
              <MaterialIcons name="lock-clock" size={18} color={fold.amber} />
              <Text style={[styles.noticeText, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
                未来月份仅可查看，暂不可填写与生成分析。
              </Text>
            </FoldCard>
          </FoldRiseIn>
        ) : null}

        <FoldRiseIn animate={motionOn} index={3} staggerMs={70} duration={420}>
          <FoldCard style={styles.heatCard}>
            <View style={styles.heatTop}>
              <Text style={[styles.cardTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
                {monthNumber}月记录热力
              </Text>
              <Text style={[styles.cardHint, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
                颜色越深，记录越完整
              </Text>
            </View>
            <View style={styles.heatBody}>
              <View style={styles.heatGrid}>
                {heatCells.map((row, rowIndex) => (
                  <FoldRiseIn
                    key={`heat-row-${monthStartYmd}-${rowIndex}`}
                    animate={motionOn}
                    index={rowIndex}
                    staggerMs={45}
                    delayMs={220}
                    duration={360}
                    fromY={8}>
                    <View style={[styles.heatRow, { gap: cellGap }]}>
                      {row.map(cell => (
                        <View
                          key={cell.key}
                          accessibilityLabel={
                            cell.day != null
                              ? `${monthNumber}月${cell.day}日，${cell.future ? '未来日期' : cell.level > 0 ? '已复盘' : '未复盘'}`
                              : undefined
                          }
                          style={[
                            styles.heatCell,
                            {
                              width: heatCellSize,
                              height: heatCellSize,
                              borderRadius: Math.max(2, Math.round(heatCellSize * 0.22)),
                              backgroundColor:
                                cell.level < 0
                                  ? 'transparent'
                                  : cell.future
                                    ? atmosphereActive
                                      ? fold.cardSoft
                                      : fold.paper
                                    : heatLevelColors[Math.max(0, Math.min(4, cell.level))],
                              borderWidth: cell.today ? 1.5 : 0,
                              borderColor: fold.pine,
                              opacity: cell.future ? 0.55 : cell.level < 0 ? 0 : 1,
                            },
                          ]}
                        />
                      ))}
                    </View>
                  </FoldRiseIn>
                ))}
              </View>
              <View
                style={[
                  styles.heatLabels,
                  { width: heatCellSize * HEAT_COLS + cellGap * (HEAT_COLS - 1) },
                ]}>
                {heatLabelDays.map((day, index) => (
                  <Text key={day} style={[styles.heatLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.1}>
                    {index === 0 ? `${monthNumber}.${String(day).padStart(2, '0')}` : String(day).padStart(2, '0')}
                  </Text>
                ))}
              </View>
            </View>
          </FoldCard>
        </FoldRiseIn>

        <FoldRiseIn animate={motionOn} index={4} staggerMs={70} duration={420}>
          <View style={styles.dimensionSection}>
            <FoldSectionHeader title="月度维度" hint="空栏已汇总本月各周复盘" />
          </View>
        </FoldRiseIn>
        {monthlyTemplate.length === 0 ? (
          <FoldRiseIn animate={motionOn} index={5} staggerMs={70} duration={420}>
            <FoldCard style={styles.emptyCard}>
              <MaterialIcons name="dashboard-customize" size={22} color={fold.muted} />
              <Text style={[styles.emptyTitle, { color: fold.ink }]}>尚未配置月复盘维度</Text>
              <Text style={[styles.emptyHint, { color: fold.muted }]}>
                请前往复盘模板设置，为月复盘添加维度与栏目。
              </Text>
              <Pressable
                onPress={openTemplateSettings}
                style={({ pressed }) => [
                  styles.emptyBtn,
                  { backgroundColor: fold.pineButton, opacity: pressed ? 0.9 : 1 },
                ]}>
                <Text style={[styles.emptyBtnText, { color: fold.onPineButton }]}>去模板设置</Text>
              </Pressable>
            </FoldCard>
          </FoldRiseIn>
        ) : (
          <FoldDimensionGrid
            scope="monthly"
            dimensions={monthlyTemplate}
            fields={fields}
            canEdit={canEdit}
            onOpenDimension={openDimension}
            animate={motionOn}
            staggerDelayMs={280}
          />
        )}

        <FoldRiseIn animate={motionOn} index={6} staggerMs={70} duration={420}>
          <View style={[styles.aiCard, { backgroundColor: fold.aiBg, borderColor: fold.aiBorder }]}>
            <View style={styles.aiHead}>
              <View style={[styles.aiOrb, { backgroundColor: fold.pineButton }]}>
                <MaterialIcons name="auto-awesome" size={14} color={fold.badgeText} />
              </View>
              <Text style={[styles.aiTitle, { color: fold.ink }]} numberOfLines={1} maxFontSizeMultiplier={1.25}>
                月 AI 分析
              </Text>
              <Pressable
                onPress={() => void runAi()}
                disabled={aiBusy || !canEdit}
                accessibilityRole="button"
                accessibilityLabel={aiText ? '重新生成月 AI 分析' : '生成月 AI 分析'}
                style={({ pressed }) => [
                  styles.aiAction,
                  { borderColor: fold.aiBorder, opacity: aiBusy || !canEdit ? 0.45 : pressed ? 0.75 : 1 },
                ]}>
                {aiBusy ? (
                  <ActivityIndicator size="small" color={fold.aiInk} />
                ) : (
                  <Text style={[styles.aiActionText, { color: fold.aiInk }]}>{aiText ? '重新生成' : '生成分析'}</Text>
                )}
              </Pressable>
            </View>

            {aiBusy && !aiText ? (
              <View style={styles.aiSkeleton}>
                {[100, 88, 72].map((pct, index) => (
                  <View
                    key={index}
                    style={[styles.aiSkeletonLine, { width: `${pct}%` as `${number}%`, backgroundColor: fold.line }]}
                  />
                ))}
              </View>
            ) : aiText ? (
              <Text
                style={[styles.aiBody, { color: fold.ink2 }]}
                numberOfLines={aiExpanded ? undefined : 3}
                maxFontSizeMultiplier={1.4}>
                {aiExpanded ? aiReadable || aiPreview || aiText : aiPreview || aiText}
              </Text>
            ) : (
              <Text style={[styles.aiHint, { color: fold.muted }]} maxFontSizeMultiplier={1.3}>
                汇总本月各周复盘后，可生成一段对本月节奏的回看与建议。
              </Text>
            )}

            {aiText ? (
              <Pressable
                onPress={() => setAiExpanded(v => !v)}
                hitSlop={6}
                accessibilityRole="button"
                accessibilityState={{ expanded: aiExpanded }}
                style={styles.aiLink}>
                <Text style={[styles.aiLinkText, { color: fold.aiInk }]} maxFontSizeMultiplier={1.2}>
                  {aiExpanded ? '收起完整分析' : '展开完整分析并写入 meta.ai_analysis'}
                </Text>
                <MaterialIcons name={aiExpanded ? 'expand-less' : 'chevron-right'} size={14} color={fold.aiInk} />
              </Pressable>
            ) : null}

            <Pressable
              onPress={openPeriodInsights}
              accessibilityRole="button"
              accessibilityLabel="近月模式跨周期洞察"
              style={({ pressed }) => [
                styles.aiLink,
                { marginTop: 8, opacity: pressed ? 0.75 : 1 },
              ]}>
              <Text style={[styles.aiLinkText, { color: fold.aiInk }]} maxFontSizeMultiplier={1.2}>
                近月模式 · 跨周期洞察
              </Text>
              <MaterialIcons name="insights" size={14} color={fold.aiInk} />
            </Pressable>
          </View>
        </FoldRiseIn>

        <View style={styles.footerStatus}>
          <View style={[styles.footerDot, { backgroundColor: saving ? fold.amber : fold.sage }]} />
          <Text style={[styles.footerText, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            {saving ? '正在保存…' : lastSavedAt ? `已自动保存 · ${lastSavedAt}` : '尚未保存 · 输入后将自动保存'}
          </Text>
        </View>
      </ReviewPageContent>

      <ReviewPeriodInsightsSheet
        visible={insightsOpen}
        loading={insightsBusy}
        error={insightsError}
        data={insightsData}
        scopeLabel="月刊"
        onClose={closePeriodInsights}
        onRetry={retryPeriodInsights}
        onAddSuggestion={onAddInsightSuggestion}
      />
    </ScrollView>
  );
}