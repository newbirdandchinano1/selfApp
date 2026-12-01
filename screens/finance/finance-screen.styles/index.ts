/** FinanceScreen 样式按窗格拆（7.C.1） */
import { accountsStyles } from './accounts';
import { headerStyles } from './header';
import { layoutStyles } from './layout';
import { overlaysStyles } from './overlays';
import { quickRowStyles } from './quick-row';

export const styles = {
  ...layoutStyles,
  ...headerStyles,
  ...quickRowStyles,
  ...accountsStyles,
  ...overlaysStyles,
} as const;
