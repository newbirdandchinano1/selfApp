/**
 * One-shot UTF-8 split for scheduled-expenses (2.G.5). Safe for Chinese.
 */
import fs from 'fs';
import path from 'path';

const root = 'f:/project/APP/selfApp';
const srcPath = path.join(root, 'app/(finance)/scheduled-expenses.tsx');
const src = fs.readFileSync(srcPath, 'utf8');
if (!src.includes('定时支出')) {
  throw new Error('Source missing Chinese — abort');
}
const nl = src.includes('\r\n') ? '\r\n' : '\n';
const L = src.split(/\r?\n/);
const join = (a, b) => L.slice(a - 1, b).join(nl);

function write(rel, content) {
  const p = path.join(root, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  const out = content.endsWith('\n') ? content : content + nl;
  fs.writeFileSync(p, out.replace(/\r?\n/g, nl), 'utf8');
  const cn = (out.match(/[\u4e00-\u9fff]/g) || []).length;
  console.log('W', rel, 'lines', out.split(/\r?\n/).length - (out.endsWith('\n') ? 1 : 0), 'cn', cn);
}

const derivedBody = join(51, 125)
  .replace(/^const PAGE_API_KEY/m, 'export const PAGE_API_KEY')
  .replace(/^const TEMPLATES/m, 'export const TEMPLATES')
  .replace(/^type ItemVisual/m, 'export type ItemVisual')
  .replace(/^function formatMoney0/m, 'export function formatMoney0')
  .replace(/^function formatMoney2/m, 'export function formatMoney2')
  .replace(/^function itemVisual/m, 'export function itemVisual')
  .replace(/^function metaLine/m, 'export function metaLine')
  .replace(/^function isAutoScheduledTxn/m, 'export function isAutoScheduledTxn')
  .replace(/^function formatTriggeredWhen/m, 'export function formatTriggeredWhen');

write(
  'hooks/finance/scheduled-expenses-derived.ts',
  [
    '/**',
    ' * scheduled-expenses 纯派生（2.G.5）：无 React / 无 JSX。',
    ' */',
    "import { FINANCE_TXN_EXTRA_SCHEDULED_EXPENSE_AUTO } from '@/hooks/finance/scheduled-expenses-entity-writes';",
    "import { ymdFromDatetime } from '@/lib/api-mysql-datetime';",
    "import { describeScheduledFinanceExpense, type ScheduledFinanceExpense } from '@/lib/finance/finance-scheduled-expense';",
    "import type { FinanceTransactionRow } from '@/lib/repositories/finance/finance.types';",
    "import { MaterialIcons } from '@expo/vector-icons';",
    '',
    derivedBody,
    '',
  ].join(nl),
);

const stylesBody = join(764, 988).replace(
  /^const styles = StyleSheet.create/m,
  'export const scheduledExpensesScreenStyles = StyleSheet.create',
);
write(
  'screens/finance/scheduled-expenses-screen.styles.ts',
  [
    '/**',
    ' * scheduled-expenses 页样式（2.G.5）。',
    ' */',
    "import { StyleSheet } from 'react-native';",
    '',
    stylesBody,
    '',
  ].join(nl),
);

const screenInner = join(205, 383);
write(
  'hooks/finance/use-scheduled-expenses-screen.ts',
  [
    '/**',
    ' * scheduled-expenses 业务 Hook（2.G.5）：无 JSX。',
    ' */',
    "import { useFoldMotionGate } from '@/hooks/fold-motion';",
    "import { useFinanceFoldTheme } from '@/constants/finance-fold-theme';",
    "import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';",
    "import {",
    '  isAutoScheduledTxn,',
    '  PAGE_API_KEY,',
    "} from '@/hooks/finance/scheduled-expenses-derived';",
    "import {",
    '  acknowledgeScheduledExpenseInbox,',
    '  loadFinanceCatalogForScheduledExpenses,',
    '  loadFinanceTransactionsForScheduledExpenses,',
    "} from '@/hooks/finance/scheduled-expenses-entity-writes';",
    "import { toast, toUserMessage, Alert } from '@/lib/app-feedback';",
    "import { ymdFromDatetime } from '@/lib/api-mysql-datetime';",
    "import {",
    '  deleteScheduledFinanceExpense,',
    '  estimateScheduledExpenseAmountInRange,',
    '  loadScheduledFinanceExpenses,',
    '  sumScheduledExpensesInRange,',
    '  upsertScheduledFinanceExpense,',
    '  type ScheduledFinanceExpense,',
    "} from '@/lib/finance/finance-scheduled-expense';",
    "import { scheduleRunScheduledFinanceExpenses } from '@/lib/finance/finance-scheduled-expense-runner';",
    "import type {",
    '  FinanceAccountBalanceRow,',
    '  FinanceTransactionRow,',
    "} from '@/lib/repositories/finance/finance.types';",
    "import { useFocusEffect } from 'expo-router/react-navigation';",
    "import { useRouter } from 'expo-router';",
    "import React from 'react';",
    "import { useSafeAreaInsets } from 'react-native-safe-area-context';",
    '',
    'export type ScheduledExpensesScreenModel = Record<string, any>;',
    '',
    'export function useScheduledExpensesScreen(): ScheduledExpensesScreenModel {',
    screenInner,
    '',
    '  return {',
    '    accountNameById,',
    '    accounts,',
    '    bg,',
    '    budgetItemCount,',
    '    budgetWithheld,',
    '    card,',
    '    enabledCount,',
    '    entranceReady,',
    '    faint,',
    '    ff,',
    '    ffFonts,',
    '    foldAnimate,',
    '    handleDelete,',
    '    handleToggle,',
    '    headerScrim,',
    '    headerSub,',
    '    insets,',
    '    isDark,',
    '    items,',
    '    line,',
    '    loading,',
    '    monthlyFixedTotal,',
    '    monthRange,',
    '    monthTriggered,',
    '    motionOn,',
    '    motionReady,',
    '    nextFlash,',
    '    openAdd,',
    '    paper2,',
    '    pine,',
    '    refreshControl,',
    '    reload,',
    '    router,',
    '    setAccounts,',
    '    setEntranceReady,',
    '    setItems,',
    '    setLoading,',
    '    setNextFlash,',
    '    setTransactions,',
    '    subtle,',
    '    text,',
    '    transactions,',
    '    wrapLoad,',
    '  };',
    '}',
    '',
  ].join(nl),
);

const nextChip = join(127, 202);
const jsxReturn = join(386, 761);
write(
  'screens/finance/scheduled-expenses-screen-view.tsx',
  [
    '/**',
    ' * scheduled-expenses 纯展示（2.G.5）。',
    ' */',
    '// @ts-nocheck',
    "import {",
    '  FoldBreathe,',
    '  FoldCountUpText,',
    '  FoldRiseIn,',
    "} from '@/hooks/fold-motion';",
    "import { FinanceFoldSwitch } from '@/components/finance/finance-fold-switch';",
    "import { Skeleton } from '@/components/ui';",
    "import { Layout } from '@/constants/design-tokens';",
    "import {",
    '  TEMPLATES,',
    '  formatMoney0,',
    '  formatMoney2,',
    '  formatTriggeredWhen,',
    '  itemVisual,',
    '  metaLine,',
    "} from '@/hooks/finance/scheduled-expenses-derived';",
    "import { scheduledExpenseIdFromTxnExtra } from '@/hooks/finance/scheduled-expenses-entity-writes';",
    "import type { ScheduledExpensesScreenModel } from '@/hooks/finance/use-scheduled-expenses-screen';",
    "import { findNextScheduledExpenseOccurrence } from '@/lib/finance/finance-scheduled-expense';",
    "import { scheduledExpensesScreenStyles as styles } from '@/screens/finance/scheduled-expenses-screen.styles';",
    "import { MaterialIcons } from '@expo/vector-icons';",
    "import React from 'react';",
    "import {",
    '  Animated,',
    '  Easing,',
    '  Pressable,',
    '  ScrollView,',
    '  StyleSheet,',
    '  Text,',
    '  View,',
    "} from 'react-native';",
    "import { SafeAreaView } from 'react-native-safe-area-context';",
    '',
    nextChip,
    '',
    'export function ScheduledExpensesScreenView({ model }: { model: ScheduledExpensesScreenModel }) {',
    '  const {',
    '    accountNameById,',
    '    bg,',
    '    budgetItemCount,',
    '    budgetWithheld,',
    '    card,',
    '    enabledCount,',
    '    faint,',
    '    ff,',
    '    ffFonts,',
    '    foldAnimate,',
    '    handleDelete,',
    '    handleToggle,',
    '    headerScrim,',
    '    headerSub,',
    '    insets,',
    '    isDark,',
    '    items,',
    '    line,',
    '    loading,',
    '    monthlyFixedTotal,',
    '    monthTriggered,',
    '    motionOn,',
    '    nextFlash,',
    '    openAdd,',
    '    paper2,',
    '    pine,',
    '    refreshControl,',
    '    router,',
    '    subtle,',
    '    text,',
    '  } = model;',
    '',
    '  return (',
    jsxReturn,
    '}',
    '',
  ].join(nl),
);

write(
  'app/(finance)/scheduled-expenses.tsx',
  [
    '/**',
    ' * 定时支出路由薄壳（2.G.5）：状态在 useScheduledExpensesScreen，JSX 在 View。',
    ' */',
    "import { useScheduledExpensesScreen } from '@/hooks/finance/use-scheduled-expenses-screen';",
    "import { ScheduledExpensesScreenView } from '@/screens/finance/scheduled-expenses-screen-view';",
    "import React from 'react';",
    '',
    'export default function ScheduledExpensesScreen() {',
    '  const model = useScheduledExpensesScreen();',
    '  return <ScheduledExpensesScreenView model={model} />;',
    '}',
    '',
  ].join(nl),
);

const origCn = (src.match(/[\u4e00-\u9fff]/g) || []).length;
const parts = [
  'hooks/finance/scheduled-expenses-derived.ts',
  'hooks/finance/use-scheduled-expenses-screen.ts',
  'screens/finance/scheduled-expenses-screen-view.tsx',
  'screens/finance/scheduled-expenses-screen.styles.ts',
  'app/(finance)/scheduled-expenses.tsx',
]
  .map((r) => fs.readFileSync(path.join(root, r), 'utf8'))
  .join('');
const newCn = (parts.match(/[\u4e00-\u9fff]/g) || []).length;
console.log('orig cn', origCn, 'new cn', newCn, 'delta', newCn - origCn);
