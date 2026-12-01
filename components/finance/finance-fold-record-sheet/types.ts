export type FinanceFoldSheetTab = 'sentence' | 'expense' | 'income' | 'transfer';

export type FinanceFoldParsePill = {
  key: string;
  label: string;
  emphasize?: boolean;
  amber?: boolean;
};

export type FinanceAlbumScanResult = {
  transaction_type: 'expense' | 'income';
  amount: number;
  name: string;
  categoryLabel: string;
  accountName: string;
  happenedLabel: string;
  confidenceLabel?: string;
  dedupeLabel?: string;
};

export type FinanceAlbumMultiItem = FinanceAlbumScanResult & {
  id: string;
  confirmed?: boolean;
};

export type FinanceFoldCategoryChip = {
  key: string;
  label: string;
  isCustom?: boolean;
};

