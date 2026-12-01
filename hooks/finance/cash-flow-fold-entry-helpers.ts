import type { CashFlowExpenseBucket, CashFlowState, IncomeItem, Quadrant } from '@/lib/repositories/cash-flow/cash-flow.types';

export function pickParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return (value[0] ?? '').trim();
  return typeof value === 'string' ? value.trim() : '';
}

export type ExpenseFlowType = CashFlowExpenseBucket;

export function formatMoney(value: number) {
  return `¥${value.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function formatSignedMoney(value: number) {
  const sign = value >= 0 ? '+' : '-';
  return `${sign}¥${Math.abs(value).toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function applyDraftToState(
  prev: CashFlowState,
  draft: {
    entryType: 'income' | 'expense';
    amount: number;
    name: string;
    quadrant: Quadrant;
    expenseType: ExpenseFlowType;
    assetReturn: number;
    liabilityMonths: number;
  },
): CashFlowState {
  const title = draft.name.trim();
  if (draft.entryType === 'income') {
    const newIncome: IncomeItem = {
      id: 'preview',
      name: title || '新增收入',
      amount: draft.amount,
      quadrant: draft.quadrant,
    };
    return { ...prev, incomes: [...prev.incomes, newIncome] };
  }
  if (draft.expenseType === 'necessary') {
    return {
      ...prev,
      necessaryExpenses: prev.necessaryExpenses + draft.amount,
      expenseLines: [
        ...prev.expenseLines,
        { id: 'preview', name: title || '必要支出', amount: draft.amount, bucket: 'necessary' },
      ],
    };
  }
  if (draft.expenseType === 'unnecessary') {
    return {
      ...prev,
      unnecessaryExpenses: prev.unnecessaryExpenses + draft.amount,
      expenseLines: [
        ...prev.expenseLines,
        { id: 'preview', name: title || '非必要消费', amount: draft.amount, bucket: 'unnecessary' },
      ],
    };
  }
  if (draft.expenseType === 'asset') {
    return {
      ...prev,
      holdings: [
        ...prev.holdings,
        {
          id: 'preview',
          name: title || '资产投入',
          principal: draft.amount,
          inflow: draft.assetReturn,
          outflow: 0,
        },
      ],
    };
  }
  const principalApprox = draft.amount * Math.max(1, draft.liabilityMonths);
  return {
    ...prev,
    holdings: [
      ...prev.holdings,
      {
        id: 'preview',
        name: title || '负债偿还',
        principal: principalApprox,
        inflow: 0,
        outflow: draft.amount,
        extra: { repayMonths: draft.liabilityMonths },
      },
    ],
  };
}

export const QUAD_OPTIONS: { id: Quadrant; label: string; desc: string }[] = [
  { id: 'E', label: 'E · 雇员', desc: '工资 / 奖金 / 补贴' },
  { id: 'S', label: 'S · 自由职业', desc: '项目 / 咨询 / 稿费' },
  { id: 'B', label: 'B · 企业主', desc: '经营 / 分红' },
  { id: 'I', label: 'I · 投资者', desc: '利息 / 租金 / 股息' },
];

export const CASH_TAGS: { id: 'active' | ExpenseFlowType; label: string; mode: 'income' | 'expense' }[] = [
  { id: 'active', label: '主动收入', mode: 'income' },
  { id: 'asset', label: '资产投入', mode: 'expense' },
  { id: 'liability', label: '负债偿还', mode: 'expense' },
  { id: 'necessary', label: '必要支出', mode: 'expense' },
  { id: 'unnecessary', label: '非必要支出', mode: 'expense' },
];
