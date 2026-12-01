/** Home Tab 纯展示（1.C.5）。数据与回调来自 useHomeScreen。 */
import {
  IntakeAssistantSheet,
} from '@/components/health/intake-assistant-sheet';
import {
  RecordIntakeSheet,
} from '@/components/health/record-intake-sheet';
import { HealthIntakeDeleteConfirmSheet } from '@/components/health/health-intake-delete-confirm-sheet';
import { HealthMetricPointsSettingsSheet } from '@/components/health/health-metric-points-settings-sheet';
import { DailyWrapupSheet } from '@/components/health/daily-wrapup-sheet';
import { SuggestNextMealSheet } from '@/components/health/suggest-next-meal-sheet';
import { HomeIntakeListPane } from '@/components/home/home-intake-list-pane';
import { HomeMetricsPane } from '@/components/home/home-metrics-pane';
import { HomePageHeader } from '@/components/home/home-page-header';
import { HomePageSkeleton } from '@/components/home/home-page-skeleton';
import { HomeQuickAddPane } from '@/components/home/home-quick-add-pane';
import { HomeScrollShell } from '@/components/home/home-scroll-shell';
import { HomeFloatingChrome } from '@/components/home/home-floating-chrome';
import { HomeWeeklyTrendPane } from '@/components/home/home-weekly-trend-pane';
import type { HomeScreenModel } from '@/hooks/home/use-home-screen';
import { toast } from '@/lib/app-feedback';
import { formatLocalYmd } from '@/hooks/home/home-health-aggregation';
import { glassTabBarContentInset } from '@/components/recipe/recipe-glass-tab-bar';
import { reportTabBarScroll } from '@/lib/tab-bar-auto-hide';
import { type FoodSuggestNextMealDraft } from '@/hooks/bridges/zhipu-image-parse';
import { formatHeaderDate, normalizeDate } from '@/hooks/home/home-screen-helpers';
import { styles } from '@/screens/home/home-screen.styles';
import React from 'react';
import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export type HomeScreenViewProps = HomeScreenModel;

