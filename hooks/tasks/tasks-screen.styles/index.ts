/** TasksScreen 样式按窗格拆并剪死键（7.C.1） */
import { chromeStyles } from './chrome';
import { layoutStyles } from './layout';

export const tasksScreenStyles = {
  ...layoutStyles,
  ...chromeStyles,
} as const;
