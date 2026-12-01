/**
 * 道路节点编辑：「一句话更新节点」入口（纯展示）。
 */
import { HeroGradientFill } from '@/components/life-road/life-road-hub-widgets';
import { lifeRoadEditNodeStyles as styles } from '@/components/life-road/life-road-edit-node.styles';
import { FoldRiseIn } from '@/hooks/fold-motion';
import type { LifeRoadPalette } from '@/constants/life-road-theme';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

export type LifeRoadEditNodeAiHeroProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  enabled: boolean;
  onPress: () => void;
};

export function LifeRoadEditNodeAiHero({
  lr,
  motionOn,
  enabled,
  onPress,
}: LifeRoadEditNodeAiHeroProps) {
  return (
    <FoldRiseIn animate={motionOn} index={1} fromY={10}>
      <Pressable
        onPress={onPress}
        disabled={!enabled}
        style={({ pressed }) => [
          styles.aiHeroBtn,
          {
            backgroundColor: lr.roadDeep,
            opacity: !enabled ? 0.45 : pressed ? 0.92 : 1,
          },
        ]}>
        {/* RN-SVG 百分比宽高会失效，改用实测像素渐变 + 实底兜底 */}
        <HeroGradientFill from={lr.roadDeep} to={lr.roadDeepMid} />
        <View style={{ flex: 1, minWidth: 0, zIndex: 1 }}>
          <Text style={{ fontSize: 12, fontWeight: '600', color: '#F5F3E8' }}>
            一句话更新节点
          </Text>
          <Text style={{ fontSize: 10, color: '#A9C7B9', marginTop: 2 }}>
            自然语言解析状态与进度
          </Text>
        </View>
        <Text style={{ fontSize: 12, color: '#E0B072', zIndex: 1 }}>打开 →</Text>
      </Pressable>
    </FoldRiseIn>
  );
}
