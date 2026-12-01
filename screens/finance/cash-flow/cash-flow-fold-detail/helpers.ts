import { CASH_FLOW_ICON_TONES, CASH_FLOW_TAG_TONES } from '@/constants/cash-flow-ui';
import type { CashFlowMetrics } from '@/lib/cash-flow/cash-flow-metrics';
import type { CashFlowState } from '@/lib/repositories/cash-flow/cash-flow.types';
import { MaterialIcons } from '@expo/vector-icons';
import type React from 'react';

export function formatMoney(value: number) {
  return `¥${value.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function formatMoney2(value: number) {
  return `¥${Math.abs(value).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatSignedMoney(value: number, asExpense = false) {
  const abs = formatMoney2(value);
  if (asExpense || value < 0) return `-${abs}`;
  if (value > 0) return `+${abs}`;
  return abs;
}

export type CashFlowDetailTab =
  | 'detail_active'
  | 'detail_passive'
  | 'detail_asset'
  | 'detail_liability'
  | 'detail_expense';

export type DetailDeleteAction =
  | { type: 'income'; id: string }
  | { type: 'holding'; id: string }
  | { type: 'expense_line'; id: string };

export type CompositionBar = {
  name: string;
  amount: number;
  color: string;
};

export type DetailItem = {
  id: string;
  name: string;
  sub: string;
  amount: number;
  signedExpense: boolean;
  icon: keyof typeof MaterialIcons.glyphMap;
  iconBg: string;
  iconFg: string;
  deleteAction?: DetailDeleteAction;
};

export type DetailConfig = {
  eyebrow: string;
  title: string;
  sub: string;
  tag: string;
  tagTone: 'clay' | 'sage' | 'amber' | 'pine';
  total: number;
  metaLeft: string;
  metaRight: string;
  stats: { label: string; value: string }[];
  bars: CompositionBar[];
  items: DetailItem[];
  insight: string;
  signedExpense: boolean;
};

const BAR_COLORS = ['#9A7553', '#C8785C', '#779887', '#8A7C95', '#B6B0A1', '#5A8771', '#D89A4D'];

export function buildConfig(
  tab: CashFlowDetailTab,
  state: CashFlowState,
  metrics: CashFlowMetrics,
): DetailConfig {
  if (tab === 'detail_active') {
    const rows = state.incomes.filter((i) => i.quadrant === 'E' || i.quadrant === 'S');
    const total = metrics.activeIncome;
    const bars = groupBars(
      rows.map((r) => ({ name: r.name, amount: r.amount })),
      total,
    );
    return {
      eyebrow: '本月主动收入',
      title: '主动收入明细',
      sub: 'CASHFLOW · ACTIVE',
      tag: metrics.totalIncome > 0 ? `占收入 ${Math.round((total / metrics.totalIncome) * 100)}%` : '暂无收入',
      tagTone: 'sage',
      total,
      metaLeft: `${rows.length} 项`,
      metaRight: 'E / S 象限',
      stats: [
        { label: '雇员 (E)', value: formatMoney(rows.filter((r) => r.quadrant === 'E').reduce((s, r) => s + r.amount, 0)) },
        { label: '自雇 (S)', value: formatMoney(rows.filter((r) => r.quadrant === 'S').reduce((s, r) => s + r.amount, 0)) },
        { label: '笔数', value: String(rows.length) },
      ],
      bars,
      items: rows.map((r, i) => ({
        id: r.id,
        name: r.name,
        sub: `象限 ${r.quadrant}`,
        amount: r.amount,
        signedExpense: false,
        icon: (r.quadrant === 'E' ? 'work-outline' : 'storefront') as keyof typeof MaterialIcons.glyphMap,
        iconBg: i % 2 === 0 ? CASH_FLOW_ICON_TONES.pineBg : CASH_FLOW_ICON_TONES.amberBg,
        iconFg: i % 2 === 0 ? '#4B6B59' : '#98692D',
        deleteAction: { type: 'income' as const, id: r.id },
      })),
      insight:
        total > 0
          ? `主动收入 ${formatMoney(total)}。工薪与自雇都依赖你持续投入时间；提高被动收入占比，才能降低「停工即停收」的风险。`
          : '还没有主动收入记录。在「记一笔」里按 E/S 象限录入工资或接单收入。',
      signedExpense: false,
    };
  }

  if (tab === 'detail_passive') {
    const pure = state.incomes.filter((i) => i.quadrant === 'B' || i.quadrant === 'I');
    const assetFlows = metrics.categorizedHoldings.filter((h) => h.isAsset && h.netCashflow > 0);
    const total = metrics.totalPassiveIncome;
    const bars = groupBars(
      [
        ...pure.map((r) => ({ name: r.name, amount: r.amount })),
        ...assetFlows.map((h) => ({ name: h.name, amount: h.netCashflow })),
      ],
      total,
    );
    return {
      eyebrow: '本月被动收入',
      title: '被动收入明细',
      sub: 'CASHFLOW · PASSIVE',
      tag: `覆盖率 ${Math.round(metrics.freedomProgress)}%`,
      tagTone: 'amber',
      total,
      metaLeft: `${pure.length + assetFlows.length} 项`,
      metaRight: 'B / I · 资产净流入',
      stats: [
        { label: 'B/I 收入', value: formatMoney(pure.reduce((s, r) => s + r.amount, 0)) },
        { label: '资产流入', value: formatMoney(assetFlows.reduce((s, h) => s + h.netCashflow, 0)) },
        { label: '覆盖月数', value: metrics.necessaryExpenses > 0 ? (total / metrics.necessaryExpenses).toFixed(1) : '—' },
      ],
      bars,
      items: [
        ...pure.map((r) => ({
          id: r.id,
          name: r.name,
          sub: `象限 ${r.quadrant}`,
          amount: r.amount,
          signedExpense: false,
          icon: 'emoji-events' as keyof typeof MaterialIcons.glyphMap,
          iconBg: CASH_FLOW_ICON_TONES.pineBg,
          iconFg: '#3E7057',
          deleteAction: { type: 'income' as const, id: r.id },
        })),
        ...assetFlows.map((h) => ({
          id: h.id,
          name: h.name,
          sub: '资产净流入',
          amount: h.netCashflow,
          signedExpense: false,
          icon: 'eco' as keyof typeof MaterialIcons.glyphMap,
          iconBg: '#E7EEF0',
          iconFg: '#567982',
          deleteAction: { type: 'holding' as const, id: h.id },
        })),
      ],
      insight:
        total > 0
          ? `被动收入 ${formatMoney(total)}，对必要支出的覆盖约 ${Math.round(metrics.freedomProgress)}%。持续把自由现金流投入生钱资产，覆盖率会随时间抬升。`
          : '还没有被动收入。买入能把钱放进口袋的资产，或录入股息 / 租金 / 版权等 B/I 收入。',
      signedExpense: false,
    };
  }

  if (tab === 'detail_asset') {
    const rows = metrics.categorizedHoldings.filter((h) => h.isAsset);
    const total = metrics.assetInflow;
    const bars = groupBars(
      rows.map((h) => ({ name: h.name, amount: Math.max(0, h.netCashflow) })),
      Math.max(total, 1),
    );
    return {
      eyebrow: '本月资产流入',
      title: '资产明细',
      sub: 'CASHFLOW · ASSETS',
      tag: `${rows.length} 项生钱资产`,
      tagTone: 'sage',
      total,
      metaLeft: `本金合计 ${formatMoney(rows.reduce((s, h) => s + h.principal, 0))}`,
      metaRight: '净现金流',
      stats: [
        { label: '月流入', value: formatMoney(total) },
        { label: '项数', value: String(rows.length) },
        {
          label: '平均回报',
          value:
            rows.length > 0 && rows.reduce((s, h) => s + h.principal, 0) > 0
              ? `${((total / rows.reduce((s, h) => s + h.principal, 0)) * 100).toFixed(1)}%`
              : '—',
        },
      ],
      bars,
      items: rows.map((h, i) => ({
        id: h.id,
        name: h.name,
        sub: `本金 ${formatMoney(h.principal)} · 净流入`,
        amount: h.netCashflow,
        signedExpense: false,
        icon: 'trending-up' as keyof typeof MaterialIcons.glyphMap,
        iconBg: i % 2 === 0 ? CASH_FLOW_ICON_TONES.pineBg : CASH_FLOW_ICON_TONES.amberBg,
        iconFg: i % 2 === 0 ? '#3E7057' : '#98692D',
        deleteAction: { type: 'holding' as const, id: h.id },
      })),
      insight:
        rows.length > 0
          ? `资产池月净流入 ${formatMoney(total)}。真正的资产不需要你持续干预，也能把钱放进口袋。`
          : '台账里还没有生钱资产。可在资产负债台账或记一笔里登记投资 / 出租等流入项。',
      signedExpense: false,
    };
  }

  if (tab === 'detail_liability') {
    const rows = metrics.categorizedHoldings.filter((h) => !h.isAsset);
    const total = metrics.liabilityOutflow;
    const bars = groupBars(
      rows.map((h) => ({ name: h.name, amount: Math.abs(h.netCashflow) || h.outflow })),
      Math.max(total, 1),
    );
    return {
      eyebrow: '本月负债流出',
      title: '负债明细',
      sub: 'CASHFLOW · LIABILITY',
      tag: total > 0 ? `月供 ${formatMoney(total)}` : '无负债',
      tagTone: 'clay',
      total,
      metaLeft: `${rows.length} 项`,
      metaRight: '从口袋掏钱的都是负债',
      stats: [
        { label: '月流出', value: formatMoney(total) },
        { label: '余额', value: formatMoney(rows.reduce((s, h) => s + h.principal, 0)) },
        { label: '项数', value: String(rows.length) },
      ],
      bars,
      items: rows.map((h) => {
        const rm = h.extra?.repayMonths;
        return {
          id: h.id,
          name: h.name,
          sub:
            rm != null
              ? `余额 ${formatMoney(h.principal)} · 剩余 ${rm} 个月`
              : `余额 ${formatMoney(h.principal)}`,
          amount: -(Math.abs(h.netCashflow) || h.outflow),
          signedExpense: true,
          icon: 'credit-card' as keyof typeof MaterialIcons.glyphMap,
          iconBg: '#F4DED6',
          iconFg: '#A45A41',
          deleteAction: { type: 'holding' as const, id: h.id },
        };
      }),
      insight:
        total > 0
          ? `负债每月抽走 ${formatMoney(total)}。任何持续从口袋掏钱的东西都是负债——优先削减高息项。`
          : '当前模型没有负债流出。房贷、车贷、消费贷可在台账中登记。',
      signedExpense: true,
    };
  }

  // detail_expense — 设计稿示例：必要支出明细为主，合并流出
  const nec = state.expenseLines.filter((l) => l.bucket === 'necessary');
  const unn = state.expenseLines.filter((l) => l.bucket === 'unnecessary');
  const liab = metrics.categorizedHoldings.filter((h) => !h.isAsset);
  const necTotal = state.necessaryExpenses;
  const unnTotal = state.unnecessaryExpenses;
  const total = metrics.totalExpenses;
  const necShare = total > 0 ? Math.round((necTotal / total) * 100) : 0;
  const bars = groupBars(
    [
      ...nec.map((l) => ({ name: l.name, amount: l.amount })),
      ...unn.map((l) => ({ name: l.name, amount: l.amount })),
      ...liab.map((h) => ({ name: h.name, amount: h.outflow })),
    ],
    Math.max(total, 1),
  );
  const coverMonths =
    necTotal > 0 && metrics.totalPassiveIncome > 0
      ? (metrics.totalPassiveIncome / necTotal).toFixed(1)
      : '—';

  return {
    eyebrow: '本月必要与流出',
    title: '流出明细',
    sub: 'CASHFLOW · EXPENSE',
    tag: total > 0 ? `必要占流出 ${necShare}%` : '暂无流出',
    tagTone: 'clay',
    total,
    metaLeft: `${nec.length + unn.length + liab.length} 项`,
    metaRight: `必要 ${formatMoney(necTotal)}`,
    stats: [
      { label: '必要', value: formatMoney(necTotal) },
      { label: '非必要', value: formatMoney(unnTotal) },
      { label: '覆盖月数', value: String(coverMonths) },
    ],
    bars,
    items: [
      ...nec.map((l) => ({
        id: l.id,
        name: l.name,
        sub: '必要支出',
        amount: -l.amount,
        signedExpense: true,
        icon: 'home' as keyof typeof MaterialIcons.glyphMap,
        iconBg: CASH_FLOW_ICON_TONES.amberBg,
        iconFg: '#98692D',
        deleteAction: { type: 'expense_line' as const, id: l.id },
      })),
      ...unn.map((l) => ({
        id: l.id,
        name: l.name,
        sub: '非必要消费',
        amount: -l.amount,
        signedExpense: true,
        icon: 'shopping-bag' as keyof typeof MaterialIcons.glyphMap,
        iconBg: '#F4DED6',
        iconFg: '#A45A41',
        deleteAction: { type: 'expense_line' as const, id: l.id },
      })),
      ...liab.map((h) => ({
        id: h.id,
        name: h.name,
        sub: '负债月供',
        amount: -h.outflow,
        signedExpense: true,
        icon: 'credit-card' as keyof typeof MaterialIcons.glyphMap,
        iconBg: '#EDE8F1',
        iconFg: '#79647E',
        deleteAction: { type: 'holding' as const, id: h.id },
      })),
    ],
    insight:
      necTotal > 0 && bars[0]
        ? `必要支出中「${bars[0].name}」占比最高（${Math.round((bars[0].amount / Math.max(necTotal, 1)) * 100)}%），是自由现金流的主要约束。削减固定项或提高被动收入，都能加快财务自由进度。`
        : '流出明细为空。在「记一笔 → 录入去向」中添加必要 / 非必要支出，或登记负债月供。',
    signedExpense: true,
  };
}

function groupBars(
  rows: { name: string; amount: number }[],
  _total: number,
): CompositionBar[] {
  const sorted = [...rows].filter((r) => r.amount > 0).sort((a, b) => b.amount - a.amount);
  if (sorted.length === 0) return [];
  const top = sorted.slice(0, 4);
  const rest = sorted.slice(4);
  const restSum = rest.reduce((s, r) => s + r.amount, 0);
  const out: CompositionBar[] = top.map((r, i) => ({
    name: r.name,
    amount: r.amount,
    color: BAR_COLORS[i % BAR_COLORS.length]!,
  }));
  if (restSum > 0) {
    out.push({ name: '其他', amount: restSum, color: BAR_COLORS[4]! });
  }
  return out;
}

export function applyDelete(
  action: DetailDeleteAction,
  setState: React.Dispatch<React.SetStateAction<CashFlowState>>,
  showToast: (m: string, t?: 'success' | 'warning') => void,
) {
  switch (action.type) {
    case 'income':
      setState((prev) => ({ ...prev, incomes: prev.incomes.filter((i) => i.id !== action.id) }));
      showToast('已从现金流模型移除');
      return;
    case 'holding':
      setState((prev) => ({ ...prev, holdings: prev.holdings.filter((h) => h.id !== action.id) }));
      showToast('已从现金流模型移除');
      return;
    case 'expense_line':
      setState((prev) => {
        const line = prev.expenseLines.find((l) => l.id === action.id);
        if (!line) return prev;
        const expenseLines = prev.expenseLines.filter((l) => l.id !== action.id);
        if (line.bucket === 'necessary') {
          return {
            ...prev,
            expenseLines,
            necessaryExpenses: Math.max(0, prev.necessaryExpenses - line.amount),
          };
        }
        return {
          ...prev,
          expenseLines,
          unnecessaryExpenses: Math.max(0, prev.unnecessaryExpenses - line.amount),
        };
      });
      showToast('已从现金流模型移除');
  }
}

export const TAG_STYLE: Record<DetailConfig['tagTone'], { bg: string; fg: string }> = {
  clay: CASH_FLOW_TAG_TONES.clay,
  sage: CASH_FLOW_TAG_TONES.sage,
  amber: CASH_FLOW_TAG_TONES.amber,
  pine: CASH_FLOW_TAG_TONES.pine,
};
