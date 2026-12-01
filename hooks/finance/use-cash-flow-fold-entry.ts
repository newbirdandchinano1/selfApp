/**
 * 现金流记入：表单 / AI 解析 / submit。CashFlowFoldEntry 壳只渲染。
 */
import { calculateCashFlowMetrics, type CashFlowMetrics } from '@/hooks/bridges/cash-flow/cash-flow-metrics';
import { parseFinanceCashFlowEntryFromText } from '@/hooks/bridges/zhipu-image-parse';
import {
  createCashFlowHoldingId,
  createCashFlowIncomeId,
  createExpenseFlowLineId,
} from '@/hooks/finance/cash-flow-entity-writes';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';
import type { CashFlowState, IncomeItem, Quadrant } from '@/lib/repositories/cash-flow/cash-flow.types';
import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';

import {
  applyDraftToState,
  CASH_TAGS,
  formatMoney,
  formatSignedMoney,
  pickParam,
  QUAD_OPTIONS,
  type ExpenseFlowType,
} from '@/hooks/finance/cash-flow-fold-entry-helpers';
import { styles } from '@/hooks/finance/cash-flow-fold-entry-styles';

export type CashFlowFoldEntryProps = {
  state: CashFlowState;
  metrics: CashFlowMetrics;
  setState: React.Dispatch<React.SetStateAction<CashFlowState>>;
  showToast: (m: string, t?: 'success' | 'warning') => void;
};

