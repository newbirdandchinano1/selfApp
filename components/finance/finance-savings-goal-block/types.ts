import type { FinanceSavingsGoal } from '@/hooks/bridges/finance-savings-goal';

export type FinanceSavingsGoalBlockProps = {
  currentNetWorth: number;
  today: Date;
  showAmounts: boolean;
  hiddenAmountText?: string;
  formatCurrency: (value: number) => string;
  isDark: boolean;
  text: string;
  subtle: string;
  primary: string;
  surface: string;
  surfaceMuted?: string;
  primaryMuted?: string;
  danger?: string;
  secondary?: string;
  outlineVariant: string;
  tertiary: string;
  /** 到目标日预计定时支出合计，抬高每日需存 */
  scheduledDrainUntilTarget?: number;
  /** 本周期定时支出预扣合计（展示用：仅未支付且未过点） */
  scheduledBudgetDeduction?: number;
  /** 逻辑今日 YYYY-MM-DD，供预测存款接口 */
  logicalTodayYmd?: string;
  dayBoundaryHour?: number;
  dayBoundaryMinute?: number;
  onGoalChange?: (goal: FinanceSavingsGoal | null) => void;
  /** 打开编辑 Sheet 时回调（用于确认储蓄提醒已读） */
  onOpenEditor?: () => void;
  /** 嵌在预算结余卡内：去掉独立卡底与描边 */
  embedded?: boolean;
};
