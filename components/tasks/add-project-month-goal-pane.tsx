/** 新建项目 · 道路归属卡（1.G.5）：月目标 / 周挂靠。纯展示。 */
import { MonthGoalPickerField } from '@/components/life-road/MonthGoalPickerField';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { addProjectFormStyles as styles } from '@/components/tasks/add-project-form.styles';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import React from 'react';
import { Text, View } from 'react-native';

export type AddProjectMonthGoalPaneProps = {
  animate: boolean;
  foldCardBg: string;
  foldCardBorder: string;
  selectedMonthGoalId: string | null;
  selectedWeekKey: string | null;
  monthGoals: LifeRoadNodeRow[];
  monthGoalsLoading: boolean;
  onChangeRoad: (value: { monthGoalId: string | null; weekKey: string | null } | null) => void;
  prefillBanner?: string | null;
  faint: string;
};

export function AddProjectMonthGoalPane({
  animate,
  foldCardBg,
  foldCardBorder,
  selectedMonthGoalId,
  selectedWeekKey,
  monthGoals,
  monthGoalsLoading,
  onChangeRoad,
  prefillBanner,
  faint,
}: AddProjectMonthGoalPaneProps) {
  return (
    <FoldRiseIn animate={animate} index={4} duration={520} staggerMs={42} fromY={8} holdHidden={animate}>
      <View
        style={[
          styles.fcard,
          styles.fcardTight,
          {
            backgroundColor: foldCardBg,
            borderColor: foldCardBorder,
            paddingVertical: 12,
          },
        ]}>
        <MonthGoalPickerField
          selectedMonthGoalId={selectedMonthGoalId}
          selectedWeekKey={selectedWeekKey}
          monthGoals={monthGoals}
          loading={monthGoalsLoading}
          onChange={(value) => {
            onChangeRoad(
              value
                ? { monthGoalId: value.monthGoalId ?? null, weekKey: value.weekKey ?? null }
                : null,
            );
          }}
          prefillBanner={prefillBanner}
        />
        <Text style={{ fontSize: 11, lineHeight: 16, color: faint, marginTop: 10 }}>
          道路归属挂在月目标下的某一周（也可只挂月），只影响导图位置，不改变任务、日历与积分。
        </Text>
      </View>
    </FoldRiseIn>
  );
}
