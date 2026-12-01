/** 新建项目 · 底部创建按钮卡（1.G.5）。纯展示。 */
import { MaterialIcons } from '@expo/vector-icons';
import {
  addProjectFormStyles as styles,
} from '@/components/tasks/add-project-form.styles';import React from 'react';
import { Pressable, Text, View } from 'react-native';

export type AddProjectFooterPaneProps = {
  creating: boolean;
  onCreate: () => void;
  footPad: number;
  paper: string;
  pond: string;
  onPond: string;
  faint: string;
};

export function AddProjectFooterPane({
  creating,
  onCreate,
  footPad,
  paper,
  pond,
  onPond,
  faint,
}: AddProjectFooterPaneProps) {
  return (
    <View style={[styles.foldFoot, { paddingBottom: footPad, backgroundColor: paper }]}>
      <Pressable
        onPress={onCreate}
        disabled={creating}
        style={({ pressed }) => [
          styles.foldPrimary,
          {
            backgroundColor: pond,
            opacity: creating ? 0.65 : pressed ? 0.9 : 1,
          },
        ]}>
        <MaterialIcons name="eco" size={18} color={onPond} />
        <Text style={[styles.foldPrimaryText, { color: onPond }]}>
          {creating ? '创建中…' : '创建项目'}
        </Text>
      </Pressable>
      <Text style={{ textAlign: 'center', fontSize: 11, color: faint, marginTop: 6 }}>
        创建后可继续添加任务树
      </Text>
    </View>
  );
}
