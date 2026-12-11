/**
 * 财务页剩余浮层壳：FAB、预算编辑 Sheet、今日可用说明（金额脱敏）、自动记账 toast。
 */
import { FinanceFoldBudgetSheet } from '@/components/finance/finance-fold-budget-sheet';
import { FinanceFoldRecordFab } from '@/components/finance/finance-fold-record-sheet';
import type { FinanceFoldPalette } from '@/constants/finance-fold-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export type FinancePageOverlaysProps = {
  ff: FinanceFoldPalette;
  isDark: boolean;
  text: string;
  subtle: string;
  primary: string;
  tertiary: string;
  danger: string;
  surface: string;
  outlineVariant: string;
  paddingBottom: number;
  sheetMaxHeight: number;
  toastTop: number;

  // FAB
  fabBottom: number | Animated.Value | Animated.AnimatedInterpolation<number>;
  fabDisabled: boolean;
  fabBusy: boolean;
  onPressFab: () => void;
  onLongPressFab: () => void;

  // 预算编辑
  budgetAdjustVisible: boolean;
  onCloseBudgetAdjust: () => void;
  budgetScopeLabel: string;
  budgetAmount: number;
  /** 预算滑杆上限 = 当前净资产 */
  netWorthAmount: number;
  budgetRefreshDay: number;
  onChangeBudgetRefreshDay: (day: number) => void;
  budgetUsedAmount: number;
  budgetUsedPercent: number;
  todayAvailable: number;
  todayRingPct: number;
  scheduledDeduction: number;
  hasSavedBudget: boolean;
  budgetAiHint: string;
  budgetAiSuggestLoading: boolean;
  onBudgetAiSuggest: () => void;
  budgetAiAutoApplyEnabled: boolean;
  onToggleBudgetAiAutoApply: () => void;
  onChangeBudget: (amount: number) => void;
  onManageScheduled: () => void;
  onResetBudget: () => void;
  onSaveBudget: () => void;

  // 今日可用说明（金额脱敏）
  todayHintVisible: boolean;
  onCloseTodayHint: () => void;
  showNetAmounts: boolean;
  hiddenAmountText: string;
  formatCurrency: (n: number) => string;
  todayBudgetSurplusAmount: number;
  budgetUiScopeShort: string;
  isTodayBudgetOver: boolean;
  todayBudgetOverAmount: number;
  todayAvailableAmount: number;
  dailyBudgetAmount: number;
  todayBudgetExpenseTotal: number;
  todayBudgetDailyExplain: string;

  // 自动记账 toast
  autoLedgerToastVisible: boolean;
  autoLedgerToastMessage: string;
  autoLedgerCancelId: string | null;
  onCancelAutoLedger: (id: string) => void;
};

