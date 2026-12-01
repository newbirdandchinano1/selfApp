/**
 * add-account 业务 Hook（2.G.4）：状态与用例。无 JSX。
 */
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { Layout, Spacing } from '@/constants/design-tokens';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';

import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { formatFinanceHappenedAt } from '@/lib/api-mysql-datetime';
import {
  FINANCE_ACCOUNT_ICON_OPTIONS,
  type FinanceAccountIconOption,
} from '@/lib/constants/finance-account-icons';
import { clearFinanceLastUsedAccountIfDeleted } from '@/lib/finance/finance-last-used-account';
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
import type { FinanceAccountBalanceRow } from '@/lib/repositories/finance/finance.types';
import {
  getCustomAccountTypeDraft,
  getCustomAccountTypeOptions,
  removeCustomAccountTypeOption,
  setCustomAccountTypeDraft,
  upsertCustomAccountTypeOption,
} from '@/lib/state/account-type-draft';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React from 'react';
import {
  Keyboard,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const ICON_ROW_COUNT = 5;

type AccountType = 'cash_wallet' | 'bank' | 'investment' | 'liability' | 'custom';

const BASE_TYPE_OPTIONS: {
  key: Exclude<AccountType, 'custom'>;
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
}[] = [
  { key: 'cash_wallet', label: '现金', icon: 'wallet' },
  { key: 'bank', label: '银行', icon: 'account-balance' },
  { key: 'investment', label: '投资', icon: 'show-chart' },
  { key: 'liability', label: '负债', icon: 'credit-card-off' },
];

function resolveAccountTypeLabel(accountType: AccountType, customTypeName: string): string {
  if (accountType === 'custom') return customTypeName.trim() || '自定义类型';
  return BASE_TYPE_OPTIONS.find((t) => t.key === accountType)?.label ?? '银行';
}

function applyExtraFlags(
  base: Record<string, unknown>,
  opts: { excludeFromTotalAssets: boolean; hideFromHome: boolean; isLiability: boolean },
): Record<string, unknown> {
  const next = { ...base };
  if (opts.excludeFromTotalAssets && !opts.isLiability) {
    next[FINANCE_ACCOUNT_EXTRA_EXCLUDE_FROM_TOTAL_ASSETS] = true;
  } else {
    delete next[FINANCE_ACCOUNT_EXTRA_EXCLUDE_FROM_TOTAL_ASSETS];
  }
  if (opts.hideFromHome) {
    next[FINANCE_ACCOUNT_EXTRA_HIDE_FROM_HOME] = true;
  } else {
    delete next[FINANCE_ACCOUNT_EXTRA_HIDE_FROM_HOME];
  }
  return next;
}

const PAGE_API_KEY = 'add-account';

// --- file-level extras moved with hook ---
/** typo guard — keep TS happy if refactored */
const and0 = 0;

export type AddAccountScreenModel = Record<string, any>;

export function useAddAccountScreen(): AddAccountScreenModel {

  const { wrapLoad } = usePageApiSync(PAGE_API_KEY);
  const router = useRouter();
  const params = useLocalSearchParams<{ editAccountId?: string }>();
  const editAccountId = typeof params.editAccountId === 'string' ? params.editAccountId.trim() : '';
  const isEditMode = editAccountId.length > 0;

  const insets = useSafeAreaInsets();
  const { ff, isDark, fonts: ffFonts } = useFinanceFoldTheme();
  const { animate: foldAnimate } = useFoldMotionGate();

  const bg = ff.paper;
  const card = isDark ? ff.paper2 : ff.card;
  const text = ff.ink;
  const subtle = ff.muted;
  const faint = ff.faint;
  const line = ff.line;
  const pine = ff.pine;
  const clay = ff.clay;
  const headerScrim = isDark ? 'rgba(23,43,36,0.94)' : 'rgba(243,238,228,0.94)';

  const iconGridGap = 6;
  const [iconGridWidth, setIconGridWidth] = React.useState(0);
  const iconCellLayout = React.useMemo(() => {
    if (iconGridWidth <= 0) return { base: 0, lastColExtra: 0 };
    const gaps = iconGridGap * (ICON_ROW_COUNT - 1);
    const base = Math.floor((iconGridWidth - gaps) / ICON_ROW_COUNT);
    const remainder = iconGridWidth - gaps - base * ICON_ROW_COUNT;
    return { base, lastColExtra: remainder };
  }, [iconGridGap, iconGridWidth]);

  const editExtraBaselineRef = React.useRef<Record<string, unknown>>({});
  const editLedgerMetaRef = React.useRef<{
    sign_rule: number;
    account_type: string;
    ledger_balance: number;
  }>({
    sign_rule: 1,
    account_type: 'asset',
    ledger_balance: 0,
  });

  const [accountType, setAccountType] = React.useState<AccountType>('bank');
  const [accountName, setAccountName] = React.useState('');
  const [accountNo, setAccountNo] = React.useState('');
  const [balance, setBalance] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const [iconKey, setIconKey] = React.useState('savings');
  const [saving, setSaving] = React.useState(false);
  const [deleting, setDeleting] = React.useState(false);
  const [savePop, setSavePop] = React.useState(false);
  const [includeInTotalAssets, setIncludeInTotalAssets] = React.useState(true);
  const [showOnHome, setShowOnHome] = React.useState(true);
  const [customTypeName, setCustomTypeName] = React.useState(() => getCustomAccountTypeDraft().name);
  const [customIsLiability, setCustomIsLiability] = React.useState(() => getCustomAccountTypeDraft().isLiability);
  const [customTypeOptions, setCustomTypeOptions] = React.useState<Array<{ name: string; isLiability: boolean }>>(
    [],
  );
  const [editSheetReady, setEditSheetReady] = React.useState(!isEditMode);
  const [iconPickerExpanded, setIconPickerExpanded] = React.useState(false);

  const [customTypeModalOpen, setCustomTypeModalOpen] = React.useState(false);
  const [modalTypeName, setModalTypeName] = React.useState('');
  const [modalIsLiability, setModalIsLiability] = React.useState(false);
  const [modalSaving, setModalSaving] = React.useState(false);

  const canSave =
    accountName.trim().length > 0 &&
    (isEditMode || accountType !== 'custom' || customTypeName.trim().length > 0) &&
    !saving &&
    (!isEditMode || editSheetReady);
  const isSelectedLiability = accountType === 'liability' || (accountType === 'custom' && customIsLiability);
  const collapsedIconOptions = React.useMemo(() => {
    const all = FINANCE_ACCOUNT_ICON_OPTIONS;
    const selectedIndex = all.findIndex((item) => item.key === iconKey);
    if (selectedIndex < 0 || selectedIndex < ICON_ROW_COUNT) {
      return all.slice(0, ICON_ROW_COUNT);
    }
    return [...all.slice(0, ICON_ROW_COUNT - 1), all[selectedIndex]!];
  }, [iconKey]);
  const iconOptionsToShow = iconPickerExpanded ? FINANCE_ACCOUNT_ICON_OPTIONS : collapsedIconOptions;
  const canExpandIcons = FINANCE_ACCOUNT_ICON_OPTIONS.length > ICON_ROW_COUNT;
  const accountTypeLabel = React.useMemo(
    () => resolveAccountTypeLabel(accountType, customTypeName),
    [accountType, customTypeName],
  );
  const motionOn = foldAnimate && (!isEditMode || editSheetReady);
  const headerTitle = isEditMode ? '编辑账户' : '添加账户';
  const headerSub = isEditMode ? 'ACCOUNT · EDIT' : 'ACCOUNT · NEW';

  const reloadCustomTypes = React.useCallback(
    async (forceRefresh = false) => {
      await wrapLoad(async () => {
        try {
          const catalog = await fetchFinanceCatalog({ serverFallback: true });
          const rows = catalog.accountTypes;
          setCustomTypeOptions(
            rows.map((row) => ({
              name: row.name,
              isLiability: row.is_liability === 1,
            })),
          );
        } catch (e) {
          console.warn('Failed to load custom account types:', e);
          setCustomTypeOptions(getCustomAccountTypeOptions());
        }
      }, forceRefresh);
    },
    [wrapLoad],
  );

  const reload = React.useCallback(
    async (forceRefresh = false) => {
      if (isEditMode && editAccountId) {
        setEditSheetReady(false);
        await wrapLoad(async () => {
          try {
            const catalog = await fetchFinanceCatalog({ serverFallback: true });
            let row: FinanceAccountBalanceRow | null | undefined = catalog.accounts.find(
              (r) => r.id === editAccountId,
            );
            // catalog 偶发缺少仅本地可见账户时，回退本地详情，避免误报「账户不存在」
            if (!row) {
              const local = await loadFinanceAccountDetail({
                accountId: editAccountId,
                cacheOnly: true,
              });
              row = local.account;
            }
            if (!row) {
              Alert.alert('账户不存在', '该账户可能已被删除。', [{ text: '确定', onPress: () => router.back() }]);
              return;
            }
            setAccountName(row.name);
            setAccountNo(row.account_no ?? '');
            setNotes(row.note ?? '');
            editLedgerMetaRef.current = {
              sign_rule: row.sign_rule,
              account_type: row.account_type,
              ledger_balance: typeof row.balance === 'number' && Number.isFinite(row.balance) ? row.balance : 0,
            };
            setBalance(financeBalanceInputTextFromLedger(row.balance ?? 0, row.sign_rule, row.account_type));
            let parsed: Record<string, unknown> = {};
            try {
              parsed = row.extra_data ? (JSON.parse(row.extra_data) as Record<string, unknown>) : {};
            } catch {
              parsed = {};
            }
            editExtraBaselineRef.current = { ...parsed };
            const uiType = parsed.ui_account_type;
            if (
              uiType === 'cash_wallet' ||
              uiType === 'bank' ||
              uiType === 'investment' ||
              uiType === 'liability' ||
              uiType === 'custom'
            ) {
              setAccountType(uiType);
            } else if (row.account_type === 'liability') {
              setAccountType('liability');
            } else {
              setAccountType('bank');
            }
            if (typeof parsed.ui_custom_type_name === 'string') setCustomTypeName(parsed.ui_custom_type_name);
            if (typeof parsed.ui_is_liability === 'boolean') setCustomIsLiability(parsed.ui_is_liability);
            const ik = parsed.ui_icon_key;
            if (typeof ik === 'string' && ik.length > 0) setIconKey(ik);
            setIncludeInTotalAssets(!isFinanceAccountExcludedFromAggregates(row.extra_data));
            setShowOnHome(!isFinanceAccountHiddenFromHome(row.extra_data));
            setEditSheetReady(true);
          } catch (e) {
            console.warn('Failed to load account for edit:', e);
            Alert.alert('加载失败', '请稍后重试。', [{ text: '确定', onPress: () => router.back() }]);
          }
        }, forceRefresh);
        return;
      }

      setEditSheetReady(true);
      setBalance('');
      setIncludeInTotalAssets(true);
      setShowOnHome(true);
      const draft = getCustomAccountTypeDraft();
      setCustomTypeName(draft.name);
      setCustomIsLiability(draft.isLiability);
      await reloadCustomTypes(forceRefresh);
    },
    [editAccountId, isEditMode, reloadCustomTypes, router, wrapLoad],
  );

  const { refreshControl } = usePagePullRefresh(PAGE_API_KEY, reload);

  useFocusEffect(
    React.useCallback(() => {
      void reload();
    }, [reload]),
  );

  const openCustomTypeModal = React.useCallback(() => {
    setModalTypeName('');
    setModalIsLiability(false);
    setCustomTypeModalOpen(true);
  }, []);

  const closeCustomTypeModal = React.useCallback(() => {
    if (modalSaving) return;
    setCustomTypeModalOpen(false);
  }, [modalSaving]);

  const onSaveCustomType = React.useCallback(async () => {
    const nextName = modalTypeName.trim();
    if (!nextName) {
      toast.warn('请输入类型名称');
      return;
    }
    setModalSaving(true);
    try {
      await upsertFinanceAccountType({
        name: nextName,
        is_liability: modalIsLiability ? 1 : 0,
      });
      const option = { name: nextName, isLiability: modalIsLiability };
      upsertCustomAccountTypeOption(option);
      setCustomAccountTypeDraft(option);
      setAccountType('custom');
      setCustomTypeName(nextName);
      setCustomIsLiability(modalIsLiability);
      setCustomTypeModalOpen(false);
      await reloadCustomTypes();
      toast.success('已保存');
    } catch (e) {
      console.warn('保存自定义类型失败:', e);
      toast.error(toUserMessage(e, '自定义类型保存失败，请稍后重试'));
    } finally {
      setModalSaving(false);
    }
  }, [modalIsLiability, modalTypeName, reloadCustomTypes]);

  const onSave = React.useCallback(async () => {
    Keyboard.dismiss();
    const name = accountName.trim();
    if (!name) {
      toast.warn('请输入账户名称');
      return;
    }

    if (isEditMode) {
      if (!editSheetReady) return;
      const normalizedBalanceText = balance.trim().replace(/[^\d.-]/g, '');
      const balanceNum = normalizedBalanceText ? Number(normalizedBalanceText) : 0;
      if (!Number.isFinite(balanceNum)) {
        toast.warn('请输入正确的数字金额');
        return;
      }
      const meta = editLedgerMetaRef.current;
      const targetLedger = financeTargetLedgerFromUserBalanceInput({
        userNumeric: balanceNum,
        signRule: meta.sign_rule as -1 | 1,
        accountType: meta.account_type,
      });

      setSaving(true);
      try {
        const mergedExtra = applyExtraFlags(
          {
            ...editExtraBaselineRef.current,
            ui_account_type: accountType === 'custom' ? 'custom' : accountType,
            ui_custom_type_name: accountType === 'custom' ? customTypeName.trim() || null : null,
            ui_is_liability: accountType === 'custom' ? customIsLiability : null,
            ui_icon_key: iconKey,
          },
          {
            excludeFromTotalAssets: !includeInTotalAssets,
            hideFromHome: !showOnHome,
            isLiability: meta.account_type === 'liability' || meta.sign_rule < 0,
          },
        );
        await updateFinanceAccount(editAccountId, {
          name,
          account_no: accountNo.trim() ? accountNo.trim() : null,
          note: notes.trim() ? notes.trim() : null,
          extra_data: JSON.stringify(mergedExtra),
        });
        await applyFinanceAccountBalanceCorrection({
          accountId: editAccountId,
          targetLedgerBalance: targetLedger,
          signRule: meta.sign_rule,
          accountType: meta.account_type,
          currentLedgerBalance: meta.ledger_balance,
        });
        setSavePop(true);
        toast.success('已保存');
        router.back();
      } catch (e) {
        toast.error(toUserMessage(e, '保存失败，请稍后重试'));
      } finally {
        setSaving(false);
      }
      return;
    }

    const isLiability = isSelectedLiability;
    const signRule: -1 | 1 = isLiability ? -1 : 1;
    const accountTypeDb = isLiability ? 'liability' : 'asset';

    const customType = customTypeName.trim();
    if (accountType === 'custom' && !customType) {
      toast.warn('请输入自定义类型名称');
      return;
    }

    const normalizedBalanceText = balance.trim().replace(/[^\d.-]/g, '');
    const rawBalance = normalizedBalanceText ? Number(normalizedBalanceText) : 0;
    const absInitial = Number.isFinite(rawBalance) ? Math.abs(rawBalance) : NaN;
    if (!Number.isFinite(absInitial)) {
      toast.warn('请输入正确的数字金额');
      return;
    }

    setSaving(true);
    try {
      const now = Date.now();
      const random = Math.random().toString(16).slice(2);
      const accountId = `fa_${now}_${random}`;

      const extra = applyExtraFlags(
        {
          ui_account_type: accountType === 'custom' ? 'custom' : accountType,
          ui_custom_type_name: accountType === 'custom' ? customType : null,
          ui_is_liability: accountType === 'custom' ? customIsLiability : null,
          ui_icon_key: iconKey,
        },
        {
          excludeFromTotalAssets: !includeInTotalAssets,
          hideFromHome: !showOnHome,
          isLiability,
        },
      );

      await createFinanceAccount({
        id: accountId,
        name,
        account_no: accountNo.trim() ? accountNo.trim() : null,
        account_type: accountTypeDb,
        sign_rule: signRule,
        note: notes.trim() ? notes.trim() : null,
        extra_data: JSON.stringify(extra),
      });

      if (absInitial > 0) {
        const txnId = `ft_init_${now}_${random}`;
        await createFinanceTransaction({
          id: txnId,
          name: '初始余额',
          happened_at: formatFinanceHappenedAt(new Date()),
          account_id: accountId,
          transaction_type: isLiability ? 'expense' : 'income',
          amount: signRule * absInitial,
          note: null,
          extra_data: JSON.stringify({ reason: 'initial_balance' }),
        });
      }

      setSavePop(true);
      toast.success('已保存');
      router.back();
    } catch (e) {
      toast.error(toUserMessage(e, '保存失败，请稍后重试'));
    } finally {
      setSaving(false);
    }
  }, [
    accountName,
    accountNo,
    accountType,
    balance,
    customIsLiability,
    customTypeName,
    editAccountId,
    editSheetReady,
    iconKey,
    includeInTotalAssets,
    isEditMode,
    isSelectedLiability,
    notes,
    router,
    showOnHome,
  ]);

  const onDeleteAccount = React.useCallback(() => {
    if (!isEditMode || deleting || !editAccountId) return;
    const targetName = accountName.trim() || '该账户';
    Alert.alert('删除账户', `确认删除“${targetName}”吗？`, [
      { text: '取消', style: 'cancel' },
      {
        text: '删除',
        style: 'destructive',
        onPress: async () => {
          try {
            setDeleting(true);
            await deleteFinanceAccount(editAccountId);
            await clearFinanceLastUsedAccountIfDeleted(editAccountId);
            toast.success('已删除');
            router.back();
          } catch (err) {
            console.warn('Failed to delete finance account:', err);
            toast.error(toUserMessage(err, '删除失败，请稍后重试'));
          } finally {
            setDeleting(false);
          }
        },
      },
    ]);
  }, [accountName, deleting, editAccountId, isEditMode, router]);

  const handleBalanceChange = React.useCallback((textValue: string) => {
    let s = textValue.replace(/[^\d.-]/g, '');
    const negative = s.startsWith('-');
    s = s.replace(/-/g, '');
    const dot = s.indexOf('.');
    if (dot !== -1) {
      s = s.slice(0, dot + 1) + s.slice(dot + 1).replace(/\./g, '');
    }
    if (negative) s = `-${s}`;
    setBalance(s);
  }, []);

  const hasAccountsForCustomType = React.useCallback(async (typeName: string) => {
    const targetTypeName = typeName.trim();
    if (!targetTypeName) return false;
    const accounts = await getFinanceAccounts();
    return accounts.some((acc) => {
      if (!acc.extra_data) return false;
      try {
        const raw = JSON.parse(acc.extra_data) as unknown;
        if (!raw || typeof raw !== 'object') return false;
        const obj = raw as Record<string, unknown>;
        const uiType = obj.ui_account_type;
        const uiCustomTypeName = typeof obj.ui_custom_type_name === 'string' ? obj.ui_custom_type_name.trim() : '';
        return uiType === 'custom' && uiCustomTypeName === targetTypeName;
      } catch {
        return false;
      }
    });
  }, []);

  const confirmDeleteCustomType = React.useCallback(
    (typeName: string, isLiabilityType: boolean) => {
      void (async () => {
        try {
          const hasRelatedAccounts = await hasAccountsForCustomType(typeName);
          if (hasRelatedAccounts) {
            toast.warn(`“${typeName}”下已有账户，请先删除或转移账户后再试`);
            return;
          }

          Alert.alert('删除自定义类型', `确认删除“${typeName}”吗？`, [
            { text: '取消', style: 'cancel' },
            {
              text: '删除',
              style: 'destructive',
              onPress: async () => {
                try {
                  await deleteFinanceAccountTypeByName(typeName);
                  removeCustomAccountTypeOption(typeName);
                  await reloadCustomTypes();
                  if (accountType === 'custom' && customTypeName === typeName) {
                    setAccountType('bank');
                    setCustomTypeName('');
                    setCustomIsLiability(false);
                  }
                  toast.success('已删除');
                } catch (e) {
                  console.warn('删除自定义类型失败:', e);
                  toast.error(toUserMessage(e, '删除失败，请稍后重试'));
                }
              },
            },
          ]);
        } catch (e) {
          console.warn('校验自定义类型是否可删除失败:', e);
          toast.error(toUserMessage(e, '操作失败，请稍后重试'));
        }
      })();
      void isLiabilityType;
    },
    [accountType, customTypeName, hasAccountsForCustomType, reloadCustomTypes],
  );

  const typeChipsLocked = isEditMode;

  const saveBarBottom = 10 + Math.max(insets.bottom, 8);

  return {
    accountName,
    accountNo,
    accountType,
    accountTypeLabel,
    balance,
    bg,
    canExpandIcons,
    canSave,
    card,
    clay,
    closeCustomTypeModal,
    collapsedIconOptions,
    confirmDeleteCustomType,
    customIsLiability,
    customTypeModalOpen,
    customTypeName,
    customTypeOptions,
    deleting,
    editAccountId,
    editExtraBaselineRef,
    editLedgerMetaRef,
    editSheetReady,
    faint,
    ff,
    ffFonts,
    foldAnimate,
    handleBalanceChange,
    hasAccountsForCustomType,
    headerScrim,
    headerSub,
    headerTitle,
    iconCellLayout,
    iconGridGap,
    iconGridWidth,
    iconKey,
    iconOptionsToShow,
    iconPickerExpanded,
    includeInTotalAssets,
    insets,
    isDark,
    isEditMode,
    isSelectedLiability,
    line,
    modalIsLiability,
    modalSaving,
    modalTypeName,
    motionOn,
    notes,
    onDeleteAccount,
    onSave,
    onSaveCustomType,
    openCustomTypeModal,
    params,
    pine,
    refreshControl,
    reload,
    reloadCustomTypes,
    router,
    saveBarBottom,
    savePop,
    saving,
    setAccountName,
    setAccountNo,
    setAccountType,
    setBalance,
    setCustomIsLiability,
    setCustomTypeModalOpen,
    setCustomTypeName,
    setCustomTypeOptions,
    setDeleting,
    setEditSheetReady,
    setIconGridWidth,
    setIconKey,
    setIconPickerExpanded,
    setIncludeInTotalAssets,
    setModalIsLiability,
    setModalSaving,
    setModalTypeName,
    setNotes,
    setSavePop,
    setSaving,
    setShowOnHome,
    showOnHome,
    subtle,
    text,
    typeChipsLocked,
    wrapLoad,
  };
}
