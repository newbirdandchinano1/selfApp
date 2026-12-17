/** 5.B.2 Domain：任务状态色板 */
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';
import React from 'react';

export type TaskStatusTone = 'green' | 'amber' | 'gray' | 'rose' | 'pond';

export type ToneColors = { bg: string; fg: string };

export function useTaskStatusToneColors(): Record<TaskStatusTone, ToneColors> {
  const { tf, isDark } = useTaskFoldTheme();
  return React.useMemo(
    () => ({
      green: { bg: tf.lily2, fg: tf.frog },
      pond: { bg: tf.sage2, fg: isDark ? tf.pond : '#36594D' },
      amber: { bg: tf.amber2, fg: tf.amberInk },
      gray: { bg: isDark ? tf.paper3 : '#EAE6DC', fg: isDark ? tf.muted : '#777B75' },
      rose: { bg: tf.rose2, fg: tf.rose },
    }),
    [isDark, tf],
  );
}