export function FinancePageOverlays({
  ff,
  isDark,
  text,
  subtle,
  primary,
  tertiary,
  danger,
  surface,
  outlineVariant,
  paddingBottom,
  sheetMaxHeight,
  toastTop,
  fabBottom,
  fabDisabled,
  fabBusy,
  onPressFab,
  onLongPressFab,
  budgetAdjustVisible,
  onCloseBudgetAdjust,
  budgetScopeLabel,
  budgetAmount,
  netWorthAmount,
  budgetRefreshDay,
  onChangeBudgetRefreshDay,
  budgetUsedAmount,
  budgetUsedPercent,
  todayAvailable,
  todayRingPct,
  scheduledDeduction,
  hasSavedBudget,
  budgetAiHint,
  budgetAiSuggestLoading,
  onBudgetAiSuggest,
  budgetAiAutoApplyEnabled,
  onToggleBudgetAiAutoApply,
  onChangeBudget,
  onManageScheduled,
  onResetBudget,
  onSaveBudget,
  todayHintVisible,
  onCloseTodayHint,
  showNetAmounts,
  hiddenAmountText,
  formatCurrency,
  todayBudgetSurplusAmount,
  budgetUiScopeShort,
  isTodayBudgetOver,
  todayBudgetOverAmount,
  todayAvailableAmount,
  dailyBudgetAmount,
  todayBudgetExpenseTotal,
  todayBudgetDailyExplain,
  autoLedgerToastVisible,
  autoLedgerToastMessage,
  autoLedgerCancelId,
  onCancelAutoLedger,
}: FinancePageOverlaysProps) {
  return (
    <>
      <FinanceFoldRecordFab
        ff={ff}
        bottom={fabBottom}
        disabled={fabDisabled}
        busy={fabBusy}
        isDark={isDark}
        onPress={onPressFab}
        onLongPress={onLongPressFab}
      />

      <Modal
        visible={budgetAdjustVisible}
        animationType="fade"
        transparent
        onRequestClose={onCloseBudgetAdjust}>
        <FinanceFoldBudgetSheet
          visible={budgetAdjustVisible}
          ff={ff}
          isDark={isDark}
          paddingBottom={paddingBottom}
          maxHeight={sheetMaxHeight}
          scopeLabel={budgetScopeLabel}
          budgetAmount={budgetAmount}
          netWorthAmount={netWorthAmount}
          refreshDay={budgetRefreshDay}
          onChangeRefreshDay={onChangeBudgetRefreshDay}
          budgetUsedAmount={budgetUsedAmount}
          budgetUsedPercent={budgetUsedPercent}
          todayAvailable={todayAvailable}
          todayRingPct={todayRingPct}
          scheduledDeduction={scheduledDeduction}
          hasSavedBudget={hasSavedBudget}
          aiHint={budgetAiHint}
          aiSuggestLoading={budgetAiSuggestLoading}
          onAiSuggest={onBudgetAiSuggest}
          aiAutoApplyEnabled={budgetAiAutoApplyEnabled}
          onToggleAiAutoApply={onToggleBudgetAiAutoApply}
          onClose={onCloseBudgetAdjust}
          onChangeBudget={onChangeBudget}
          onManageScheduled={onManageScheduled}
          onReset={onResetBudget}
          onSave={onSaveBudget}
        />
      </Modal>

      <Modal
        visible={todayHintVisible}
        animationType="slide"
        transparent
        onRequestClose={onCloseTodayHint}>
        <View style={styles.budgetModalOverlayInner}>
          <Pressable style={styles.sheetBackdrop} onPress={onCloseTodayHint} />
          <View
            style={[
              styles.budgetDetailsSheet,
              { paddingBottom: Math.max(24, paddingBottom), backgroundColor: surface },
            ]}>
            <View style={styles.budgetDetailsHeader}>
              <Text style={[styles.budgetDetailsTitle, { color: text }]}>今日可用与剩余预算</Text>
              <Pressable
                onPress={onCloseTodayHint}
                style={({ pressed }) => [styles.closeBtn, pressed && { opacity: 0.75 }]}
                accessibilityRole="button"
                accessibilityLabel="关闭">
                <MaterialIcons name="close" size={22} color={subtle} />
              </Pressable>
            </View>

            <View style={styles.budgetHintBody}>
              <View
                style={[
                  styles.budgetHintCard,
                  {
                    backgroundColor: isDark ? 'rgba(148,163,184,0.12)' : '#f7f9fd',
                    borderColor: outlineVariant,
                  },
                ]}>
                <View style={[styles.budgetHintAccent, { backgroundColor: primary }]} />
                <View
                  style={[
                    styles.budgetHintIconWrap,
                    {
                      backgroundColor: isDark
                        ? 'rgba(169,199,185, 0.14)'
                        : 'rgba(30,57,50, 0.09)',
                    },
                  ]}>
                  <MaterialIcons name="account-balance-wallet" size={22} color={primary} />
                </View>
                <View style={styles.budgetHintTextCol}>
                  <Text style={[styles.budgetHintLabel, { color: subtle }]}>剩余预算</Text>
                  <Text style={[styles.budgetHintValue, { color: text }]}>
                    {showNetAmounts ? formatCurrency(todayBudgetSurplusAmount) : hiddenAmountText}
                  </Text>
                  <Text style={[styles.budgetHintExplain, { color: subtle }]}>
                    {budgetUiScopeShort}
                    预算总额含基数与计入预算的收入，减去本周期已计入预算的支出；可在预算详情中手动校正结余。计入预算的收入会增加总额；标记为「不计入预算」的支出不会减少剩余预算。
                  </Text>
                </View>
              </View>

              <View
                style={[
                  styles.budgetHintCard,
                  {
                    backgroundColor: isDark ? 'rgba(148,163,184,0.12)' : '#f7f9fd',
                    borderColor: outlineVariant,
                  },
                ]}>
                <View style={[styles.budgetHintAccent, { backgroundColor: tertiary }]} />
                <View
                  style={[
                    styles.budgetHintIconWrap,
                    {
                      backgroundColor: isDark
                        ? 'rgba(251, 191, 36, 0.14)'
                        : 'rgba(130, 81, 0, 0.09)',
                    },
                  ]}>
                  <MaterialIcons name="pie-chart" size={22} color={tertiary} />
                </View>
                <View style={styles.budgetHintTextCol}>
                  <Text style={[styles.budgetHintLabel, { color: subtle }]}>
                    {isTodayBudgetOver ? '今日超出预算' : '今日可用预算'}
                  </Text>
                  <Text
                    style={[
                      styles.budgetHintValue,
                      { color: isTodayBudgetOver ? danger : primary },
                    ]}>
                    {showNetAmounts
                      ? formatCurrency(
                          isTodayBudgetOver ? todayBudgetOverAmount : todayAvailableAmount,
                        )
                      : hiddenAmountText}
                  </Text>
                  {showNetAmounts ? (
                    <View
                      style={[
                        styles.budgetHintMetaCapsule,
                        {
                          backgroundColor: isTodayBudgetOver
                            ? isDark
                              ? 'rgba(248,113,113,0.14)'
                              : '#fef2f2'
                            : isDark
                              ? 'rgba(169,199,185,0.14)'
                              : '#eef2fb',
                        },
                      ]}>
                      <Text
                        style={[
                          styles.budgetHintMetaText,
                          { color: isTodayBudgetOver ? danger : primary },
                        ]}>
                        日均可支配 {formatCurrency(dailyBudgetAmount)} · 今日已用{' '}
                        {formatCurrency(todayBudgetExpenseTotal)}
                        {isTodayBudgetOver
                          ? ` · 超出 ${formatCurrency(todayBudgetOverAmount)}`
                          : ''}
                      </Text>
                    </View>
                  ) : null}
                  <Text style={[styles.budgetHintExplain, { color: subtle }]}>
                    日均可支配按 {todayBudgetDailyExplain} 计算；今日可用 = 日均可支配 −
                    今日已计入预算的支出。
                    {isTodayBudgetOver
                      ? ' 超出日均可支配时，圆环变红并显示超支金额。'
                      : ' 圆环进度表示今日已用占日均可支配的比例。'}
                  </Text>
                </View>
              </View>
            </View>

            <Pressable
              onPress={onCloseTodayHint}
              style={({ pressed }) => [
                styles.budgetDetailsSaveBtn,
                { backgroundColor: tertiary, opacity: pressed ? 0.92 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel="知道了">
              <Text style={styles.budgetDetailsSaveText}>知道了</Text>
            </Pressable>
            <View
              style={[
                styles.budgetDetailsHomeIndicator,
                { backgroundColor: isDark ? '#9ca3af' : '#111827' },
              ]}
            />
          </View>
        </View>
      </Modal>

      {autoLedgerToastVisible ? (
        <View
          pointerEvents="box-none"
          style={[styles.autoLedgerToastWrap, { top: toastTop }]}
          accessibilityLiveRegion="polite">
          <View
            style={[
              styles.autoLedgerToast,
              { backgroundColor: surface, borderColor: outlineVariant },
            ]}>
            <ActivityIndicator size="small" color={tertiary} />
            <Text style={[styles.autoLedgerToastText, { color: text }]} numberOfLines={2}>
              {autoLedgerToastMessage}
            </Text>
            {autoLedgerCancelId ? (
              <Pressable
                onPress={() => onCancelAutoLedger(autoLedgerCancelId)}
                hitSlop={8}
                style={({ pressed }) => [pressed && { opacity: 0.75 }]}
                accessibilityRole="button"
                accessibilityLabel="取消 AI 识别">
                <Text style={[styles.autoLedgerToastCancel, { color: primary }]}>取消</Text>
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  budgetModalOverlayInner: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.25)',
  },
  sheetBackdrop: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 0,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  budgetDetailsSheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    maxWidth: 480,
    alignSelf: 'center',
    width: '100%',
    zIndex: 1,
  },
  budgetDetailsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingTop: 28,
    paddingBottom: 12,
  },
  budgetDetailsTitle: {
    fontSize: 20,
    fontWeight: '600',
    flex: 1,
    paddingRight: 12,
  },
  budgetHintBody: {
    paddingHorizontal: 24,
    gap: 12,
    marginBottom: 20,
  },
  budgetHintCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 16,
    borderWidth: 1,
    paddingVertical: 14,
    paddingRight: 14,
    paddingLeft: 10,
    gap: 10,
    overflow: 'hidden',
  },
  budgetHintAccent: {
    width: 3,
    alignSelf: 'stretch',
    borderRadius: 999,
    marginLeft: 2,
  },
  budgetHintIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  budgetHintTextCol: {
    flex: 1,
    gap: 6,
    minWidth: 0,
  },
  budgetHintLabel: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  budgetHintValue: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  budgetHintMetaCapsule: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
    maxWidth: '100%',
  },
  budgetHintMetaText: {
    fontSize: 11,
    fontWeight: '800',
    lineHeight: 15,
    letterSpacing: 0.1,
  },
  budgetHintExplain: {
    fontSize: 12,
    fontWeight: '500',
    lineHeight: 17,
    opacity: 0.92,
  },
  budgetDetailsSaveBtn: {
    marginHorizontal: 24,
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 12,
  },
  budgetDetailsSaveText: {
    color: '#ffffff',
    fontSize: 16,
    fontWeight: '800',
  },
  budgetDetailsHomeIndicator: {
    width: 128,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 8,
    opacity: 0.35,
  },
  autoLedgerToastWrap: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 100,
    alignItems: 'center',
  },
  autoLedgerToast: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    maxWidth: 400,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 14,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 6,
  },
  autoLedgerToastCancel: {
    fontSize: 14,
    fontWeight: '600',
    marginLeft: 10,
  },
  autoLedgerToastText: {
    flex: 1,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 20,
  },
});
