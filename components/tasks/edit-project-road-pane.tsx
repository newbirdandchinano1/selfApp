/**
 * 编辑项目 · 道路归属卡（1.G.2b）：月目标 / 周挂靠。纯展示。
 */
import { MonthGoalPickerField } from '@/components/life-road/MonthGoalPickerField';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { editProjectFormStyles as styles } from '@/components/tasks/edit-project-form.styles';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import React from 'react';
import { Text, View } from 'react-native';

export type EditProjectRoadPaneProps = {
  animate: boolean;
  formBusy: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  selectedMonthGoalId: string | null;
  selectedWeekKey: string | null;
  monthGoals: LifeRoadNodeRow[];
  monthGoalsLoading: boolean;
  onChangeRoad: (value: { monthGoalId: string | null; weekKey: string | null } | null) => void;
  faint: string;
};

export function EditProjectRoadPane({
  animate,
  formBusy,
  foldCardBg,
  foldCardBorder,
  selectedMonthGoalId,
  selectedWeekKey,
  monthGoals,
  monthGoalsLoading,
  onChangeRoad,
  faint,
}: EditProjectRoadPaneProps) {
  return (
    <FoldRiseIn animate={animate} index={5} duration={520} staggerMs={42} fromY={10} holdHidden={animate}>
      <View
        style={[
          styles.fcard,
          styles.fcardTight,
          {
            backgroundColor: foldCardBg,
            borderColor: foldCardBorder,
            paddingVertical: 12,
            opacity: formBusy ? 0.65 : 1,
          },
        ]}>
        <MonthGoalPickerField
          selectedMonthGoalId={selectedMonthGoalId}
          selectedWeekKey={selectedWeekKey}
          monthGoals={monthGoals}
          loading={monthGoalsLoading}
          disabled={formBusy}
          onChange={(value) => {
            onChangeRoad(
              value
                ? { monthGoalId: value.monthGoalId ?? null, weekKey: value.weekKey ?? null }
                : null,
            );
          }}
        />
        <Text style={{ fontSize: 11, lineHeight: 16, color: faint, marginTop: 10 }}>
          道路归属挂月 / 周，只影响导图位置，不改变任务、日历与积分。
        </Text>
      </View>
    </FoldRiseIn>
  );
}
