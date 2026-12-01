/**
 * 任务折页主题 Hook（4.A.1：从 constants 迁出，公共层不再依赖 hooks）。
 */
import {
  TASK_FOLD_DARK,
  TASK_FOLD_LIGHT,
  taskFoldFonts,
  type TaskFoldPalette,
} from '@/constants/task-fold-theme';
import { useAppTheme } from '@/hooks/use-app-theme';

export function useTaskFoldTheme(): {
  tf: TaskFoldPalette;
  isDark: boolean;
  fonts: typeof taskFoldFonts;
} {
  const { isDark } = useAppTheme();
  return {
    tf: isDark ? TASK_FOLD_DARK : TASK_FOLD_LIGHT,
    isDark,
    fonts: taskFoldFonts,
  };
}
