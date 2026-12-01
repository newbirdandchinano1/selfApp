import { Colors } from '@/constants/theme';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { FINANCE_ACCOUNT_ICON_OPTIONS } from '@/lib/constants/finance-account-icons';
import { resolveFinanceAccountForAutoLedgerWithDefaults } from '@/lib/finance/finance-account-match';
import {
  getCachedFinanceLastUsedAccountId,
  loadFinanceLastUsedAccountId,
  sanitizeFinanceLastUsedAccountId,
} from '@/lib/finance/finance-last-used-account';
import {
  describeFinanceTransferPair,
  parseFinanceSentenceLocal,
  pickSheetCategoryForParsed,
  resolveTransferLaunchAccounts,
  type AccountPickerTarget,
  type ParsedOneLiner,
  type SentenceLedgerPreviewState,
  type SentenceResolveResult,
  type SheetTab,
} from '@/lib/finance-transaction-sheet/helpers';
import { financeTransactionSheetStyles } from '@/lib/finance-transaction-sheet/styles';
import { useFinanceSheetCategories } from '@/lib/finance-transaction-sheet/use-sheet-categories';
import {
  createFinanceTransaction,
  createFinanceTransferTransactions,
  financeSignedAmountForSave,
  getFinanceAccountsWithBalance,
  getFinanceTransactions,
  normalizeFinanceSignRule,
  validateFinanceTransactionBeforeSave,
} from '@/lib/repositories/finance/finance';
import { budgetExtraPatchForTransaction, buildFinanceTransferTxnExtra } from '@/lib/repositories/finance/finance-transaction-extra';
import type { FinanceAccountBalanceRow } from '@/lib/repositories/finance/finance.types';
import {
  parseFinanceOneLinerFromText,
} from '@/lib/zhipu-image-parse';
import { formatFinanceHappenedAt } from '@/lib/api-mysql-datetime';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { useRouter } from 'expo-router';
import React from 'react';
import { Dimensions, Keyboard, Platform, type KeyboardEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** 助手 / L1 记账草稿预填（对齐 finance/parse-one-liner） */
export type FinanceAiDraftPayload = {
  transaction_type: 'expense' | 'income';
  amount: number;
  name: string;
  category_label?: string | null;
  account_name?: string | null;
  payment_account_label?: string | null;
};

/** 打开记账弹窗的启动意图（手动/转账/自动记账深链/助手草稿） */
export type FinanceSheetLaunchIntent =
  | {
      kind: 'manual';
      tab: 'expense' | 'income' | 'sentence';
      accountId: string | null;
    }
  | {
      kind: 'transfer';
      /** 扣款账户；负债还款场景可留空，由弹窗默认选资产账户 */
      fromAccountId: string | null;
      /** 入账/还款账户；从负债详情发起还款时传入 */
      toAccountId?: string | null;
      /** 助手转账草稿预填 */
      amount?: number;
      feeAmount?: number;
      name?: string;
      fromAccountHint?: string;
      toAccountHint?: string;
    }
  /** 剪贴板截图（如 zheng://screenshot，旧流程）：财务页消费后自动 AI 识别并落账 */
  | {
      kind: 'auto_ledger_clipboard_image';
      imageDataUri: string;
    }
  /** 深链 zheng://screenshot：在财务页弹窗内读取剪贴板并记账 */
  | {
      kind: 'auto_ledger_clipboard_pending';
    }
  /** 全局助手 ActionCard：预填一句话 + 预览态，用户仍需确认保存 */
  | {
      kind: 'ai_draft';
      draft: FinanceAiDraftPayload;
      /** 展示在句子框的原文；缺省用 name + amount */
      sentence?: string;
    };

let pendingLaunchIntent: FinanceSheetLaunchIntent | null = null;

export function setFinanceSheetLaunchIntent(intent: FinanceSheetLaunchIntent) {
  pendingLaunchIntent = intent;
}

export function peekFinanceSheetLaunchIntent(): FinanceSheetLaunchIntent | null {
  return pendingLaunchIntent;
}

export function consumeFinanceSheetLaunchIntent(): FinanceSheetLaunchIntent | null {
  const next = pendingLaunchIntent;
  pendingLaunchIntent = null;
  return next;
}

type OpenListener = (intent: FinanceSheetLaunchIntent) => void;
type SavedListener = () => void;

const openListeners = new Set<OpenListener>();
const savedListeners = new Set<SavedListener>();

export function subscribeFinanceSheetOpen(listener: OpenListener): () => void {
  openListeners.add(listener);
  return () => {
    openListeners.delete(listener);
  };
}

export function subscribeFinanceSheetSaved(listener: SavedListener): () => void {
  savedListeners.add(listener);
  return () => {
    savedListeners.delete(listener);
  };
}

export function notifyFinanceSheetSaved(): void {
  for (const listener of savedListeners) {
    listener();
  }
}

/** 任意页面打开记账/转账底部弹窗（由根级 FinanceTransactionSheet 渲染） */
export function openFinanceSheet(intent: FinanceSheetLaunchIntent): void {
  for (const listener of openListeners) {
    listener(intent);
  }
}

export type FinanceTransactionSheetControllerOptions = {
  visible: boolean;
  launchIntent?: FinanceSheetLaunchIntent | null;
  onClose: () => void;
  onSaved?: () => void;
  /** 由 UI 注入（主题偏好）；Data 不反向调 Domain hook */
  colorScheme?: 'light' | 'dark' | null;
};

export function useFinanceTransactionSheetController({
  visible,
  launchIntent,
  onClose,
  onSaved,
  colorScheme,
}: FinanceTransactionSheetControllerOptions) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const themeKey = colorScheme === 'dark' ? 'dark' : 'light';
  const baseTheme = Colors[themeKey];
  const isDark = themeKey === 'dark';

  const bg = baseTheme.background;
  const surface = baseTheme.surface;
  const text = baseTheme.text;
  const subtle = baseTheme.textSecondary;
  const outlineVariant = baseTheme.outline;
  const primary = baseTheme.primary;
  const secondary = baseTheme.secondary;
  const tertiary = baseTheme.tertiary;

  const [activeSheetTab, setActiveSheetTab] = React.useState<SheetTab>('sentence');
  const [sheetAmount, setSheetAmount] = React.useState('');
  const [sheetSentence, setSheetSentence] = React.useState('');
  const [isParsingSentence, setIsParsingSentence] = React.useState(false);
  const [sheetNote, setSheetNote] = React.useState('');
  const [selectedCategoryKey, setSelectedCategoryKey] = React.useState('food');
  const [selectedAccountId, setSelectedAccountId] = React.useState<string | null>(null);
  const [selectedHappenedAt, setSelectedHappenedAt] = React.useState(() => new Date());
  const [isDatePickerVisible, setIsDatePickerVisible] = React.useState(false);
  const [isTimePickerVisible, setIsTimePickerVisible] = React.useState(false);
  const [isAccountPickerVisible, setIsAccountPickerVisible] = React.useState(false);
  const [accountPickerTarget, setAccountPickerTarget] = React.useState<AccountPickerTarget>('sheet');
  const [transferFromAccountId, setTransferFromAccountId] = React.useState<string | null>(null);
  const [transferToAccountId, setTransferToAccountId] = React.useState<string | null>(null);
  /** 转账数字键盘当前编辑：本金或可选手续费。 */
  const [transferAmountTarget, setTransferAmountTarget] = React.useState<'amount' | 'fee'>('amount');
  const [transferFeeAmount, setTransferFeeAmount] = React.useState('');
  const [isSavingTransaction, setIsSavingTransaction] = React.useState(false);
  const [financeAccounts, setFinanceAccounts] = React.useState<FinanceAccountBalanceRow[]>([]);
  const [sheetImageUris, setSheetImageUris] = React.useState<string[]>([]);
  const [sheetIncludeInBudget, setSheetIncludeInBudget] = React.useState(true);
  const sheetIncludeInBudgetRef = React.useRef(true);
  const applySheetIncludeInBudget = React.useCallback((value: boolean | ((prev: boolean) => boolean)) => {
    setSheetIncludeInBudget((prev) => {
      const next = typeof value === 'function' ? value(prev) : value;
      sheetIncludeInBudgetRef.current = next;
      return next;
    });
  }, []);
  const [sentenceLedgerPreview, setSentenceLedgerPreview] = React.useState<SentenceLedgerPreviewState>(null);
  const [isSentencePreviewBusy, setIsSentencePreviewBusy] = React.useState(false);
  const [sheetKeyboardInset, setSheetKeyboardInset] = React.useState(0);
  /** ai_draft 预填：跳过「改句子即清预览」一次，避免 setSentence 冲掉刚写入的 preview */
  const skipSentencePreviewClearRef = React.useRef(false);

  const financeAccountsRef = React.useRef<FinanceAccountBalanceRow[]>([]);

  const sheetCategories = useFinanceSheetCategories({ primary, secondary, tertiary, subtle });
  const {
    expenseCategories,
    incomeCategories,
    addModalVisible,
    newCategoryName,
    setNewCategoryName,
    newCategoryIcon,
    setNewCategoryIcon,
    isSavingCategory,
    openAddCategoryModal,
    closeAddCategoryModal,
    saveNewCategory,
    confirmDeleteCustomCategory,
  } = sheetCategories;

  const manualSheetMaxHeight = React.useMemo(
    () => Dimensions.get('window').height - insets.top - 10,
    [insets.top],
  );
  const MANUAL_SHEET_CHROME_HEIGHT = 124;
  const sheetModalMaxHeight = React.useMemo(
    () => Math.max(200, manualSheetMaxHeight - sheetKeyboardInset),
    [manualSheetMaxHeight, sheetKeyboardInset],
  );
  const sheetModalBodyMaxHeight = React.useMemo(
    () => Math.max(200, sheetModalMaxHeight - MANUAL_SHEET_CHROME_HEIGHT),
    [sheetModalMaxHeight],
  );

  const formatCurrencyWithDecimals = React.useCallback((value: number) => {
    const prefix = value < 0 ? '-¥' : '¥';
    return `${prefix}${Math.abs(value).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }, []);

  const formatCurrencyBalanceForAccount = React.useCallback(
    (acc: FinanceAccountBalanceRow) => {
      const rule = normalizeFinanceSignRule(acc.sign_rule, acc.account_type);
      const v = rule < 0 ? Math.min(0, acc.balance ?? 0) : Math.max(0, acc.balance ?? 0);
      return formatCurrencyWithDecimals(v);
    },
    [formatCurrencyWithDecimals],
  );

  const accountIcon = React.useCallback((account: FinanceAccountBalanceRow) => {
    let extra: Record<string, unknown> | null = null;
    if (account.extra_data) {
      try {
        const raw = JSON.parse(account.extra_data) as unknown;
        if (raw && typeof raw === 'object') extra = raw as Record<string, unknown>;
      } catch {
        extra = null;
      }
    }
    const iconKey = extra && typeof extra.ui_icon_key === 'string' ? extra.ui_icon_key : undefined;
    if (iconKey && iconKey.length > 0) {
      const matched = FINANCE_ACCOUNT_ICON_OPTIONS.find((item) => item.key === iconKey)?.icon;
      if (matched) return matched;
    }
    const name = account.name;
    if (name.includes('现金')) return 'payments' as const;
    if (name.includes('支付宝')) return 'account-balance-wallet' as const;
    if (name.includes('微信')) return 'chat' as const;
    if (name.includes('银行')) return 'account-balance' as const;
    return 'account-balance-wallet' as const;
  }, []);

  const loadFinanceAccounts = React.useCallback(async () => {
    try {
      const rows = await getFinanceAccountsWithBalance();
      financeAccountsRef.current = rows;
      setFinanceAccounts(rows);
    } catch {
      financeAccountsRef.current = [];
      setFinanceAccounts([]);
    }
  }, []);

  const loadFinanceTransactions = React.useCallback(async () => {
    try {
      await getFinanceTransactions();
    } catch {
      /* 宿主页通过 notifyFinanceSheetSaved 刷新列表 */
    }
  }, []);

  const getDefaultSheetAccountIdForTab = React.useCallback((_tab: SheetTab, accounts: FinanceAccountBalanceRow[]) => {
    if (!accounts.length) return null;
    const lastUsedId = sanitizeFinanceLastUsedAccountId(getCachedFinanceLastUsedAccountId(), accounts);
    if (lastUsedId) return lastUsedId;
    return accounts[0]?.id ?? null;
  }, []);

  const pickAccountForAutoLedger = React.useCallback(
    (
      accounts: FinanceAccountBalanceRow[],
      parsed: Pick<ParsedOneLiner, 'transaction_type' | 'account_name' | 'payment_account_label'>,
      lastUsedAccountId: string | null,
    ) => {
      if (!accounts.length) return null;
      const candidates = accounts.map((a) => ({ id: a.id, name: a.name, account_no: a.account_no }));
      const matched = resolveFinanceAccountForAutoLedgerWithDefaults(candidates, {
        transactionType: parsed.transaction_type,
        accountName: parsed.account_name ?? null,
        paymentAccountLabel: parsed.payment_account_label ?? null,
        lastUsedAccountId,
      });
      if (!matched) return accounts[0] ?? null;
      return accounts.find((a) => a.id === matched.id) ?? accounts[0] ?? null;
    },
    [],
  );

  const resolveFinanceSentenceLine = React.useCallback(async (line: string): Promise<SentenceResolveResult> => {
    const trimmed = line.trim();
    if (!trimmed) return { ok: false, error: '请输入用一句话描述这笔账。' };
    const accountHints = financeAccountsRef.current.map((a) => ({ name: a.name, account_no: a.account_no }));
    const r = await parseFinanceOneLinerFromText({
      text: trimmed,
      maxAttempts: 6,
      retryDelayMs: 800,
      accounts: accountHints.length > 0 ? accountHints : undefined,
    });
    if (r.ok) {
      return {
        ok: true,
        source: 'ai',
        parsed: {
          transaction_type: r.transaction_type,
          amount: r.amount,
          name: r.name,
          category_label: r.category_label,
          account_name: r.account_name,
          payment_account_label: r.payment_account_label,
        },
      };
    }
    const loc = parseFinanceSentenceLocal(trimmed);
    if (loc.ok) return { ok: true, parsed: loc, source: 'local' };
    return { ok: false, error: '请写明金额（需含阿拉伯数字）。' };
  }, []);

  const resetSheetForm = React.useCallback(
    (nextTab: SheetTab = 'sentence', opts?: { preserveBudget?: boolean }) => {
      setActiveSheetTab(nextTab);
      setSheetAmount('');
      setTransferFeeAmount('');
      setTransferAmountTarget('amount');
      setSheetSentence('');
      setSheetNote('');
      setSheetImageUris([]);
      if (!opts?.preserveBudget) {
        applySheetIncludeInBudget(true);
      }
      setSelectedHappenedAt(new Date());
      setIsDatePickerVisible(false);
      setIsTimePickerVisible(false);
      setIsAccountPickerVisible(false);
      setAccountPickerTarget('sheet');
      setSelectedCategoryKey(nextTab === 'income' ? 'salary' : 'food');
      setSentenceLedgerPreview(null);
      setIsSentencePreviewBusy(false);
      const list = financeAccountsRef.current;
      if (list.length > 0) {
        setSelectedAccountId(getDefaultSheetAccountIdForTab(nextTab, list));
      }
    },
    [applySheetIncludeInBudget, getDefaultSheetAccountIdForTab],
  );

  const switchSheetTab = React.useCallback(
    (nextTab: SheetTab) => {
      if (activeSheetTab === nextTab) return;
      resetSheetForm(nextTab, { preserveBudget: true });
    },
    [activeSheetTab, resetSheetForm],
  );

  const applyLaunchIntent = React.useCallback(
    (intent: FinanceSheetLaunchIntent, list: FinanceAccountBalanceRow[]) => {
      if (intent.kind === 'auto_ledger_clipboard_image' || intent.kind === 'auto_ledger_clipboard_pending') {
        return;
      }
      if (!list.length) {
        toast.warn('当前还没有可用账户，请先前往资产页添加账户后再记账。');
        return;
      }
      if (intent.kind === 'manual') {
        resetSheetForm(intent.tab);
        const accId =
          intent.accountId && list.some((a) => a.id === intent.accountId)
            ? intent.accountId
            : getDefaultSheetAccountIdForTab(intent.tab, list) ?? list[0].id;
        setSelectedAccountId(accId);
        return;
      }
      if (intent.kind === 'ai_draft') {
        const d = intent.draft;
        const txnType = d.transaction_type === 'income' ? 'income' : 'expense';
        resetSheetForm('sentence');
        const hint =
          (d.account_name ?? '').trim() || (d.payment_account_label ?? '').trim();
        let accId =
          getDefaultSheetAccountIdForTab('sentence', list) ?? list[0].id;
        if (hint) {
          const matched = list.find(
            (a) => a.name === hint || a.name.includes(hint) || hint.includes(a.name),
          );
          if (matched) accId = matched.id;
        }
        setSelectedAccountId(accId);
        const amount = Number(d.amount);
        const name = (d.name ?? '').trim() || '未命名';
        const sentence =
          (intent.sentence ?? '').trim() ||
          [name, Number.isFinite(amount) ? String(amount) : '', hint].filter(Boolean).join(' ');
        const cat = pickSheetCategoryForParsed(
          txnType,
          d.category_label,
          expenseCategories,
          incomeCategories,
        );
        setSelectedCategoryKey(cat.key);
        skipSentencePreviewClearRef.current = true;
        setSheetSentence(sentence);
        setSentenceLedgerPreview({
          kind: 'ok',
          source: 'ai',
          transaction_type: txnType,
          amount: Number.isFinite(amount) ? Math.abs(amount) : 0,
          name,
          categoryLabel: cat.label,
        });
        return;
      }
      let fromId = intent.fromAccountId;
      let toId = intent.toAccountId ?? null;
      const fromHint = (intent.fromAccountHint ?? '').trim();
      const toHint = (intent.toAccountHint ?? '').trim();
      if (fromHint) {
        const matched = list.find(
          (a) => a.name === fromHint || a.name.includes(fromHint) || fromHint.includes(a.name),
        );
        if (matched) fromId = matched.id;
      }
      if (toHint) {
        const matched = list.find(
          (a) => a.name === toHint || a.name.includes(toHint) || toHint.includes(a.name),
        );
        if (matched) toId = matched.id;
      }
      const resolved = resolveTransferLaunchAccounts(list, {
        fromAccountId: fromId,
        toAccountId: toId,
      });
      if (!resolved) {
        toast.warn('至少需要两个账户才能进行转账或还款。');
        return;
      }
      resetSheetForm('transfer');
      setTransferFromAccountId(resolved.fromId);
      setTransferToAccountId(resolved.toId);
      if (typeof intent.amount === 'number' && Number.isFinite(intent.amount) && intent.amount > 0) {
        setSheetAmount(String(intent.amount));
      }
      if (typeof intent.feeAmount === 'number' && Number.isFinite(intent.feeAmount) && intent.feeAmount > 0) {
        setTransferFeeAmount(String(intent.feeAmount));
      }
      const transferName = (intent.name ?? '').trim();
      if (transferName) setSheetNote(transferName);
    },
    [
      expenseCategories,
      getDefaultSheetAccountIdForTab,
      incomeCategories,
      resetSheetForm,
    ],
  );

  React.useEffect(() => {
    if (!visible) {
      setSheetKeyboardInset(0);
      return;
    }
    const winH = Dimensions.get('window').height;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = (e: KeyboardEvent) => {
      const { height, screenY } = e.endCoordinates;
      const h = Math.max(0, Math.round(height));
      if (Platform.OS === 'ios' && screenY > 0 && screenY < winH) {
        setSheetKeyboardInset(Math.min(h, Math.max(0, Math.round(winH - screenY))));
        return;
      }
      setSheetKeyboardInset(h);
    };
    const onHide = () => setSheetKeyboardInset(0);
    const subShow = Keyboard.addListener(showEvent, onShow);
    const subHide = Keyboard.addListener(hideEvent, onHide);
    return () => {
      subShow.remove();
      subHide.remove();
    };
  }, [visible]);

  React.useEffect(() => {
    if (!visible) return;
    void (async () => {
      await loadFinanceLastUsedAccountId();
      await loadFinanceAccounts();
    })();
  }, [loadFinanceAccounts, visible]);

  React.useEffect(() => {
    if (!visible || !launchIntent) return;
    const list = financeAccountsRef.current;
    if (list.length === 0) return;
    applyLaunchIntent(launchIntent, list);
  }, [applyLaunchIntent, launchIntent, visible, financeAccounts.length]);

  React.useEffect(() => {
    if (skipSentencePreviewClearRef.current) {
      skipSentencePreviewClearRef.current = false;
      return;
    }
    setSentenceLedgerPreview(null);
  }, [sheetSentence]);

  const activeCategories =
    activeSheetTab === 'income' ? incomeCategories : activeSheetTab === 'expense' ? expenseCategories : expenseCategories;
  const selectedCategory = React.useMemo(
    () => activeCategories.find((item) => item.key === selectedCategoryKey) ?? activeCategories[0],
    [activeCategories, selectedCategoryKey],
  );
  const selectedAccount = React.useMemo(
    () => financeAccounts.find((account) => account.id === selectedAccountId) ?? financeAccounts[0] ?? null,
    [financeAccounts, selectedAccountId],
  );
  const transferFromAccount = React.useMemo(
    () => (transferFromAccountId ? financeAccounts.find((a) => a.id === transferFromAccountId) ?? null : null),
    [financeAccounts, transferFromAccountId],
  );
  const transferToAccount = React.useMemo(
    () => (transferToAccountId ? financeAccounts.find((a) => a.id === transferToAccountId) ?? null : null),
    [financeAccounts, transferToAccountId],
  );
  const transferSaveReady =
    transferFromAccount != null &&
    transferToAccount != null &&
    transferFromAccount.id !== transferToAccount.id;
  const transferPairMeta = React.useMemo(
    () => describeFinanceTransferPair(transferFromAccount, transferToAccount),
    [transferFromAccount, transferToAccount],
  );

  const sheetDateLabel = `${selectedHappenedAt.getMonth() + 1}月${selectedHappenedAt.getDate()}日`;
  const sheetTimeLabel = `${String(selectedHappenedAt.getHours()).padStart(2, '0')}:${String(selectedHappenedAt.getMinutes()).padStart(2, '0')}`;
  const amountNumber = Number(sheetAmount);
  const transferFeeNumber = transferFeeAmount === '' ? 0 : Number(transferFeeAmount);
  const transferFeeValid =
    transferFeeAmount === '' ||
    (Number.isFinite(transferFeeNumber) &&
      transferFeeNumber >= 0 &&
      (!Number.isFinite(amountNumber) || transferFeeNumber < amountNumber));
  const canSaveTransaction =
    Number.isFinite(amountNumber) &&
    amountNumber > 0 &&
    transferFeeValid &&
    !isSavingTransaction &&
    (activeSheetTab === 'transfer' ? transferSaveReady : Boolean(selectedAccount));
  const canSaveSentence =
    Boolean(selectedAccount) &&
    sheetSentence.trim().length > 0 &&
    !isSavingTransaction &&
    !isParsingSentence &&
    !isSentencePreviewBusy;
  const amountDisplay = sheetAmount
    ? Number(sheetAmount).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '0.00';
  const transferFeeDisplay = transferFeeAmount
    ? Number(transferFeeAmount).toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : '0.00';

  const keypadRows = React.useMemo(
    () => [
      ['1', '2', '3', 'backspace'],
      ['4', '5', '6', '+'],
      ['7', '8', '9', '-'],
      ['0', '.', 'done'],
    ],
    [],
  );

  const closeSheet = React.useCallback(() => {
    if (isSavingTransaction || isParsingSentence || isSentencePreviewBusy) return;
    setIsDatePickerVisible(false);
    setIsTimePickerVisible(false);
    setIsAccountPickerVisible(false);
    setAccountPickerTarget('sheet');
    onClose();
  }, [isParsingSentence, isSavingTransaction, isSentencePreviewBusy, onClose]);

  const handleSelectAccount = React.useCallback(
    (accountId: string) => {
      if (accountPickerTarget === 'transferFrom') {
        if (accountId === transferToAccountId) {
          toast.warn('转出账户与入账账户不能相同，请选择其他账户。');
          return;
        }
        setTransferFromAccountId(accountId);
      } else if (accountPickerTarget === 'transferTo') {
        if (accountId === transferFromAccountId) {
          toast.warn('转出账户与入账账户不能相同，请选择其他账户。');
          return;
        }
        setTransferToAccountId(accountId);
      } else {
        setSelectedAccountId(accountId);
      }
      setIsAccountPickerVisible(false);
      setAccountPickerTarget('sheet');
    },
    [accountPickerTarget, transferFromAccountId, transferToAccountId],
  );

  const handleDatePickerChange = React.useCallback((event: { type?: string }, date?: Date) => {
    if (Platform.OS === 'android' && event?.type === 'dismissed') {
      setIsDatePickerVisible(false);
      return;
    }
    if (date) {
      setSelectedHappenedAt((prev) => {
        const next = new Date(prev);
        next.setFullYear(date.getFullYear(), date.getMonth(), date.getDate());
        return next;
      });
      if (Platform.OS !== 'ios') setIsDatePickerVisible(false);
    }
  }, []);

  const handleTimePickerChange = React.useCallback((event: { type?: string }, date?: Date) => {
    if (Platform.OS === 'android' && event?.type === 'dismissed') {
      setIsTimePickerVisible(false);
      return;
    }
    if (date) {
      setSelectedHappenedAt((prev) => {
        const next = new Date(prev);
        next.setHours(date.getHours(), date.getMinutes(), 0, 0);
        return next;
      });
      if (Platform.OS !== 'ios') setIsTimePickerVisible(false);
    }
  }, []);

  const handleChangeSheetDate = React.useCallback((deltaDays: number) => {
    setSelectedHappenedAt((prev) => {
      const next = new Date(prev);
      next.setDate(next.getDate() + deltaDays);
      return next;
    });
  }, []);

  const handleChangeSheetTime = React.useCallback((deltaHours: number, deltaMinutes = 0) => {
    setSelectedHappenedAt((prev) => {
      const next = new Date(prev);
      next.setHours(next.getHours() + deltaHours);
      next.setMinutes(next.getMinutes() + deltaMinutes);
      next.setSeconds(0, 0);
      return next;
    });
  }, []);

  const applyAmountKeyToValue = React.useCallback((prev: string, key: string): string => {
    if (key === 'backspace') return prev.slice(0, -1);
    if (key === 'done' || key === 'check') return prev;
    if (key === '+' || key === '-') return prev;
    if (key === '.') return prev.includes('.') ? prev : `${prev || '0'}.`;
    const next = `${prev}${key}`;
    const normalized = next.replace(/^0+(?=\d)/, '');
    const [, decimals = ''] = normalized.split('.');
    if (decimals.length > 2) return prev;
    if (Number(normalized) > 99999999.99) return prev;
    return normalized;
  }, []);

  const handleAmountKeyPress = React.useCallback(
    (key: string) => {
      if (activeSheetTab === 'transfer' && transferAmountTarget === 'fee') {
        setTransferFeeAmount((prev) => applyAmountKeyToValue(prev, key));
        return;
      }
      setSheetAmount((prev) => applyAmountKeyToValue(prev, key));
    },
    [activeSheetTab, applyAmountKeyToValue, transferAmountTarget],
  );

  const finishSaved = React.useCallback(() => {
    resetSheetForm('sentence');
    onClose();
    onSaved?.();
    notifyFinanceSheetSaved();
    toast.success('已记账');
  }, [onClose, onSaved, resetSheetForm]);

  const handleSentenceLedgerPreview = React.useCallback(async () => {
    if (!selectedAccount) {
      toast.warn('需要选择一个可用账户后再做识别预览。');
      return;
    }
    const line = sheetSentence.trim();
    if (!line) {
      toast.warn('用一句话描述这笔账。');
      return;
    }
    setIsSentencePreviewBusy(true);
    setSentenceLedgerPreview(null);
    try {
      const resolved = await resolveFinanceSentenceLine(line);
      if (!resolved.ok) {
        setSentenceLedgerPreview({ kind: 'error', message: resolved.error });
        return;
      }
      const cat = pickSheetCategoryForParsed(
        resolved.parsed.transaction_type,
        resolved.parsed.category_label,
        expenseCategories,
        incomeCategories,
      );
      setSentenceLedgerPreview({
        kind: 'ok',
        source: resolved.source,
        transaction_type: resolved.parsed.transaction_type,
        amount: resolved.parsed.amount,
        name: resolved.parsed.name,
        categoryLabel: cat.label,
      });
    } finally {
      setIsSentencePreviewBusy(false);
    }
  }, [selectedAccount, sheetSentence, resolveFinanceSentenceLine, expenseCategories, incomeCategories]);

  const handleSaveTransaction = React.useCallback(async () => {
    if (isSavingTransaction || isParsingSentence) return;
    if (activeSheetTab === 'transfer') {
      if (!transferFromAccount || !transferToAccount) {
        toast.warn('需要选择扣款账户与入账账户。');
        return;
      }
      if (transferFromAccount.id === transferToAccount.id) {
        toast.warn('扣款与入账账户不能是同一个。');
        return;
      }
      if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
        toast.warn('转账金额需要大于 0。');
        return;
      }
      const feeAbs =
        transferFeeAmount.trim() === ''
          ? 0
          : Number.isFinite(transferFeeNumber) && transferFeeNumber > 0
            ? transferFeeNumber
            : 0;
      if (transferFeeAmount.trim() !== '' && (!Number.isFinite(transferFeeNumber) || transferFeeNumber < 0)) {
        toast.warn('手续费需为大于等于 0 的数字，留空表示无手续费。');
        return;
      }
      if (feeAbs >= amountNumber) {
        toast.warn('手续费必须小于转账金额（从转账金额中扣除）。');
        return;
      }
      const ts = Date.now();
      const rnd = Math.random().toString(16).slice(2);
      const groupId = `tg_${ts}_${rnd}`;
      const happenedAt = formatFinanceHappenedAt(selectedHappenedAt);
      const noteTrim = sheetNote.trim() || null;
      const absAmount = amountNumber;
      const netAmount = absAmount - feeAbs;
      const extraOut = buildFinanceTransferTxnExtra({
        groupId,
        leg: 'out',
        counterpartyAccountId: transferToAccount.id,
        counterpartyAccountName: transferToAccount.name,
      });
      const extraIn = buildFinanceTransferTxnExtra({
        groupId,
        leg: 'in',
        counterpartyAccountId: transferFromAccount.id,
        counterpartyAccountName: transferFromAccount.name,
      });
      const errFrom = await validateFinanceTransactionBeforeSave({
        accountId: transferFromAccount.id,
        transactionType: 'transfer',
        amount: netAmount,
        extraData: extraOut,
        accountName: transferFromAccount.name,
        uiLedgerBalance: transferFromAccount.balance,
      });
      const errTo = await validateFinanceTransactionBeforeSave({
        accountId: transferToAccount.id,
        transactionType: 'transfer',
        amount: netAmount,
        extraData: extraIn,
        accountName: transferToAccount.name,
        uiLedgerBalance: transferToAccount.balance,
      });
      let errFee: string | null = null;
      if (feeAbs > 0) {
        errFee = await validateFinanceTransactionBeforeSave({
          accountId: transferFromAccount.id,
          transactionType: 'expense',
          amount: feeAbs,
          accountName: transferFromAccount.name,
          uiLedgerBalance: transferFromAccount.balance - netAmount,
        });
      }
      if (errFrom || errTo || errFee) {
        toast.warn(errFrom ?? errTo ?? errFee ?? '转出或转入后账户余额不符合类型约束。');
        return;
      }
      try {
        setIsSavingTransaction(true);
        await createFinanceTransferTransactions({
          idOut: `ft_${ts}_out_${rnd}`,
          idIn: `ft_${ts}_in_${rnd}`,
          ...(feeAbs > 0 ? { idFee: `ft_${ts}_fee_${rnd}`, feeAmount: feeAbs } : {}),
          groupId,
          fromAccountId: transferFromAccount.id,
          toAccountId: transferToAccount.id,
          fromAccountName: transferFromAccount.name,
          toAccountName: transferToAccount.name,
          amount: absAmount,
          happenedAt,
          note: noteTrim,
        });
        finishSaved();
      } catch (error) {
        toast.error(toUserMessage(error, '转账记录保存失败，请稍后重试。'));
      } finally {
        setIsSavingTransaction(false);
      }
      return;
    }

    if (!selectedAccount) {
      toast.warn('需要选择一个可用账户后才能记账。');
      return;
    }

    if (activeSheetTab === 'sentence') {
      const line = sheetSentence.trim();
      if (!line) {
        toast.warn('用一句话描述这笔账，需包含金额。');
        return;
      }
      const happenedAtIso = formatFinanceHappenedAt(selectedHappenedAt);
      const includeInBudget = sheetIncludeInBudgetRef.current;
      const manualAccount = selectedAccount;

      setIsParsingSentence(true);
      try {
        const resolved = await resolveFinanceSentenceLine(line);
        if (!resolved.ok) {
          toast.warn(resolved.error);
          return;
        }
        const parsed = resolved.parsed;
        const lastUsedAccountId = sanitizeFinanceLastUsedAccountId(
          getCachedFinanceLastUsedAccountId(),
          financeAccountsRef.current,
        );
        const account = manualAccount;
        const aiSuggestedAccount =
          resolved.source === 'ai'
            ? pickAccountForAutoLedger(financeAccountsRef.current, parsed, lastUsedAccountId)
            : null;
        if (!account) {
          toast.warn('需要选择一个可用账户后才能记账。');
          return;
        }
        const cat = pickSheetCategoryForParsed(parsed.transaction_type, parsed.category_label, expenseCategories, incomeCategories);
        const transactionType = parsed.transaction_type;
        const amountAbs = parsed.amount;
        const signedAmount = financeSignedAmountForSave(account.sign_rule, account.account_type, amountAbs);
        const boundsErr = await validateFinanceTransactionBeforeSave({
          accountId: account.id,
          transactionType,
          amount: signedAmount,
          extraData: null,
          accountName: account.name,
          uiLedgerBalance: account.balance,
        });
        if (boundsErr) {
          toast.warn(boundsErr);
          return;
        }
        await createFinanceTransaction(
          {
            id: makeTimestampEntityId('ft_', 8),
            name: parsed.name,
            happened_at: happenedAtIso,
            account_id: account.id,
            transaction_type: transactionType,
            amount: signedAmount,
            note: line,
            extra_data: JSON.stringify({
              manual: true,
              sentence: true,
              parse_source: resolved.source,
              category_key: cat.key,
              category_label: cat.label,
              ...(aiSuggestedAccount && aiSuggestedAccount.id !== account.id
                ? { ai_suggested_account_id: aiSuggestedAccount.id, ai_suggested_account_name: aiSuggestedAccount.name }
                : {}),
              ...budgetExtraPatchForTransaction(transactionType, includeInBudget),
            }),
          },
          { skipBalanceRecheck: true },
        );
        finishSaved();
      } catch (error) {
        toast.error(toUserMessage(error, '一句话记账处理失败，请稍后重试。'));
      } finally {
        setIsParsingSentence(false);
      }
      return;
    }

    if (!Number.isFinite(amountNumber) || amountNumber <= 0) {
      toast.warn('记账金额需要大于 0。');
      return;
    }
    const transactionType = activeSheetTab;
    const signedAmount = financeSignedAmountForSave(
      selectedAccount.sign_rule,
      selectedAccount.account_type,
      amountNumber,
    );
    const manualBoundsErr = await validateFinanceTransactionBeforeSave({
      accountId: selectedAccount.id,
      transactionType,
      amount: signedAmount,
      extraData: null,
      accountName: selectedAccount.name,
      uiLedgerBalance: selectedAccount.balance,
    });
    if (manualBoundsErr) {
      toast.warn(manualBoundsErr);
      return;
    }
    const title = sheetNote.trim() || selectedCategory?.label || (transactionType === 'income' ? '收入' : '支出');
    try {
      setIsSavingTransaction(true);
      await createFinanceTransaction(
        {
          id: makeTimestampEntityId('ft_', 8),
          name: title,
          happened_at: formatFinanceHappenedAt(selectedHappenedAt),
          account_id: selectedAccount.id,
          transaction_type: transactionType,
          amount: signedAmount,
          note: sheetNote.trim() || null,
          extra_data: JSON.stringify({
            manual: true,
            category_key: selectedCategory?.key ?? null,
            category_label: selectedCategory?.label ?? null,
            attachments: sheetImageUris.length ? sheetImageUris.map((uri) => ({ type: 'image', uri })) : null,
            ...budgetExtraPatchForTransaction(transactionType, sheetIncludeInBudgetRef.current),
          }),
        },
        { skipBalanceRecheck: true },
      );
      finishSaved();
    } catch (error) {
      toast.error(toUserMessage(error, '手动记账保存失败，请稍后重试。'));
    } finally {
      setIsSavingTransaction(false);
    }
  }, [
    activeSheetTab,
    amountNumber,
    expenseCategories,
    finishSaved,
    incomeCategories,
    isParsingSentence,
    isSavingTransaction,
    loadFinanceAccounts,
    onClose,
    onSaved,
    pickAccountForAutoLedger,
    resolveFinanceSentenceLine,
    selectedAccount,
    selectedCategory,
    selectedHappenedAt,
    sheetImageUris,
    sheetNote,
    sheetSentence,
    transferFeeAmount,
    transferFeeNumber,
    transferFromAccount,
    transferToAccount,
  ]);

  const styles = financeTransactionSheetStyles;

  return {
    styles,
    insets,
    isDark,
    bg,
    surface,
    text,
    subtle,
    outlineVariant,
    primary,
    secondary,
    tertiary,
    router,
    closeSheet,
    sheetKeyboardInset,
    sheetModalMaxHeight,
    sheetModalBodyMaxHeight,
    activeSheetTab,
    setActiveSheetTab,
    resetSheetForm,
    switchSheetTab,
    transferFromAccount,
    transferToAccount,
    transferFromAccountId,
    transferToAccountId,
    transferPairMeta,
    setTransferFromAccountId,
    setTransferToAccountId,
    transferAmountTarget,
    setTransferAmountTarget,
    transferFeeDisplay,
    setIsDatePickerVisible,
    setIsTimePickerVisible,
    setIsAccountPickerVisible,
    setAccountPickerTarget,
    accountIcon,
    amountDisplay,
    sheetDateLabel,
    sheetTimeLabel,
    sheetNote,
    setSheetNote,
    isDatePickerVisible,
    isTimePickerVisible,
    selectedHappenedAt,
    handleChangeSheetDate,
    handleChangeSheetTime,
    handleAmountKeyPress,
    handleSaveTransaction,
    canSaveTransaction,
    activeCategories,
    expenseCategories,
    incomeCategories,
    selectedCategoryKey,
    setSelectedCategoryKey,
    setSelectedAccountId,
    pickAccountForAutoLedger,
    sheetSentence,
    setSheetSentence,
    sentenceLedgerPreview,
    setSentenceLedgerPreview,
    isSentencePreviewBusy,
    handleSentenceLedgerPreview,
    canSaveSentence,
    isParsingSentence,
    sheetIncludeInBudget,
    applySheetIncludeInBudget,
    sheetIncludeInBudgetRef,
    selectedAccount,
    sheetImageUris,
    setSheetImageUris,
    formatCurrencyWithDecimals,
    handleDatePickerChange,
    handleTimePickerChange,
    isAccountPickerVisible,
    accountPickerTarget,
    financeAccounts,
    handleSelectAccount,
    formatCurrencyBalanceForAccount,
    keypadRows,
    setSelectedHappenedAt,
    setSheetAmount,
    isSavingTransaction,
    loadFinanceAccounts,
    openAddCategoryModal,
    closeAddCategoryModal,
    saveNewCategory,
    confirmDeleteCustomCategory,
    addModalVisible,
    newCategoryName,
    setNewCategoryName,
    newCategoryIcon,
    setNewCategoryIcon,
    isSavingCategory,
  };
}

export type FinanceTransactionSheetController = ReturnType<typeof useFinanceTransactionSheetController>;
