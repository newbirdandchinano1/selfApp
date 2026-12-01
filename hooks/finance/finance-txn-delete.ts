/**
 * 删除流水（2.B.5）：确认弹窗 + 落库 + toast；无 React。
 * 经 finance-entity-writes 写库；主 Hook 只接线 createHandleDeleteFinanceTxn。
 */
import { writeFinanceTransactionDelete } from '@/hooks/finance/finance-entity-writes';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';

export type DeleteFinanceTxnDeps = {
  markPageDirty: () => void;
  reloadFinanceTransactions: () => Promise<unknown>;
  reloadFinanceAccounts: () => Promise<unknown>;
};

export type FinanceTxnDeleteOk = { ok: true };
export type FinanceTxnDeleteFail = { ok: false; message: string };
export type FinanceTxnDeleteResult = FinanceTxnDeleteOk | FinanceTxnDeleteFail;

/** 落库删除一笔流水（不含确认弹窗 / reload） */
export async function executeFinanceTxnDelete(txnId: string): Promise<FinanceTxnDeleteResult> {
  try {
    await writeFinanceTransactionDelete(txnId);
    return { ok: true };
  } catch (error) {
    console.warn('Failed to delete finance transaction:', error);
    return { ok: false, message: toUserMessage(error, '删除失败，请稍后重试。') };
  }
}

/** 弹出确认后删除并刷新账本 */
export function confirmDeleteFinanceTxn(
  txnId: string,
  displayTitle: string,
  deps: DeleteFinanceTxnDeps,
): void {
  const label = displayTitle.trim() || '该笔记录';
  Alert.alert('删除记录', `确定删除「${label}」吗？`, [
    { text: '取消', style: 'cancel' },
    {
      text: '删除',
      style: 'destructive',
      onPress: async () => {
        deps.markPageDirty();
        const result = await executeFinanceTxnDelete(txnId);
        if (!result.ok) {
          toast.error(result.message);
          return;
        }
        try {
          await Promise.all([deps.reloadFinanceTransactions(), deps.reloadFinanceAccounts()]);
          toast.success('已删除');
        } catch (error) {
          console.warn('Failed to reload after finance transaction delete:', error);
          toast.error(toUserMessage(error, '删除失败，请稍后重试。'));
        }
      },
    },
  ]);
}

/** 供主 Hook 注入依赖后得到稳定回调 */
export function createHandleDeleteFinanceTxn(
  deps: DeleteFinanceTxnDeps,
): (txnId: string, displayTitle: string) => void {
  return (txnId, displayTitle) => confirmDeleteFinanceTxn(txnId, displayTitle, deps);
}
