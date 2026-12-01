/**
 * 编辑任务 · 子任务卡（1.G.4a）：子任务列表 + 新建入口。纯展示。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import { editTaskFormStyles as styles } from '@/components/tasks/edit-task-form.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

export type EditTaskSubtaskItem = {
  id: string;
  title: string;
  done: boolean;
  priority?: string;
  priorityLabel?: string;
};

function priorityShortLabel(priorityText?: string): string {
  const value = (priorityText ?? '').trim();
  if (value.includes('紧急重要') && !value.includes('不')) return 'P1';
  if (value.includes('紧急不重要')) return 'P2';
  if (value.includes('不紧急重要')) return 'P3';
  if (value.includes('不紧急不重要')) return 'P4';
  return '';
}

export type EditTaskSubtasksPaneProps = {
  animate: boolean;
  loading: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  taskFrogAssigned: boolean;
  subtasks: EditTaskSubtaskItem[];
  incompleteSubtaskCount: number;
  onOpenAddSubtask: () => void;
  onOpenSubtask: (id: string) => void;
  ink2: string;
  faint: string;
  frog: string;
  onPond: string;
  monoFontFamily?: string;
};

export function EditTaskSubtasksPane({
  animate,
  loading,
  foldCardBg,
  foldCardBorder,
  taskFrogAssigned,
  subtasks,
  incompleteSubtaskCount,
  onOpenAddSubtask,
  onOpenSubtask,
  ink2,
  faint,
  frog,
  onPond,
  monoFontFamily,
}: EditTaskSubtasksPaneProps) {
  return (
    <FoldRiseIn animate={animate} index={3} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
      <View
        style={[
          styles.fcard,
          styles.fcardTight,
          { backgroundColor: foldCardBg, borderColor: foldCardBorder },
        ]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 3 }}>
          <Text style={{ fontSize: 12, fontWeight: '800', color: '#5B6A5D' }}>子任务</Text>
          <Text style={{ fontSize: 10, color: '#9AA49B' }}>
            {subtasks.length > 0 ? `${incompleteSubtaskCount} 未完成` : '可拆成更小步骤'}
          </Text>
          <Pressable
            onPress={onOpenAddSubtask}
            disabled={loading || taskFrogAssigned}
            hitSlop={8}
            style={{
              marginLeft: 'auto',
              opacity: loading || taskFrogAssigned ? 0.45 : 1,
            }}>
            <Text style={{ fontSize: 11, color: '#6F856B', fontWeight: '600' }}>＋ 新建</Text>
          </Pressable>
        </View>
        {taskFrogAssigned ? (
          <Text style={{ fontSize: 10, color: faint, marginBottom: 6 }}>
            已指派到日程，请先取消指派再新增子任务
          </Text>
        ) : null}

        {subtasks.map((s) => {
          const tp = priorityShortLabel(s.priority || s.priorityLabel);
          return (
            <Pressable
              key={s.id}
              onPress={() => onOpenSubtask(s.id)}
              style={({ pressed }) => [styles.trow, { opacity: pressed ? 0.86 : 1 }]}>
              <View
                style={[
                  styles.cb,
                  {
                    borderColor: s.done ? frog : '#C8D1C0',
                    backgroundColor: s.done ? frog : 'rgba(255,255,255,0.5)',
                  },
                ]}>
                {s.done ? <MaterialIcons name="check" size={10} color={onPond} /> : null}
              </View>
              <Text
                style={[
                  styles.tn,
                  {
                    color: s.done ? '#A8AFA6' : ink2,
                    textDecorationLine: s.done ? 'line-through' : 'none',
                  },
                ]}
                numberOfLines={1}>
                {s.title}
              </Text>
              {tp ? (
                <Text style={[styles.tp, { color: faint, fontFamily: monoFontFamily }]}>{tp}</Text>
              ) : null}
            </Pressable>
          );
        })}

        {subtasks.length === 0 ? (
          <View style={[styles.emptySubtaskRow, { borderColor: foldCardBorder }]}>
            <MaterialIcons name="playlist-add-check" size={16} color={faint} />
            <Text style={{ fontSize: 12, color: faint, flex: 1 }}>暂无子任务</Text>
          </View>
        ) : null}
      </View>
    </FoldRiseIn>
  );
}
