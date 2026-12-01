import { DayTimelineSchedule } from '@/components/tasks/timeline/DayTimelineSchedule';
import { WEEKDAY_SHORT_LABELS, weekdayFromYmd } from '@/hooks/bridges/schedule/week';
import type { WeekScheduleView } from '@/hooks/bridges/schedule-service';
import type { TimelineEvent } from '@/lib/schedule/timeline/types';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View, type LayoutChangeEvent } from 'react-native';
import type { SchedulePlacePreselected } from '@/components/tasks/SchedulePlaceFrogSheet';
import type { ScheduleSubjectInfo } from '@/components/tasks/SchedulePlacementDetailSheet';
import type { SchedulePlacementRow } from '@/lib/schedule/types';
import { DAY_HEADER_H, TIME_GUTTER } from './helpers';
import { styles } from './styles';

type ReassignPending = {
  placement: SchedulePlacementRow;
  subject: ScheduleSubjectInfo;
};

type TfLike = {
  line: string;
  line2: string;
  frog: string;
  faint: string;
  pond: string;
};

type Props = {
  view: WeekScheduleView;
  timelineDay: { ymd: string; events: TimelineEvent[] };
  logicalTodayYmd: string;
  axisNowMins: number | null;
  axisKey: string;
  gridWidth: number;
  pageWidth: number;
  colWidth: number;
  timelineHeightExpanded: boolean;
  setTimelineHeightExpanded: React.Dispatch<React.SetStateAction<boolean>>;
  onGridLayout: (e: LayoutChangeEvent) => void;
  themeSurface: string;
  gridLineSoft: string;
  primary: string;
  outline: string;
  isDark: boolean;
  tf: TfLike;
  reassignPending: ReassignPending | null;
  openPlace: (
    ymd: string,
    slotIndex: number,
    opts?: {
      rematerializePlacementId?: string;
      rematerializePreselected?: SchedulePlacePreselected;
    },
  ) => void;
  onPressEvent: (event: TimelineEvent) => void;
};

function DayHeader({
  ymd,
  width,
  logicalTodayYmd,
  primary,
  outline,
}: {
  ymd: string;
  width: number;
  logicalTodayYmd: string;
  primary: string;
  outline: string;
}) {
  const isTodayCol = ymd === logicalTodayYmd;
  const isPastCol = ymd < logicalTodayYmd;
  const weekday = weekdayFromYmd(ymd);
  const month = Number(ymd.slice(5, 7));
  const dayNum = Number(ymd.slice(8));
  /** 设计稿 `.tt-h`：`10/23 五`，今日 pond 加粗 */
  return (
    <View
      style={[
        styles.dayHeader,
        {
          width,
          height: DAY_HEADER_H,
          opacity: isPastCol ? 0.72 : 1,
        },
      ]}>
      <Text
        style={[
          styles.dayHeaderLabel,
          {
            color: isTodayCol ? primary : outline,
            fontWeight: isTodayCol ? '800' : '600',
          },
        ]}
        numberOfLines={1}>
        {month}/{dayNum} {WEEKDAY_SHORT_LABELS[weekday - 1]}
      </Text>
    </View>
  );
}

/** 时间线日视图轴 + 日头（轴 UI） */
export function WeeklyFrogTimelineGrid({
  view,
  timelineDay,
  logicalTodayYmd,
  axisNowMins,
  axisKey,
  gridWidth,
  pageWidth,
  colWidth,
  timelineHeightExpanded,
  setTimelineHeightExpanded,
  onGridLayout,
  themeSurface,
  gridLineSoft,
  primary,
  outline,
  isDark,
  tf,
  reassignPending,
  openPlace,
  onPressEvent,
}: Props) {
  const pw = pageWidth || colWidth;
  /** 完整高度：约 0.85px/分钟，夹在 260–560；默认半高，展开由 DayTimelineSchedule 做高度动画 */
  const timelineFullH = Math.max(
    260,
    Math.min((view.axis.endMinutes - view.axis.startMinutes) * 0.85, 560),
  );
  const timelineViewportH = timelineHeightExpanded
    ? timelineFullH
    : Math.max(130, Math.round(timelineFullH * 0.5));

  const headerRow = (
    <View
      style={[
        styles.gridWrap,
        styles.gridHeaderChrome,
        { backgroundColor: themeSurface, borderBottomColor: gridLineSoft },
      ]}>
      <View style={{ width: TIME_GUTTER, height: DAY_HEADER_H }} />
      <View style={{ flex: 1 }} onLayout={onGridLayout}>
        {gridWidth > 0 ? (
          <DayHeader
            ymd={timelineDay.ymd}
            width={pw}
            logicalTodayYmd={logicalTodayYmd}
            primary={primary}
            outline={outline}
          />
        ) : null}
      </View>
    </View>
  );

  const body = (
    <View style={{ width: pw, flexDirection: 'row' }}>
      <DayTimelineSchedule
        dayYmd={timelineDay.ymd}
        axis={view.axis}
        events={timelineDay.events}
        nowMinutes={timelineDay.ymd === logicalTodayYmd ? axisNowMins : null}
        maxHeight={timelineViewportH}
        width={pw}
        onPressEvent={onPressEvent}
        onRequestAdd={(ymd) => {
          if (reassignPending) {
            openPlace(ymd, 0, {
              rematerializePlacementId: reassignPending.placement.id,
              rematerializePreselected: {
                kind: reassignPending.subject.kind,
                id: reassignPending.subject.id,
                title: reassignPending.subject.title,
                priority: reassignPending.subject.priority,
                dueDate: reassignPending.subject.dueDate,
                acceptanceCriteria: reassignPending.subject.acceptanceCriteria,
                projectName: reassignPending.subject.projectName,
              },
            });
            return;
          }
          openPlace(ymd, 0);
        }}
      />
    </View>
  );

  return (
    <View key={`${axisKey}-timeline`}>
      {headerRow}
      <View>{gridWidth > 0 ? body : null}</View>
      <Pressable
        onPress={() => setTimelineHeightExpanded((v) => !v)}
        accessibilityRole="button"
        accessibilityLabel={
          timelineHeightExpanded ? '收起时间线为一半高度' : '展开时间线完整高度'
        }
        style={({ pressed }) => [
          styles.scFoot,
          {
            borderTopColor: isDark ? tf.line : 'rgba(230,221,206,0.55)',
            opacity: pressed ? 0.82 : 1,
          },
        ]}>
        <View
          style={[
            styles.scFootRing,
            {
              borderColor: isDark ? tf.line2 : '#E4E1D5',
              borderTopColor: tf.frog,
              borderRightColor: tf.frog,
            },
          ]}
        />
        <Text style={[styles.scFootText, { color: tf.faint }]} numberOfLines={1}>
          {timelineHeightExpanded
            ? '完整高度 · 点此收起为一半'
            : '半高预览 · 点此展开完整高度'}
        </Text>
        <MaterialIcons
          name={timelineHeightExpanded ? 'unfold-less' : 'unfold-more'}
          size={16}
          color={tf.pond}
        />
      </Pressable>
    </View>
  );
}
