/**
 * 全景：总方向 Hero（TRUE NORTH）。
 */
import {
  HeroGradientFill,
} from '@/components/life-road/life-road-hub-chrome';
import { lifeRoadPanoramaStyles as styles } from '@/components/life-road/life-road-panorama.styles';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { lifeRoadType, type LifeRoadPalette } from '@/constants/life-road-theme';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

export type LifeRoadPanoramaNorthProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  directionBody: string;
  keywords: string[];
  onPressDirection: () => void;
};

export function LifeRoadPanoramaNorth({
  lr,
  motionOn,
  directionBody,
  keywords,
  onPressDirection,
}: LifeRoadPanoramaNorthProps) {
  return (
    <FoldRiseIn animate={motionOn} index={2} fromY={10}>
      <Pressable
        onPress={onPressDirection}
        style={[styles.northHero, { backgroundColor: lr.roadDeep }]}>
        <HeroGradientFill from={lr.roadDeep} to={lr.roadDeepMid} />
        <View style={[styles.northHead, styles.heroFg]}>
          <Text style={[lifeRoadType.kickerTiny, { color: '#E0B072' }]}>
            TRUE NORTH · 总方向
          </Text>
          <Text style={{ fontSize: 11, color: '#A9C7B9' }}>编辑</Text>
        </View>
        <Text
          style={[
            lifeRoadType.serifNorth,
            styles.heroFg,
            { color: '#F5F3E8', marginTop: 8 },
          ]}>
          {directionBody || '点击写下你的总方向'}
        </Text>
        {keywords.length > 0 ? (
          <View style={[styles.keywordRow, styles.heroFg]}>
            {keywords.map((k) => (
              <Text key={k} style={{ fontSize: 11, color: '#A9C7B9' }}>
                # {k}
              </Text>
            ))}
          </View>
        ) : null}
      </Pressable>
    </FoldRiseIn>
  );
}
