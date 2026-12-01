/**
 * 编辑项目 · Hero 卡（1.G.2a）：图标/名称/状态 chip/进度/日程/分类。纯展示。
 */
import { taskPriorityKeyToNumber, type TaskPriorityKey } from '@/components/composer';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { EntityIconPickerField } from '@/components/tasks/EntityIconPickerField';
import {
  EDIT_PROJECT_FROW_BORDER,
  EDIT_PROJECT_TITLE_MAX_LENGTH,
  editProjectFormStyles as styles,
} from '@/components/tasks/edit-project-form.styles';
import { FoldProgressBar } from '@/components/tasks/fold-progress-bar';
import { FoldProgressRing } from '@/components/tasks/fold-progress-ring';
import {
  resolveTaskStatusTone,
  useTaskStatusToneColors,
} from '@/components/tasks/task-status-tag';
import { DEFAULT_PROJECT_ICON } from '@/lib/constants/entity-icon-choices';
import type { ProjectStatus } from '@/lib/repositories/projects/project.types';
import React from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';

const STATUS_CHIPS: Array<{ key: Exclude<ProjectStatus, 'done'>; label: string }> = [
  { key: 'doing', label: '进行中' },
  { key: 'todo', label: '待办' },
  { key: 'blocked', label: '受阻' },
  { key: 'cancelled', label: '已放弃' },
  { key: 'shelved', label: '暂时搁置' },
];

function formatTaskPriorityShort(priority: number): string {
  if (priority >= 4) return 'P1';
  if (priority === 3) return 'P2';
  if (priority === 2) return 'P3';
  if (priority === 1) return 'P4';
  return '';
}

export type EditProjectHeroPaneProps = {
  animate: boolean;
  formBusy: boolean;
  loading: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  entityIcon: string;
  onChangeIcon: (value: string) => void;
  title: string;
  onChangeTitle: (value: string) => void;
  titleFontFamily?: string;
  monoFontFamily?: string;
  priority: TaskPriorityKey;
  prereqFirstLabel: string | null;
  prereqExtraCount: number;
  progress: { total: number; done: number; ratio: number };
  status: ProjectStatus;
  onStatusChipPress: (key: Exclude<ProjectStatus, 'done'>) => void;
  frogLeafCount: number;
  rewardN: number;
  hasChildTasks: boolean;
  onPlaceOnSchedule: () => void;
  deadlineText: string;
  reminderText: string;
  repeatText: string;
  onOpenSchedule: () => void;
  selectedCategoryName: string;
  onOpenCategory: () => void;
  ink2: string;
  pond: string;
  faint: string;
  frog: string;
  rose: string;
};

