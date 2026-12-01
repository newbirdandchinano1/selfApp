/**
 * 财务页顶区：预算结余卡 + 净资产/趋势图（纯展示组装）。
 * Screen 只负责算数与回调接线。
 */
import {
  FinanceBudgetTopCard,
  type FinanceBudgetTopCardProps,
} from '@/components/finance/finance-budget-top-card';
import {
  FinanceNetWorthCard,
  type FinanceNetWorthCardProps,
} from '@/components/finance/finance-net-worth-card';
import { FoldRiseIn } from '@/hooks/fold-motion';
import React from 'react';

export type FinanceTopPaneProps = {
  riseInAnimate: boolean;
  budget: Omit<FinanceBudgetTopCardProps, 'savingsSlot'>;
  savingsSlot: React.ReactNode;
  netWorth: FinanceNetWorthCardProps;
};

export function FinanceTopPane({
  riseInAnimate,
  budget,
  savingsSlot,
  netWorth,
}: FinanceTopPaneProps) {
  return (
    <>
      <FoldRiseIn animate={riseInAnimate} index={0} fromY={11}>
        <FinanceBudgetTopCard {...budget} savingsSlot={savingsSlot} />
      </FoldRiseIn>
      <FoldRiseIn animate={riseInAnimate} index={1} fromY={11}>
        <FinanceNetWorthCard {...netWorth} />
      </FoldRiseIn>
    </>
  );
}
