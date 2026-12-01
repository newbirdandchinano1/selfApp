import { AiHabitNudgeSheet } from '@/components/tasks/ai-habit-nudge-sheet';
import { AiTaskFromImageSheet } from '@/components/tasks/ai-task-from-image-sheet';
import type { TaskAiHabitSummary } from '@/lib/ai-api-client';
import React from 'react';

export type TasksAiEntryShellProps = {
  habitNudgeVisible: boolean;
  onCloseHabitNudge: () => void;
  todayYmd: string;
  habitNudgeItems: TaskAiHabitSummary[];
  onOpenHabit: (habitId: string) => void;
  taskFromImageVisible: boolean;
  onCloseTaskFromImage: () => void;
  onTaskFromImageCreated: () => void;
};

/**
 * 任务页 AI 入口壳：挂载习惯催促 / 拍照建任务 Sheet。
 * 不含 AI 业务实现；visible 与回调由页组装。
 */
export function TasksAiEntryShell({
  habitNudgeVisible,
  onCloseHabitNudge,
  todayYmd,
  habitNudgeItems,
  onOpenHabit,
  taskFromImageVisible,
  onCloseTaskFromImage,
  onTaskFromImageCreated,
}: TasksAiEntryShellProps) {
  return (
    <>
      <AiHabitNudgeSheet
        visible={habitNudgeVisible}
        onClose={onCloseHabitNudge}
        todayYmd={todayYmd}
        habits={habitNudgeItems}
        onOpenHabit={onOpenHabit}
      />
      <AiTaskFromImageSheet
        visible={taskFromImageVisible}
        onClose={onCloseTaskFromImage}
        onCreated={onTaskFromImageCreated}
      />
    </>
  );
}
