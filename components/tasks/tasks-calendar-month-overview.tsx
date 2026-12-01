/**
 * 任务日历 · 本月概览（迷你统计 + 节奏条）
 */
import { FoldCountUpText } from '@/hooks/fold-motion';
import { tasksCalendarStyles as styles } from '@/components/tasks/tasks-calendar.styles';
import React from 'react';
import { Text, View } from 'react-native';

export type TasksCalendarMonthBar = {
  heightPct: number;
  kind: 'hot' | 'normal' | 'dim';
};

export type TasksCalendarMonthOverviewProps = {
  monthLabel: string;
  daysInMonth: number;
  frogDone: number;
  todoDays: number;
  habitRate: number;
  bars: TasksCalendarMonthBar[];
  barKeyPrefix: string;
  pageEnterAnimate: boolean;
  fullMotion: boolean;
  pond: string;
  faint: string;
  ink2: string;
  sun: string;
  lily: string;
  monoFont?: string;
  cardStyle?: object;
};

export function TasksCalendarMonthOverview({
  monthLabel,
  daysInMonth,
  frogDone,
  todoDays,
  habitRate,
  bars,
  barKeyPrefix,
  pageEnterAnimate,
  fullMotion,
  pond,
  faint,
  ink2,
  sun,
  lily,
  monoFont,
  cardStyle,
}: TasksCalendarMonthOverviewProps) {
  return (
    <View style={[styles.card, styles.overviewCard, cardStyle]}>
      <View style={styles.overviewHead}>
        <Text style={[styles.overviewTitle, { color: ink2 }]}>本月概览</Text>
        <Text style={[styles.overviewSub, { color: faint }]}>
          {monthLabel} · {daysInMonth} 天
        </Text>
      </View>
      <View style={styles.miniStat3}>
        <View style={styles.miniStat}>
          <FoldCountUpText
            value={frogDone}
            animate={pageEnterAnimate && fullMotion}
            textStyle={[styles.miniStatVal, { color: pond, fontFamily: monoFont }]}
          />
          <Text style={[styles.miniStatLbl, { color: faint }]}>完成青蛙</Text>
        </View>
        <View style={styles.miniStat}>
          <FoldCountUpText
            value={todoDays}
            animate={pageEnterAnimate && fullMotion}
            textStyle={[styles.miniStatVal, { color: pond, fontFamily: monoFont }]}
          />
          <Text style={[styles.miniStatLbl, { color: faint }]}>有待办日</Text>
        </View>
        <View style={styles.miniStat}>
          <Text style={[styles.miniStatVal, { color: pond, fontFamily: monoFont }]}>
            {habitRate}%
          </Text>
          <Text style={[styles.miniStatLbl, { color: faint }]}>习惯达成</Text>
        </View>
      </View>
      <View style={styles.tinybars}>
        {bars.map((bar, i) => (
          <View
            key={`${barKeyPrefix}-${i}`}
            style={[
              styles.tinybar,
              {
                height: Math.max(3, Math.round((28 * bar.heightPct) / 100)),
                backgroundColor: bar.kind === 'hot' ? sun : bar.kind === 'dim' ? '#E6E1D4' : lily,
              },
            ]}
          />
        ))}
      </View>
    </View>
  );
}
