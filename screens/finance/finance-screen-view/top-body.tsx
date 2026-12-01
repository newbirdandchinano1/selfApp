/** 财务 Tab 顶区组装：预算/储蓄/净资产（7.C.1） */
import { FinanceSavingsGoalBlock } from '@/components/finance/finance-savings-goal-block';
import { FinanceTopPane } from '@/components/finance/finance-top-pane';
import { InboxSourceDot } from '@/components/ui/inbox-source-dot';
import { acknowledgeInboxSources } from '@/hooks/bridges/repositories/notifications/notification-inbox';
import { router } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import type { GestureType } from 'react-native-gesture-handler';

export type FinanceScreenTopBodyProps = {
  foldAnimate: boolean;
  initialFinanceLoadPending: boolean;
  // budget card
  atmosphereShellBg: string;
  atmosphereShellBorder: string;
  atmosphereActive: boolean;
  showNetAmounts: boolean;
  hiddenAmountText: string;
  budgetUiScopeShort: string;
  budgetLabelColor: string;
  budgetAmountColor: string;
  budgetAmountSoftColor: string;
  budgetFootColor: string;
  budgetTrackColor: string;
  budgetRingTrackColor: string;
  budgetSurplusAmount: number;
  budgetUsedPercent: number;
  budgetTotalAmount: number;
  budgetPeriodCountdownLabel: string;
  monoFont?: string;
  ffAmber: string;
  ffClay: string;
  ffRingStroke: string;
  isTodayBudgetOver: boolean;
  todayBudgetUsagePct: number;
  todayAvailableAmount: number;
  todayBudgetOverAmount: number;
  todayBudgetExpenseTotal: number;
  hasBudgetInboxBadge: boolean;
  formatCurrency: (n: number) => string;
  openBudgetAdjust: () => void;
  setShowNetAmounts: (fn: (prev: boolean) => boolean) => void;
  setIsTodayBudgetHintVisible: (v: boolean) => void;
  // savings
  hasSavingsBadge: boolean;
  netTotalForTrend: number;
  today: Date;
  isDark: boolean;
  text: string;
  subtle: string;
  primary: string;
  surface: string;
  surfaceMuted: string;
  primaryMuted: string;
  danger: string;
  secondary: string;
  outlineVariant: string;
  tertiary: string;
  scheduledWithholdingRemaining: number;
  calendarTodayYmd: string;
  dayBoundaryHour: number;
  dayBoundaryMinute: number;
  setSavingsGoalTargetDate: (d: string | null) => void;
  // net worth
  surfaceSubtle: string;
  displayedNetWorthAmount: number;
  totalAssetsAmount: number;
  totalLiabilitiesAbsAmount: number;
  isSelectedNetTrendToday: boolean;
  selectedNetTrend: any;
  ffSage: string;
  ffPine3: string;
  ffCard: string;
  trendChartGeometry: any;
  selectedNetTrendChartPoint: any;
  scrubGesture: GestureType;
  trendChartPlotWidthRef: { current: number };
  budgetCardNetExpanded: boolean;
  setBudgetCardNetExpanded: (fn: (v: boolean) => boolean) => void;
  monthlyIncomeText: string;
  monthlyExpenseText: string;
  monthlySurplusText: string;
  monthlySurplusColor: string;
  savingRateText: string;
  ink2: string;
};

