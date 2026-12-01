/**
 * 编辑任务 · 日程 + 优先级卡（1.G.4a）：日程按钮 + 四象限/项目锁定优先级。纯展示。
 */
import type { TaskPriorityKey } from '@/components/composer';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { editTaskFormStyles as styles } from '@/components/tasks/edit-task-form.styles';
import { TaskFoldPriorityGrid } from '@/components/tasks/task-fold-priority-grid';
import { isTaskShelvedStatus, type TaskStatus } from '@/hooks/bridges/repositories/tasks/task.types';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

function priorityKeyToLabel(key: TaskPriorityKey): string {
  if (key === 'urgent-important') return '紧急重要';
  if (key === 'urgent-not-important') return '紧急不重要';
  if (key === 'not-urgent-important') return '不紧急重要';
  return '不紧急不重要';
}

export type EditTaskSchedulePriorityPaneProps = {
  animate: boolean;
  loading: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  status: TaskStatus;
  scheduleBtnBg: string;
  deadlineText: string;
  reminderText: string;
  repeatText: string;
  inheritsProjectSchedule: boolean;
  onOpenSchedule: () => void;
  inheritsProjectPriority: boolean;
  projectPriorityLabel: string;
  priority: TaskPriorityKey;
  onChangePriority: (value: TaskPriorityKey) => void;
  lockNonUrgent: boolean;
  ink2: string;
  faint: string;
  lily2: string;
};

export function EditTaskSchedulePriorityPane({
  animate,
  loading,
  foldCardBg,
  foldCardBorder,
  status,
  scheduleBtnBg,
  deadlineText,
  reminderText,
  repeatText,
  inheritsProjectSchedule,
  onOpenSchedule,
  inheritsProjectPriority,
  projectPriorityLabel,
  priority,
  onChangePriority,
  lockNonUrgent,
  ink2,
  faint,
  lily2,
}: EditTaskSchedulePriorityPaneProps) {
  const shelved = isTaskShelvedStatus(status);

  return (
    <FoldRiseIn animate={animate} index={1} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
      <View
        style={[
          styles.fcard,
          styles.fcardTight,
          { backgroundColor: foldCardBg, borderColor: foldCardBorder },
        ]}>
        <Pressable
          onPress={onOpenSchedule}
          disabled={loading || inheritsProjectSchedule || shelved}
          accessibilityRole="button"
          accessibilityLabel="修改日程"
          style={({ pressed }) => [
            styles.calendarbtn,
            {
              borderColor: 'rgba(216,205,187,0.8)',
              backgroundColor: scheduleBtnBg,
              opacity:
                loading || shelved
                  ? 0.65
                  : pressed && !inheritsProjectSchedule
                    ? 0.88
                    : 1,
            },
          ]}>
          <View style={[styles.calic, { backgroundColor: lily2 }]}>
            <MaterialIcons name="event" size={16} color="#64805D" />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.calMain, { color: '#59685E' }]} numberOfLines={1}>
              {shelved ? '搁置中 · 暂无日程' : deadlineText || '设置日期 / 时间'}
            </Text>
            <Text style={[styles.calSub, { color: faint }]} numberOfLines={1}>
              {shelved
                ? '改回其他状态后可再设置'
                : [reminderText, repeatText].filter(Boolean).join(' · ') ||
                  (inheritsProjectSchedule ? '继承项目日程' : '提醒 / 重复可选')}
            </Text>
          </View>
          {inheritsProjectSchedule || shelved ? (
            <MaterialIcons name="lock-outline" size={14} color="#A4ADA3" />
          ) : (
            <Text style={{ fontSize: 11, color: '#8C998E' }}>修改 ›</Text>
          )}
        </Pressable>

        <View style={{ marginTop: 4 }}>
          {inheritsProjectPriority ? (
            <>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#5B6A5D' }}>优先级</Text>
                <Text style={{ fontSize: 10, color: faint, flex: 1 }}>与项目一致，不可单独改判</Text>
              </View>
              <View style={[styles.frow, { minHeight: 32 }]}>
                <Text style={[styles.frowValBold, { color: ink2, flex: 1 }]}>
                  {projectPriorityLabel || priorityKeyToLabel(priority) || '未设置'}
                </Text>
                <MaterialIcons name="lock-outline" size={14} color="#A4ADA3" />
              </View>
            </>
          ) : (
            <TaskFoldPriorityGrid
              value={priority}
              onChange={onChangePriority}
              subtitle="改判后本周四象限同步移动"
              lockNonUrgent={lockNonUrgent}
            />
          )}
        </View>
      </View>
    </FoldRiseIn>
  );
}
