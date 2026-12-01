/**
 * account-detail 页实体读/写门面（1.G.6）。
 * Screen 经此调用，不再直连 repository / finance-page-api。
 */
import { fetchFinanceAccountDetail } from '@/lib/finance-page-api';
import {
  applyFinanceAccountBalanceCorrection,
  computeTransactionLedgerEffect,
  deleteFinanceAccount,
  financeBalanceInputTextFromLedger,
  financeTargetLedgerFromUserBalanceInput,
  loadFinanceAccountDetail,
  updateFinanceAccount,
} from '@/lib/repositories/finance/finance';
import {
  isFinanceAccountExcludedFromAggregates,
  mergeFinanceAccountExcludeFromTotalAssets,
} from '@/lib/repositories/finance/finance-account-extra';

export async function loadFinanceAccountDetailPage(
  ...args: Parameters<typeof fetchFinanceAccountDetail>
) {
  return fetchFinanceAccountDetail(...args);
}

export async function loadFinanceAccountDetailLocal(
  ...args: Parameters<typeof loadFinanceAccountDetail>
) {
  return loadFinanceAccountDetail(...args);
}

export async function updateAccountDetailEntity(
  ...args: Parameters<typeof updateFinanceAccount>
) {
  return updateFinanceAccount(...args);
}

export async function deleteAccountDetailEntity(
  ...args: Parameters<typeof deleteFinanceAccount>
) {
  return deleteFinanceAccount(...args);
}

export async function applyAccountDetailBalanceCorrection(
  ...args: Parameters<typeof applyFinanceAccountBalanceCorrection>
) {
  return applyFinanceAccountBalanceCorrection(...args);
}

export function txnLedgerEffect(
  ...args: Parameters<typeof computeTransactionLedgerEffect>
) {
  return computeTransactionLedgerEffect(...args);
}

export function accountDetailBalanceInputText(
  ...args: Parameters<typeof financeBalanceInputTextFromLedger>
) {
  return financeBalanceInputTextFromLedger(...args);
}

export function accountDetailTargetLedger(
  ...args: Parameters<typeof financeTargetLedgerFromUserBalanceInput>
) {
  return financeTargetLedgerFromUserBalanceInput(...args);
}

export function isAccountDetailExcludedFromAggregates(
  ...args: Parameters<typeof isFinanceAccountExcludedFromAggregates>
) {
  return isFinanceAccountExcludedFromAggregates(...args);
}

export function mergeAccountExcludeFromTotalAssets(
  ...args: Parameters<typeof mergeFinanceAccountExcludeFromTotalAssets>
) {
  return mergeFinanceAccountExcludeFromTotalAssets(...args);
}
