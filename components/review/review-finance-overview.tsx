/**
 * 复盘财务「总览」：收入 / 支出 / 净额 + 笔数。
 * 日卡片对齐移动端设计稿：今日净额主指标 + 三列 mini + 最大支出页脚。
 */
import { useFoldTheme } from '@/components/review/fold-ui';
import type { ReviewDayFacts, ReviewDayFinanceTxn, ReviewFactsScope } from '@/lib/review/review-day-facts';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

function formatMoney(n: number): string {
  const abs = Math.abs(n);
  const rounded = Math.round(abs * 100) / 100;
  const body = Number.isInteger(rounded) ? String(Math.round(rounded)) : rounded.toFixed(2);
  return `¥${body}`;
}

function formatMoneySigned(n: number): string {
  if (n > 0) return `+${formatMoney(n)}`;
  if (n < 0) return `-${formatMoney(Math.abs(n))}`;
  return formatMoney(0);
}

/** 主指标：+86 / -12 / 0（不带 ¥，单位另写） */
function formatNetPrimary(n: number): string {
  const abs = Math.abs(n);
  const rounded = Math.round(abs * 100) / 100;
  const body = Number.isInteger(rounded) ? String(Math.round(rounded)) : rounded.toFixed(2);
  if (n > 0) return `+${body}`;
  if (n < 0) return `-${body}`;
  return body;
}

function truncateLabel(s: string, max = 8): string {
  const t = s.trim();
  if (t.length <= max) return t;
  return `${t.slice(0, Math.max(1, max - 1))}…`;
}

function maxExpenseTxn(txns: ReviewDayFinanceTxn[]): ReviewDayFinanceTxn | null {
  const expenses = txns.filter(t => t.typeLabel === '支出');
  if (expenses.length === 0) return null;
  return expenses.reduce((a, b) => (b.amount > a.amount ? b : a));
}

function MiniStat({
  value,
  label,
  emphasize,
}: {
  value: string;
  label: string;
  emphasize?: boolean;
}) {
  const { fold } = useFoldTheme();
  return (
    <View style={[styles.miniStat, { backgroundColor: fold.paper2 }]}>
      <Text
        style={[styles.miniStatValue, { color: emphasize ? fold.pine : fold.ink }]}
        maxFontSizeMultiplier={1.2}>
        {value}
      </Text>
      <Text style={[styles.miniStatLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </View>
  );
}

function DailyPrimary({
  net,
  txnCount,
  transferOnly,
}: {
  net: number;
  txnCount: number;
  transferOnly: boolean;
}) {
  const { fold } = useFoldTheme();
  const caption = transferOnly
    ? '今日仅有转账 · 转账不计入净额'
    : '收入减支出 · 转账不计入净额';

  return (
    <View style={styles.primary}>
      <View style={styles.primaryMain}>
        <View style={styles.primaryNumRow}>
          <Text style={[styles.primaryNum, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
            {formatNetPrimary(net)}
          </Text>
          <Text style={[styles.primaryNumSuffix, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            {' '}
            元 · 今日净额
          </Text>
        </View>
        <Text style={[styles.primaryCaption, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          {caption}
        </Text>
      </View>
      <View style={styles.sideStat}>
        <Text style={[styles.sideStatValue, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
          {txnCount} 笔
        </Text>
        <Text style={[styles.sideStatLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          今日流水
        </Text>
      </View>
    </View>
  );
}

function DailyFoot({
  maxExpense,
  transferOnly,
  empty,
}: {
  maxExpense: ReviewDayFinanceTxn | null;
  transferOnly: boolean;
  empty: boolean;
}) {
  const { fold } = useFoldTheme();
  let left: React.ReactNode;
  if (empty) {
    left = (
      <Text style={[styles.footLeft, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
        今天还没有记账
      </Text>
    );
  } else if (maxExpense) {
    const label = truncateLabel(maxExpense.category || maxExpense.name || '支出');
    left = (
      <Text style={[styles.footLeft, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
        最大支出{' '}
        <Text style={{ color: fold.pine, fontWeight: '600' }}>
          {label} · {formatMoney(maxExpense.amount)}
        </Text>
      </Text>
    );
  } else if (transferOnly) {
    left = (
      <Text style={[styles.footLeft, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
        今日 <Text style={{ color: fold.pine, fontWeight: '600' }}>仅有转账</Text>
      </Text>
    );
  } else {
    left = (
      <Text style={[styles.footLeft, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
        暂无支出
      </Text>
    );
  }

  return (
    <View style={[styles.foot, { borderTopColor: fold.line }]}>
      {left}
      <Text style={[styles.footRight, { color: fold.pine }]} maxFontSizeMultiplier={1.2}>
        查看详情 →
      </Text>
    </View>
  );
}

export function ReviewFinanceOverview({
  finance,
  scope = 'daily',
  compact = true,
  showFoot = false,
}: {
  finance: ReviewDayFacts['finance'] | null;
  scope?: ReviewFactsScope;
  /** 卡片内更紧凑（日 tab 卡） */
  compact?: boolean;
  /** 日卡片页脚：最大支出 + 查看详情 */
  showFoot?: boolean;
}) {
  const f = finance ?? { income: 0, expense: 0, net: 0, txns: [] };
  const txnCount = f.txns.length;
  const empty = txnCount === 0 && f.income <= 0 && f.expense <= 0;
  const transferOnly = !empty && f.income <= 0 && f.expense <= 0 && txnCount > 0;
  const maxExpense = maxExpenseTxn(f.txns);

  // 日卡设计稿；周/月暂复用同一三列（主文案仍按日口径时仅日卡入口调用）
  void scope;

  return (
    <View style={compact ? styles.rootCard : styles.root}>
      <DailyPrimary net={f.net} txnCount={txnCount} transferOnly={transferOnly} />
      <View style={styles.miniRow}>
        <MiniStat value={formatMoney(f.income)} label="收入" />
        <MiniStat value={formatMoney(f.expense)} label="支出" />
        <MiniStat value={formatMoneySigned(f.net)} label="净额" emphasize={f.net !== 0} />
      </View>
      {showFoot ? (
        <DailyFoot maxExpense={maxExpense} transferOnly={transferOnly} empty={empty} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  rootCard: { gap: 10, marginTop: 2 },
  primary: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2,
  },
  primaryMain: { flex: 1, minWidth: 0 },
  primaryNumRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' },
  primaryNum: {
    fontSize: 25,
    fontWeight: '700',
    letterSpacing: -0.8,
    lineHeight: 28,
  },
  primaryNumSuffix: {
    fontSize: 10,
    fontWeight: '500',
  },
  primaryCaption: {
    fontSize: 9,
    marginTop: 5,
  },
  sideStat: { alignItems: 'flex-end', flexShrink: 0 },
  sideStatValue: { fontSize: 13, fontWeight: '700' },
  sideStatLabel: { fontSize: 9, marginTop: 2 },
  miniRow: {
    flexDirection: 'row',
    gap: 7,
  },
  miniStat: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 11,
  },
  miniStatValue: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 3,
  },
  miniStatLabel: {
    fontSize: 9,
  },
  foot: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 2,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footLeft: { fontSize: 9, flex: 1, paddingRight: 8 },
  footRight: { fontSize: 9, fontWeight: '600', flexShrink: 0 },
});
