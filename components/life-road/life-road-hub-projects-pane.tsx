/**
 * Hub：未归入道路横幅（本月项目列表已从工作台移除）。
 */
import { lifeRoadHubStyles as styles } from '@/components/life-road/life-road-hub.styles';
import type { LifeRoadPalette } from '@/constants/life-road-theme';
import React from 'react';
import { Pressable, Text } from 'react-native';

export type LifeRoadHubProjectsPaneProps = {
  lr: LifeRoadPalette;
  unplannedCount: number;
  onManageUnplanned: () => void;
};

export function LifeRoadHubProjectsPane({
  lr,
  unplannedCount,
  onManageUnplanned,
}: LifeRoadHubProjectsPaneProps) {
  if (unplannedCount <= 0) return null;

  return (
    <Pressable
      onPress={onManageUnplanned}
      style={[styles.unplannedBanner, { borderColor: lr.line, backgroundColor: lr.card }]}>
      <Text style={{ flex: 1, fontSize: 12, color: lr.ink }}>
        有 <Text style={{ fontWeight: '600' }}>{unplannedCount}</Text> 个项目未归入道路
      </Text>
      <Text style={{ fontSize: 11, fontWeight: '500', color: lr.amber }}>在全景中管理 →</Text>
    </Pressable>
  );
}
