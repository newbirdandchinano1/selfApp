/**
 * 编辑任务 · 标题/状态卡（1.G.4a）：图标/名称/字数/状态 chip。纯展示。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import { EntityIconPickerField } from '@/components/tasks/EntityIconPickerField';
import {
  EDIT_TASK_TITLE_MAX_LENGTH,
  editTaskFormStyles as styles,
} from '@/components/tasks/edit-task-form.styles';
import {
  resolveTaskStatusTone,
  useTaskStatusToneColors,
} from '@/components/tasks/task-status-tag';
import { DEFAULT_TODO_ICON } from '@/lib/constants/entity-icon-choices';
import type { TaskStatus } from '@/lib/repositories/tasks/task.types';
import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

/** 设计稿状态芯片（不含已完成；done 仍可在快照中保留） */
const STATUS_CHIPS: Array<{ key: Exclude<TaskStatus, 'done'>; label: string }> = [
  { key: 'doing', label: '进行中' },
  { key: 'todo', label: '待办' },
  { key: 'blocked', label: '受阻' },
  { key: 'cancelled', label: '已取消' },
  { key: 'shelved', label: '暂时搁置' },
];

export type EditTaskHeroPaneProps = {
  animate: boolean;
  loading: boolean;
  formBusy: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  entityIcon: string;
  onChangeIcon: (value: string) => void;
  title: string;
  onChangeTitle: (value: string) => void;
  titleFontFamily?: string;
  status: TaskStatus;
  onStatusChipPress: (next: Exclude<TaskStatus, 'done'>) => void;
  ink: string;
  faint: string;
};

export function EditTaskHeroPane({
  animate,
  loading,
  formBusy,
  foldCardBg,
  foldCardBorder,
  entityIcon,
  onChangeIcon,
  title,
  onChangeTitle,
  titleFontFamily,
  status,
  onStatusChipPress,
  ink,
  faint,
}: EditTaskHeroPaneProps) {
  const taskStatusTones = useTaskStatusToneColors();

  return (
    <FoldRiseIn animate={animate} index={0} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
      <View style={[styles.fcard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
        <View style={styles.titleRow}>
          <EntityIconPickerField
            compact
            value={entityIcon}
            onChange={onChangeIcon}
            fallback={DEFAULT_TODO_ICON}
            disabled={formBusy}
            accessibilityLabel="选择任务图标"
          />
          <View style={{ flex: 1 }}>
            <TextInput
              value={title}
              onChangeText={(t) => onChangeTitle(t.slice(0, EDIT_TASK_TITLE_MAX_LENGTH))}
              placeholder="任务名称"
              placeholderTextColor={faint}
              maxLength={EDIT_TASK_TITLE_MAX_LENGTH}
              multiline
              editable={!loading}
              style={[
                styles.foldTitleInput,
                { color: ink, fontFamily: titleFontFamily, opacity: loading ? 0.65 : 1 },
              ]}
            />
            <Text style={[styles.charCounter, { color: faint }]}>
              {title.length}/{EDIT_TASK_TITLE_MAX_LENGTH}
            </Text>
          </View>
        </View>
        <View style={styles.foldChipRow}>
          {STATUS_CHIPS.map((chip) => {
            const active = status === chip.key;
            const toneColors = taskStatusTones[resolveTaskStatusTone(chip.key)];
            return (
              <Pressable
                key={chip.key}
                onPress={() => onStatusChipPress(chip.key)}
                disabled={loading || formBusy}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`任务状态：${chip.label}`}
                style={[
                  styles.fchip,
                  active
                    ? {
                        backgroundColor: toneColors.bg,
                        borderColor: toneColors.fg,
                      }
                    : null,
                  (loading || formBusy) && { opacity: 0.65 },
                ]}>
                <Text
                  style={[
                    styles.fchipText,
                    { color: active ? toneColors.fg : '#7C897E' },
                  ]}>
                  {chip.label}
                </Text>
              </Pressable>
            );
          })}
          {status === 'done' ? (
            <View
              style={[
                styles.fchip,
                {
                  backgroundColor: taskStatusTones.green.bg,
                  borderColor: taskStatusTones.green.fg,
                },
              ]}>
              <Text style={[styles.fchipText, { color: taskStatusTones.green.fg }]}>
                已完成
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </FoldRiseIn>
  );
}
