/**
 * 折页 · 记一笔 / 相册识图 — 对齐 `finance-screens/财务APP-设计稿.html` 03·04
 * 弹层上滑 380ms spring · 扫描线 2.1s · 置信度 chip 先亮后稳 · FAB 呼吸/扫光
 *
 * 实现已拆到 `./finance-fold-record-sheet/`；本文件保持对外 import 路径不变。
 */
export type {
  FinanceAlbumMultiItem,
  FinanceAlbumScanResult,
  FinanceFoldCategoryChip,
  FinanceFoldParsePill,
  FinanceFoldSheetTab,
} from './finance-fold-record-sheet/types';

export {
  FinanceFoldSheetChrome,
  FinanceFoldSheetHead,
  FinanceFoldSegment,
} from './finance-fold-record-sheet/chrome';

export {
  FinanceFoldPhrasePanel,
  FinanceFoldScanEntry,
} from './finance-fold-record-sheet/phrase-panel';

export { FinanceFoldAlbumScanPanel } from './finance-fold-record-sheet/album-scan-panel';

export {
  FinanceFoldAmountInput,
  FinanceFoldCategoryTags,
  FinanceFoldFieldCell,
  FinanceFoldFormSwitchRow,
  FinanceFoldFormValueRow,
  FinanceFoldKeypad,
} from './finance-fold-record-sheet/form-parts';

export {
  FinanceFoldExpenseIncomePanel,
  FinanceFoldTransferPanel,
} from './finance-fold-record-sheet/panels';

export { FinanceFoldRecordFab } from './finance-fold-record-sheet/fab';

