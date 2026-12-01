/**
 * 编辑项目 · 优先级卡（1.G.2a）：艾森豪威尔四象限。纯展示。
 */
import type { TaskPriorityKey } from '@/components/composer';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { editProjectFormStyles as styles } from '@/components/tasks/edit-project-form.styles';
import { TaskFoldPriorityGrid } from '@/components/tasks/task-fold-priority-grid';
import React from 'react';
import { View } from 'react-native';

export type EditProjectPriorityPaneProps = {
  animate: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  priority: TaskPriorityKey;
  onChangePriority: (value: TaskPriorityKey) => void;
  lockNonUrgent: boolean;
};

export function EditProjectPriorityPane({
  animate,
  foldCardBg,
  foldCardBorder,
  priority,
  onChangePriority,
  lockNonUrgent,
}: EditProjectPriorityPaneProps) {
  return (
    <FoldRiseIn animate={animate} index={2} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
      <View style={[styles.fcard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
        <TaskFoldPriorityGrid
          value={priority}
          onChange={onChangePriority}
          subtitle="改判后下属任务同步移动"
          lockNonUrgent={lockNonUrgent}
        />
      </View>
    </FoldRiseIn>
  );
}
