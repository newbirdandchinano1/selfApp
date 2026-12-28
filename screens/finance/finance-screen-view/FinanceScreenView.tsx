/** 财务 Tab 纯展示组装（7.C.1）。数据与回调来自 useFinanceScreen。 */
import { FinancePageOverlays } from '@/components/finance/finance-page-overlays';
import { FinanceWeekStrip } from '@/components/finance/finance-week-strip';
import type { FinanceScreenModel } from '@/hooks/finance/use-finance-screen';
import { styles } from '@/screens/finance/finance-screen.styles';
import { router } from 'expo-router';
import React from 'react';
import { Animated, Text, View } from 'react-native';
import { ScrollView, type GestureType } from 'react-native-gesture-handler';
import { SafeAreaView } from 'react-native-safe-area-context';

import { FinanceScreenAccountsSection } from './accounts-section';
import { FinanceScreenBodySkeleton } from './body-skeleton';
import { FinanceScreenHeader } from './header';
import { FinanceScreenQuickRow } from './quick-row';
import { FinanceScreenRecordSheet } from './record-sheet';
import { FinanceScreenTopBody } from './top-body';

export type FinanceScreenViewProps = FinanceScreenModel;

export function FinanceScreenView(m: FinanceScreenViewProps) {
  const rise = m.foldAnimate && !m.initialFinanceLoadPending;
  const mainScrollRef = React.useRef<React.ElementRef<typeof ScrollView> | null>(null);
  const skipDayScrollOnceRef = React.useRef(true);

  // 切日：整页数据换班，滚回顶区（预算/汇总/流水一并换）
  React.useEffect(() => {
    if (skipDayScrollOnceRef.current) {
      skipDayScrollOnceRef.current = false;
      return;
    }
    requestAnimationFrame(() => {
      mainScrollRef.current?.scrollTo({ y: 0, animated: true });
    });
  }, [m.weekStripSelectedYmd]);

  return (
    <SafeAreaView style={[styles.container, { backgroundColor: m.bg }]} edges={['left', 'right']}>
      <FinanceScreenHeader
        headerScrim={m.headerScrim}
        outlineVariant={m.outlineVariant}
        insetsTop={m.insets.top}
        text={m.text}
        subtle={m.subtle}
        surface={m.surface}
        serifFont={m.ffFonts.serif}
        ink2={m.ff.ink2}
        headerDateLabel={m.headerDateLabel}
        headerWeekdayLabel={m.headerWeekdayLabel}
        headerSubLabel={m.headerSubLabel}
        financeReminderLine={m.financeReminderLine}
        hasFinanceHomeUnread={m.sourceBadges.hasFinanceHomeUnread}
        markPageDirty={m.markPageDirty}
        reloadPage={m.reloadPage}
      />

      <FinanceWeekStrip
        logicalTodayYmd={m.calendarTodayYmd}
        selectedYmd={m.weekStripSelectedYmd}
        onSelectDay={m.onWeekStripSelectDay}
        marksByYmd={m.weekStripMarksByYmd}
      />

      <View
        style={{
          paddingHorizontal: 16,
          paddingBottom: 8,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
        }}>
        <Text
          style={{ color: m.ff.ink2, fontSize: 13, fontWeight: '700', flexShrink: 1 }}
          numberOfLines={1}>
          {m.ledgerTodayTitle}
        </Text>
        <Text
          style={{
            color: m.subtle,
            fontSize: 12,
            fontWeight: '600',
            fontFamily: m.ffFonts.mono,
          }}
          numberOfLines={1}>
          支 {m.formatCurrencyWithDecimals(m.todayExpenseTotal)} · 收{' '}
          {m.formatCurrencyWithDecimals(m.todayIncomeTotal)}
        </Text>
      </View>

      <ScrollView
        ref={mainScrollRef}
        refreshControl={m.refreshControl}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: m.scrollContentBottom }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        scrollEnabled={!m.netTrendScrubbing}
        scrollEventThrottle={16}
        onScroll={m.handleMainScroll}>
        <View style={styles.content}>
          <View style={styles.financeBodyStack}>
            {!m.initialFinanceLoadPending ? (
              <Animated.View style={{ opacity: m.financeContentOpacity }}>
                <View key={`finance-day-${m.weekStripSelectedYmd}`} style={styles.sectionStack}>
                  <FinanceScreenTopBody
                    foldAnimate={m.foldAnimate}
                    initialFinanceLoadPending={m.initialFinanceLoadPending}
                    atmosphereShellBg={m.atmosphereShellBg}
                    atmosphereShellBorder={m.atmosphereShellBorder}
                    atmosphereActive={m.atmosphereActive}
                    showNetAmounts={m.showNetAmounts}
                    hiddenAmountText={m.hiddenAmountText}
                    budgetUiScopeShort={m.budgetUiScopeShort}
                    budgetLabelColor={m.budgetLabelColor}
                    budgetAmountColor={m.budgetAmountColor}
                    budgetAmountSoftColor={m.budgetAmountSoftColor}
                    budgetFootColor={m.budgetFootColor}
                    budgetTrackColor={m.budgetTrackColor}
                    budgetRingTrackColor={m.budgetRingTrackColor}
                    budgetSurplusAmount={m.budgetSurplusAmount}
                    budgetUsedPercent={m.budgetUsedPercent}
                    budgetTotalAmount={m.budgetTotalAmount}
                    budgetPeriodCountdownLabel={m.budgetPeriodCountdownLabel}
                    monoFont={m.ffFonts.mono}
                    ffAmber={m.ff.amber}
                    ffClay={m.ff.clay}
                    ffRingStroke={m.ff.ringStroke}
                    isTodayBudgetOver={m.isTodayBudgetOver}
                    todayBudgetUsagePct={m.todayBudgetUsagePct}
                    todayAvailableAmount={m.todayAvailableAmount}
                    todayBudgetOverAmount={m.todayBudgetOverAmount}
                    todayBudgetExpenseTotal={m.todayBudgetExpenseTotal}
                    hasBudgetInboxBadge={
                      m.sourceBadges.hasAnchor('budget') || m.sourceBadges.hasAnchor('ledger-wrap')
                    }
                    formatCurrency={m.formatCurrencyWithDecimals}
                    openBudgetAdjust={m.openBudgetAdjust}
                    setShowNetAmounts={m.setShowNetAmounts}
                    setIsTodayBudgetHintVisible={m.setIsTodayBudgetHintVisible}
                    hasSavingsBadge={m.sourceBadges.hasAnchor('savings')}
                    netTotalForTrend={m.netTotalForTrend}
                    today={m.today}
                    isDark={m.isDark}
                    text={m.text}
                    subtle={m.subtle}
                    primary={m.primary}
                    surface={m.surface}
                    surfaceMuted={m.surfaceMuted}
                    primaryMuted={m.primaryMuted}
                    danger={m.danger}
                    secondary={m.secondary}
                    outlineVariant={m.outlineVariant}
                    tertiary={m.tertiary}
                    scheduledWithholdingRemaining={m.scheduledWithholdingRemaining}
                    calendarTodayYmd={m.calendarTodayYmd}
                    dayBoundaryHour={m.financeDayBoundary.hour}
                    dayBoundaryMinute={m.financeDayBoundary.minute}
                    setSavingsGoalTargetDate={m.setSavingsGoalTargetDate}
                    surfaceSubtle={m.surfaceSubtle}
                    displayedNetWorthAmount={m.displayedNetWorthAmount}
                    totalAssetsAmount={m.totalAssetsAmount}
                    totalLiabilitiesAbsAmount={m.totalLiabilitiesAbsAmount}
                    isSelectedNetTrendToday={m.isSelectedNetTrendToday}
                    selectedNetTrend={m.selectedNetTrend}
                    ffSage={m.ff.sage}
                    ffPine3={m.ff.pine3}
                    ffCard={m.ff.card}
                    trendChartGeometry={m.trendChartGeometry}
                    selectedNetTrendChartPoint={m.selectedNetTrendChartPoint}
                    scrubGesture={m.netWorthTrendScrubGesture as unknown as GestureType}
                    trendChartPlotWidthRef={m.trendChartPlotWidthRef}
                    budgetCardNetExpanded={m.budgetCardNetExpanded}
                    setBudgetCardNetExpanded={m.setBudgetCardNetExpanded}
                    monthlyIncomeText={m.monthlyIncomeText}
                    monthlyExpenseText={m.monthlyExpenseText}
                    monthlySurplusText={m.monthlySurplusText}
                    monthlySurplusColor={m.monthlySurplusColor}
                    savingRateText={m.savingRateText}
                    ink2={m.ff.ink2}
                  />

                  <FinanceScreenQuickRow
                    animate={rise}
                    outlineVariant={m.outlineVariant}
                    text={m.text}
                    subtle={m.subtle}
                    surface={m.surface}
                    atmosphereActive={m.atmosphereActive}
                    atmosphereShellBg={m.atmosphereShellBg}
                    atmosphereShellBorder={m.atmosphereShellBorder}
                    accountCount={m.financeAccounts.length}
                    scheduledEnabledCount={m.scheduledExpenses.filter((s) => s.enabled).length}
                    hasScheduledUnread={m.sourceBadges.hasAnchor('scheduled-expense')}
                    sage2={m.ff.sage2}
                    pine2={m.ff.pine2}
                    amber2={m.ff.amber2}
                    amberInk={m.ff.amberInk}
                  />

                  <FinanceScreenAccountsSection
                    animate={rise}
                    atmosphereShellBg={m.atmosphereShellBg}
                    atmosphereShellBorder={m.atmosphereShellBorder}
                    atmosphereActive={m.atmosphereActive}
                    ink2={m.ff.ink2}
                    subtle={m.subtle}
                    text={m.text}
                    surface={m.surface}
                    ffCard={m.ff.card}
                    budgetFrom={m.ff.budgetFrom}
                    onPine={m.ff.onPine}
                    amber2={m.ff.amber2}
                    amberInk={m.ff.amberInk}
                    line={m.ff.line}
                    isDark={m.isDark}
                    monoFont={m.ffFonts.mono}
                    accounts={m.financeAccounts}
                    accountsSorted={m.financeAccountsSortedByBalance}
                    accountIcon={m.accountIcon as any}
                    formatCurrencyBalanceForAccount={m.formatCurrencyBalanceForAccount as any}
                    anomalyHintDismissed={m.anomalyHintDismissed}
                    anomalyHints={m.anomalyHints}
                    onDismissAnomaly={() => m.setAnomalyHintDismissed(true)}
                    bg={m.bg}
                    swipeBg={m.swipeBg}
                    outlineVariant={m.outlineVariant}
                    sage={m.ff.sage}
                    sage2={m.ff.sage2}
                    clay2={m.ff.clay2}
                    todayTitle={m.ledgerTodayTitle}
                    todayExpenseText={m.formatCurrencyWithDecimals(m.todayExpenseTotal)}
                    todayTxns={m.todayDisplayTxns}
                    historySections={m.historySections}
                    yesterdayDayKey={m.calendarYesterdayYmd}
                    weekdayLabels={m.weekdayCn}
                    formatCurrency={m.formatCurrencyWithDecimals}
                    hasDisplayTxns={m.isWeekStripToday && m.displayTxns.length > 0}
                    isLoadingMoreDays={m.isWeekStripToday && m.isLoadingMoreDays}
                    hasMoreHistoryDays={m.hasMoreHistoryDays}
                    onPressTxn={(id) => router.push(`/edit-finance-transaction/${id}`)}
                    onDeleteTxn={m.handleDeleteFinanceTxn}
                    onCancelPending={m.cancelPendingAutoLedger}
                  />
                </View>
              </Animated.View>
            ) : null}

            {m.showFinanceSkeleton ? (
              <FinanceScreenBodySkeleton
                pending={m.initialFinanceLoadPending}
                mounted={m.financeSkeletonMounted}
                opacity={m.financeSkeletonOpacity}
                backgroundColor={m.bg}
                surface={m.surface}
                surfaceSubtle={m.surfaceSubtle}
                outlineStrong={m.outlineStrong}
                outlineVariant={m.outlineVariant}
                atmosphereShellBg={m.atmosphereShellBg}
                atmosphereShellBorder={m.atmosphereShellBorder}
                atmosphereActive={m.atmosphereActive}
              />
            ) : null}
          </View>
        </View>
      </ScrollView>

      <FinanceScreenRecordSheet
        visible={m.isSheetVisible}
        onClose={m.closeSheet}
        ff={m.ff}
        isDark={m.isDark}
        fonts={m.ffFonts}
        paddingBottom={m.sheetKeyboardInset > 0 ? 0 : Math.max(16, m.insets.bottom)}
        sheetMaxHeight={m.sheetModalMaxHeight}
        sheetBodyMaxHeight={m.sheetModalBodyMaxHeight}
        sheetKeyboardInset={m.sheetKeyboardInset}
        albumPhase={m.albumScanPhase}
        albumImageUri={m.albumImageUri}
        albumScanResult={m.albumScanResult}
        albumScanError={m.albumScanError}
        albumConfirming={m.albumConfirming}
        albumSplitLoading={m.albumSplitLoading}
        albumMultiItems={m.albumMultiItems}
        sheetIncludeInBudget={m.sheetIncludeInBudget}
        onToggleBudget={() => m.applySheetIncludeInBudget((prev) => !prev)}
        onConfirmAlbum={() => void m.confirmAlbumScan()}
        onCorrectAlbum={m.applyAlbumScanToForm}
        onCloseAlbum={() => {
          if (!m.albumConfirming) m.resetAlbumScanState();
        }}
        onSplitMulti={() => void m.handleAlbumSplitMulti()}
        onConfirmMultiItem={(id) => void m.confirmAlbumMultiItem(id)}
        onConfirmAllMulti={() => void m.confirmAlbumAllMulti()}
        activeSheetTab={m.activeFinanceFoldSheetTab}
        onChangeSheetTab={m.switchFinanceFoldSheetTab}
        transferLabel={m.foldTransferLabel}
        amountDisplay={m.amountDisplay}
        transferFeeDisplay={m.transferFeeDisplay}
        transferAmountTarget={m.transferAmountTarget}
        onFocusTransferAmount={() => m.setTransferAmountTarget('amount')}
        onFocusTransferFee={() => m.setTransferAmountTarget('fee')}
        transferFromLabel={m.transferPairMeta.fromLabel}
        transferToLabel={m.transferPairMeta.toLabel}
        transferFromName={m.transferFromAccount?.name ?? '选择账户'}
        transferToName={m.transferToAccount?.name ?? '选择账户'}
        onPressTransferFrom={() => {
          m.setIsDatePickerVisible(false);
          m.setIsTimePickerVisible(false);
          m.setAccountPickerTarget('transferFrom');
          m.setIsAccountPickerVisible(true);
        }}
        onPressTransferTo={() => {
          m.setIsDatePickerVisible(false);
          m.setIsTimePickerVisible(false);
          m.setAccountPickerTarget('transferTo');
          m.setIsAccountPickerVisible(true);
        }}
        onSwapTransfer={() => {
          m.setTransferFromAccountId(m.transferToAccountId);
          m.setTransferToAccountId(m.transferFromAccountId);
        }}
        transferHint={
          m.transferFromAccount && m.transferToAccount
            ? m.transferFromAccount.id === m.transferToAccount.id
              ? '请先添加至少两个资产账户后再进行转账。'
              : m.transferPairMeta.hint
            : null
        }
        sheetNote={m.sheetNote}
        onChangeSheetNote={m.setSheetNote}
        sheetDateLabel={m.sheetDateLabel}
        sheetTimeLabel={m.sheetTimeLabel}
        onPressSheetDate={() => {
          m.setIsAccountPickerVisible(false);
          m.setIsTimePickerVisible(false);
          m.setIsDatePickerVisible(true);
        }}
        onPressSheetTime={() => {
          m.setIsAccountPickerVisible(false);
          m.setIsTimePickerVisible(false);
          m.setIsDatePickerVisible(true);
        }}
        canSaveTransaction={m.canSaveTransaction}
        isSavingTransaction={m.isSavingTransaction}
        onSaveTransaction={() => void m.handleSaveTransaction()}
        keypadKeys={m.keypadRows.flat()}
        onKeypadKey={m.handleAmountKeyPress}
        transferOneLiner={m.transferOneLiner}
        onChangeTransferOneLiner={m.setTransferOneLiner}
        onParseTransferOneLiner={() => void m.handleTransferParseOneLiner()}
        transferParseLoading={m.transferParseLoading}
        onPressSentenceDate={() => {
          m.setIsTimePickerVisible(false);
          m.setIsAccountPickerVisible(false);
          m.setIsDatePickerVisible(true);
        }}
        onPressSentenceTime={() => {
          m.setIsTimePickerVisible(false);
          m.setIsAccountPickerVisible(false);
          m.setIsDatePickerVisible(true);
        }}
        onPressSentenceAccount={() => {
          m.setIsDatePickerVisible(false);
          m.setIsTimePickerVisible(false);
          m.setIsAccountPickerVisible((prev) => {
            if (!prev) m.setAccountPickerTarget('sheet');
            return !prev;
          });
        }}
        selectedAccountName={m.selectedAccount?.name ?? null}
        sheetSentence={m.sheetSentence}
        onChangeSheetSentence={m.setSheetSentence}
        sentencePills={m.sentenceFoldPills}
        sentenceAiLine={m.sentenceAiLine}
        canSaveSentence={m.canSaveSentence}
        isParsingSentence={m.isParsingSentence}
        onPreviewSentence={() => void m.handleSentenceLedgerPreview()}
        isSentencePreviewBusy={m.isSentencePreviewBusy}
        onOpenAlbum={() => void m.openAlbumScanFlow()}
        onQuickTag={(tag) =>
          m.setSheetSentence((prev) => {
            const t = prev.trim();
            return t ? `${t} ${tag}` : tag;
          })
        }
        activeCategories={m.activeCategories}
        selectedCategoryKey={m.selectedCategoryKey}
        onSelectCategoryKey={m.setSelectedCategoryKey}
        onAddCategory={() =>
          m.openAddCategoryModal(m.activeFinanceFoldSheetTab === 'income' ? 'income' : 'expense')
        }
        onLongPressCustomCategory={(item) => {
          const cat = m.activeCategories.find((c) => c.key === item.key);
          if (cat) m.confirmDeleteCustomCategory(cat);
        }}
        onConfirmDeleteCustomCategory={m.confirmDeleteCustomCategory}
        onPressExpenseAccount={() => {
          m.setIsDatePickerVisible(false);
          m.setIsTimePickerVisible(false);
          m.setIsAccountPickerVisible((prev) => {
            if (!prev) m.setAccountPickerTarget('sheet');
            return !prev;
          });
        }}
        onPressExpenseTime={() => {
          m.setIsTimePickerVisible(false);
          m.setIsAccountPickerVisible(false);
          m.setIsDatePickerVisible(true);
        }}
        sheetImageUris={m.sheetImageUris}
        onRemoveImage={(idx) => m.setSheetImageUris((prev) => prev.filter((_, i) => i !== idx))}
        subtle={m.subtle}
        primary={m.primary}
        text={m.text}
        surface={m.surface}
        outlineVariant={m.outlineVariant}
        tertiary={m.tertiary}
        addModalVisible={m.addModalVisible}
        newCategoryName={m.newCategoryName}
        onChangeNewCategoryName={m.setNewCategoryName}
        newCategoryIcon={m.newCategoryIcon}
        onChangeNewCategoryIcon={m.setNewCategoryIcon}
        isSavingCategory={m.isSavingCategory}
        onCloseAddModal={m.closeAddCategoryModal}
        onSaveNewCategory={() => {
          m.markPageDirty();
          void m.saveNewCategory(m.setSelectedCategoryKey);
        }}
        isDatePickerVisible={m.isDatePickerVisible}
        onCloseDatePicker={() => m.setIsDatePickerVisible(false)}
        selectedHappenedAt={m.selectedHappenedAt}
        onDatePickerChange={m.handleDatePickerChange}
        onPressDateToday={() => m.setSelectedHappenedAt(new Date())}
        onConfirmDateThenTime={() => {
          m.setIsDatePickerVisible(false);
          m.setIsTimePickerVisible(true);
        }}
        isTimePickerVisible={m.isTimePickerVisible}
        onCloseTimePicker={() => m.setIsTimePickerVisible(false)}
        onTimePickerChange={m.handleTimePickerChange}
        onPressTimeNow={() => m.setSelectedHappenedAt(new Date())}
        isAccountPickerVisible={m.isAccountPickerVisible}
        onCloseAccountPicker={() => {
          m.setIsAccountPickerVisible(false);
          m.setAccountPickerTarget('sheet');
        }}
        accountPickerTarget={m.accountPickerTarget}
        financeAccounts={m.financeAccounts}
        transferFromAccountId={m.transferFromAccountId}
        transferToAccountId={m.transferToAccountId}
        selectedAccountId={m.selectedAccount?.id}
        onSelectAccount={m.handleSelectAccount}
        accountIcon={m.accountIcon}
        formatCurrencyBalanceForAccount={m.formatCurrencyBalanceForAccount}
      />

      <FinancePageOverlays
        ff={m.ff}
        isDark={m.isDark}
        text={m.text}
        subtle={m.subtle}
        primary={m.primary}
        tertiary={m.tertiary}
        danger={m.danger}
        surface={m.surface}
        outlineVariant={m.outlineVariant}
        paddingBottom={Math.max(16, m.insets.bottom)}
        sheetMaxHeight={m.sheetModalMaxHeight}
        toastTop={m.insets.top + 8}
        fabBottom={m.baseBottomAnim}
        fabDisabled={!m.hasAccounts}
        fabBusy={m.isPickingImage}
        onPressFab={() => {
          void m.handleOpenComposer();
        }}
        onLongPressFab={() => {
          if (!m.isPickingImage) void m.openAlbumScanFlow();
        }}
        budgetAdjustVisible={m.isBudgetAdjustVisible}
        onCloseBudgetAdjust={m.closeBudgetAdjust}
        budgetScopeLabel={m.budgetUiScopeShort}
        budgetAmount={m.budgetPreviewTotal}
        netWorthAmount={m.netTotalForTrend}
        budgetRefreshDay={m.budgetRefreshDayDraft}
        onChangeBudgetRefreshDay={m.setBudgetRefreshDayDraft}
        budgetUsedAmount={m.monthlyBudgetExpense}
        budgetUsedPercent={
          m.budgetPreviewTotal > 0
            ? Math.min(100, (m.monthlyBudgetExpense / m.budgetPreviewTotal) * 100)
            : 0
        }
        todayAvailable={m.isTodayBudgetOver ? 0 : m.todayAvailableAmount}
        todayRingPct={m.todayAvailableRingPct}
        scheduledDeduction={m.scheduledBudgetDeduction}
        hasSavedBudget={m.currentMonthKey in m.monthBudgetSettings}
        budgetAiHint={m.budgetAdjustAiHint}
        budgetAiSuggestLoading={m.budgetAiSuggestLoading}
        onBudgetAiSuggest={() => {
          void m.handleBudgetAiSuggest();
        }}
        budgetAiAutoApplyEnabled={m.budgetAiAutoApplyEnabled}
        onToggleBudgetAiAutoApply={m.handleToggleBudgetAiAutoApply}
        onChangeBudget={m.handleBudgetSliderChange}
        onManageScheduled={() => {
          m.closeBudgetAdjust();
          router.push('/scheduled-expenses');
        }}
        onResetBudget={m.handleResetBudgetAdjust}
        onSaveBudget={m.handleSaveBudgetAdjust}
        todayHintVisible={m.isTodayBudgetHintVisible}
        onCloseTodayHint={() => m.setIsTodayBudgetHintVisible(false)}
        showNetAmounts={m.showNetAmounts}
        hiddenAmountText={m.hiddenAmountText}
        formatCurrency={m.formatCurrencyWithDecimals}
        todayBudgetSurplusAmount={m.todayBudgetSurplusAmount}
        budgetUiScopeShort={m.budgetUiScopeShort}
        isTodayBudgetOver={m.isTodayBudgetOver}
        todayBudgetOverAmount={m.todayBudgetOverAmount}
        todayAvailableAmount={m.todayAvailableAmount}
        dailyBudgetAmount={m.dailyBudgetAmount}
        todayBudgetExpenseTotal={m.todayBudgetExpenseTotal}
        todayBudgetDailyExplain={m.todayBudgetDailyExplain}
        autoLedgerToastVisible={m.autoLedgerToastVisible}
        autoLedgerToastMessage={m.autoLedgerToastMessage}
        autoLedgerCancelId={m.pendingAutoLedgers[0]?.id ?? null}
        onCancelAutoLedger={m.cancelPendingAutoLedger}
      />
    </SafeAreaView>
  );
}
