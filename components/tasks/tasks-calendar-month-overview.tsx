/**
 * 任务日历 · 本月概览（迷你统计；节奏条已并入月历热力底色）
 */
import { FoldCountUpText } from '@/hooks/fold-motion';
import { tasksCalendarStyles as styles } from '@/components/tasks/tasks-calendar.styles';
import React from 'react';
import { Text, View } from 'react-native';

export type TasksCalendarMonthOverviewProps = {
  monthLabel: string;
  daysInMonth: number;
  frogDone: number;
  todoDays: number;
  habitRate: number;
  pageEnterAnimate: boolean;
  fullMotion: boolean;
  pond: string;
  faint: string;
  ink2: string;
  monoFont?: string;
  /** 嵌在月历卡内时去掉外层卡片边框 */
  embedded?: boolean;
  cardStyle?: object;
};

export function TasksCalendarMonthOverview({
  monthLabel,
  daysInMonth,
  frogDone,
  todoDays,
  habitRate,
  pageEnterAnimate,
  fullMotion,
  pond,
  faint,
  ink2,
  monoFont,
  embedded = false,
  cardStyle,
}: TasksCalendarMonthOverviewProps) {
  const body = (
    <>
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
    </>
  );

  if (embedded) {
    return <View style={[styles.overviewEmbedded, cardStyle]}>{body}</View>;
  }

  return (
    <View style={[styles.card, styles.overviewCard, cardStyle]}>
      {body}
    </View>
  );
}
