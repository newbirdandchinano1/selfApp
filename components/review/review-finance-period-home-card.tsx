/**
 * 复盘首页 · 周/月财务维度卡（对齐设计稿：分组柱/净额折线 + 区间汇总三列）。
 */
import { useFoldTheme } from '@/components/review/fold-ui';
import { ReviewFinanceFlowChartPanel } from '@/components/review/review-finance-flow-chart';
import type { ReviewDayFacts } from '@/lib/review/review-day-facts';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

function formatMoney(n: number): string {
  const abs = Math.abs(n);
  const rounded = Math.round(abs * 100) / 100;
  const body = Number.isInteger(rounded) ? String(Math.round(rounded)) : rounded.toFixed(2);
  const [intPart, dec] = body.split('.');
  const withComma = (intPart ?? '0').replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return dec != null ? `¥${withComma}.${dec}` : `¥${withComma}`;
}

function formatMoneySigned(n: number): string {
  if (n > 0) return `+${formatMoney(n)}`;
  if (n < 0) return `-${formatMoney(Math.abs(n))}`;
  return formatMoney(0);
}

function transferDisplayAmount(
  txns: ReviewDayFacts['finance']['txns'],
): number {
  const transfers = txns.filter(t => t.typeLabel === '转账');
  if (transfers.length === 0) return 0;
  const sum = transfers.reduce((s, t) => s + Math.abs(t.amount), 0);
  return transfers.length >= 2 ? sum / 2 : sum;
}

/** 区间汇总：收入 / 支出 / 净额三列（对齐设计稿 mini-stats） */
function PeriodSummaryRow({
  income,
  expense,
  net,
  scope,
}: {
  income: number;
  expense: number;
  net: number;
  scope: 'weekly' | 'monthly';
}) {
  const { fold } = useFoldTheme();
  return (
    <View>
      <View style={styles.summaryHead}>
        <Text style={[styles.summaryTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
          {scope === 'weekly' ? '区间汇总' : '本月汇总'}
        </Text>
        <Text style={[styles.summaryRight, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          {scope === 'weekly' ? '本周' : '累计'}
        </Text>
      </View>
      <View style={styles.miniRow}>
        <View style={[styles.miniStat, { backgroundColor: fold.paper2 }]}>
          <Text style={[styles.miniValue, { color: fold.ink }]} maxFontSizeMultiplier={1.2}>
            {formatMoney(income)}
          </Text>
          <Text style={[styles.miniLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            收入
          </Text>
        </View>
        <View style={[styles.miniStat, { backgroundColor: fold.paper2 }]}>
          <Text style={[styles.miniValue, { color: fold.ink }]} maxFontSizeMultiplier={1.2}>
            {formatMoney(expense)}
          </Text>
          <Text style={[styles.miniLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            支出
          </Text>
        </View>
        <View style={[styles.miniStat, { backgroundColor: fold.paper2 }]}>
          <Text
            style={[styles.miniValue, { color: net !== 0 ? '#5F8A6E' : fold.ink }]}
            maxFontSizeMultiplier={1.2}>
            {formatMoneySigned(net)}
          </Text>
          <Text style={[styles.miniLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            净额
          </Text>
        </View>
      </View>
    </View>
  );
}

export function ReviewFinancePeriodHomeCard({
  facts,
  scope,
}: {
  facts: ReviewDayFacts | null;
  scope: 'weekly' | 'monthly';
}) {
  const { fold } = useFoldTheme();
  const f = facts?.finance ?? { income: 0, expense: 0, net: 0, txns: [] };
  const series = facts?.financeDailySeries ?? [];
  const txnCount = f.txns.length;
  const empty = txnCount === 0 && f.income <= 0 && f.expense <= 0;
  const transferOnly = !empty && f.income <= 0 && f.expense <= 0 && txnCount > 0;
  const transferAmount = transferDisplayAmount(f.txns);
  const daysWithData = f.daysWithData ?? series.filter(p => p.hasFlow).length;

  return (
    <View style={styles.root}>
      {transferOnly ? (
        <View style={[styles.transferOnly, { backgroundColor: fold.paper2, borderColor: fold.line }]}>
          <Text style={[styles.transferOnlyText, { color: fold.ink2 }]} maxFontSizeMultiplier={1.25}>
            仅转账 {formatMoney(transferAmount)}（不计收支）
          </Text>
        </View>
      ) : (
        <>
          <ReviewFinanceFlowChartPanel
            series={series}
            scope={scope}
            embedded
            chartHeight={148}
          />
          <PeriodSummaryRow
            income={f.income}
            expense={f.expense}
            net={f.net}
            scope={scope}
          />
        </>
      )}
      <View style={[styles.foot, { borderTopColor: fold.line }]}>
        <Text style={[styles.footLeft, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          {empty
            ? scope === 'weekly'
              ? '本周没有流水'
              : '本月没有流水'
            : transferOnly
              ? `有记 ${daysWithData} 天 · 仅转账`
              : `有记 ${daysWithData} 天`}
        </Text>
        <Text style={[styles.footRight, { color: fold.pine }]} maxFontSizeMultiplier={1.2}>
          查看详情 →
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10, marginTop: 8 },
  summaryHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  summaryTitle: { fontSize: 12, fontWeight: '700' },
  summaryRight: { fontSize: 9 },
  miniRow: { flexDirection: 'row', gap: 7 },
  miniStat: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 11,
  },
  miniValue: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 3,
    fontVariant: ['tabular-nums'],
  },
  miniLabel: { fontSize: 9 },
  transferOnly: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderStyle: 'dashed',
    paddingVertical: 12,
    paddingHorizontal: 12,
    alignItems: 'center',
  },
  transferOnlyText: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  foot: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footLeft: { fontSize: 9, flex: 1, paddingRight: 8 },
  footRight: { fontSize: 9, fontWeight: '600', flexShrink: 0 },
});
