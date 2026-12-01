/**
 * 记一笔主路径（2.B.2）：金额键盘、分类/账户选择、日期时间、保存流水/转账。
 * 主 Hook 只接线本 Hook；相册/句式预览经 use-finance-album-scan（2.B.3）。
 */
import type { FinanceFoldSheetTab } from '@/components/finance/finance-fold-record-sheet';
import { pickAccountForAutoLedger } from '@/hooks/finance/use-finance-auto-ledger';
import {
  applyAmountKeyToValue,
  saveFinanceManualTxn,
  saveFinanceSentenceTxn,
  saveFinanceTransferTxn,
} from '@/hooks/finance/finance-txn-save';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { formatFinanceHappenedAt, parseStoredDatetime } from '@/lib/api-mysql-datetime';
import { resolveFinanceAccountForAutoLedger } from '@/lib/finance/finance-account-match';
import {
  getCachedFinanceLastUsedAccountId,
  sanitizeFinanceLastUsedAccountId,
} from '@/lib/finance/finance-last-used-account';
import {
  consumeFinanceSheetLaunchIntent,
  notifyFinanceSheetSaved,
  peekFinanceSheetLaunchIntent,
  type FinanceSheetLaunchIntent,
} from '@/lib/finance-transaction-sheet/controller';
import {
  describeFinanceTransferPair,
  resolveTransferLaunchAccounts,
} from '@/lib/finance-transaction-sheet/helpers';
import { useFinanceSheetCategories } from '@/lib/finance-transaction-sheet/use-sheet-categories';
import type { FinanceAccountBalanceRow } from '@/lib/repositories/finance/finance.types';
import { addDaysToLogicalYmd, getLogicalLocalYmd, type TasksDayBoundary } from '@/lib/tasks/tasks-logical-day';
import { parseFinanceTransferFromText } from '@/lib/zhipu-image-parse';
import { useFocusEffect } from 'expo-router/react-navigation';
import React from 'react';
import { Dimensions, Keyboard, Platform, type KeyboardEvent } from 'react-native';
import {
  pickSheetCategoryForParsed,
  type AccountPickerTarget,
  type SentenceResolveResult,
} from '@/hooks/finance/finance-screen-helpers';

export type UseFinanceComposerDeps = {
  financeAccounts: FinanceAccountBalanceRow[];
  financeAccountsRef: React.MutableRefObject<FinanceAccountBalanceRow[]>;
  calendarTodayYmd: string;
  financeDayBoundary: TasksDayBoundary;
  primary: string;
  secondary: string;
  tertiary: string;
  subtle: string;
  insetsTop: number;
  markPageDirty: () => void;
  invalidateFinanceReload: () => void;
  /** 相册态重置（2.B.3 album-scan Hook） */
  resetAlbumScanState: () => void;
  /** 句式预览清理（2.B.3 album-scan Hook） */
  clearSentencePreview: () => void;
  /** 句式解析（2.B.3 album-scan 单一实现） */
  resolveFinanceSentenceLine: (line: string) => Promise<SentenceResolveResult>;
  /** 相册确认中 / 句式预览忙（经 ref 桥接，避免与 album Hook 循环依赖） */
  getAlbumConfirming: () => boolean;
  getIsSentencePreviewBusy: () => boolean;
  reloadFinanceAccounts: () => Promise<unknown>;
};

