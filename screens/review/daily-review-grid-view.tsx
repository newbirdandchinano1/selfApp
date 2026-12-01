/** 日复盘网格纯展示（1.F.1c）。数据与回调来自 useDailyReviewGrid。 */
import {
  FoldAiMini,
  FoldBoundaryBanner,
  FoldDateTitle,
  FoldDayAppBar,
  FoldDayMetaStrip,
  FoldDimensionGrid,
  FoldProgressCard,
  FoldTodayDataCard,
} from '@/components/review/fold-daily-overview-parts';
import { FoldCard, FoldSectionHeader } from '@/components/review/fold-ui';
import { ReviewAiAnalysisScreen } from '@/components/review/review-ai-analysis-screen';
import { ReviewOutlineSheet } from '@/components/review/review-ai-p1-sheets';
import { ReviewGridSkeleton } from '@/components/skeletons/review';
import { Typography } from '@/constants/design-tokens';
import { useFoldTheme } from '@/hooks/use-fold-theme';

import type { DailyReviewGridModel } from '@/hooks/review/use-daily-review-grid';
import { reviewDayFactsIsEmpty } from '@/hooks/bridges/review-day-facts';
import { styles } from '@/screens/review/daily-review-grid.styles';
import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import type { RefreshControlProps } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type DailyReviewGridViewProps = DailyReviewGridModel & {
  refreshControl?: React.ReactElement<RefreshControlProps>;
};