export function HomeScreenView({
  addingStarterKey,
  assistantContextRows,
  assistantLocalFormula,
  assistantOpen,
  assistantOtherGoals,
  assistantRememberedHint,
  assistantSubtitle,
  assistantSuggestSelection,
  assistantTab,
  bestValue,
  canGoNextWeek,
  cardWidth,
  chartTipText,
  chartTipTimerRef,
  closePointsSettingsModal,
  colors,
  communityValue,
  confirmDeleteIntakeRecord,
  ctaCombinedScale,
  ctaPressAnim,
  currentAssistant,
  dailyAiLoading,
  dailyAiTargets,
  dailyWrapupOpen,
  dayCalorieDeficit,
  dayIntakeDisplay,
  deleteConfirm,
  deleteConfirming,
  deleteIntakeRecordNow,
  dismissAssistantModal,
  ensureQuickAddPressAnim,
  goNextWeek,
  goPrevWeek,
  handleRecordIntakeConfirm,
  hasIntakeGap,
  headerEyebrow,
  headerStatusDotColor,
  headerStatusLine,
  healthReminderLine,
  hh,
  hhFonts,
  insets,
  intakeListPreview,
  intakeParseLocked,
  isDark,
  manualGoal,
  metricCardWidth,
  metricEnterAnims,
  metricImpactAnims,
  metricPercents,
  metricPointsSettings,
  motionReduced,
  onAssistantManualGoalChange,
  onEnableQuickAddStarter,
  onHeaderSelectDay,
  onHeaderStatusPress,
  onHeaderSyncPress,
  onRetryPageLoad,
  onWeekPagerEnd,
  openPointsSettingsModal,
  pageBackground,
  pageLoadError,
  pageLoadRetrying,
  parseElapsedLabel,
  parseToastLabel,
  persistQuickAddIntake,
  playTrendBarPulse,
  pointsSettingsDayMetrics,
  pointsSettingsOpen,
  quickAddCardAnimsRef,
  quickAddCardNodesRef,
  quickAddCatalog,
  quickAddEmpty,
  quickAddItems,
  quickAddSuccessKey,
  quickFloatAnim,
  quickFloatChip,
  recordIntakeSheetContext,
  refreshControl,
  router,
  saveAssistantModal,
  screenRootRef,
  sectionPanelStyle,
  seedAiDraft,
  selectAssistantSuggestKind,
  selectedDate,
  selectedIsToday,
  setAssistantOpen,
  setAssistantTab,
  setChartTipText,
  setDailyWrapupOpen,
  setDeleteConfirm,
  setMetricPointsSettings,
  setSeedAiDraft,
  setSelectedDate,
  setSheetOpen,
  setSuggestMealOpen,
  setTrendDeltaOverride,
  sheetOpen,
  showSkeleton,
  skeletonMounted,
  skeletonOpacity,
  skeletonPending,
  sourceBadges,
  suggestMealGap,
  suggestMealOpen,
  suggestNumeric,
  syncStatusLabel,
  thresholdValueLabels,
  timelineEnterAnimsRef,
  today,
  trendBarAnimsRef,
  trendDeltaOverride,
  trendPulseAnim,
  trendPulseIndex,
  weekDaysCurrent,
  weekDaysNext,
  weekDaysPrev,
  weeklyTrend,
  weeklyTrendDeltaText,
  weekNavLabel,
  weekPagerRef,
  weekPagerWidth,
  weekRecordYmds,
}: HomeScreenViewProps) {
  return (
    <View ref={screenRootRef} style={styles.safeArea} collapsable={false}>
    <SafeAreaView style={[styles.safeArea, { backgroundColor: pageBackground }]} edges={['left', 'right']}>
      <HomePageHeader
        hh={hh}
        serifFontFamily={hhFonts.serif}
        pageBackground={pageBackground}
        headerEyebrow={headerEyebrow}
        dateLabel={formatHeaderDate(selectedDate)}
        statusLine={headerStatusLine}
        statusDotColor={headerStatusDotColor}
        statusPulseActive={intakeParseLocked}
        statusPressEnabled={Boolean(selectedIsToday && healthReminderLine) && !intakeParseLocked}
        statusAccessibilityLabel={
          selectedIsToday && healthReminderLine
            ? sourceBadges.hasAnchor('health')
              ? '打开健康提醒设置，有未读提醒'
              : '打开健康提醒设置'
            : undefined
        }
        showHealthInboxDot={sourceBadges.hasAnchor('health')}
        weekNavLabel={weekNavLabel}
        canGoNextWeek={canGoNextWeek}
        weekPagerWidth={weekPagerWidth}
        weekDaysPrev={weekDaysPrev}
        weekDaysCurrent={weekDaysCurrent}
        weekDaysNext={weekDaysNext}
        selectedDate={selectedDate}
        today={today}
        weekRecordYmds={weekRecordYmds}
        syncStatusLabel={syncStatusLabel}
        weekPagerRef={weekPagerRef}
        onStatusPress={onHeaderStatusPress}
        onOpenSettings={openPointsSettingsModal}
        onPrevWeek={goPrevWeek}
        onNextWeek={goNextWeek}
        onWeekPagerEnd={onWeekPagerEnd}
        onSelectDay={onHeaderSelectDay}
        onSyncPress={onHeaderSyncPress}
      />

      <HomeScrollShell
        refreshControl={refreshControl}
        contentPaddingBottom={glassTabBarContentInset(insets.bottom) + 12}
        onScrollOffset={reportTabBarScroll}
        pageLoadError={pageLoadError}
        pageLoadRetrying={pageLoadRetrying}
        onRetryLoad={onRetryPageLoad}
      >
          {!skeletonPending ? (
              <View style={styles.sectionStack}>
        <HomeMetricsPane
          hh={hh}
          sectionPanelStyle={sectionPanelStyle}
          metricCardWidth={metricCardWidth}
          dayIntakeDisplay={dayIntakeDisplay}
          metricPercents={metricPercents}
          dayCalorieDeficit={dayCalorieDeficit}
          thresholdPercent={metricPointsSettings.thresholdPercent}
          thresholdValueLabels={thresholdValueLabels}
          metricImpactAnims={metricImpactAnims}
          metricEnterAnims={metricEnterAnims}
          motionReduced={motionReduced}
          onOpenGoals={() => setAssistantOpen(true)}
          onOpenAssistantTab={(tab) => {
            setAssistantTab(tab);
            setAssistantOpen(true);
          }}
        />

        <HomeQuickAddPane
          hh={hh}
          sectionPanelStyle={sectionPanelStyle}
          cardWidth={cardWidth}
          intakeParseLocked={intakeParseLocked}
          quickAddEmpty={quickAddEmpty}
          quickAddItems={quickAddItems}
          addingStarterKey={addingStarterKey}
          quickAddSuccessKey={quickAddSuccessKey}
          quickAddCardAnims={quickAddCardAnimsRef.current}
          motionReduced={motionReduced}
          ensurePressAnim={ensureQuickAddPressAnim}
          registerCardNode={(key, node) => {
            if (node) quickAddCardNodesRef.current.set(key, node);
            else quickAddCardNodesRef.current.delete(key);
          }}
          onManageQuickAdd={() => router.push('/quick-add-edit')}
          onCreateQuickAdd={() => router.push('/add-item')}
          onEnableStarter={(starterKey) => void onEnableQuickAddStarter(starterKey)}
          onPressCard={(item, index) => {
            void persistQuickAddIntake(
              item,
              index,
              quickAddCardNodesRef.current.get(item.key) ?? null,
            );
          }}
          onLockedPress={() => {
            toast.info('当前有一条摄入正在解析，解析完成后再添加。');
          }}
        />

        <HomeIntakeListPane
          hh={hh}
          isDark={isDark}
          sectionPanelStyle={sectionPanelStyle}
          intakeParseLocked={intakeParseLocked}
          pageLoadError={pageLoadError}
          quickAddEmpty={quickAddEmpty}
          hasIntakeGap={hasIntakeGap}
          intakeListPreview={intakeListPreview}
          timelineEnterAnims={timelineEnterAnimsRef.current}
          dangerColor={colors.danger}
          onPrimaryColor={colors.onPrimary}
          paperColor={hh.paper}
          onOpenWrapup={() => setDailyWrapupOpen(true)}
          onOpenSuggestMeal={() => setSuggestMealOpen(true)}
          onOpenHistory={() =>
            router.push({
              pathname: '/intake-history',
              params: { date: formatLocalYmd(selectedDate) },
            })
          }
          onOpenRecord={(line) =>
            router.push({
              pathname: '/intake-record-detail',
              params: {
                recordId: line.recordId,
                date: formatLocalYmd(selectedDate),
                metric: line.metric,
              },
            })
          }
          onDeleteRecord={(recordId) => confirmDeleteIntakeRecord(recordId)}
        />

        <HomeWeeklyTrendPane
          hh={hh}
          sectionPanelStyle={sectionPanelStyle}
          weeklyTrend={weeklyTrend}
          deltaText={trendDeltaOverride ?? weeklyTrendDeltaText}
          chartTipText={chartTipText}
          trendPulseIndex={trendPulseIndex}
          trendPulseAnim={trendPulseAnim}
          trendBarAnims={trendBarAnimsRef}
          formatDayLabel={formatHeaderDate}
          onPressDay={(item, dayIndex, avg) => {
            const label = formatHeaderDate(item.date);
            setSelectedDate(normalizeDate(item.date));
            setTrendDeltaOverride(`${label} · ${avg}%`);
            setChartTipText(`${label} 完成度 ${avg}%`);
            if (chartTipTimerRef.current) clearTimeout(chartTipTimerRef.current);
            chartTipTimerRef.current = setTimeout(() => setChartTipText(null), 2200);
            playTrendBarPulse(dayIndex);
          }}
        />
        </View>
          ) : null}

          <HomePageSkeleton
            show={showSkeleton}
            pending={skeletonPending}
            mounted={skeletonMounted}
            opacity={skeletonOpacity}
            backgroundColor={pageBackground}
            colors={colors}
            hh={hh}
            isDark={isDark}
            metricCardWidth={metricCardWidth}
            cardWidth={cardWidth}
            sectionPanelStyle={sectionPanelStyle}
            pageLoadError={pageLoadError}
          />
      </HomeScrollShell>

      <HomeFloatingChrome
        hh={hh}
        bottomInset={glassTabBarContentInset(insets.bottom)}
        motionReduced={motionReduced}
        intakeParseLocked={intakeParseLocked}
        parseToastLabel={parseToastLabel}
        parseElapsedLabel={parseElapsedLabel}
        quickFloatChip={quickFloatChip}
        quickFloatAnim={quickFloatAnim}
        ctaCombinedScale={ctaCombinedScale}
        ctaPressAnim={ctaPressAnim}
        onPressCta={() => setSheetOpen(true)}
        onLockedCta={() => {
          toast.info('当前有一条摄入正在解析，解析完成后再添加。');
        }}
      />

      <IntakeAssistantSheet
        visible={assistantOpen}
        onClose={dismissAssistantModal}
        onSave={saveAssistantModal}
        tab={assistantTab}
        onTabChange={setAssistantTab}
        subtitle={assistantSubtitle}
        selection={assistantSuggestSelection}
        onSelectKind={selectAssistantSuggestKind}
        bestValue={suggestNumeric.best}
        communityValue={suggestNumeric.community}
        unit={currentAssistant.unit}
        manualGoal={manualGoal}
        onManualGoalChange={onAssistantManualGoalChange}
        dailyAiLoading={dailyAiLoading}
        hasAiTargets={Boolean(dailyAiTargets)}
        rationaleZh={dailyAiTargets?.rationale_zh ?? null}
        contextRows={assistantContextRows}
        otherGoals={assistantOtherGoals}
        localFormula={assistantLocalFormula}
        rememberedHint={assistantRememberedHint}
      />

      <HealthMetricPointsSettingsSheet
        visible={pointsSettingsOpen}
        onClose={closePointsSettingsModal}
        onSaved={setMetricPointsSettings}
        initialSettings={metricPointsSettings}
        dayMetrics={pointsSettingsDayMetrics}
      />

      <RecordIntakeSheet
        visible={sheetOpen}
        onClose={() => {
          setSheetOpen(false);
          setSeedAiDraft(null);
        }}
        onConfirm={handleRecordIntakeConfirm}
        dateLabel={recordIntakeSheetContext.dateLabel}
        todayRecordCount={recordIntakeSheetContext.todayRecordCount}
        dayTotals={recordIntakeSheetContext.dayTotals}
        intakeTargets={recordIntakeSheetContext.intakeTargets}
        metricPointsSettings={metricPointsSettings}
        waterCupMl={recordIntakeSheetContext.waterCupMl}
        recentPhrases={recordIntakeSheetContext.recentPhrases}
        recentPhotos={recordIntakeSheetContext.recentPhotos}
        recentManuals={recordIntakeSheetContext.recentManuals}
        seedAiDraft={seedAiDraft}
      />

      <SuggestNextMealSheet
        visible={suggestMealOpen}
        onClose={() => setSuggestMealOpen(false)}
        gap={suggestMealGap}
        quickAddCatalog={quickAddCatalog}
        onQuickAdd={(item) => {
          const index = Math.max(
            0,
            quickAddCatalog.findIndex((x) => x.key === item.key),
          );
          void persistQuickAddIntake(item, index, null);
        }}
        onOpenRecipe={(recipeId) => {
          router.push({ pathname: '/recipe-view/[id]', params: { id: recipeId } });
        }}
        onUseDraft={(draft: FoodSuggestNextMealDraft) => {
          setSeedAiDraft({
            food_summary: draft.food_summary,
            hydration_ml: draft.hydration_ml,
            protein_g: draft.protein_g,
            carbohydrate_g: draft.carbohydrate_g,
            calories_kcal: draft.calories_kcal,
            ai_evaluation: draft.ai_evaluation,
          });
          setSheetOpen(true);
        }}
      />

      <DailyWrapupSheet
        visible={dailyWrapupOpen}
        onClose={() => setDailyWrapupOpen(false)}
        gap={suggestMealGap}
      />

      <HealthIntakeDeleteConfirmSheet
        visible={deleteConfirm != null}
        preview={
          deleteConfirm
            ? {
                title: deleteConfirm.title,
                detail: deleteConfirm.detail,
                icon: deleteConfirm.icon,
                iconColor: deleteConfirm.iconColor,
                pointsDelta: deleteConfirm.pointsDelta,
              }
            : null
        }
        confirming={deleteConfirming}
        onClose={() => {
          if (deleteConfirming) return;
          setDeleteConfirm(null);
        }}
        onConfirm={() => {
          if (!deleteConfirm) return;
          void deleteIntakeRecordNow(deleteConfirm.recordId);
        }}
      />
    </SafeAreaView>
    </View>
  );
}
