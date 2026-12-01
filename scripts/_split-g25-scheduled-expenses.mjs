/**
 * One-shot UTF-8 splitter for 2.G.5 scheduled-expenses.
 * Reads fat app route, writes derived/hook/view/styles/thin route.
 */
import fs from 'fs';
import path from 'path';

const root = path.resolve('f:/project/APP/selfApp');
const srcPath = path.join(root, 'app/(finance)/scheduled-expenses.tsx');
const src = fs.readFileSync(srcPath, 'utf8');
const nl = src.includes('\r\n') ? '\r\n' : '\n';
const lines = src.split(/\r?\n/);

function join(from1, to1Inclusive) {
  return lines.slice(from1 - 1, to1Inclusive).join(nl);
}

const PAGE_API = 51;
const NEXT_CHIP = 127;
const SCREEN = 204;
const STYLES = 764;
const END = lines.length; // may include trailing empty

// --- derived ---
const derivedBody = join(PAGE_API, NEXT_CHIP - 1).replace(/\r?\n+$/, '');
const derived = [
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
].join(nl);

// Export helpers that were bare functions/consts
const derivedExported = derived
  .replace(/^const PAGE_API_KEY =/m, 'export const PAGE_API_KEY =')
  .replace(/^const TEMPLATES =/m, 'export const TEMPLATES =')
  .replace(/^type ItemVisual =/m, 'export type ItemVisual =')
  .replace(/^function formatMoney0/m, 'export function formatMoney0')
  .replace(/^function formatMoney2/m, 'export function formatMoney2')
  .replace(/^function itemVisual/m, 'export function itemVisual')
  .replace(/^function metaLine/m, 'export function metaLine')
  .replace(/^function isAutoScheduledTxn/m, 'export function isAutoScheduledTxn')
  .replace(/^function formatTriggeredWhen/m, 'export function formatTriggeredWhen');

// --- styles ---
const stylesBody = join(STYLES, END).replace(/\r?\n+$/, '');
const stylesFile = [
  '/**',
  ' * scheduled-expenses 页样式（2.G.5）。',
  ' */',
  "import { StyleSheet } from 'react-native';",
  '',
  stylesBody.replace(/^const styles = StyleSheet.create/, 'export const scheduledExpensesScreenStyles = StyleSheet.create'),
  '',
].join(nl);

