/**
 * 财务页顶区：预算结余卡 + 今日可用环（纯展示）。
 * 储蓄目标区由 Screen 通过 savingsSlot 传入。
 */
import { FoldCountUpText } from '@/hooks/fold-motion';
import { InboxSourceDot } from '@/components/ui/inbox-source-dot';
import { Shadows } from '@/constants/design-tokens';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

export type FinanceBudgetTopCardProps = {
  atmosphereShellBg: string;
  atmosphereShellBorder: string;
  atmosphereActive: boolean;
  foldAnimate: boolean;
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
  monoFontFamily: string;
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
  onPressAdjustBudget: () => void;
  onToggleShowAmounts: () => void;
  onPressTodayHint: () => void;
  savingsSlot: React.ReactNode;
};

export function FinanceBudgetTopCard({
  atmosphereShellBg,
  atmosphereShellBorder,
  atmosphereActive,
  foldAnimate,
  showNetAmounts,
  hiddenAmountText,
  budgetUiScopeShort,
  budgetLabelColor,
  budgetAmountColor,
  budgetAmountSoftColor,
  budgetFootColor,
  budgetTrackColor,
  budgetRingTrackColor,
  budgetSurplusAmount,
  budgetUsedPercent,
  budgetTotalAmount,
  budgetPeriodCountdownLabel,
  monoFontFamily,
  ffAmber,
  ffClay,
  ffRingStroke,
  isTodayBudgetOver,
  todayBudgetUsagePct,
  todayAvailableAmount,
  todayBudgetOverAmount,
  todayBudgetExpenseTotal,
  hasBudgetInboxBadge,
  formatCurrency,
  onPressAdjustBudget,
  onToggleShowAmounts,
  onPressTodayHint,
  savingsSlot,
}: FinanceBudgetTopCardProps) {
  const ringSize = 72;
  const stroke = 5;
  const r = (ringSize - stroke) / 2;
  const c = 2 * Math.PI * r;
  const usage = isTodayBudgetOver ? 1 : todayBudgetUsagePct;
  const dash = c * usage;
  const ringProg = isTodayBudgetOver ? ffClay : ffRingStroke;

  return (
    <View
      style={[
        styles.budgetSavingsMerged,
        {
          backgroundColor: atmosphereShellBg,
          borderColor: atmosphereShellBorder,
        },
        atmosphereActive ? null : Shadows.card,
      ]}>
      <Pressable
        onPress={onPressAdjustBudget}
        style={({ pressed }) => [styles.budgetCardFoldInner, { opacity: pressed ? 0.96 : 1 }]}
        accessibilityRole="button"
        accessibilityLabel={hasBudgetInboxBadge ? '调整预算，有未读提醒' : '调整预算'}>
        <InboxSourceDot visible={hasBudgetInboxBadge} size={8} style={{ top: 2, right: 2 }} />
        <View style={styles.budgetFoldMain}>
          <View style={styles.budgetFoldLabelRow}>
            <Text style={[styles.budgetFoldLabel, { color: budgetLabelColor }]}>
              {budgetUiScopeShort}预算结余
            </Text>
            <Pressable
              onPress={onToggleShowAmounts}
              hitSlop={8}
              style={({ pressed }) => [styles.budgetMiniEye, pressed && { opacity: 0.75 }]}
              accessibilityRole="button"
              accessibilityLabel={showNetAmounts ? '隐藏金额' : '显示金额'}>
              <MaterialIcons
                name={showNetAmounts ? 'visibility' : 'visibility-off'}
                size={12}
                color={budgetLabelColor}
              />
            </Pressable>
          </View>
          <View style={styles.budgetFoldAmountRow}>
            {showNetAmounts ? (
              <FoldCountUpText
                value={budgetSurplusAmount}
                animate={foldAnimate}
                duration={760}
                textStyle={[
                  styles.budgetFoldAmount,
                  { color: budgetAmountColor, fontFamily: monoFontFamily },
                ]}
                formatter={(n) => formatCurrency(n)}
              />
            ) : (
              <Text
                style={[
                  styles.budgetFoldAmount,
                  { color: budgetAmountColor, fontFamily: monoFontFamily },
                ]}>
                {hiddenAmountText}
              </Text>
            )}
          </View>
          <View style={styles.budgetFoldProgress}>
            <View style={[styles.budgetFoldTrack, { backgroundColor: budgetTrackColor }]}>
              <View
                style={[
                  styles.budgetFoldFill,
                  { width: `${budgetUsedPercent}%`, backgroundColor: ffAmber },
                ]}
              />
            </View>
            <View style={styles.budgetFoldFoot}>
              <Text style={[styles.budgetFoldFootText, { color: budgetFootColor }]}>
                已用{' '}
                <Text style={{ color: budgetAmountSoftColor, fontWeight: '700' }}>
                  {showNetAmounts ? `${Math.round(budgetUsedPercent)}%` : '--'}
                </Text>
                {' · '}
                {budgetPeriodCountdownLabel}
              </Text>
              <Text style={[styles.budgetFoldFootText, { color: budgetFootColor }]}>
                月预算{' '}
                <Text style={{ color: budgetAmountSoftColor, fontWeight: '700' }}>
                  {showNetAmounts ? formatCurrency(budgetTotalAmount) : hiddenAmountText}
                </Text>
              </Text>
            </View>
          </View>
        </View>
        <Pressable
          onPress={onPressTodayHint}
          style={styles.budgetFoldRingCol}
          accessibilityRole="button"
          accessibilityLabel="查看今日可用说明">
          <View
            style={{
              width: ringSize,
              height: ringSize,
              alignItems: 'center',
              justifyContent: 'center',
            }}>
            <Svg
              width={ringSize}
              height={ringSize}
              viewBox={`0 0 ${ringSize} ${ringSize}`}
              style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
              <Circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={r}
                stroke={budgetRingTrackColor}
                strokeWidth={stroke}
                fill="none"
              />
              <Circle
                cx={ringSize / 2}
                cy={ringSize / 2}
                r={r}
                stroke={ringProg}
                strokeWidth={stroke}
                fill="none"
                strokeDasharray={`${dash} ${c}`}
                strokeLinecap="round"
              />
            </Svg>
            <View style={styles.budgetRingCenter}>
              <Text
                style={[
                  styles.budgetFoldRingValue,
                  {
                    color: isTodayBudgetOver ? ffClay : budgetAmountColor,
                    fontFamily: monoFontFamily,
                  },
                ]}
                numberOfLines={1}>
                {showNetAmounts
                  ? formatCurrency(isTodayBudgetOver ? todayBudgetOverAmount : todayAvailableAmount)
                  : hiddenAmountText}
              </Text>
              <Text style={[styles.budgetFoldRingLabel, { color: budgetFootColor }]}>
                {isTodayBudgetOver ? '超出预算' : '今日可用'}
              </Text>
            </View>
          </View>
          <View style={styles.budgetFoldRingCap}>
            <View style={[styles.foldDot, { backgroundColor: ffAmber }]} />
            <Text style={{ color: budgetLabelColor, fontSize: 10 }}>
              今日已用{' '}
              {showNetAmounts ? formatCurrency(todayBudgetExpenseTotal) : hiddenAmountText}
            </Text>
          </View>
        </Pressable>
      </Pressable>

      <View style={[styles.budgetSavingsDivider, { backgroundColor: atmosphereShellBorder }]} />
      {savingsSlot}
    </View>
  );
}

