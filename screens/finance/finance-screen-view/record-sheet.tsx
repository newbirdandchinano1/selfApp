/** 财务 Tab 记一笔 Sheet 接线（7.C.1）纯组装 */
import { FinanceRecordSheetShell } from '@/components/finance/finance-record-sheet-shell';
import React from 'react';

export type FinanceScreenRecordSheetProps = React.ComponentProps<typeof FinanceRecordSheetShell>;

export function FinanceScreenRecordSheet(props: FinanceScreenRecordSheetProps) {
  return <FinanceRecordSheetShell {...props} />;
}