// --- hook: take screen body until `return (` of JSX ---
const screenLines = lines.slice(SCREEN - 1, STYLES - 1); // export default ... through blank before styles
// Find the main return (
let returnIdx = -1;
for (let i = 0; i < screenLines.length; i++) {
  if (/^\s*return \($/.test(screenLines[i])) {
    returnIdx = i;
    break;
  }
}
if (returnIdx < 0) throw new Error('Could not find screen return JSX');

const hookLogic = screenLines.slice(1, returnIdx); // skip `export default function...{`
// drop trailing blank lines before return
while (hookLogic.length && hookLogic[hookLogic.length - 1].trim() === '') hookLogic.pop();

const hookReturnKeys = [
  'accountNameById',
  'bg',
  'budgetItemCount',
  'budgetWithheld',
  'card',
  'enabledCount',
  'faint',
  'ff',
  'ffFonts',
  'foldAnimate',
  'handleDelete',
  'handleToggle',
  'headerScrim',
  'headerSub',
  'insets',
  'isDark',
  'items',
  'line',
  'loading',
  'monthTriggered',
  'monthlyFixedTotal',
  'motionOn',
  'openAdd',
  'paper2',
  'pine',
  'refreshControl',
  'router',
  'subtle',
  'text',
  'nextFlash',
];

const hook = [
  '/**',
  ' * scheduled-expenses 业务 Hook（2.G.5）：无 JSX。',
  ' */',
  "import { useFoldMotionGate } from '@/hooks/fold-motion';",
  "import { useFinanceFoldTheme } from '@/constants/finance-fold-theme';",
  "import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';",
  "import { toast, toUserMessage, Alert } from '@/lib/app-feedback';",
  "import { ymdFromDatetime } from '@/lib/api-mysql-datetime';",
  'import {',
  '  acknowledgeScheduledExpenseInbox,',
  '  loadFinanceCatalogForScheduledExpenses,',
  '  loadFinanceTransactionsForScheduledExpenses,',
  "} from '@/hooks/finance/scheduled-expenses-entity-writes';",
  'import {',
  '  isAutoScheduledTxn,',
  '  PAGE_API_KEY,',
  "} from '@/hooks/finance/scheduled-expenses-derived';",
  'import {',
  '  deleteScheduledFinanceExpense,',
  '  estimateScheduledExpenseAmountInRange,',
  '  loadScheduledFinanceExpenses,',
  '  sumScheduledExpensesInRange,',
  '  upsertScheduledFinanceExpense,',
  '  type ScheduledFinanceExpense,',
  "} from '@/lib/finance/finance-scheduled-expense';",
  "import { scheduleRunScheduledFinanceExpenses } from '@/lib/finance/finance-scheduled-expense-runner';",
  'import type {',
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
  ...hookLogic,
  '',
  '  return {',
  ...hookReturnKeys.map((k) => `    ${k},`),
  '  };',
  '}',
  '',
].join(nl);

// --- view: NextChip + PageSkeleton + JSX ---
const nextChipAndSkel = join(NEXT_CHIP, SCREEN - 1).replace(/\r?\n+$/, '');
const jsxBlock = screenLines.slice(returnIdx).join(nl);
// screenLines ends with `}` closing the function — strip that closing brace and the return wrapper stays
// jsxBlock is: return ( ... );\n}
const jsxOnly = jsxBlock.replace(/\r?\n\}\s*$/, '').replace(/^return \(/, 'return (');

// Rewrite JSX to use model.* and imported helpers/styles
let viewJsx = jsxOnly;
// Don't blindly replace — view will destructure model at top like review OR use model.x
// Prefer destructure for readability matching intake-history, but user asked `{ model }`.
// Use model.field pattern like review-hub for key state; destructure once for brevity.

const viewDestructure = [
  'accountNameById',
  'bg',
  'budgetItemCount',
  'budgetWithheld',
  'card',
  'enabledCount',
  'faint',
  'ff',
  'ffFonts',
  'foldAnimate',
  'handleDelete',
  'handleToggle',
  'headerScrim',
  'headerSub',
  'insets',
  'isDark',
  'items',
  'line',
  'loading',
  'monthTriggered',
  'monthlyFixedTotal',
  'motionOn',
  'nextFlash',
  'openAdd',
  'paper2',
  'pine',
  'refreshControl',
  'router',
  'subtle',
  'text',
];

const view = [
  '/**',
  ' * scheduled-expenses 纯展示（2.G.5）。',
  ' */',
  '// @ts-nocheck',
  "import { FoldBreathe, FoldCountUpText, FoldRiseIn } from '@/hooks/fold-motion';",
  "import { FinanceFoldSwitch } from '@/components/finance/finance-fold-switch';",
  "import { Skeleton } from '@/components/ui';",
  "import { Layout } from '@/constants/design-tokens';",
  'import {',
  '  formatMoney0,',
  '  formatMoney2,',
  '  formatTriggeredWhen,',
  '  itemVisual,',
  '  metaLine,',
  '  TEMPLATES,',
  "} from '@/hooks/finance/scheduled-expenses-derived';",
  "import { scheduledExpenseIdFromTxnExtra } from '@/hooks/finance/scheduled-expenses-entity-writes';",
  "import type { ScheduledExpensesScreenModel } from '@/hooks/finance/use-scheduled-expenses-screen';",
  "import { findNextScheduledExpenseOccurrence } from '@/lib/finance/finance-scheduled-expense';",
  "import { scheduledExpensesScreenStyles as styles } from '@/screens/finance/scheduled-expenses-screen.styles';",
  "import { MaterialIcons } from '@expo/vector-icons';",
  "import React from 'react';",
  'import {',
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
  nextChipAndSkel,
  '',
  'export function ScheduledExpensesScreenView({ model }: { model: ScheduledExpensesScreenModel }) {',
  `  const {${nl}    ${viewDestructure.join(',' + nl + '    ')},${nl}  } = model;`,
  '',
  viewJsx,
  '}',
  '',
].join(nl);

const thin = [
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
].join(nl);

const outs = {
  'hooks/finance/scheduled-expenses-derived.ts': derivedExported,
  'hooks/finance/use-scheduled-expenses-screen.ts': hook,
  'screens/finance/scheduled-expenses-screen.styles.ts': stylesFile,
  'screens/finance/scheduled-expenses-screen-view.tsx': view,
  'app/(finance)/scheduled-expenses.tsx': thin,
};

for (const [rel, content] of Object.entries(outs)) {
  const full = path.join(root, rel);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content, 'utf8');
  const cn = (content.match(/[\u4e00-\u9fff]/g) || []).length;
  console.log('wrote', rel, 'lines', content.split(/\r?\n/).length, 'cn', cn);
}

const srcCn = (src.match(/[\u4e00-\u9fff]/g) || []).length;
const viewCn = (view.match(/[\u4e00-\u9fff]/g) || []).length;
const derivedCn = (derivedExported.match(/[\u4e00-\u9fff]/g) || []).length;
const hookCn = (hook.match(/[\u4e00-\u9fff]/g) || []).length;
console.log('src cn', srcCn, 'sum parts', viewCn + derivedCn + hookCn + (thin.match(/[\u4e00-\u9fff]/g) || []).length);
console.log('done');
