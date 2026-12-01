/**
 * 财务页自动记账 handoff / 识图入账（2.B.3 巩固）。
 * 识别与写入走 lib/auto-ledger-runner；含相册/相机静默选图与账户匹配。
 */
import {
  cancelAutoLedgerJob,
  processAutoLedgerFromImage,
} from '@/lib/finance/auto-ledger-runner';
import {
  hideAutoLedgerToast,
  showAutoLedgerToast,
  subscribeAutoLedgerCompleted,
  subscribeAutoLedgerUiState,
  type AutoLedgerPendingRow,
} from '@/lib/finance/auto-ledger-events';
import { runInAutoLedgerSession } from '@/lib/finance/auto-ledger-session';
import { toast } from '@/lib/app-feedback';
import { resolveFinanceAccountForAutoLedgerWithDefaults } from '@/lib/finance/finance-account-match';
import type { FinanceAccountBalanceRow } from '@/lib/repositories/finance/finance.types';
import type { ParsedOneLiner } from '@/hooks/finance/finance-screen-helpers';
import * as ImagePicker from 'expo-image-picker';
import React from 'react';

export type UseFinanceAutoLedgerDeps = {
  markPageDirty: () => void;
  onLedgerCompleted: () => void;
  /** 取当前账户列表（与主 Hook financeAccountsRef 同步） */
  getAccounts: () => FinanceAccountBalanceRow[];
};

/** 自动记账 / 识图：按解析结果与最近使用账户匹配账户行。 */
export function pickAccountForAutoLedger(
  accounts: FinanceAccountBalanceRow[],
  parsed: Pick<ParsedOneLiner, 'transaction_type' | 'account_name' | 'payment_account_label'>,
  lastUsedAccountId: string | null,
): FinanceAccountBalanceRow | null {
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
}

export function useFinanceAutoLedger(deps: UseFinanceAutoLedgerDeps) {
  const { markPageDirty, onLedgerCompleted, getAccounts } = deps;

  const [pendingAutoLedgers, setPendingAutoLedgers] = React.useState<AutoLedgerPendingRow[]>([]);
  const [autoLedgerToastVisible, setAutoLedgerToastVisible] = React.useState(false);
  const [autoLedgerToastMessage, setAutoLedgerToastMessage] = React.useState('正在识别截图并记账…');
  const [isPickingImage, setIsPickingImage] = React.useState(false);

  React.useEffect(() => {
    return subscribeAutoLedgerUiState((state) => {
      setPendingAutoLedgers(state.pending);
      setAutoLedgerToastVisible(state.toastVisible);
      setAutoLedgerToastMessage(state.toastMessage);
    });
  }, []);

  React.useEffect(() => {
    return subscribeAutoLedgerCompleted(() => {
      markPageDirty();
      onLedgerCompleted();
    });
  }, [markPageDirty, onLedgerCompleted]);

  const cancelPendingAutoLedger = React.useCallback((pendingId: string) => {
    cancelAutoLedgerJob(pendingId);
    hideAutoLedgerToast();
  }, []);

  /** 相册/相机选图：静默识图入账（带 toast）。 */
  const processPickerAutoLedger = React.useCallback(
    async (
      imageDataUri: string,
      accounts: FinanceAccountBalanceRow[],
      message: string,
    ) => {
      showAutoLedgerToast(message);
      try {
        await runInAutoLedgerSession(() =>
          processAutoLedgerFromImage(imageDataUri, accounts, 'picker', { showAlerts: true }),
        );
      } finally {
        hideAutoLedgerToast();
      }
    },
    [],
  );

  /** FAB/快捷：从相册或相机选图后走静默自动记账。 */
  const handlePickImage = React.useCallback(
    async (source: 'library' | 'camera') => {
      if (isPickingImage) return;

      const accounts = getAccounts();
      if (!accounts.length) {
        toast.warn('当前还没有可用账户，请先前往资产页添加账户后再记账。');
        return;
      }

      setIsPickingImage(true);
      try {
        const pickerOptions = {
          mediaTypes: ImagePicker.MediaTypeOptions.Images,
          allowsEditing: false,
          quality: 0.85,
          base64: true,
        } as const;

        let result: ImagePicker.ImagePickerResult;
        if (source === 'library') {
          const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (!permission.granted) {
            toast.warn('需要相册权限才能选择图片记账。');
            return;
          }
          result = await ImagePicker.launchImageLibraryAsync(pickerOptions);
        } else {
          const permission = await ImagePicker.requestCameraPermissionsAsync();
          if (!permission.granted) {
            toast.warn('需要相机权限才能拍照记账。');
            return;
          }
          result = await ImagePicker.launchCameraAsync(pickerOptions);
        }

        if (result.canceled) return;

        const asset = result.assets[0];
        const b64 = asset?.base64;
        if (!b64) {
          toast.error('未能获取图片数据，请换一张图片重试。');
          return;
        }

        const mime = asset.mimeType?.trim() || 'image/jpeg';
        const imageDataUri = `data:${mime};base64,${b64}`;

        const message =
          source === 'camera' ? '正在识别拍摄图片并记账…' : '正在识别相册图片并记账…';
        await processPickerAutoLedger(imageDataUri, accounts, message);
      } catch (error) {
        console.warn('Failed to pick image for auto ledger:', error);
        toast.error('选择图片失败，请稍后重试。');
      } finally {
        setIsPickingImage(false);
      }
    },
    [getAccounts, isPickingImage, processPickerAutoLedger],
  );

  return {
    pendingAutoLedgers,
    autoLedgerToastVisible,
    autoLedgerToastMessage,
    isPickingImage,
    setIsPickingImage,
    cancelPendingAutoLedger,
    processPickerAutoLedger,
    handlePickImage,
    pickAccountForAutoLedger,
  };
}

export type FinanceAutoLedgerModel = ReturnType<typeof useFinanceAutoLedger>;
