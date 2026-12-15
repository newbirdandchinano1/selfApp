/**
 * 记一笔 Sheet Body：相册识图 / 落库与 fold 派生。FinanceTransactionSheetBody 壳只渲染。
 */
import type { FinanceAlbumScanResult, FinanceFoldParsePill } from '@/components/finance/finance-fold-record-sheet';
import {
  AUTO_LEDGER_NOT_BILL_MESSAGE,
  formatAlbumHappenedLabel,
  type AlbumScanPhase,
} from '@/hooks/finance/finance-transaction-sheet-ui-helpers';
import {
  getCachedFinanceLastUsedAccountId,
  sanitizeFinanceLastUsedAccountId,
} from '@/hooks/bridges/finance-last-used-account';
import {
  notifyFinanceSheetSaved,
  type FinanceTransactionSheetController,
} from '@/hooks/bridges/finance-transaction-sheet/controller';
import { pickSheetCategoryForParsed } from '@/hooks/bridges/finance-transaction-sheet/helpers';
import {
  createFinanceTransaction,
  financeSignedAmountForSave,
  validateFinanceTransactionBeforeSave,
} from '@/hooks/bridges/repositories/finance/finance';
import { budgetExtraPatchForTransaction } from '@/hooks/bridges/repositories/finance/finance-transaction-extra';
import { persistAiCommentAfterCreate } from '@/hooks/finance/finance-txn-save';
import { parseFinanceOneLinerFromImage } from '@/hooks/bridges/zhipu-image-parse';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';
import { parseStoredDatetime } from '@/lib/api-mysql-datetime';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { resolveHappenedAtForBillLedger } from '@/lib/finance/finance-bill-happened-at';
import * as ImagePicker from 'expo-image-picker';
import React from 'react';

