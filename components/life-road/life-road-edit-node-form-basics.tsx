/**
 * 道路节点编辑：状态 / 完成奖励（纯展示）。
 */
import { LifeRoadEditNodeFormCard } from '@/components/life-road/life-road-edit-node-chrome';
import { lifeRoadEditNodeStyles as styles } from '@/components/life-road/life-road-edit-node.styles';
import { RewardPointsStepper } from '@/components/ui/reward-points-stepper';
import { FoldRiseIn } from '@/hooks/fold-motion';
import type { LifeRoadPalette } from '@/constants/life-road-theme';
import {
  LIFE_ROAD_NODE_STATUS_LABELS,
  LIFE_ROAD_NODE_STATUS_VALUES,
  type LifeRoadNodeStatus,
} from '@/lib/life-road/life-road-node-model';
import { normalizeRewardPoints } from '@/lib/reward-points';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export type LifeRoadEditNodeFormBasicsProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  status: LifeRoadNodeStatus;
  rewardPointsText: string;
  onChangeStatus: (status: LifeRoadNodeStatus) => void;
  onChangeRewardPointsText: (text: string) => void;
};

export function LifeRoadEditNodeFormBasics({
  lr,
  motionOn,
  status,
  rewardPointsText,
  onChangeStatus,
  onChangeRewardPointsText,
}: LifeRoadEditNodeFormBasicsProps) {
  const rewardN = normalizeRewardPoints(rewardPointsText);

  return (
    <FoldRiseIn animate={motionOn} index={0} fromY={10}>
      <LifeRoadEditNodeFormCard lr={lr}>
        <View style={styles.fieldHead}>
          <Text style={{ fontSize: 11, fontWeight: '500', color: lr.sage }}>状态</Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
          {LIFE_ROAD_NODE_STATUS_VALUES.map((key) => {
            const on = status === key;
            return (
              <Pressable
                key={key}
                onPress={() => onChangeStatus(key)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={{
                  paddingHorizontal: 10,
                  paddingVertical: 6,
                  borderRadius: 8,
                  borderWidth: on ? 1.5 : StyleSheet.hairlineWidth,
                  borderColor: on ? lr.pine : lr.line,
                  backgroundColor: on ? lr.sage2 : lr.chip,
                }}>
                <Text
                  style={{
                    fontSize: 12,
                    fontWeight: on ? '700' : '500',
                    color: on ? lr.pine : lr.ink3,
                  }}>
                  {LIFE_ROAD_NODE_STATUS_LABELS[key]}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View
          style={{
            marginTop: 16,
            flexDirection: 'row',
            alignItems: 'center',
            gap: 10,
          }}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={{ fontSize: 11, fontWeight: '500', color: lr.sage }}>完成奖励</Text>
            <Text style={{ fontSize: 10, color: lr.muted2, marginTop: 2 }}>
              标记「已抵达」时结算
              {rewardN !== 0
                ? ` · ${rewardN > 0 ? '+' : ''}${rewardN}`
                : ''}
            </Text>
          </View>
          <RewardPointsStepper
            value={rewardPointsText}
            onChange={onChangeRewardPointsText}
            accessibilityLabel="节点完成奖励积分"
          />
        </View>
      </LifeRoadEditNodeFormCard>
    </FoldRiseIn>
  );
}