const styles = StyleSheet.create({
  budgetSavingsMerged: {
    position: 'relative',
    borderRadius: 20,
    borderWidth: 1,
    paddingVertical: 12,
    paddingHorizontal: 13,
    overflow: 'hidden',
    gap: 0,
  },
  budgetCardFoldInner: {
    position: 'relative',
    flexDirection: 'row',
    gap: 8,
  },
  budgetSavingsDivider: {
    height: StyleSheet.hairlineWidth,
    marginTop: 10,
    marginBottom: 2,
    opacity: 0.9,
  },
  budgetFoldMain: { flex: 1, minWidth: 0, gap: 6 },
  budgetFoldLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  budgetFoldLabel: { fontSize: 11, fontWeight: '600', letterSpacing: 0.6 },
  budgetMiniEye: {
    width: 19,
    height: 19,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,255,255,0.06)',
  },
  budgetFoldAmountRow: { marginTop: 2 },
  budgetFoldAmount: { fontSize: 28, fontWeight: '700', letterSpacing: -0.4 },
  budgetFoldProgress: { marginTop: 4, gap: 6 },
  budgetFoldTrack: { height: 4, borderRadius: 4, overflow: 'hidden' },
  budgetFoldFill: { height: '100%', borderRadius: 4 },
  budgetFoldFoot: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  budgetFoldFootText: { fontSize: 10, fontWeight: '500' },
  budgetFoldRingCol: {
    width: 88,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 2,
    gap: 5,
  },
  budgetFoldRingValue: { fontSize: 13, fontWeight: '700', lineHeight: 16 },
  budgetFoldRingLabel: { fontSize: 9, fontWeight: '600', marginTop: 2, letterSpacing: 0.3 },
  budgetFoldRingCap: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  foldDot: { width: 5, height: 5, borderRadius: 3 },
  budgetRingCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
    maxWidth: 78,
  },
});
