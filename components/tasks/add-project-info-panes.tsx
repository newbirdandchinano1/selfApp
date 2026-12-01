/** 新建项目 · 创建后提示与同步提示卡（1.G.5）：纯展示文案块，下标由外部传入保持入场序。 */
import { MaterialIcons } from '@expo/vector-icons';
import { FoldRiseIn } from '@/hooks/fold-motion';
import React from 'react';
import { Text, View } from 'react-native';

type AddProjectHintPaneCommonProps = {
  animate: boolean;
  index: number;
  faint: string;
  ink2: string;
};

export type AddProjectCreateAfterPaneProps = AddProjectHintPaneCommonProps & {
  text: string;
};

export function AddProjectCreateAfterPane({
  animate,
  index,
  text,
  faint,
  ink2,
}: AddProjectCreateAfterPaneProps) {
  return (
    <FoldRiseIn animate={animate} index={index} duration={520} staggerMs={42} fromY={8} holdHidden={animate}>
      <View style={{ borderRadius: 10, paddingHorizontal: 10, paddingVertical: 8 }}>
        <Text style={{ fontSize: 12, color: faint, lineHeight: 18 }}>
          <Text style={{ fontWeight: '800', color: '#546A58' }}>创建后</Text>
          {' · '}
          {text}
        </Text>
      </View>
    </FoldRiseIn>
  );
}

export type AddProjectSyncHintPaneProps = AddProjectHintPaneCommonProps & {};

export function AddProjectSyncHintPane({
  animate,
  index,
  faint,
  ink2,
}: AddProjectSyncHintPaneProps) {
  return (
    <FoldRiseIn animate={animate} index={index} duration={520} staggerMs={42} fromY={8} holdHidden={animate}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 5, paddingTop: 6, paddingLeft: 4 }}>
        <MaterialIcons name="sync" size={13} color={faint} />
        <Text style={{ fontSize: 11, color: faint }}>创建时会先写本机，联网后再同步。</Text>
      </View>
    </FoldRiseIn>
  );
}
