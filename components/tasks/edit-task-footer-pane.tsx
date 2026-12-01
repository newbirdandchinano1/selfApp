/**
 * 编辑任务 · 页脚（1.G.4b）：删除任务入口。纯展示。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import { editTaskFormStyles as styles } from '@/components/tasks/edit-task-form.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text } from 'react-native';

export type EditTaskFooterPaneProps = {
  animate: boolean;
  formBusy: boolean;
  isDark: boolean;
  onDelete: () => void;
  clay: string;
  clay2: string;
};

export function EditTaskFooterPane({
  animate,
  formBusy,
  isDark,
  onDelete,
  clay,
  clay2,
}: EditTaskFooterPaneProps) {
  return (
    <FoldRiseIn animate={animate} index={5} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
      <Pressable
        onPress={onDelete}
        disabled={formBusy}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.deleteGhost,
          {
            borderColor: isDark ? 'rgba(224,139,109,0.45)' : '#E2C5B9',
            backgroundColor: isDark ? clay2 : 'rgba(247,230,222,0.5)',
            opacity: formBusy ? 0.55 : pressed ? 0.82 : 1,
          },
        ]}>
        <MaterialIcons name="delete-outline" size={16} color={isDark ? clay : '#A56547'} />
        <Text style={[styles.deleteGhostText, { color: isDark ? clay : '#A56547' }]}>
          删除任务
        </Text>
      </Pressable>
    </FoldRiseIn>
  );
}