export function useCashFlowFoldEntry({
  state,
  metrics,
  setState,
  showToast,
}: CashFlowFoldEntryProps) {
  const { ff, isDark, fonts } = useFinanceFoldTheme();
  const { animate } = useFoldMotionGate();
  const mono = fonts.mono;
  const quadIdleBg = isDark ? ff.paper2 : '#F8F3E9';
  const quadOnBg = isDark ? ff.sage2 : '#E9F0E9';
  const tagIdleBg = isDark ? ff.paper2 : '#F8F3E9';
  const tagOnBg = isDark ? ff.sage2 : '#E7EFE9';
  const impactBg = isDark ? ff.sage2 : '#EAF1EB';
  const impactBorder = isDark ? ff.line : '#D6E4D8';
  const aiBg = isDark ? ff.amber2 : '#F4EAD9';
  const aiBorder = isDark ? ff.line : '#E8D4B6';

  const [entryType, setEntryType] = useState<'income' | 'expense'>('income');
  const [amount, setAmount] = useState('');
  const [name, setName] = useState('');
  const [quadrant, setQuadrant] = useState<Quadrant>('E');
  const [expenseType, setExpenseType] = useState<ExpenseFlowType>('necessary');
  const [submitting, setSubmitting] = useState(false);
  const [assetReturnAmount, setAssetReturnAmount] = useState('');
  const [liabilityRepayMonths, setLiabilityRepayMonths] = useState('');
  const [linkRealAccount, setLinkRealAccount] = useState(true);
  const [aiSentence, setAiSentence] = useState('');
  const [aiParsing, setAiParsing] = useState(false);
  const assistantDraftAppliedRef = useRef(false);
  const params = useLocalSearchParams<{
    entry_kind?: string | string[];
    amount?: string | string[];
    name?: string | string[];
    quadrant?: string | string[];
    asset_return?: string | string[];
    liability_months?: string | string[];
  }>();

  useEffect(() => {
    if (assistantDraftAppliedRef.current) return;
    const kindRaw = pickParam(params.entry_kind).toLowerCase();
    const amountRaw = pickParam(params.amount);
    const nameRaw = pickParam(params.name);
    if (!kindRaw && !amountRaw && !nameRaw) return;
    assistantDraftAppliedRef.current = true;

    const kindMap: Record<string, 'income' | ExpenseFlowType> = {
      income: 'income',
      necessary: 'necessary',
      unnecessary: 'unnecessary',
      asset: 'asset',
      liability: 'liability',
    };
    const mapped = kindMap[kindRaw];
    if (mapped === 'income') {
      setEntryType('income');
      const q = pickParam(params.quadrant).toUpperCase();
      if (q === 'E' || q === 'S' || q === 'B' || q === 'I') setQuadrant(q);
    } else if (mapped) {
      setEntryType('expense');
      setExpenseType(mapped);
      if (mapped === 'asset') {
        const ar = pickParam(params.asset_return);
        if (ar) setAssetReturnAmount(ar);
      }
      if (mapped === 'liability') {
        const lm = pickParam(params.liability_months);
        if (lm) setLiabilityRepayMonths(lm);
      }
    }
    if (amountRaw) {
      const n = Number(amountRaw);
      if (Number.isFinite(n) && n > 0) setAmount(String(n));
    }
    if (nameRaw) setName(nameRaw.slice(0, 40));
  }, [params.amount, params.asset_return, params.entry_kind, params.liability_months, params.name, params.quadrant]);

  const existingNames = useMemo(() => {
    const names: string[] = [];
    for (const row of state.incomes) {
      const n = row.name?.trim();
      if (n) names.push(n);
    }
    for (const row of state.expenseLines ?? []) {
      const n = row.name?.trim();
      if (n) names.push(n);
    }
    for (const row of state.holdings) {
      const n = row.name?.trim();
      if (n) names.push(n);
    }
    return names.slice(0, 80);
  }, [state.expenseLines, state.holdings, state.incomes]);

  const onParseAiSentence = async () => {
    const trimmed = aiSentence.trim();
    if (!trimmed) {
      showToast('先写一句要记入的现金流', 'warning');
      return;
    }
    if (aiParsing) return;
    setAiParsing(true);
    try {
      const r = await parseFinanceCashFlowEntryFromText({
        text: trimmed,
        existingNames,
      });
      if (!r.ok) {
        showToast(r.error || '未能解析', 'warning');
        return;
      }
      const d = r.data;
      setAmount(String(d.amount));
      setName(d.name_hint);
      if (d.entry_kind === 'income') {
        setEntryType('income');
        if (d.quadrant) setQuadrant(d.quadrant);
      } else {
        setEntryType('expense');
        setExpenseType(d.entry_kind);
        if (d.entry_kind === 'asset' && d.asset_return != null) {
          setAssetReturnAmount(String(d.asset_return));
        }
        if (d.entry_kind === 'liability' && d.liability_months != null) {
          setLiabilityRepayMonths(String(d.liability_months));
        }
      }
      showToast('已预填，请确认后记入', 'success');
    } catch {
      showToast('解析失败，请稍后重试', 'warning');
    } finally {
      setAiParsing(false);
    }
  };

  const amountNum = useMemo(() => {
    const n = parseFloat(amount.replace(/,/g, ''));
    return Number.isFinite(n) ? n : 0;
  }, [amount]);

  const assetReturnNum = useMemo(() => {
    const n = parseFloat(assetReturnAmount.replace(/,/g, ''));
    return Number.isFinite(n) ? n : 0;
  }, [assetReturnAmount]);

  const liabilityMonthsNum = useMemo(() => {
    const n = parseInt(liabilityRepayMonths.trim(), 10);
    return Number.isFinite(n) && n >= 1 ? n : 12;
  }, [liabilityRepayMonths]);

  const projected = useMemo(() => {
    if (amountNum <= 0) {
      return {
        metrics,
        deltaFcf: 0,
        deltaCover: 0,
        suggestAsset: 0,
        tip: '输入金额后，将实时预估对自由现金流与覆盖率的影响。',
      };
    }
    const nextState = applyDraftToState(state, {
      entryType,
      amount: amountNum,
      name,
      quadrant,
      expenseType,
      assetReturn: assetReturnNum,
      liabilityMonths: liabilityMonthsNum,
    });
    const next = calculateCashFlowMetrics(nextState);
    const deltaFcf = next.freeCashFlow - metrics.freeCashFlow;
    const deltaCover = next.freedomProgress - metrics.freedomProgress;
    const suggestAsset = entryType === 'income' ? Math.round(amountNum * 0.2) : 0;
    let tip = '';
    if (entryType === 'income') {
      const qLabel = QUAD_OPTIONS.find((q) => q.id === quadrant)?.label ?? quadrant;
      tip = `这是一笔${qLabel}收入。若每月把其中 20%（${formatMoney(suggestAsset)}）投入资产池，自由进度将从 ${metrics.freedomProgress.toFixed(0)}% 提升到约 ${Math.min(100, metrics.freedomProgress + Math.max(0.5, deltaCover || suggestAsset / Math.max(1, state.necessaryExpenses) * 100)).toFixed(0)}%。`;
    } else if (expenseType === 'asset') {
      tip = `资产投入会提高台账本金；填写月均回报后，被动覆盖与自由现金流会同步抬升。`;
    } else if (expenseType === 'liability') {
      tip = `负债月供计入流出。缩短剩余月数或降低月供，是改善自由现金流最快的路径之一。`;
    } else if (expenseType === 'necessary') {
      tip = `必要支出抬高财务自由门槛。记入后覆盖率按「被动收入 ÷ 必要支出」重算。`;
    } else {
      tip = `非必要支出直接吞噬自由现金流，却不改变财务自由进度分母——优先审视这类项目。`;
    }
    return { metrics: next, deltaFcf, deltaCover, suggestAsset, tip };
  }, [
    amountNum,
    assetReturnNum,
    entryType,
    expenseType,
    liabilityMonthsNum,
    metrics,
    name,
    quadrant,
    state,
  ]);

  const activeCashTag = entryType === 'income' ? 'active' : expenseType;

  const onSelectCashTag = (tag: (typeof CASH_TAGS)[number]) => {
    if (tag.mode === 'income') {
      setEntryType('income');
      return;
    }
    setEntryType('expense');
    setExpenseType(tag.id as ExpenseFlowType);
  };

  const setAmountDigits = (t: string) => setAmount(t.replace(/[^\d.]/g, ''));

  const submit = async () => {
    const n = parseFloat(amount.replace(/,/g, ''));
    if (!amount.trim() || !Number.isFinite(n) || n <= 0) {
      showToast('请输入有效金额', 'warning');
      return;
    }
    if (entryType === 'expense' && expenseType === 'asset') {
      const ret = parseFloat(assetReturnAmount.replace(/,/g, ''));
      if (!assetReturnAmount.trim() || !Number.isFinite(ret) || ret < 0) {
        showToast('请输入回报金额（可为 0）', 'warning');
        return;
      }
    }
    if (entryType === 'expense' && expenseType === 'liability') {
      const monthsRaw = liabilityRepayMonths.trim();
      const months = parseInt(monthsRaw, 10);
      if (!monthsRaw || !Number.isFinite(months) || months < 1) {
        showToast('请输入剩余还款月份（正整数）', 'warning');
        return;
      }
    }
    if (submitting) return;
    setSubmitting(true);
    const title = name.trim();
    try {
      if (entryType === 'income') {
        const newIncome: IncomeItem = {
          id: createCashFlowIncomeId(),
          name: title || '新增收入',
          amount: n,
          quadrant,
        };
        setState((prev) => ({ ...prev, incomes: [...prev.incomes, newIncome] }));
        showToast('已记入现金流模型', 'success');
      } else if (expenseType === 'necessary') {
        const lid = createExpenseFlowLineId();
        setState((prev) => ({
          ...prev,
          necessaryExpenses: prev.necessaryExpenses + n,
          expenseLines: [
            ...prev.expenseLines,
            { id: lid, name: title || '必要支出', amount: n, bucket: 'necessary' as const },
          ],
        }));
        showToast('已记入现金流模型', 'success');
      } else if (expenseType === 'unnecessary') {
        const lid = createExpenseFlowLineId();
        setState((prev) => ({
          ...prev,
          unnecessaryExpenses: prev.unnecessaryExpenses + n,
          expenseLines: [
            ...prev.expenseLines,
            { id: lid, name: title || '非必要消费', amount: n, bucket: 'unnecessary' as const },
          ],
        }));
        showToast('已记入现金流模型', 'success');
      } else if (expenseType === 'asset') {
        const ret = parseFloat(assetReturnAmount.replace(/,/g, ''));
        const id = createCashFlowHoldingId();
        setState((prev) => ({
          ...prev,
          holdings: [
            ...prev.holdings,
            {
              id,
              name: title || '资产投入',
              principal: n,
              inflow: ret,
              outflow: 0,
            },
          ],
        }));
        showToast('已记入资产负债台账（资产）', 'success');
      } else {
        const months = parseInt(liabilityRepayMonths.trim(), 10);
        const id = createCashFlowHoldingId();
        const principalApprox = n * months;
        setState((prev) => ({
          ...prev,
          holdings: [
            ...prev.holdings,
            {
              id,
              name: title || '负债偿还',
              principal: principalApprox,
              inflow: 0,
              outflow: n,
              extra: { repayMonths: months },
            },
          ],
        }));
        showToast('已记入资产负债台账（负债）', 'success');
      }
    } finally {
      setSubmitting(false);
      setAmount('');
      setName('');
      setAssetReturnAmount('');
      setLiabilityRepayMonths('');
    }
  };

  const healthScore = useMemo(() => {
    const rate =
      projected.metrics.totalIncome > 0
        ? Math.max(0, Math.min(1, projected.metrics.freeCashFlow / projected.metrics.totalIncome))
        : 0.4;
    return Math.round(42 + rate * 52);
  }, [projected.metrics.freeCashFlow, projected.metrics.totalIncome]);

  const suggestAssetDisplay = formatMoney(
    projected.suggestAsset || Math.round(Math.max(0, metrics.freeCashFlow) * 0.2),
  );

  return {
    styles,
    ff,
    isDark,
    mono,
    animate,
    quadIdleBg,
    quadOnBg,
    tagIdleBg,
    tagOnBg,
    impactBg,
    impactBorder,
    aiBg,
    aiBorder,
    entryType,
    setEntryType,
    amount,
    setAmountDigits,
    name,
    setName,
    quadrant,
    setQuadrant,
    expenseType,
    submitting,
    assetReturnAmount,
    setAssetReturnAmount,
    liabilityRepayMonths,
    setLiabilityRepayMonths,
    linkRealAccount,
    setLinkRealAccount,
    aiSentence,
    setAiSentence,
    aiParsing,
    onParseAiSentence,
    amountNum,
    projected,
    activeCashTag,
    onSelectCashTag,
    submit,
    healthScore,
    suggestAssetDisplay,
    metrics,
    QUAD_OPTIONS,
    CASH_TAGS,
    formatSignedMoney,
  };
}

export type CashFlowFoldEntryModel = ReturnType<typeof useCashFlowFoldEntry>;
