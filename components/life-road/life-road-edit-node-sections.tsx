/**
 * 道路节点编辑：季度入口 / 月执行区 / 达标清单（纯展示）。
 */
import { AcceptanceChecklistEditor } from '@/components/life-road/AcceptanceChecklistEditor';
import {
  MonthWeekProjectsEditor,
  type MonthWeekProjectRef,
} from '@/components/life-road/MonthWeekProjectsEditor';
import { LifeRoadEditNodeFormCard } from '@/components/life-road/life-road-edit-node-chrome';
import { lifeRoadEditNodeStyles as styles } from '@/components/life-road/life-road-edit-node.styles';
import { FoldRiseIn } from '@/hooks/fold-motion';
import type { LifeRoadPalette } from '@/constants/life-road-theme';
import {
  flattenAcceptanceItems,
  lifeRoadAcceptanceLayout,
  type LifeRoadAcceptanceItem,
  type LifeRoadAcceptancePriority,
} from '@/lib/life-road/life-road-acceptance';
import type { LifeRoadNodeKind } from '@/lib/life-road/life-road-node-model';
import type { LifeRoadWeekGoalsMap } from '@/lib/life-road/life-road-weeks';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export type LifeRoadEditNodeQuarterNavProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  visible: boolean;
  onPress: () => void;
};

export function LifeRoadEditNodeQuarterNav({
  lr,
  motionOn,
  visible,
  onPress,
}: LifeRoadEditNodeQuarterNavProps) {
  if (!visible) return null;
  return (
    <FoldRiseIn animate={motionOn} index={2} fromY={10}>
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.navLink,
          {
            borderColor: lr.line,
            backgroundColor: lr.card,
            opacity: pressed ? 0.9 : 1,
          },
        ]}>
        <Text style={{ flex: 1, fontSize: 12, fontWeight: '500', color: lr.ink }}>
          查看本季度月份
        </Text>
        <Text style={{ fontSize: 12, color: lr.amber }}>道路全景 →</Text>
      </Pressable>
    </FoldRiseIn>
  );
}

export type LifeRoadEditNodeMonthSectionProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  visible: boolean;
  calendarYear: number;
  month: number;
  monthNodeId: string | null;
  weekGoals: LifeRoadWeekGoalsMap;
  onChangeWeekGoals: (next: LifeRoadWeekGoalsMap) => void;
  monthAcceptance: LifeRoadAcceptanceItem[];
  monthAcceptanceLineageLayers?: LifeRoadAcceptanceItem[][];
  projects: MonthWeekProjectRef[];
  onProjectsChanged: () => void;
};

export function LifeRoadEditNodeMonthSection({
  lr,
  motionOn,
  visible,
  calendarYear,
  month,
  monthNodeId,
  weekGoals,
  onChangeWeekGoals,
  monthAcceptance,
  monthAcceptanceLineageLayers = [],
  projects,
  onProjectsChanged,
}: LifeRoadEditNodeMonthSectionProps) {
  if (!visible) return null;
  return (
    <FoldRiseIn animate={motionOn} index={2} fromY={10}>
      <LifeRoadEditNodeFormCard lr={lr}>
        <View style={styles.fieldHead}>
          <Text style={{ fontSize: 12, fontWeight: '600', color: lr.ink }}>
            本月执行 · 周次与项目
          </Text>
        </View>
        <MonthWeekProjectsEditor
          calendarYear={calendarYear}
          month={month}
          monthNodeId={monthNodeId}
          weekGoals={weekGoals}
          onChangeWeekGoals={onChangeWeekGoals}
          monthAcceptance={monthAcceptance}
          monthAcceptanceLineageLayers={monthAcceptanceLineageLayers}
          projects={projects}
          onProjectsChanged={onProjectsChanged}
          lr={lr}
        />
      </LifeRoadEditNodeFormCard>
    </FoldRiseIn>
  );
}

export type LifeRoadEditNodeLegacyAcceptanceProps = {
  lr: LifeRoadPalette;
  motionOn: boolean;
  kind: LifeRoadNodeKind;
  acceptance: LifeRoadAcceptanceItem[];
  itemNoun: '目标' | '任务';
  titleReady: boolean;
  onPressAi: () => void;
  onPressPriority: (priority: LifeRoadAcceptancePriority) => void;
};

export function LifeRoadEditNodeLegacyAcceptance({
  lr,
  motionOn,
  kind,
  acceptance,
  itemNoun,
  titleReady,
  onPressAi,
  onPressPriority,
}: LifeRoadEditNodeLegacyAcceptanceProps) {
  const count = flattenAcceptanceItems(acceptance).length;
  const layout = lifeRoadAcceptanceLayout(kind);
  const hint = '从上至下按 P0–P3 分层，点某一层编辑';
  return (
    <FoldRiseIn animate={motionOn} index={3} fromY={10}>
      <View style={[styles.legacyWrap, { borderColor: lr.line, backgroundColor: lr.card }]}>
        <View style={styles.legacyHead}>
          <Text style={{ flex: 1, fontSize: 12, fontWeight: '600', color: lr.ink }}>
            达标清单 · {count} 条
          </Text>
        </View>
        <View
          style={{
            paddingHorizontal: 14,
            paddingBottom: 14,
            borderTopWidth: StyleSheet.hairlineWidth,
            borderTopColor: lr.line,
          }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginTop: 10,
              marginBottom: 8,
              gap: 12,
            }}>
            <Text style={{ fontSize: 10, color: lr.muted, flex: 1 }}>{hint}</Text>
            <Pressable
              onPress={onPressAi}
              disabled={!titleReady}
              hitSlop={6}
              style={{ opacity: !titleReady ? 0.4 : 1 }}>
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '500',
                  color: lr.ink,
                  textDecorationLine: 'underline',
                }}>
                AI 拆解
              </Text>
            </Pressable>
          </View>
          <AcceptanceChecklistEditor
            items={acceptance}
            layout={layout}
            onPressPriority={onPressPriority}
            itemNoun={itemNoun}
            ink2={lr.ink2}
            ink3={lr.ink3}
            muted={lr.muted}
            muted2={lr.muted2}
            faint={lr.muted2}
            line={lr.line}
            pine={lr.pine}
            onRoad={lr.onRoad}
            card={lr.card}
            checkEmpty={lr.checkEmpty}
            inputBg={lr.softPanel}
          />
        </View>
      </View>
    </FoldRiseIn>
  );
}
