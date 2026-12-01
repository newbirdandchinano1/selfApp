import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';
import {
  subscribeFinanceSheetOpen,
  useFinanceTransactionSheetController,
  type FinanceSheetLaunchIntent,
} from '@/hooks/bridges/finance-transaction-sheet/controller';
import React from 'react';
import { Modal } from 'react-native';

import { FinanceTransactionSheetBody } from './sheet-body';

function FinanceTransactionSheetModal({
  visible,
  launchIntent,
  onClose,
}: {
  visible: boolean;
  launchIntent: FinanceSheetLaunchIntent | null;
  onClose: () => void;
}) {
  const { isDark } = useFinanceFoldTheme();
  const controller = useFinanceTransactionSheetController({
    visible,
    launchIntent,
    onClose,
    onSaved: onClose,
    colorScheme: isDark ? 'dark' : 'light',
  });

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={controller.closeSheet}>
      <FinanceTransactionSheetBody c={controller} />
    </Modal>
  );
}

/**
 * 全局记账 Bottom Sheet：订阅 openFinanceSheet，自管可见性与 Modal。
 * 与 controller 组成两层：本视图 + `@/lib/finance-transaction-sheet/controller`。
 */
export function FinanceTransactionSheet() {
  const [visible, setVisible] = React.useState(false);
  const [launchIntent, setLaunchIntent] = React.useState<FinanceSheetLaunchIntent | null>(null);

  React.useEffect(() => {
    return subscribeFinanceSheetOpen((intent) => {
      setLaunchIntent(intent);
      setVisible(true);
    });
  }, []);

  const handleClose = React.useCallback(() => {
    setVisible(false);
    setLaunchIntent(null);
  }, []);

  if (!visible) return null;

  return (
    <FinanceTransactionSheetModal
      visible={visible}
      launchIntent={launchIntent}
      onClose={handleClose}
    />
  );
}
