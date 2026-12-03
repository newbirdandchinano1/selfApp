/**
 * 道路节点编辑：标题 / 说明 / 状态 / 完成奖励（纯展示）。
 */
import { LifeRoadEditNodeFormCard } from '@/components/life-road/life-road-edit-node-chrome';
import { lifeRoadEditNodeStyles as styles } from '@/components/life-road/life-road-edit-node.styles';
import { RewardPointsStepper } from '@/components/ui/reward-points-stepper';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { lifeRoadType, type LifeRoadPalette } from '@/constants/life-road-theme';
import {
  LIFE_ROAD_NODE_STATUS_LABELS,
  LIFE_ROAD_NODE_STATUS_VALUES,
  LIFE_ROAD_NOTE_MAX,
  LIFE_ROAD_TITLE_MAX,
  type LifeRoadNodeStatus,
} from '@/lib/life-road/life-road-node-model';
import { normalizeRewardPoints } from '@/lib/reward-points';
import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export type LifeRoadEditNodeFormBasicsProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  title: string;
  note: string;
  status: LifeRoadNodeStatus;
  rewardPointsText: string;
  titleLen: number;
  noteLen: number;
  onChangeTitle: (text: string) => void;
  onChangeNote: (text: string) => void;
  onChangeStatus: (status: LifeRoadNodeStatus) => void;
  onChangeRewardPointsText: (text: string) => void;
};

export function LifeRoadEditNodeFormBasics({
  lr,
  motionOn,
  title,
  note,
  status,
  rewardPointsText,
  titleLen,
  noteLen,
  onChangeTitle,
  onChangeNote,
  onChangeStatus,
  onChangeRewardPointsText,
}: LifeRoadEditNodeFormBasicsProps) {
  const rewardN = normalizeRewardPoints(rewardPointsText);

  return (
    <FoldRiseIn animate={motionOn} index={0} fromY={10}>
      <LifeRoadEditNodeFormCard lr={lr}>
        <View style={styles.fieldHead}>
          <Text style={{ fontSize: 11, fontWeight: '500', color: lr.sage }}>标题 *</Text>
          <Text style={[lifeRoadType.monoTiny, { color: lr.sage }]}>
            {titleLen}/{LIFE_ROAD_TITLE_MAX}
          </Text>
        </View>
        <TextInput
          value={title}
          onChangeText={onChangeTitle}
          placeholder="这个节点叫什么？"
          placeholderTextColor={lr.muted2}
          style={[
            styles.titleInput,
            lifeRoadType.serifNorth,
            {
              color: lr.ink,
              borderBottomColor: lr.line,
              fontSize: 16,
              fontWeight: '700',
              backgroundColor: 'transparent',
            },
          ]}
        />

        <View style={[styles.fieldHead, { marginTop: 16 }]}>
          <Text style={{ fontSize: 11, fontWeight: '500', color: lr.sage }}>说明</Text>
          <Text style={[lifeRoadType.monoTiny, { color: lr.sage }]}>
            {noteLen}/{LIFE_ROAD_NOTE_MAX}
          </Text>
        </View>
        <TextInput
          value={note}
          onChangeText={onChangeNote}
          maxLength={LIFE_ROAD_NOTE_MAX}
          placeholder="可选：补充背景与意图"
          placeholderTextColor={lr.muted2}
          multiline
          textAlignVertical="top"
          style={[
            styles.noteInput,
            { color: lr.ink, fontSize: 12, lineHeight: 20, backgroundColor: 'transparent' },
          ]}
        />

        <View style={[styles.fieldHead, { marginTop: 16 }]}>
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
