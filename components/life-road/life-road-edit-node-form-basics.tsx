/**
 * 道路节点编辑：标题 / 说明（纯展示）。
 */
import { LifeRoadEditNodeFormCard } from '@/components/life-road/life-road-edit-node-chrome';
import { lifeRoadEditNodeStyles as styles } from '@/components/life-road/life-road-edit-node.styles';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { lifeRoadType, type LifeRoadPalette } from '@/constants/life-road-theme';
import {
  LIFE_ROAD_NOTE_MAX,
  LIFE_ROAD_TITLE_MAX,
} from '@/lib/life-road/life-road-node-model';
import React from 'react';
import { Text, TextInput, View } from 'react-native';

export type LifeRoadEditNodeFormBasicsProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  title: string;
  note: string;
  titleLen: number;
  noteLen: number;
  onChangeTitle: (text: string) => void;
  onChangeNote: (text: string) => void;
};

export function LifeRoadEditNodeFormBasics({
  lr,
  motionOn,
  title,
  note,
  titleLen,
  noteLen,
  onChangeTitle,
  onChangeNote,
}: LifeRoadEditNodeFormBasicsProps) {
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
      </LifeRoadEditNodeFormCard>
    </FoldRiseIn>
  );
}
