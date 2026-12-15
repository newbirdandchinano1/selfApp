/**
 * 财务 Tab 相册识图 / 句式解析 handoff（2.B.3）。
 * 扫描拆分、多笔确认、句式预览；写入经 finance-entity-writes；主 Hook 只接线。
 */
import {
  signedAmountForFinanceSave,
  validateFinanceTxnBeforeSave,
  writeFinanceTransaction,
} from '@/hooks/finance/finance-entity-writes';
import { persistAiCommentAfterCreate } from '@/hooks/finance/finance-txn-save';
import { pickAccountForAutoLedger } from '@/hooks/finance/use-finance-auto-ledger';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { resolveHappenedAtForBillLedger } from '@/lib/finance/finance-bill-happened-at';
import {
  getCachedFinanceLastUsedAccountId,
  sanitizeFinanceLastUsedAccountId,
} from '@/lib/finance/finance-last-used-account';
import { notifyFinanceSheetSaved } from '@/lib/finance-transaction-sheet/controller';
import { budgetExtraPatchForTransaction } from '@/lib/repositories/finance/finance-transaction-extra';
import type { FinanceAccountBalanceRow } from '@/lib/repositories/finance/finance.types';
import { parseStoredDatetime } from '@/lib/api-mysql-datetime';
import {
  parseFinanceMultiFromImage,
  parseFinanceOneLinerFromImage,
  parseFinanceOneLinerFromText,
} from '@/lib/zhipu-image-parse';
import type {
  FinanceAlbumMultiItem,
  FinanceAlbumScanResult,
  FinanceFoldParsePill,
} from '@/components/finance/finance-fold-record-sheet';
import {
  AUTO_LEDGER_NOT_BILL_MESSAGE,
  formatAlbumHappenedLabel,
  parseFinanceSentenceLocal,
  pickSheetCategoryForParsed,
  type AlbumScanPhase,
  type SentenceLedgerPreviewState,
  type SentenceResolveResult,
  type SheetCategory,
} from '@/hooks/finance/finance-screen-helpers';
import * as ImagePicker from 'expo-image-picker';
import React from 'react';

export type AlbumScanWritePayload = {
  transaction_type: 'expense' | 'income';
  amount: number;
  name: string;
  category_key: string;
  category_label: string;
  account_id: string;
  account_name: string;
  happened_at: string;
  imageDataUri: string;
};

export type UseFinanceAlbumScanDeps = {
  getAccounts: () => FinanceAccountBalanceRow[];
  expenseCategories: SheetCategory[];
  incomeCategories: SheetCategory[];
  isPickingImage: boolean;
  setIsPickingImage: React.Dispatch<React.SetStateAction<boolean>>;
  isSheetVisible: boolean;
  /** 打开记一笔弹层并切到句式 Tab（相册识图前） */
  ensureSheetOpenForAlbum: () => void;
  dismissSheetPickers: () => void;
  getIncludeInBudget: () => boolean;
  markPageDirty: () => void;
  invalidateFinanceReload: () => void;
  reloadFinanceTransactions: () => Promise<unknown>;
  reloadFinanceAccounts: () => Promise<unknown>;
  /** 确认入账后关弹层并重置表单 */
  onConfirmedCloseSheet: () => void;
  /** 「修正字段」：把识图结果灌回手动/句式表单 */
  onApplyScanToForm: (payload: AlbumScanWritePayload) => void;
  /** 句式预览依赖 */
  sheetSentence: string;
  selectedAccount: FinanceAccountBalanceRow | null | undefined;
  selectedHappenedAt: Date;
};

