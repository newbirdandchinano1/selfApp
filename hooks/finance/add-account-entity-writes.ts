/**
 * add-account 页实体读/写门面（1.G.6）。
 * Screen 经此调用，不再直连 repository / finance-page-api。
 */
import { fetchFinanceCatalog } from '@/lib/finance-page-api';
import {
  applyFinanceAccountBalanceCorrection,
  createFinanceAccount,
  createFinanceTransaction,
  deleteFinanceAccount,
  deleteFinanceAccountTypeByName,
  financeBalanceInputTextFromLedger,
  financeTargetLedgerFromUserBalanceInput,
  getFinanceAccounts,
  loadFinanceAccountDetail,
  updateFinanceAccount,
  upsertFinanceAccountType,
} from '@/lib/repositories/finance/finance';
import {
  FINANCE_ACCOUNT_EXTRA_EXCLUDE_FROM_TOTAL_ASSETS,
  FINANCE_ACCOUNT_EXTRA_HIDE_FROM_HOME,
  isFinanceAccountExcludedFromAggregates,
  isFinanceAccountHiddenFromHome,
} from '@/lib/repositories/finance/finance-account-extra';

export {
  FINANCE_ACCOUNT_EXTRA_EXCLUDE_FROM_TOTAL_ASSETS,
  FINANCE_ACCOUNT_EXTRA_HIDE_FROM_HOME,
};

export async function loadFinanceCatalogForAddAccount(
  ...args: Parameters<typeof fetchFinanceCatalog>
) {
  return fetchFinanceCatalog(...args);
}

export async function loadFinanceAccountDetailForEdit(
  ...args: Parameters<typeof loadFinanceAccountDetail>
) {
  return loadFinanceAccountDetail(...args);
}

export async function loadFinanceAccountsForAddAccount() {
  return getFinanceAccounts();
}

export async function upsertAccountType(
  ...args: Parameters<typeof upsertFinanceAccountType>
) {
  return upsertFinanceAccountType(...args);
}

export async function updateAccountEntity(
  ...args: Parameters<typeof updateFinanceAccount>
) {
  return updateFinanceAccount(...args);
}

export async function createAccountEntity(
  ...args: Parameters<typeof createFinanceAccount>
) {
  return createFinanceAccount(...args);
}

export async function createAccountOpeningTxn(
  ...args: Parameters<typeof createFinanceTransaction>
) {
  return createFinanceTransaction(...args);
}

export async function deleteAccountEntity(
  ...args: Parameters<typeof deleteFinanceAccount>
) {
  return deleteFinanceAccount(...args);
}

export async function deleteAccountTypeByName(
  ...args: Parameters<typeof deleteFinanceAccountTypeByName>
) {
  return deleteFinanceAccountTypeByName(...args);
}

export async function applyAccountBalanceCorrection(
  ...args: Parameters<typeof applyFinanceAccountBalanceCorrection>
) {
  return applyFinanceAccountBalanceCorrection(...args);
}

export function balanceInputTextFromLedger(
  ...args: Parameters<typeof financeBalanceInputTextFromLedger>
) {
  return financeBalanceInputTextFromLedger(...args);
}

export function targetLedgerFromUserBalanceInput(
  ...args: Parameters<typeof financeTargetLedgerFromUserBalanceInput>
) {
  return financeTargetLedgerFromUserBalanceInput(...args);
}

export function isAccountExcludedFromAggregates(
  ...args: Parameters<typeof isFinanceAccountExcludedFromAggregates>
) {
  return isFinanceAccountExcludedFromAggregates(...args);
}

export function isAccountHiddenFromHome(
  ...args: Parameters<typeof isFinanceAccountHiddenFromHome>
) {
  return isFinanceAccountHiddenFromHome(...args);
}