export function FinanceScreenTopBody(p: FinanceScreenTopBodyProps) {
  return (
    <FinanceTopPane
      riseInAnimate={p.foldAnimate && !p.initialFinanceLoadPending}
      budget={{
        atmosphereShellBg: p.atmosphereShellBg,
        atmosphereShellBorder: p.atmosphereShellBorder,
        atmosphereActive: p.atmosphereActive,
        foldAnimate: p.foldAnimate,
        showNetAmounts: p.showNetAmounts,
        hiddenAmountText: p.hiddenAmountText,
        budgetUiScopeShort: p.budgetUiScopeShort,
        budgetLabelColor: p.budgetLabelColor,
        budgetAmountColor: p.budgetAmountColor,
        budgetAmountSoftColor: p.budgetAmountSoftColor,
        budgetFootColor: p.budgetFootColor,
        budgetTrackColor: p.budgetTrackColor,
        budgetRingTrackColor: p.budgetRingTrackColor,
        budgetSurplusAmount: p.budgetSurplusAmount,
        budgetUsedPercent: p.budgetUsedPercent,
        budgetTotalAmount: p.budgetTotalAmount,
        budgetPeriodCountdownLabel: p.budgetPeriodCountdownLabel,
        monoFontFamily: p.monoFont,
        ffAmber: p.ffAmber,
        ffClay: p.ffClay,
        ffRingStroke: p.ffRingStroke,
        isTodayBudgetOver: p.isTodayBudgetOver,
        todayBudgetUsagePct: p.todayBudgetUsagePct,
        todayAvailableAmount: p.todayAvailableAmount,
        todayBudgetOverAmount: p.todayBudgetOverAmount,
        todayBudgetExpenseTotal: p.todayBudgetExpenseTotal,
        hasBudgetInboxBadge: p.hasBudgetInboxBadge,
        formatCurrency: p.formatCurrency,
        onPressAdjustBudget: p.openBudgetAdjust,
        onToggleShowAmounts: () => p.setShowNetAmounts((prev) => !prev),
        onPressTodayHint: () => p.setIsTodayBudgetHintVisible(true),
      }}
      savingsSlot={
        <View style={{ position: 'relative' }}>
          <InboxSourceDot
            visible={p.hasSavingsBadge}
            size={8}
            style={{ top: 4, right: 0, zIndex: 3 }}
          />
          <FinanceSavingsGoalBlock
            embedded
            currentNetWorth={p.netTotalForTrend}
            today={p.today}
            showAmounts={p.showNetAmounts}
            hiddenAmountText={p.hiddenAmountText}
            formatCurrency={p.formatCurrency}
            isDark={p.isDark}
            text={p.text}
            subtle={p.subtle}
            primary={p.primary}
            surface={p.surface}
            surfaceMuted={p.surfaceMuted}
            primaryMuted={p.primaryMuted}
            danger={p.danger}
            secondary={p.secondary}
            outlineVariant={p.outlineVariant}
            tertiary={p.tertiary}
            onOpenEditor={() => {
              void acknowledgeInboxSources({ anchors: ['savings'] });
            }}
            scheduledDrainUntilTarget={p.scheduledWithholdingRemaining}
            scheduledBudgetDeduction={p.scheduledWithholdingRemaining}
            logicalTodayYmd={p.calendarTodayYmd}
            dayBoundaryHour={p.dayBoundaryHour}
            dayBoundaryMinute={p.dayBoundaryMinute}
            onGoalChange={(g) => p.setSavingsGoalTargetDate(g?.targetDate ?? null)}
          />
        </View>
      }
      netWorth={{
        atmosphereShellBg: p.atmosphereShellBg,
        atmosphereShellBorder: p.atmosphereShellBorder,
        subtle: p.subtle,
        primary: p.primary,
        surfaceMuted: p.surfaceMuted,
        outlineVariant: p.outlineVariant,
        surfaceSubtle: p.surfaceSubtle,
        text: p.text,
        monoFontFamily: p.monoFont,
        showNetAmounts: p.showNetAmounts,
        hiddenAmountText: p.hiddenAmountText,
        displayedNetWorthAmount: p.displayedNetWorthAmount,
        totalAssetsAmount: p.totalAssetsAmount,
        totalLiabilitiesAbsAmount: p.totalLiabilitiesAbsAmount,
        isSelectedNetTrendToday: p.isSelectedNetTrendToday,
        selectedNetTrend: p.selectedNetTrend,
        formatCurrency: p.formatCurrency,
        ffSage: p.ffSage,
        ffPine3: p.ffPine3,
        ffAmber: p.ffAmber,
        ffCard: p.ffCard,
        isDark: p.isDark,
        trendChartGeometry: p.trendChartGeometry,
        selectedNetTrendChartPoint: p.selectedNetTrendChartPoint,
        scrubGesture: p.scrubGesture,
        onTrendPlotLayout: (e) => {
          p.trendChartPlotWidthRef.current = e.nativeEvent.layout.width;
        },
        onToggleShowAmounts: () => p.setShowNetAmounts((prev) => !prev),
        onPressStats: () => router.push('/finance-stats'),
        budgetCardNetExpanded: p.budgetCardNetExpanded,
        onToggleNetExpanded: () => p.setBudgetCardNetExpanded((v) => !v),
        monthlyIncomeText: p.monthlyIncomeText,
        monthlyExpenseText: p.monthlyExpenseText,
        monthlySurplusText: p.monthlySurplusText,
        monthlySurplusColor: p.monthlySurplusColor,
        savingRateText: p.savingRateText,
        ink2: p.ink2,
      }}
    />
  );
}
