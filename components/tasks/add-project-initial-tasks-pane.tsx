/** 新建项目 · 初始任务卡（1.G.5）。纯展示。 */
import { MaterialIcons } from '@expo/vector-icons';
import { FoldRiseIn } from '@/hooks/fold-motion';
import {
  addProjectFormStyles as styles,
} from '@/components/tasks/add-project-form.styles';import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

type InitialTaskDraft = { id: string; title: string };

export type AddProjectInitialTasksPaneProps = {
  animate: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  creating: boolean;
  initialTasks: InitialTaskDraft[];
  priorityShort: string | null;
  onStartAdd: () => void;
  onRemove: (id: string) => void;
  addingInitialTask: boolean;
  draftInitialTitle: string;
  onChangeDraft: (value: string) => void;
  onCommitDraft: () => void;
  draftInputRef: React.RefObject<React.ElementRef<typeof TextInput>> | null;
  faint: string;
  ink2: string;
  pond: string;
  line2: string;
};

export function AddProjectInitialTasksPane({
  animate,
  foldCardBg,
  foldCardBorder,
  creating,
  initialTasks,
  priorityShort,
  onStartAdd,
  onRemove,
  addingInitialTask,
  draftInitialTitle,
  onChangeDraft,
  onCommitDraft,
  draftInputRef,
  faint,
  ink2,
  pond,
  line2,
}: AddProjectInitialTasksPaneProps) {
  const local = StyleSheet.create({
    badge: {
      width: 16,
      height: 16,
      borderRadius: 5,
      borderWidth: StyleSheet.hairlineWidth,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: 'rgba(79,124,81,0.08)',
      borderColor: line2,
    },
  });

  return (
    <FoldRiseIn animate={animate} index={6} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
      <View
        style={[
          styles.fcard,
          styles.fcardTight,
          { backgroundColor: foldCardBg, borderColor: foldCardBorder },
        ]}>
        <View style={styles.initialHead}>
          <Text style={{ fontSize: 13, fontWeight: '800', color: '#5B6A5D' }}>初始任务</Text>
          <Text style={{ fontSize: 10, color: faint, flex: 1 }}>可选 · 创建后仍可编辑</Text>
          <Pressable
            onPress={onStartAdd}
            disabled={creating}
            hitSlop={8}
            style={({ pressed }) => ({ opacity: creating ? 0.5 : pressed ? 0.75 : 1 })}>
            <Text style={{ fontSize: 11, color: '#6F856B', fontWeight: '600' }}>＋ 添加</Text>
          </Pressable>
        </View>
        {initialTasks.length === 0 && !addingInitialTask ? (
          <Text style={{ fontSize: 12, color: faint, paddingVertical: 6, paddingHorizontal: 2 }}>
            创建时可顺手记下首批叶子任务
          </Text>
        ) : null}
        {initialTasks.map((task) => (
          <View key={task.id} style={styles.trow}>
            <View style={[styles.cb, { borderColor: line2 }]}>
              <MaterialIcons name="check" size={11} color={faint} />
            </View>
            <Text style={[styles.tn, { color: ink2 }]} numberOfLines={2}>
              {task.title}
            </Text>
            {priorityShort ? <Text style={[styles.tp, { color: faint }]}>{priorityShort}</Text> : null}
            <Pressable
              onPress={() => onRemove(task.id)}
              disabled={creating}
              hitSlop={8}
              accessibilityLabel="移除初始任务">
              <MaterialIcons name="close" size={14} color={faint} />
            </Pressable>
          </View>
        ))}
        {addingInitialTask ? (
          <View style={styles.trow}>
            <View style={[local.badge]} />
            <TextInput
              ref={draftInputRef as React.RefObject<React.ElementRef<typeof TextInput>>}
              value={draftInitialTitle}
              onChangeText={(t) => onChangeDraft(t.slice(0, 80))}
              placeholder="任务名称…"
              placeholderTextColor={faint}
              autoFocus
              returnKeyType="done"
              onSubmitEditing={onCommitDraft}
              onBlur={onCommitDraft}
              editable={!creating}
              style={[styles.tnInput, { color: ink2 }]}
            />
            <Pressable onPress={onCommitDraft} hitSlop={8}>
              <Text style={{ fontSize: 11, color: pond, fontWeight: '700' }}>完成</Text>
            </Pressable>
          </View>
        ) : null}
      </View>
    </FoldRiseIn>
  );
}