export function useFinanceComposer(deps: UseFinanceComposerDeps) {
  const {
    financeAccounts,
    financeAccountsRef,
    calendarTodayYmd,
    financeDayBoundary,
    primary,
    secondary,
    tertiary,
    subtle,
    insetsTop,
    markPageDirty,
    invalidateFinanceReload,
    resetAlbumScanState,
    clearSentencePreview,
    resolveFinanceSentenceLine,
    getAlbumConfirming,
    getIsSentencePreviewBusy,
    reloadFinanceAccounts,
  } = deps;

  const [isSheetVisible, setIsSheetVisible] = React.useState(false);
  const [activeFinanceFoldSheetTab, setActiveFinanceFoldSheetTab] =
    React.useState<FinanceFoldSheetTab>('sentence');
  const [sheetAmount, setSheetAmount] = React.useState('');
  const [sheetSentence, setSheetSentence] = React.useState('');
  const [isParsingSentence, setIsParsingSentence] = React.useState(false);
  const [sheetNote, setSheetNote] = React.useState('');
  const [selectedCategoryKey, setSelectedCategoryKey] = React.useState('food');
  const [selectedAccountId, setSelectedAccountId] = React.useState<string | null>(null);
  const [selectedHappenedAt, setSelectedHappenedAt] = React.useState(() => new Date());
  const prevCalendarTodayYmdRef = React.useRef(calendarTodayYmd);
  React.useEffect(() => {
    const prev = prevCalendarTodayYmdRef.current;
    if (prev === calendarTodayYmd) return;
    prevCalendarTodayYmdRef.current = calendarTodayYmd;
    // 日界切换后：若记账时间仍落在「昨逻辑日及以后」，则跟到当前时刻
    setSelectedHappenedAt((value) => {
      const valueYmd = getLogicalLocalYmd(value, financeDayBoundary);
      const staleFromYmd = addDaysToLogicalYmd(prev, -1);
      if (valueYmd >= staleFromYmd) return new Date();
      return value;
    });
  }, [calendarTodayYmd, financeDayBoundary]);

  const [isDatePickerVisible, setIsDatePickerVisible] = React.useState(false);
  const [isTimePickerVisible, setIsTimePickerVisible] = React.useState(false);
  const [isAccountPickerVisible, setIsAccountPickerVisible] = React.useState(false);
  const [accountPickerTarget, setAccountPickerTarget] =
    React.useState<AccountPickerTarget>('sheet');
  const [transferFromAccountId, setTransferFromAccountId] = React.useState<string | null>(null);
  const [transferToAccountId, setTransferToAccountId] = React.useState<string | null>(null);
  const [transferAmountTarget, setTransferAmountTarget] = React.useState<'amount' | 'fee'>('amount');
  const [transferFeeAmount, setTransferFeeAmount] = React.useState('');
  const [isSavingTransaction, setIsSavingTransaction] = React.useState(false);

  const activeFinanceFoldSheetTabRef = React.useRef<FinanceFoldSheetTab>('sentence');
  React.useLayoutEffect(() => {
    activeFinanceFoldSheetTabRef.current = activeFinanceFoldSheetTab;
  }, [activeFinanceFoldSheetTab]);

  const [sheetImageUris, setSheetImageUris] = React.useState<string[]>([]);
  const [sheetIncludeInBudget, setSheetIncludeInBudget] = React.useState(true);
  const sheetIncludeInBudgetRef = React.useRef(true);
  const applySheetIncludeInBudget = React.useCallback(
    (value: boolean | ((prev: boolean) => boolean)) => {
      setSheetIncludeInBudget((prev) => {
        const next = typeof value === 'function' ? value(prev) : value;
        sheetIncludeInBudgetRef.current = next;
        return next;
      });
    },
    [],
  );

  const [transferOneLiner, setTransferOneLiner] = React.useState('');
  const [transferParseLoading, setTransferParseLoading] = React.useState(false);
  /** 手动记账弹窗内键盘高度，用于整体上移弹层并收缩可滚动区域，避免一句话输入框被 IME 遮挡 */
  const [sheetKeyboardInset, setSheetKeyboardInset] = React.useState(0);

  const manualSheetMaxHeight = React.useMemo(
    () => Dimensions.get('window').height - insetsTop - 10,
    [insetsTop],
  );
  /** 折叠记一笔顶栏 + Segment 估算高度，余量给下方可滚动内容 */
  const MANUAL_SHEET_CHROME_HEIGHT = 168;
  const sheetModalMaxHeight = React.useMemo(
    () => Math.max(200, manualSheetMaxHeight - sheetKeyboardInset),
    [manualSheetMaxHeight, sheetKeyboardInset],
  );
  const sheetModalBodyMaxHeight = React.useMemo(
    () => Math.max(200, sheetModalMaxHeight - MANUAL_SHEET_CHROME_HEIGHT),
    [sheetModalMaxHeight],
  );

  React.useEffect(() => {
    if (!isSheetVisible) {
      setSheetKeyboardInset(0);
      return;
    }
    const winH = Dimensions.get('window').height;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = (e: KeyboardEvent) => {
      const { height, screenY } = e.endCoordinates;
      const h = Math.max(0, Math.round(height));
      /** 用「屏幕底 − 键盘顶」与 height 取较小值，避免与系统上报高度叠算导致白底离键盘还差一截 */
      if (Platform.OS === 'ios' && screenY > 0 && screenY < winH) {
        const fromScreenY = Math.max(0, Math.round(winH - screenY));
        setSheetKeyboardInset(Math.min(h, fromScreenY));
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
  }, [isSheetVisible]);

  /** 记一笔默认账户：优先上次使用，否则列表首项 */
  const getDefaultSheetAccountIdForTab = React.useCallback(
    (_tab: FinanceFoldSheetTab, accounts: FinanceAccountBalanceRow[]): string | null => {
      if (!accounts.length) return null;
      const lastUsedId = sanitizeFinanceLastUsedAccountId(
        getCachedFinanceLastUsedAccountId(),
        accounts,
      );
      if (lastUsedId) return lastUsedId;
      return accounts[0]?.id ?? null;
    },
    [],
  );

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
  } = useFinanceSheetCategories({ primary, secondary, tertiary, subtle });

  const keypadRows = React.useMemo(
    () => [
      ['1', '2', '3', 'backspace'],
      ['4', '5', '6', '+'],
      ['7', '8', '9', '-'],
      ['0', '.', 'done'],
    ],
    [],
  );

  const activeCategories =
    activeFinanceFoldSheetTab === 'income'
      ? incomeCategories
      : activeFinanceFoldSheetTab === 'expense'
        ? expenseCategories
        : expenseCategories;
  const selectedCategory = React.useMemo(() => {
    return activeCategories.find((item) => item.key === selectedCategoryKey) ?? activeCategories[0];
  }, [activeCategories, selectedCategoryKey]);
  const selectedAccount = React.useMemo(() => {
    return (
      financeAccounts.find((account) => account.id === selectedAccountId) ??
      financeAccounts[0] ??
      null
    );
  }, [financeAccounts, selectedAccountId]);
  const transferFromAccount = React.useMemo(
    () =>
      transferFromAccountId
        ? (financeAccounts.find((a) => a.id === transferFromAccountId) ?? null)
        : null,
    [financeAccounts, transferFromAccountId],
  );
  const transferToAccount = React.useMemo(
    () =>
      transferToAccountId
        ? (financeAccounts.find((a) => a.id === transferToAccountId) ?? null)
        : null,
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
  const hasAccounts = financeAccounts.length > 0;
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
    (activeFinanceFoldSheetTab === 'transfer' ? transferSaveReady : Boolean(selectedAccount));
  const canSaveSentence =
    Boolean(selectedAccount) &&
    sheetSentence.trim().length > 0 &&
    !isSavingTransaction &&
    !isParsingSentence &&
    !getIsSentencePreviewBusy();
  const amountDisplay = sheetAmount
    ? Number(sheetAmount).toLocaleString('zh-CN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : '0.00';
  const transferFeeDisplay = transferFeeAmount
    ? Number(transferFeeAmount).toLocaleString('zh-CN', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })
    : '0.00';

  React.useEffect(() => {
    if (!selectedAccountId && financeAccounts.length > 0) {
      setSelectedAccountId(
        getDefaultSheetAccountIdForTab(activeFinanceFoldSheetTab, financeAccounts),
      );
    }
  }, [
    activeFinanceFoldSheetTab,
    financeAccounts,
    getDefaultSheetAccountIdForTab,
    selectedAccountId,
  ]);

  React.useEffect(() => {
    if (!isSheetVisible || activeFinanceFoldSheetTab !== 'transfer') return;
    const list = financeAccounts;
    if (!list.length) return;
    setTransferFromAccountId((prevFrom) => {
      const fromId = prevFrom && list.some((a) => a.id === prevFrom) ? prevFrom : list[0].id;
      setTransferToAccountId((prevTo) => {
        if (prevTo && list.some((a) => a.id === prevTo) && prevTo !== fromId) return prevTo;
        return list.find((a) => a.id !== fromId)?.id ?? fromId;
      });
      return fromId;
    });
  }, [isSheetVisible, activeFinanceFoldSheetTab, financeAccounts]);

  React.useEffect(() => {
    if (activeFinanceFoldSheetTab === 'sentence') return;
    if (
      activeFinanceFoldSheetTab === 'expense' &&
      !expenseCategories.some((item) => item.key === selectedCategoryKey)
    ) {
      setSelectedCategoryKey(expenseCategories[0]?.key ?? 'food');
    }
    if (
      activeFinanceFoldSheetTab === 'income' &&
      !incomeCategories.some((item) => item.key === selectedCategoryKey)
    ) {
      setSelectedCategoryKey(incomeCategories[0]?.key ?? 'salary');
    }
  }, [activeFinanceFoldSheetTab, expenseCategories, incomeCategories, selectedCategoryKey]);

  const resetSheetForm = React.useCallback(
    (nextTab: FinanceFoldSheetTab = 'sentence', opts?: { preserveBudget?: boolean }) => {
      setActiveFinanceFoldSheetTab(nextTab);
      setSheetAmount('');
      setTransferFeeAmount('');
      setTransferAmountTarget('amount');
      setSheetSentence('');
      setSheetNote('');
      setTransferOneLiner('');
      setTransferParseLoading(false);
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
      clearSentencePreview();
      resetAlbumScanState();
      const list = financeAccountsRef.current;
      if (list.length > 0) {
        setSelectedAccountId(getDefaultSheetAccountIdForTab(nextTab, list));
      }
    },
    [
      applySheetIncludeInBudget,
      clearSentencePreview,
      financeAccountsRef,
      getDefaultSheetAccountIdForTab,
      resetAlbumScanState,
    ],
  );

  const switchFinanceFoldSheetTab = React.useCallback(
    (nextTab: FinanceFoldSheetTab) => {
      if (activeFinanceFoldSheetTab === nextTab) return;
      resetSheetForm(nextTab, { preserveBudget: true });
    },
    [activeFinanceFoldSheetTab, resetSheetForm],
  );

  const applyManualOrTransferSheetIntent = React.useCallback(
    (intent: FinanceSheetLaunchIntent) => {
      const list = financeAccountsRef.current;
      if (
        intent.kind === 'auto_ledger_clipboard_pending' ||
        intent.kind === 'auto_ledger_clipboard_image'
      ) {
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
            : (getDefaultSheetAccountIdForTab(intent.tab, list) ?? list[0].id);
        setSelectedAccountId(accId);
        setIsSheetVisible(true);
        return;
      }
      if (intent.kind !== 'transfer') return;
      const resolved = resolveTransferLaunchAccounts(list, {
        fromAccountId: intent.fromAccountId,
        toAccountId: intent.toAccountId,
      });
      if (!resolved) {
        toast.warn('至少需要两个账户才能进行转账或还款。');
        return;
      }
      resetSheetForm('transfer');
      setTransferFromAccountId(resolved.fromId);
      setTransferToAccountId(resolved.toId);
      setIsSheetVisible(true);
    },
    [financeAccountsRef, getDefaultSheetAccountIdForTab, resetSheetForm],
  );

  useFocusEffect(
    React.useCallback(() => {
      if (isSheetVisible) return;
      setSelectedHappenedAt((prev) => {
        const ymd = getLogicalLocalYmd(prev, financeDayBoundary);
        if (ymd < calendarTodayYmd) return new Date();
        return prev;
      });
    }, [isSheetVisible, calendarTodayYmd, financeDayBoundary]),
  );

  useFocusEffect(
    React.useCallback(() => {
      let cancelled = false;
      void (async () => {
        try {
          const pendingIntent = peekFinanceSheetLaunchIntent();
          const isAutoLedgerIntent =
            pendingIntent?.kind === 'auto_ledger_clipboard_pending' ||
            pendingIntent?.kind === 'auto_ledger_clipboard_image';
          const intent = isAutoLedgerIntent ? null : consumeFinanceSheetLaunchIntent();
          if (!intent) return;

          await reloadFinanceAccounts();
          if (cancelled) return;

          const list = financeAccountsRef.current;
          if (list.length > 0) {
            applyManualOrTransferSheetIntent(intent);
          }
        } catch (e) {
          console.warn('Finance tab sheet intent failed:', e);
        }
      })();

      return () => {
        cancelled = true;
      };
    }, [applyManualOrTransferSheetIntent, financeAccountsRef, reloadFinanceAccounts]),
  );

  const closeSheet = React.useCallback(() => {
    if (
      isSavingTransaction ||
      isParsingSentence ||
      getIsSentencePreviewBusy() ||
      getAlbumConfirming()
    ) {
      return;
    }
    setIsDatePickerVisible(false);
    setIsTimePickerVisible(false);
    setIsAccountPickerVisible(false);
    setAccountPickerTarget('sheet');
    resetAlbumScanState();
    setIsSheetVisible(false);
  }, [
    getAlbumConfirming,
    getIsSentencePreviewBusy,
    isParsingSentence,
    isSavingTransaction,
    resetAlbumScanState,
  ]);

  const handleSelectAccount = React.useCallback(
    (accountId: string) => {
      if (accountPickerTarget === 'transferFrom') {
        if (accountId === transferToAccountId) {
          toast.warn(
            financeAccounts.length < 2
              ? '请先添加至少两个资产账户后再进行转账。'
              : '转出账户与入账账户不能相同，请选择其他账户。',
          );
          return;
        }
        setTransferFromAccountId(accountId);
      } else if (accountPickerTarget === 'transferTo') {
        if (accountId === transferFromAccountId) {
          toast.warn(
            financeAccounts.length < 2
              ? '请先添加至少两个资产账户后再进行转账。'
              : '转出账户与入账账户不能相同，请选择其他账户。',
          );
          return;
        }
        setTransferToAccountId(accountId);
      } else {
        setSelectedAccountId(accountId);
      }
      setIsAccountPickerVisible(false);
      setAccountPickerTarget('sheet');
    },
    [accountPickerTarget, financeAccounts.length, transferFromAccountId, transferToAccountId],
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

  const handleAmountKeyPress = React.useCallback(
    (key: string) => {
      if (activeFinanceFoldSheetTab === 'transfer' && transferAmountTarget === 'fee') {
        setTransferFeeAmount((prev) => applyAmountKeyToValue(prev, key));
        return;
      }
      setSheetAmount((prev) => applyAmountKeyToValue(prev, key));
    },
    [activeFinanceFoldSheetTab, transferAmountTarget],
  );

  const finishSaved = React.useCallback(() => {
    setIsSheetVisible(false);
    resetSheetForm('sentence');
    notifyFinanceSheetSaved();
  }, [resetSheetForm]);

  const handleSaveTransaction = React.useCallback(async () => {
    if (isSavingTransaction || isParsingSentence) return;
    markPageDirty();
    // 先作废 in-flight home，再落库，避免保存过程中慢响应清空明细
    invalidateFinanceReload();

    if (activeFinanceFoldSheetTab === 'transfer') {
      if (!transferFromAccount || !transferToAccount) {
        toast.warn('需要选择扣款账户与入账账户。');
        return;
      }
      try {
        setIsSavingTransaction(true);
        const result = await saveFinanceTransferTxn({
          fromAccount: transferFromAccount,
          toAccount: transferToAccount,
          amount: amountNumber,
          feeAmountRaw: transferFeeAmount,
          feeAmountNumber: transferFeeNumber,
          happenedAtIso: formatFinanceHappenedAt(selectedHappenedAt),
          note: sheetNote.trim() || null,
        });
        if (!result.ok) {
          toast.warn(result.message);
          return;
        }
        finishSaved();
        toast.success('已记账');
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

    if (activeFinanceFoldSheetTab === 'sentence') {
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
        const cat = pickSheetCategoryForParsed(
          parsed.transaction_type,
          parsed.category_label,
          expenseCategories,
          incomeCategories,
        );
        const result = await saveFinanceSentenceTxn({
          account,
          transactionType: parsed.transaction_type,
          amount: parsed.amount,
          name: parsed.name,
          happenedAtIso,
          noteLine: line,
          category: cat,
          parseSource: resolved.source,
          includeInBudget,
          aiSuggestedAccount,
        });
        if (!result.ok) {
          toast.warn(result.message);
          return;
        }
        finishSaved();
        toast.success('已记账');
      } catch (error) {
        toast.error(toUserMessage(error, '一句话记账处理失败，请稍后重试。'));
      } finally {
        setIsParsingSentence(false);
      }
      return;
    }

    if (activeFinanceFoldSheetTab !== 'expense' && activeFinanceFoldSheetTab !== 'income') {
      return;
    }

    try {
      setIsSavingTransaction(true);
      const result = await saveFinanceManualTxn({
        account: selectedAccount,
        transactionType: activeFinanceFoldSheetTab,
        amount: amountNumber,
        happenedAtIso: formatFinanceHappenedAt(selectedHappenedAt),
        note: sheetNote.trim() || null,
        category: selectedCategory,
        imageUris: sheetImageUris,
        includeInBudget: sheetIncludeInBudgetRef.current,
      });
      if (!result.ok) {
        toast.warn(result.message);
        return;
      }
      finishSaved();
      toast.success('已同步');
    } catch (error) {
      toast.error(toUserMessage(error, '手动记账保存失败，请稍后重试。'));
    } finally {
      setIsSavingTransaction(false);
    }
  }, [
    activeFinanceFoldSheetTab,
    amountNumber,
    expenseCategories,
    financeAccountsRef,
    finishSaved,
    incomeCategories,
    invalidateFinanceReload,
    isParsingSentence,
    isSavingTransaction,
    markPageDirty,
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

  const handleOpenComposer = React.useCallback((): boolean => {
    if (!hasAccounts) {
      toast.warn('当前还没有可用账户，请先前往资产页添加账户后再记账。');
      return false;
    }
    // 首次打开时重置表单；已打开则保留，仅补默认账户
    if (!isSheetVisible) {
      resetSheetForm('sentence');
    } else {
      setSelectedAccountId(
        (prev) =>
          prev ??
          getDefaultSheetAccountIdForTab(activeFinanceFoldSheetTabRef.current, financeAccounts),
      );
    }
    setIsSheetVisible(true);
    return true;
  }, [
    financeAccounts,
    getDefaultSheetAccountIdForTab,
    hasAccounts,
    resetSheetForm,
    isSheetVisible,
  ]);

  const handleTransferParseOneLiner = React.useCallback(async () => {
    if (transferParseLoading) return;
    const text = transferOneLiner.trim();
    if (!text) {
      toast.warn('请用一句话描述转账，例如：从支付宝转 500 到招商。');
      return;
    }
    const accounts = financeAccountsRef.current;
    if (accounts.length < 2) {
      toast.warn('至少需要两个账户才能进行转账或还款。');
      return;
    }
    setTransferParseLoading(true);
    try {
      const result = await parseFinanceTransferFromText({
        text,
        accounts: accounts.map((a) => ({ name: a.name, account_no: a.account_no })),
      });
      if (!result.ok) {
        toast.warn(result.error || '未能解析转账');
        return;
      }
      const from = resolveFinanceAccountForAutoLedger(accounts, {
        accountName: result.data.from_account_hint,
        paymentAccountLabel: result.data.from_account_hint,
      });
      const to = resolveFinanceAccountForAutoLedger(accounts, {
        accountName: result.data.to_account_hint,
        paymentAccountLabel: result.data.to_account_hint,
      });
      if (from) setTransferFromAccountId(from.id);
      if (to && (!from || to.id !== from.id)) setTransferToAccountId(to.id);
      setSheetAmount(String(result.data.amount));
      if (result.data.fee_amount != null && result.data.fee_amount > 0) {
        setTransferFeeAmount(String(result.data.fee_amount));
      }
      if (result.data.name) setSheetNote(result.data.name);
      toast.success('已同步');
    } catch (e) {
      toast.error(toUserMessage(e, '转账一句话解析失败，请稍后重试。'));
    } finally {
      setTransferParseLoading(false);
    }
  }, [financeAccountsRef, transferOneLiner, transferParseLoading]);

  const foldTransferLabel =
    transferPairMeta.mode === 'repay'
      ? '还款'
      : transferPairMeta.mode === 'draw'
        ? '取款'
        : '转账';

  return {
    accountPickerTarget,
    activeCategories,
    activeFinanceFoldSheetTab,
    activeFinanceFoldSheetTabRef,
    addModalVisible,
    amountDisplay,
    applySheetIncludeInBudget,
    canSaveSentence,
    canSaveTransaction,
    closeAddCategoryModal,
    closeSheet,
    confirmDeleteCustomCategory,
    expenseCategories,
    foldTransferLabel,
    handleAmountKeyPress,
    handleDatePickerChange,
    handleOpenComposer,
    handleSaveTransaction,
    handleSelectAccount,
    handleTimePickerChange,
    handleTransferParseOneLiner,
    hasAccounts,
    incomeCategories,
    isAccountPickerVisible,
    isDatePickerVisible,
    isParsingSentence,
    isSavingCategory,
    isSavingTransaction,
    isSheetVisible,
    isTimePickerVisible,
    keypadRows,
    newCategoryIcon,
    newCategoryName,
    openAddCategoryModal,
    resetSheetForm,
    saveNewCategory,
    selectedAccount,
    selectedAccountId,
    selectedCategory,
    selectedCategoryKey,
    selectedHappenedAt,
    setAccountPickerTarget,
    setActiveFinanceFoldSheetTab,
    setIsAccountPickerVisible,
    setIsDatePickerVisible,
    setIsSheetVisible,
    setIsTimePickerVisible,
    setNewCategoryIcon,
    setNewCategoryName,
    setSelectedAccountId,
    setSelectedCategoryKey,
    setSelectedHappenedAt,
    setSheetAmount,
    setSheetImageUris,
    setSheetNote,
    setSheetSentence,
    setTransferAmountTarget,
    setTransferFromAccountId,
    setTransferOneLiner,
    setTransferToAccountId,
    sheetDateLabel,
    sheetImageUris,
    sheetIncludeInBudget,
    sheetIncludeInBudgetRef,
    sheetKeyboardInset,
    sheetModalBodyMaxHeight,
    sheetModalMaxHeight,
    sheetNote,
    sheetSentence,
    sheetTimeLabel,
    switchFinanceFoldSheetTab,
    transferAmountTarget,
    transferFeeDisplay,
    transferFromAccount,
    transferFromAccountId,
    transferOneLiner,
    transferPairMeta,
    transferParseLoading,
    transferToAccount,
    transferToAccountId,
  };
}

export type FinanceComposerModel = ReturnType<typeof useFinanceComposer>;