export function DailyReviewGridView({
  showSkeleton,
  invalidYmd,
  saving,
  savedAt,
  appbarSub,
  dateLabel,
  weekdayLabel,
  subLabel,
  fields,
  meta,
  dailyTemplate,
  facts,
  dailyReminderEnabled,
  dailyReminderTimeLabel,
  highlightDimensionId,
  skipped,
  canEdit,
  weekFilled,
  weekTotal,
  streak,
  filledDims,
  allDimsFilled,
  todayTaskDimensionId,
  weekNo,
  weekStartYmd,
  ymd,
  todayYmd,
  aiPeriodLabel,
  dailyEntries,
  goBack,
  aiOpen,
  outlineOpen,
  outlineBusy,
  outlineError,
  outlineData,
  setMetaPatch,
  navigateDay,
  openDimension,
  openReminderSettings,
  insertFacts,
  persistAiText,
  openAiAnalysis,
  openMore,
  goWeekly,
  openOutlineSheet,
  runOutlineGenerate,
  fillOutlineIntoEmpty,
  openOutlineDimension,
  closeOutlineSheet,
  onCloseAi,
  refreshControl,
}: DailyReviewGridViewProps) {
  const insets = useSafeAreaInsets();
  const { palette } = useFoldTheme();

  if (invalidYmd) {
    return (
      <View style={styles.centered}>
        <Text style={{ color: palette.muted }}>无效日期</Text>
      </View>
    );
  }

  // 仅真正首屏显示骨架；切日保留当前页，静默换数
  if (showSkeleton) {
    return <ReviewGridSkeleton />;
  }

  return (
    <View style={[styles.root, { backgroundColor: palette.paper }]}>
      <FoldDayAppBar
        title="日复盘"
        subtitle={appbarSub}
        onBack={goBack}
        onMore={openMore}
        topInset={insets.top}
      />

      <ScrollView
        refreshControl={refreshControl}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingBottom: insets.bottom + 56 }]}>
        <FoldDateTitle
          dateLabel={dateLabel}
          weekdayLabel={weekdayLabel}
          subLabel={subLabel}
          saveLabel={saving ? '保存中' : savedAt ? '已自动保存' : '本地优先'}
        />

        {skipped ? (
          <FoldBoundaryBanner
            variant="weekly"
            title="本日为每周复盘日"
            body="先把这一周合上，再翻开新的一页。"
            actionLabel="去填写"
            onPress={goWeekly}
          />
        ) : !canEdit ? (
          <FoldBoundaryBanner
            variant="locked"
            title="未来日期只读"
            body="提前写下的复盘不算数，等到那一天再回来。"
          />
        ) : null}

        <FoldProgressCard
          filledDims={filledDims}
          totalDims={Math.max(dailyTemplate.length, 1)}
          weekFilled={weekFilled}
          weekTotal={Math.max(weekTotal, 1)}
          streak={streak}
        />

        <FoldDayMetaStrip
          meta={meta}
          canEdit={canEdit}
          onMetaChange={setMetaPatch}
          reminderEnabled={dailyReminderEnabled}
          reminderTimeLabel={dailyReminderTimeLabel}
          onOpenReminderSettings={openReminderSettings}
          onPrevDay={() => navigateDay(-1)}
          onNextDay={() => navigateDay(1)}
          canGoNext={ymd < todayYmd}
        />

        {!skipped && facts ? (
          <FoldTodayDataCard
            facts={facts}
            onViewAll={todayTaskDimensionId ? () => openDimension(todayTaskDimensionId) : undefined}
            onInsertFacts={canEdit && !reviewDayFactsIsEmpty(facts) ? insertFacts : undefined}
          />
        ) : null}

        {!skipped ? (
          <>
            <View style={styles.dimSectionHead}>
              <FoldSectionHeader
                title="维度预览"
                hint={`点击进入编辑 · ${filledDims}/${dailyTemplate.length} 已填`}
              />
            </View>
            {dailyTemplate.length === 0 ? (
              <FoldCard tone="muted" style={styles.emptyCard}>
                <Text style={[Typography.bodyStrong, { color: palette.ink }]} maxFontSizeMultiplier={1.35}>
                  尚未配置日复盘维度
                </Text>
                <Text
                  style={[Typography.body, { color: palette.muted, lineHeight: 20 }]}
                  maxFontSizeMultiplier={1.35}>
                  去「模板」里添加健康、任务、财务之后的栏目。
                </Text>
              </FoldCard>
            ) : (
              <FoldDimensionGrid
                dimensions={dailyTemplate}
                fields={fields}
                canEdit={canEdit}
                onOpenDimension={openDimension}
                highlightDimensionId={highlightDimensionId}
              />
            )}

            {canEdit && dailyTemplate.length > 0 && !allDimsFilled ? (
              <FoldCard tone="muted" style={styles.outlineCard}>
                <Text style={[Typography.bodyStrong, { color: palette.ink }]} maxFontSizeMultiplier={1.3}>
                  不知道写什么？
                </Text>
                <Text
                  style={[Typography.body, { color: palette.muted, lineHeight: 20, marginTop: 4 }]}
                  maxFontSizeMultiplier={1.3}>
                  根据今日事实与模板，生成各维起笔问句。
                </Text>
                <Text
                  onPress={openOutlineSheet}
                  style={[Typography.bodyStrong, { color: palette.pine, marginTop: 10 }]}
                  maxFontSizeMultiplier={1.3}
                  accessibilityRole="button">
                  生成写前提纲 →
                </Text>
              </FoldCard>
            ) : null}

            <FoldAiMini
              text={meta.ai_analysis}
              onOpen={openAiAnalysis}
              ready={allDimsFilled}
              readyHint={`请先写完全部维度（${filledDims}/${Math.max(dailyTemplate.length, 1)}），再生成分析`}
            />
          </>
        ) : null}

        {savedAt ? (
          <View style={styles.autoSave}>
            <View style={[styles.autoSaveDot, { backgroundColor: palette.sage }]} />
            <Text style={[styles.autoSaveText, { color: palette.faint }]} maxFontSizeMultiplier={1.35}>
              已自动保存 · {savedAt}
            </Text>
          </View>
        ) : null}
      </ScrollView>

      <ReviewAiAnalysisScreen
        visible={aiOpen}
        onClose={onCloseAi}
        scope="daily"
        scopeLabel="日复盘"
        weekNo={weekNo}
        periodLabel={aiPeriodLabel}
        weekStartYmd={weekStartYmd}
        periodYmd={ymd}
        template={dailyTemplate}
        fields={fields}
        dailyEntries={dailyEntries}
        initialText={meta.ai_analysis ?? null}
        canEdit={canEdit}
        onPersist={persistAiText}
      />

      <ReviewOutlineSheet
        visible={outlineOpen}
        loading={outlineBusy}
        error={outlineError}
        data={outlineData}
        onClose={closeOutlineSheet}
        onRetry={() => void runOutlineGenerate()}
        onOpenDimension={openOutlineDimension}
        onFillEmpty={
          outlineData && canEdit
            ? () => fillOutlineIntoEmpty(outlineData.outline)
            : undefined
        }
      />
    </View>
  );
}