export function useFinanceTransactionSheetBody({ c }: { c: FinanceTransactionSheetController }) {
  const { ff, isDark: foldDark, fonts: ffFonts } = useFinanceFoldTheme();
  const {
    styles,
    insets,
    isDark,
    surface,
    text,
    subtle,
    outlineVariant,
    primary,
    closeSheet,
    sheetKeyboardInset,
    sheetModalMaxHeight,
    sheetModalBodyMaxHeight,
    activeSheetTab,
    setActiveSheetTab,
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
    handleAmountKeyPress,
    handleSaveTransaction,
    canSaveTransaction,
    isSavingTransaction,
    activeCategories,
    expenseCategories,
    incomeCategories,
    selectedCategoryKey,
    setSelectedCategoryKey,
    setSelectedAccountId,
    pickAccountForAutoLedger,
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
    loadFinanceAccounts,
  } = c;

  const [albumScanPhase, setAlbumScanPhase] = React.useState<AlbumScanPhase>('off');
  const [albumImageUri, setAlbumImageUri] = React.useState<string | null>(null);
  const [albumScanError, setAlbumScanError] = React.useState<string | null>(null);
  const [albumScanResult, setAlbumScanResult] = React.useState<FinanceAlbumScanResult | null>(null);
  const [albumParsePayload, setAlbumParsePayload] = React.useState<null | {
    transaction_type: 'expense' | 'income';
    amount: number;
    name: string;
    category_key: string;
    category_label: string;
    account_id: string;
    account_name: string;
    happened_at: string;
    imageDataUri: string;
  }>(null);
  const [albumConfirming, setAlbumConfirming] = React.useState(false);
  const [isPickingImage, setIsPickingImage] = React.useState(false);
  const albumScanGenerationRef = React.useRef(0);

  const resetAlbumScanState = React.useCallback(() => {
    albumScanGenerationRef.current += 1;
    setAlbumScanPhase('off');
    setAlbumImageUri(null);
    setAlbumScanError(null);
    setAlbumScanResult(null);
    setAlbumParsePayload(null);
    setAlbumConfirming(false);
  }, []);

  const guardedCloseSheet = React.useCallback(() => {
    if (albumConfirming) return;
    resetAlbumScanState();
    closeSheet();
  }, [albumConfirming, closeSheet, resetAlbumScanState]);

  const openAlbumScanFlow = React.useCallback(async () => {
    if (isPickingImage || albumConfirming || albumScanPhase === 'scanning') return;
    if (!financeAccounts.length) {
      toast.warn('当前还没有可用账户，请先前往资产页添加账户后再记账。');
      return;
    }

    const gen = ++albumScanGenerationRef.current;
    const isStale = () => gen !== albumScanGenerationRef.current;

    setIsDatePickerVisible(false);
    setIsTimePickerVisible(false);
    setIsAccountPickerVisible(false);
    setIsPickingImage(true);

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (isStale()) return;
      if (!permission.granted) {
        toast.warn('需要相册权限才能选择图片。');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: false,
        quality: 0.85,
        base64: true,
      });

      if (isStale()) return;
      if (result.canceled) return;

      const asset = result.assets[0];
      const b64 = asset?.base64;
      if (!b64) {
        toast.error('未能获取图片数据，请换一张图片重试。');
        return;
      }

      const mime = asset.mimeType?.trim() || 'image/jpeg';
      const imageDataUri = `data:${mime};base64,${b64}`;
      setAlbumScanError(null);
      setAlbumScanResult(null);
      setAlbumParsePayload(null);
      setAlbumImageUri(imageDataUri);
      setAlbumScanPhase('scanning');

      const accountHints = financeAccounts.map((a) => ({ name: a.name, account_no: a.account_no }));
      const resolved = await parseFinanceOneLinerFromImage({
        imageDataUri,
        accounts: accountHints,
        maxAttempts: 2,
        retryDelayMs: 800,
      });

      if (isStale()) return;

      if (!resolved.ok) {
        setAlbumScanPhase('error');
        setAlbumScanError(
          resolved.notBill ? AUTO_LEDGER_NOT_BILL_MESSAGE : resolved.error || '未能识别出有效账单。',
        );
        return;
      }

      const lastUsedAccountId = sanitizeFinanceLastUsedAccountId(
        getCachedFinanceLastUsedAccountId(),
        financeAccounts,
      );
      const account = pickAccountForAutoLedger(
        financeAccounts,
        {
          transaction_type: resolved.transaction_type,
          account_name: resolved.account_name,
          payment_account_label: resolved.payment_account_label,
        },
        lastUsedAccountId,
      );
      if (!account) {
        setAlbumScanPhase('error');
        setAlbumScanError('请先添加至少一个账户。');
        return;
      }

      const cat = pickSheetCategoryForParsed(
        resolved.transaction_type,
        resolved.category_label,
        expenseCategories,
        incomeCategories,
      );
      const { iso: happenedAtIso } = resolveHappenedAtForBillLedger(resolved.happened_at);
      const happenedAtDate = parseStoredDatetime(happenedAtIso);
      const happenedLabel = formatAlbumHappenedLabel(
        Number.isNaN(happenedAtDate.getTime()) ? new Date() : happenedAtDate,
      );

      setAlbumScanResult({
        transaction_type: resolved.transaction_type,
        amount: resolved.amount,
        name: resolved.name,
        categoryLabel: cat.label,
        accountName: account.name,
        happenedLabel,
        confidenceLabel: '置信度 高',
      });
      setAlbumParsePayload({
        transaction_type: resolved.transaction_type,
        amount: resolved.amount,
        name: resolved.name,
        category_key: cat.key,
        category_label: cat.label,
        account_id: account.id,
        account_name: account.name,
        happened_at: happenedAtIso,
        imageDataUri,
      });
      setAlbumScanPhase('result');
    } catch (error) {
      if (isStale()) return;
      console.warn('Global sheet album scan failed:', error);
      setAlbumScanPhase('error');
      setAlbumScanError(toUserMessage(error, '识图失败，请稍后重试。'));
    } finally {
      setIsPickingImage(false);
    }
  }, [
    albumConfirming,
    albumScanPhase,
    expenseCategories,
    financeAccounts,
    incomeCategories,
    isPickingImage,
    pickAccountForAutoLedger,
    setIsAccountPickerVisible,
    setIsDatePickerVisible,
    setIsTimePickerVisible,
  ]);

  const confirmAlbumScan = React.useCallback(async () => {
    if (albumConfirming || !albumParsePayload) return;
    const payload = albumParsePayload;
    const account = financeAccounts.find((a) => a.id === payload.account_id);
    if (!account) {
      toast.warn('账户已失效，请重新识图或手动记账。');
      return;
    }

    const signedAmount = financeSignedAmountForSave(account.sign_rule, account.account_type, payload.amount);
    const boundsErr = await validateFinanceTransactionBeforeSave({
      accountId: account.id,
      transactionType: payload.transaction_type,
      amount: signedAmount,
      extraData: null,
      accountName: account.name,
      uiLedgerBalance: account.balance,
    });
    if (boundsErr) {
      toast.warn(boundsErr);
      return;
    }

    setAlbumConfirming(true);
    try {
      const txnId = makeTimestampEntityId('ft_', 8);
      const note = `图片记账 · ${payload.name}`;
      await createFinanceTransaction(
        {
          id: txnId,
          name: payload.name,
          happened_at: payload.happened_at,
          account_id: account.id,
          transaction_type: payload.transaction_type,
          amount: signedAmount,
          note,
          extra_data: JSON.stringify({
            manual: true,
            sentence: true,
            parse_source: 'ai',
            from_picker_image: true,
            from_album_scan_sheet: true,
            category_key: payload.category_key,
            category_label: payload.category_label,
            matched_account_name: payload.account_name,
            attachments: [{ type: 'image', uri: payload.imageDataUri }],
            ...budgetExtraPatchForTransaction(payload.transaction_type, sheetIncludeInBudgetRef.current),
          }),
        },
        { skipBalanceRecheck: true },
      );
      await persistAiCommentAfterCreate(txnId, {
        name: payload.name,
        happened_at: payload.happened_at,
        transaction_type: payload.transaction_type,
        amount: signedAmount,
        note,
        accountLabel: account.name,
        categoryLabel: payload.category_label || '未分类',
      });
      await loadFinanceAccounts();
      resetAlbumScanState();
      notifyFinanceSheetSaved();
      closeSheet();
      toast.success('已记账');
    } catch (error) {
      console.warn('Confirm album scan failed:', error);
      toast.error(toUserMessage(error, '入账失败，请稍后重试。'));
    } finally {
      setAlbumConfirming(false);
    }
  }, [
    albumConfirming,
    albumParsePayload,
    closeSheet,
    financeAccounts,
    loadFinanceAccounts,
    resetAlbumScanState,
    sheetIncludeInBudgetRef,
  ]);

  const applyAlbumScanToForm = React.useCallback(() => {
    if (!albumParsePayload) {
      resetAlbumScanState();
      return;
    }
    const p = albumParsePayload;
    setActiveSheetTab(p.transaction_type);
    setSheetAmount(String(p.amount));
    setSheetSentence(`${p.name} ${p.amount}`);
    setSheetNote(p.name);
    setSelectedCategoryKey(p.category_key);
    setSelectedAccountId(p.account_id);
    const happened = parseStoredDatetime(p.happened_at);
    setSelectedHappenedAt(Number.isNaN(happened.getTime()) ? new Date() : happened);
    setSheetImageUris([p.imageDataUri]);
    setSentenceLedgerPreview(null);
    setAlbumScanPhase('off');
    setAlbumScanError(null);
    setAlbumScanResult(null);
    setAlbumParsePayload(null);
    setAlbumConfirming(false);
  }, [
    albumParsePayload,
    resetAlbumScanState,
    setActiveSheetTab,
    setSelectedAccountId,
    setSelectedCategoryKey,
    setSelectedHappenedAt,
    setSentenceLedgerPreview,
    setSheetAmount,
    setSheetImageUris,
    setSheetNote,
    setSheetSentence,
  ]);

  const sentenceFoldPills = React.useMemo((): FinanceFoldParsePill[] => {
    if (sentenceLedgerPreview?.kind !== 'ok') return [];
    const typeLabel = sentenceLedgerPreview.transaction_type === 'income' ? '收入' : '支出';
    const pills: FinanceFoldParsePill[] = [
      {
        key: 'amt',
        label: `${typeLabel} ¥${sentenceLedgerPreview.amount.toFixed(2)}`,
        emphasize: true,
      },
      { key: 'cat', label: sentenceLedgerPreview.categoryLabel },
    ];
    if (selectedAccount?.name) {
      pills.push({ key: 'acc', label: selectedAccount.name, amber: true });
    }
    pills.push({ key: 'time', label: formatAlbumHappenedLabel(selectedHappenedAt) });
    return pills;
  }, [selectedAccount?.name, selectedHappenedAt, sentenceLedgerPreview]);

  const sentenceAiLine = React.useMemo(() => {
    if (sentenceLedgerPreview?.kind === 'error') return sentenceLedgerPreview.message;
    if (sentenceLedgerPreview?.kind === 'ok') {
      return sentenceLedgerPreview.source === 'ai'
        ? `智谱已识别：${sentenceLedgerPreview.name}`
        : `本地规则：${sentenceLedgerPreview.name}`;
    }
    return '说一句日常消费，AI 会帮你拆成金额、分类与账户';
  }, [sentenceLedgerPreview]);

  const foldTransferLabel =
    transferPairMeta.mode === 'repay'
      ? '还款'
      : transferPairMeta.mode === 'draw'
        ? '取款'
        : '转账';

  const softSurface = ff.paper2;
  const accent = ff.pine;

  return {
    ff,
    foldDark,
    ffFonts,
    styles,
    insets,
    isDark,
    surface,
    text,
    subtle,
    outlineVariant,
    primary,
    sheetKeyboardInset,
    sheetModalMaxHeight,
    sheetModalBodyMaxHeight,
    activeSheetTab,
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
    handleAmountKeyPress,
    handleSaveTransaction,
    canSaveTransaction,
    isSavingTransaction,
    activeCategories,
    selectedCategoryKey,
    setSelectedCategoryKey,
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
    sheetSentence,
    setSheetSentence,
    isSentencePreviewBusy,
    handleSentenceLedgerPreview,
    canSaveSentence,
    isParsingSentence,
    sheetIncludeInBudget,
    applySheetIncludeInBudget,
    selectedAccount,
    sheetImageUris,
    setSheetImageUris,
    handleDatePickerChange,
    handleTimePickerChange,
    isAccountPickerVisible,
    accountPickerTarget,
    financeAccounts,
    handleSelectAccount,
    formatCurrencyBalanceForAccount,
    keypadRows,
    setSelectedHappenedAt,
    albumScanPhase,
    albumImageUri,
    albumScanError,
    albumScanResult,
    albumConfirming,
    resetAlbumScanState,
    guardedCloseSheet,
    openAlbumScanFlow,
    confirmAlbumScan,
    applyAlbumScanToForm,
    sentenceFoldPills,
    sentenceAiLine,
    foldTransferLabel,
    softSurface,
    accent,
  };
}

export type FinanceTransactionSheetBodyModel = ReturnType<typeof useFinanceTransactionSheetBody>;
