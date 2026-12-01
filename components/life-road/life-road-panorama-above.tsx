/**
 * 全景：「今年之上」更远 / 多年坐标卡。
 */
import { EditorialStatus } from '@/components/life-road/life-road-hub-chrome';
import { lifeRoadPanoramaStyles as styles } from '@/components/life-road/life-road-panorama.styles';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { lifeRoadType, type LifeRoadPalette } from '@/constants/life-road-theme';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

export type LifeRoadPanoramaAboveProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  nodes: LifeRoadNodeRow[];
  onCreateFarther: () => void;
  onCreateMulti: () => void;
  onPressNode: (node: LifeRoadNodeRow) => void;
};

export function LifeRoadPanoramaAbove({
  lr,
  motionOn,
  nodes,
  onCreateFarther,
  onCreateMulti,
  onPressNode,
}: LifeRoadPanoramaAboveProps) {
  return (
    <FoldRiseIn animate={motionOn} index={3} fromY={10}>
      <View style={styles.aboveSection}>
        <View style={styles.aboveHead}>
          <Text style={[lifeRoadType.kickerTiny, { color: lr.sage }]}>ABOVE · 今年之上</Text>
          <View style={{ flexDirection: 'row', gap: 14 }}>
            <Pressable onPress={onCreateFarther} hitSlop={8}>
              <Text style={{ fontSize: 11, color: lr.sage }}>+ 更远</Text>
            </Pressable>
            <Pressable onPress={onCreateMulti} hitSlop={8}>
              <Text style={{ fontSize: 11, color: lr.sage }}>+ 多年</Text>
            </Pressable>
          </View>
        </View>
        {nodes.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 12, paddingVertical: 2 }}>
            {nodes.map((n) => (
              <Pressable
                key={n.id}
                onPress={() => onPressNode(n)}
                style={[
                  styles.aboveCard,
                  { borderColor: lr.line, backgroundColor: lr.card },
                ]}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                  }}>
                  <Text style={[lifeRoadType.kickerTiny, { color: lr.sage }]}>
                    {n.kind === 'farther' ? '更远' : '多年'}
                  </Text>
                  <EditorialStatus status={n.status} lr={lr} />
                </View>
                <Text
                  style={[
                    lifeRoadType.serifNorth,
                    { marginTop: 8, fontSize: 12, fontWeight: '700', color: lr.ink },
                  ]}
                  numberOfLines={2}>
                  {n.title}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : (
          <View
            style={[
              styles.emptySurface,
              { borderColor: lr.line, backgroundColor: lr.card },
            ]}>
            <Text style={{ fontSize: 12, color: lr.muted, textAlign: 'center' }}>
              可添加 3–10 年或更远坐标
            </Text>
          </View>
        )}
      </View>
    </FoldRiseIn>
  );
}