export function useFinanceAlbumScan(deps: UseFinanceAlbumScanDeps) {
  const {
    getAccounts,
    expenseCategories,
    incomeCategories,
    isPickingImage,
    setIsPickingImage,
    isSheetVisible,
    ensureSheetOpenForAlbum,
    dismissSheetPickers,
    getIncludeInBudget,
    markPageDirty,
    invalidateFinanceReload,
    reloadFinanceTransactions,
    reloadFinanceAccounts,
    onConfirmedCloseSheet,
    onApplyScanToForm,
    sheetSentence,
    selectedAccount,
    selectedHappenedAt,
  } = deps;

  const [albumScanPhase, setAlbumScanPhase] = React.useState<AlbumScanPhase>('off');
  const [albumImageUri, setAlbumImageUri] = React.useState<string | null>(null);
  const [albumScanError, setAlbumScanError] = React.useState<string | null>(null);
  const [albumScanResult, setAlbumScanResult] = React.useState<FinanceAlbumScanResult | null>(null);
  const [albumParsePayload, setAlbumParsePayload] = React.useState<AlbumScanWritePayload | null>(null);
  const [albumConfirming, setAlbumConfirming] = React.useState(false);
  const [albumSplitLoading, setAlbumSplitLoading] = React.useState(false);
  const [albumMultiItems, setAlbumMultiItems] = React.useState<FinanceAlbumMultiItem[] | null>(null);
  const [albumMultiPayloads, setAlbumMultiPayloads] = React.useState<
    Record<string, AlbumScanWritePayload>
  >({});
  const albumScanGenerationRef = React.useRef(0);

  const [sentenceLedgerPreview, setSentenceLedgerPreview] =
    React.useState<SentenceLedgerPreviewState>(null);
  const [isSentencePreviewBusy, setIsSentencePreviewBusy] = React.useState(false);

  const resetAlbumScanState = React.useCallback(() => {
    albumScanGenerationRef.current += 1;
    setAlbumScanPhase('off');
    setAlbumImageUri(null);
    setAlbumScanError(null);
    setAlbumScanResult(null);
    setAlbumParsePayload(null);
    setAlbumConfirming(false);
    setAlbumSplitLoading(false);
    setAlbumMultiItems(null);
    setAlbumMultiPayloads({});
  }, []);

  const clearSentencePreview = React.useCallback(() => {
    setSentenceLedgerPreview(null);
    setIsSentencePreviewBusy(false);
  }, []);

  /** 句式：AI 优先，失败回落本地规则。 */
  const resolveFinanceSentenceLine = React.useCallback(async (line: string): Promise<SentenceResolveResult> => {
    const trimmed = line.trim();
    if (!trimmed) {
      return { ok: false, error: '请输入用一句话描述这笔账。' };
    }
    const accountHints = getAccounts().map((a) => ({ name: a.name, account_no: a.account_no }));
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
    if (loc.ok) {
      return { ok: true, parsed: loc, source: 'local' };
    }
    return {
      ok: false,
      error: '请写明金额（需含阿拉伯数字）。',
    };
  }, [getAccounts]);

  React.useEffect(() => {
    setSentenceLedgerPreview(null);
  }, [sheetSentence]);

  const handleSentenceLedgerPreview = React.useCallback(async () => {
    const line = sheetSentence.trim();
    if (!line) {
      toast.warn('用一句话描述这笔账。');
      return;
    }
    if (!selectedAccount) {
      toast.warn('需要选择一个可用账户后再做识别预览。');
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
  }, [
    expenseCategories,
    incomeCategories,
    resolveFinanceSentenceLine,
    selectedAccount,
    sheetSentence,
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

  /** 弹层内相册识图：预览确认，不走静默 runner。 */
  const openAlbumScanFlow = React.useCallback(async () => {
    if (isPickingImage || albumConfirming || albumScanPhase === 'scanning') return;

    const accounts = getAccounts();
    if (!accounts.length) {
      toast.warn('当前还没有可用账户，请先前往资产页添加账户后再记账。');
      return;
    }

    if (!isSheetVisible) {
      ensureSheetOpenForAlbum();
    }

    const gen = ++albumScanGenerationRef.current;
    const isStale = () => gen !== albumScanGenerationRef.current;

    dismissSheetPickers();
    setIsPickingImage(true);

    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (isStale()) return;
      if (!permission.granted) {
        toast.warn('需要相册权限才能选择图片记账。');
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
      setAlbumMultiItems(null);
      setAlbumMultiPayloads({});
      setAlbumImageUri(imageDataUri);
      setAlbumScanPhase('scanning');

      const accountHints = accounts.map((a) => ({ name: a.name, account_no: a.account_no }));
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
        accounts,
      );
      const account = pickAccountForAutoLedger(
        accounts,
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
      const happenedAtDate = parseStoredDatetime(happenedAtIso) ?? new Date();
      const happenedLabel = formatAlbumHappenedLabel(happenedAtDate);

      const scanResult: FinanceAlbumScanResult = {
        transaction_type: resolved.transaction_type,
        amount: resolved.amount,
        name: resolved.name,
        categoryLabel: cat.label,
        accountName: account.name,
        happenedLabel,
        confidenceLabel: '置信度 高',
      };

      setAlbumScanResult(scanResult);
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
      console.warn('Album scan flow failed:', error);
      setAlbumScanPhase('error');
      setAlbumScanError(toUserMessage(error, '识图失败，请稍后重试。'));
    } finally {
      setIsPickingImage(false);
    }
  }, [
    albumConfirming,
    albumScanPhase,
    dismissSheetPickers,
    ensureSheetOpenForAlbum,
    expenseCategories,
    getAccounts,
    incomeCategories,
    isPickingImage,
    isSheetVisible,
    setIsPickingImage,
  ]);

  const handleAlbumSplitMulti = React.useCallback(async () => {
    if (albumSplitLoading || albumConfirming || !albumImageUri) return;
    setAlbumSplitLoading(true);
    try {
      const accounts = getAccounts();
      const accountHints = accounts.map((a) => ({ name: a.name, account_no: a.account_no }));
      const resolved = await parseFinanceMultiFromImage({
        imageDataUri: albumImageUri,
        accounts: accountHints,
        maxItems: 8,
      });
      if (!resolved.ok) {
        toast.warn(resolved.error || '未能拆出多笔账单');
        return;
      }
      const lastUsedAccountId = sanitizeFinanceLastUsedAccountId(
        getCachedFinanceLastUsedAccountId(),
        accounts,
      );
      const nextItems: FinanceAlbumMultiItem[] = [];
      const nextPayloads: Record<string, AlbumScanWritePayload> = {};
      resolved.data.items.forEach((item, idx) => {
        const account = pickAccountForAutoLedger(
          accounts,
          {
            transaction_type: item.transaction_type,
            account_name: item.account_name,
            payment_account_label: item.payment_account_label,
          },
          lastUsedAccountId,
        );
        if (!account) return;
        const cat = pickSheetCategoryForParsed(
          item.transaction_type,
          item.category_label,
          expenseCategories,
          incomeCategories,
        );
        const { iso: happenedAtIso } = resolveHappenedAtForBillLedger(item.happened_at);
        const happenedAtDate = parseStoredDatetime(happenedAtIso) ?? new Date();
        const id = `multi_${idx}_${Math.round(item.amount * 100)}`;
        nextItems.push({
          id,
          transaction_type: item.transaction_type,
          amount: item.amount,
          name: item.name,
          categoryLabel: cat.label,
          accountName: account.name,
          happenedLabel: formatAlbumHappenedLabel(happenedAtDate),
          confirmed: false,
        });
        nextPayloads[id] = {
          transaction_type: item.transaction_type,
          amount: item.amount,
          name: item.name,
          category_key: cat.key,
          category_label: cat.label,
          account_id: account.id,
          account_name: account.name,
          happened_at: happenedAtIso,
          imageDataUri: albumImageUri,
        };
      });
      if (!nextItems.length) {
        toast.warn('未能匹配到可用账户，请先添加账户后再拆分。');
        return;
      }
      setAlbumMultiItems(nextItems);
      setAlbumMultiPayloads(nextPayloads);
      toast.success(`已拆出 ${nextItems.length} 笔，可逐条确认`);
    } catch (e) {
      toast.error(toUserMessage(e, '拆分失败，请稍后重试。'));
    } finally {
      setAlbumSplitLoading(false);
    }
  }, [
    albumConfirming,
    albumImageUri,
    albumSplitLoading,
    expenseCategories,
    getAccounts,
    incomeCategories,
  ]);

  const writeAlbumPayload = React.useCallback(
    async (payload: AlbumScanWritePayload) => {
      const account = getAccounts().find((a) => a.id === payload.account_id);
      if (!account) {
        toast.warn('对应账户已不存在，请重新识图后再入账。');
        return false;
      }
      const signedAmount = signedAmountForFinanceSave(account.sign_rule, account.account_type, payload.amount);
      const boundsErr = await validateFinanceTxnBeforeSave({
        accountId: account.id,
        transactionType: payload.transaction_type,
        amount: signedAmount,
        extraData: null,
        accountName: account.name,
        uiLedgerBalance: account.balance,
      });
      if (boundsErr) {
        toast.warn(boundsErr);
        return false;
      }
      const txnId = makeTimestampEntityId('ft_', 8);
      const note = `图片记账 · ${payload.name}`;
      await writeFinanceTransaction(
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
            ...budgetExtraPatchForTransaction(payload.transaction_type, getIncludeInBudget()),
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
      return true;
    },
    [getAccounts, getIncludeInBudget],
  );

  const confirmAlbumScan = React.useCallback(async () => {
    if (albumConfirming || !albumParsePayload) return;
    setAlbumConfirming(true);
    markPageDirty();
    invalidateFinanceReload();
    try {
      const okWrite = await writeAlbumPayload(albumParsePayload);
      if (!okWrite) return;
      await Promise.all([reloadFinanceTransactions(), reloadFinanceAccounts()]);
      resetAlbumScanState();
      onConfirmedCloseSheet();
      notifyFinanceSheetSaved();
      toast.success('已同步');
    } catch (error) {
      console.warn('Confirm album scan failed:', error);
      toast.error(toUserMessage(error, '入账失败，请稍后重试。'));
    } finally {
      setAlbumConfirming(false);
    }
  }, [
    albumConfirming,
    albumParsePayload,
    invalidateFinanceReload,
    markPageDirty,
    onConfirmedCloseSheet,
    reloadFinanceAccounts,
    reloadFinanceTransactions,
    resetAlbumScanState,
    writeAlbumPayload,
  ]);

  const confirmAlbumMultiItem = React.useCallback(
    async (id: string) => {
      const payload = albumMultiPayloads[id];
      if (albumConfirming || !payload) return;
      setAlbumConfirming(true);
      markPageDirty();
      invalidateFinanceReload();
      try {
        const okWrite = await writeAlbumPayload(payload);
        if (!okWrite) return;
        setAlbumMultiItems((prev) =>
          (prev ?? []).map((row) => (row.id === id ? { ...row, confirmed: true } : row)),
        );
        await Promise.all([reloadFinanceTransactions(), reloadFinanceAccounts()]);
        notifyFinanceSheetSaved();
        toast.success('已入账 1 笔');
      } catch (error) {
        toast.error(toUserMessage(error, '入账失败，请稍后重试。'));
      } finally {
        setAlbumConfirming(false);
      }
    },
    [
      albumConfirming,
      albumMultiPayloads,
      invalidateFinanceReload,
      markPageDirty,
      reloadFinanceAccounts,
      reloadFinanceTransactions,
      writeAlbumPayload,
    ],
  );

  const confirmAlbumAllMulti = React.useCallback(async () => {
    if (albumConfirming || !albumMultiItems?.length) return;
    const pending = albumMultiItems.filter((i) => !i.confirmed);
    if (!pending.length) return;
    setAlbumConfirming(true);
    markPageDirty();
    invalidateFinanceReload();
    let okCount = 0;
    try {
      for (const row of pending) {
        const payload = albumMultiPayloads[row.id];
        if (!payload) continue;
        const okWrite = await writeAlbumPayload(payload);
        if (okWrite) {
          okCount += 1;
          setAlbumMultiItems((prev) =>
            (prev ?? []).map((r) => (r.id === row.id ? { ...r, confirmed: true } : r)),
          );
        }
      }
      await Promise.all([reloadFinanceTransactions(), reloadFinanceAccounts()]);
      notifyFinanceSheetSaved();
      if (okCount > 0) toast.success(`已入账 ${okCount} 笔`);
      if (okCount === pending.length) {
        resetAlbumScanState();
        onConfirmedCloseSheet();
      }
    } catch (error) {
      toast.error(toUserMessage(error, '批量入账失败，请稍后重试。'));
    } finally {
      setAlbumConfirming(false);
    }
  }, [
    albumConfirming,
    albumMultiItems,
    albumMultiPayloads,
    invalidateFinanceReload,
    markPageDirty,
    onConfirmedCloseSheet,
    reloadFinanceAccounts,
    reloadFinanceTransactions,
    resetAlbumScanState,
    writeAlbumPayload,
  ]);

  const applyAlbumScanToForm = React.useCallback(() => {
    if (!albumParsePayload) {
      resetAlbumScanState();
      return;
    }
    const p = albumParsePayload;
    onApplyScanToForm(p);
    setAlbumScanPhase('off');
    setAlbumScanError(null);
    setAlbumScanResult(null);
    setAlbumParsePayload(null);
    setAlbumConfirming(false);
  }, [albumParsePayload, onApplyScanToForm, resetAlbumScanState]);

  return {
    albumScanPhase,
    albumImageUri,
    albumScanError,
    albumScanResult,
    albumParsePayload,
    albumConfirming,
    albumSplitLoading,
    albumMultiItems,
    resetAlbumScanState,
    openAlbumScanFlow,
    handleAlbumSplitMulti,
    confirmAlbumScan,
    confirmAlbumMultiItem,
    confirmAlbumAllMulti,
    applyAlbumScanToForm,
    // 句式 handoff
    sentenceLedgerPreview,
    setSentenceLedgerPreview,
    isSentencePreviewBusy,
    clearSentencePreview,
    resolveFinanceSentenceLine,
    handleSentenceLedgerPreview,
    sentenceFoldPills,
    sentenceAiLine,
  };
}

export type FinanceAlbumScanModel = ReturnType<typeof useFinanceAlbumScan>;