export function EditProjectHeroPane({
  animate,
  formBusy,
  loading,
  foldCardBg,
  foldCardBorder,
  entityIcon,
  onChangeIcon,
  title,
  onChangeTitle,
  titleFontFamily,
  monoFontFamily,
  priority,
  prereqFirstLabel,
  prereqExtraCount,
  progress,
  status,
  onStatusChipPress,
  frogLeafCount,
  rewardN,
  hasChildTasks,
  onPlaceOnSchedule,
  deadlineText,
  reminderText,
  repeatText,
  onOpenSchedule,
  selectedCategoryName,
  onOpenCategory,
  ink2,
  pond,
  faint,
  frog,
  rose,
}: EditProjectHeroPaneProps) {
  const taskStatusTones = useTaskStatusToneColors();
  const frowBorder = EDIT_PROJECT_FROW_BORDER;

  return (
    <FoldRiseIn animate={animate} index={0} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
      <View style={[styles.fcard, { backgroundColor: foldCardBg, borderColor: foldCardBorder }]}>
        <View style={styles.heroRow}>
          <EntityIconPickerField
            compact
            value={entityIcon}
            onChange={onChangeIcon}
            fallback={DEFAULT_PROJECT_ICON}
            disabled={formBusy}
            accessibilityLabel="选择项目图标"
          />
          <View style={{ flex: 1, minWidth: 0 }}>
            <TextInput
              value={title}
              onChangeText={(t) => onChangeTitle(t.slice(0, EDIT_PROJECT_TITLE_MAX_LENGTH))}
              placeholder="项目名称"
              placeholderTextColor={faint}
              multiline
              editable={!formBusy}
              maxLength={EDIT_PROJECT_TITLE_MAX_LENGTH}
              style={[
                styles.foldTitleInput,
                { color: pond, fontFamily: titleFontFamily, opacity: loading ? 0.65 : 1 },
              ]}
            />
            <Text style={{ fontSize: 11, color: faint, marginTop: 2 }} numberOfLines={1}>
              {[
                formatTaskPriorityShort(taskPriorityKeyToNumber(priority)),
                prereqFirstLabel
                  ? `前置：${prereqFirstLabel}${prereqExtraCount > 0 ? '…' : ''}`
                  : null,
              ]
                .filter(Boolean)
                .join(' · ') || '编辑项目'}
            </Text>
          </View>
          {progress.total > 0 ? (
            <FoldProgressRing ratio={progress.ratio} size={38} strokeWidth={3} color={rose} />
          ) : null}
        </View>
        <View style={styles.foldChipRow}>
          {STATUS_CHIPS.map((chip) => {
            const active = status === chip.key;
            const toneColors = taskStatusTones[resolveTaskStatusTone(chip.key)];
            return (
              <Pressable
                key={chip.key}
                onPress={() => onStatusChipPress(chip.key)}
                disabled={formBusy}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`项目状态：${chip.label}`}
                style={[
                  styles.fchip,
                  active
                    ? {
                        backgroundColor: toneColors.bg,
                        borderColor: toneColors.fg,
                      }
                    : null,
                  formBusy && { opacity: 0.65 },
                ]}>
                <Text style={[styles.fchipText, { color: active ? toneColors.fg : '#7C897E' }]}>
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
              <Text style={[styles.fchipText, { color: taskStatusTones.green.fg }]}>已完成</Text>
            </View>
          ) : null}
        </View>
        {progress.total > 0 ? (
          <View style={{ marginTop: 8 }}>
            <FoldProgressBar
              ratio={progress.ratio}
              height={4}
              colorFrom="#E3B39C"
              colorTo={rose}
            />
          </View>
        ) : null}
        <View style={styles.heroMeta}>
          <Text style={{ fontSize: 11, color: faint }}>
            {progress.total > 0 ? `${progress.done} / ${progress.total} 任务` : '暂无任务'}
          </Text>
          <Text style={styles.dot}>·</Text>
          <Text style={{ fontSize: 11, color: faint }}>
            {frogLeafCount > 0 ? `${frogLeafCount} 只青蛙已入格` : '未入格青蛙'}
          </Text>
          <Text style={styles.dot}>·</Text>
          <Text style={{ fontSize: 11, color: faint, fontFamily: monoFontFamily }}>
            {rewardN > 0 ? `+${rewardN}` : String(rewardN)} 积分
          </Text>
          {!hasChildTasks ? (
            <Pressable
              onPress={onPlaceOnSchedule}
              disabled={formBusy}
              hitSlop={8}
              style={{ marginLeft: 'auto', opacity: formBusy ? 0.55 : 1 }}>
              <Text style={{ fontSize: 11, color: frog, fontWeight: '700' }}>放入日程 ›</Text>
            </Pressable>
          ) : null}
        </View>

        <Pressable
          onPress={onOpenSchedule}
          disabled={formBusy}
          style={({ pressed }) => [
            styles.frow,
            frowBorder,
            { opacity: formBusy ? 0.65 : pressed ? 0.88 : 1 },
          ]}>
          <Text style={[styles.frowLab, { color: '#8A968C' }]}>日程</Text>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.frowValBold, { color: ink2 }]} numberOfLines={1}>
              {deadlineText || '未设置'}
            </Text>
            {reminderText || repeatText ? (
              <Text style={{ fontSize: 10, color: faint, marginTop: 1 }} numberOfLines={1}>
                {[reminderText, repeatText].filter(Boolean).join(' · ')}
              </Text>
            ) : null}
          </View>
          <Text style={{ fontSize: 11, color: '#6F856B' }}>选择 ›</Text>
        </Pressable>
        <Pressable
          onPress={onOpenCategory}
          disabled={formBusy}
          style={({ pressed }) => [
            styles.frow,
            frowBorder,
            { opacity: formBusy ? 0.65 : pressed ? 0.88 : 1 },
          ]}>
          <Text style={[styles.frowLab, { color: '#8A968C' }]}>分类</Text>
          <Text style={[styles.frowValBold, { color: ink2, flex: 1 }]} numberOfLines={1}>
            {selectedCategoryName || '未分类'}
          </Text>
          <Text style={{ fontSize: 11, color: '#6F856B' }}>选择 ›</Text>
        </Pressable>
      </View>
    </FoldRiseIn>
  );
}
