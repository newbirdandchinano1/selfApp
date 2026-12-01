import {
  isHabitHiddenByCalendarCycleOnTasks,
  type HabitGridItem,
  type HabitSection,
} from '@/hooks/tasks/habit-grid-helpers';
import { TasksHabitCard } from '@/components/tasks/tasks-habit-card';
import { TasksHabitSectionSkeleton } from '@/components/skeletons/tasks';
import { ScalePressable } from '@/components/ui/scale-pressable';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { TaskFoldMotion, type TaskFoldPalette } from '@/constants/task-fold-theme';
import type { AppPalette } from '@/constants/design-tokens';
import { getTaskUiColors } from '@/constants/design-tokens';
import type { NotificationSourceBadges } from '@/hooks/use-notification-source-badges';
import {
  isHabitDayDisplayCompleted,
} from '@/hooks/bridges/repositories/habits/habit-goal';
import { isHabitGridItemCompletedToday, isHabitScheduledToday } from '@/hooks/tasks/habit-grid-helpers';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

export type TasksHabitsPaneProps = {
  motionReady: boolean;
  reduceMotion: boolean;
  tf: TaskFoldPalette;
  isDark: boolean;
  colors: AppPalette;
  taskUi: ReturnType<typeof getTaskUiColors>;
  secondary: string;
  habitBreakSuccess: string;
  card: string;
  logicalTodayYmd: string;
  habitScheduleAnchorDate: Date;
  maxFontScale: number;
  showHabitsSectionSkeleton: boolean;
  habitGridItemWidth: number;
  displayHabitSections: HabitSection[];
  expandedHabitSections: Record<string, boolean>;
  habitsCollapseSummary: string;
  sourceBadges: NotificationSourceBadges;
  onPressNudge: () => void;
  onPressAdd: () => void;
  onPressManage: () => void;
  onToggleSection: (sectionId: string) => void;
  onHabitItemsRowLayout: (e: { nativeEvent: { layout: { width: number } } }) => void;
  onHabitPress: (ctx: {
    item: HabitGridItem;
    scheduleAllowsToday: boolean;
    goalMet: boolean;
    breakChallengeDone: boolean;
    isBreak: boolean;
  }) => void;
  onHabitLongPressDetail: (item: HabitGridItem) => void;
};

/** 小习惯窗格：顶栏 / 分区头 / 行卡 / 底栏（纯展示）。 */
export function TasksHabitsPane({
  motionReady,
  reduceMotion,
  tf,
  isDark,
  colors,
  taskUi,
  secondary,
  habitBreakSuccess,
  card,
  logicalTodayYmd,
  habitScheduleAnchorDate,
  maxFontScale,
  showHabitsSectionSkeleton,
  habitGridItemWidth,
  displayHabitSections,
  expandedHabitSections,
  habitsCollapseSummary,
  sourceBadges,
  onPressNudge,
  onPressAdd,
  onPressManage,
  onToggleSection,
  onHabitItemsRowLayout,
  onHabitPress,
  onHabitLongPressDetail,
}: TasksHabitsPaneProps) {
  return (
    <FoldRiseIn
      animate={motionReady && !reduceMotion}
      index={0}
      staggerMs={0}
      fromY={0}
      duration={TaskFoldMotion.paneFade}
      style={styles.habitsBodyQuiet}>
      <View style={styles.habitHeaderRow}>
        <Text style={{ fontSize: 11, color: tf.faint, flex: 1 }} numberOfLines={1}>
          按情境分组 · 点行打卡
        </Text>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexShrink: 0 }}>
          <ScalePressable
            onPress={onPressNudge}
            accessibilityRole="button"
            accessibilityLabel="今日补打建议"
            style={({ pressed }) => [
              { flexDirection: 'row', alignItems: 'center', gap: 2, opacity: pressed ? 0.75 : 1 },
            ]}>
            <MaterialIcons name="auto-awesome" size={13} color={tf.frog} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: tf.frog }}>补打</Text>
          </ScalePressable>
          <ScalePressable
            onPress={onPressAdd}
            accessibilityRole="button"
            accessibilityLabel="添加打卡"
            style={({ pressed }) => [
              { flexDirection: 'row', alignItems: 'center', gap: 1, opacity: pressed ? 0.75 : 1 },
            ]}>
            <MaterialIcons name="add" size={14} color={tf.frog} />
            <Text style={{ fontSize: 11, fontWeight: '700', color: tf.frog }}>添加</Text>
          </ScalePressable>
          <ScalePressable
            onPress={onPressManage}
            accessibilityRole="button"
            accessibilityLabel="打卡管理"
            style={({ pressed }) => [
              { flexDirection: 'row', alignItems: 'center', gap: 2, opacity: pressed ? 0.75 : 1 },
            ]}>
            <Text style={{ fontSize: 11, fontWeight: '700', color: tf.frog }}>打卡管理</Text>
            <MaterialIcons name="chevron-right" size={14} color={tf.frog} />
          </ScalePressable>
        </View>
      </View>

      {showHabitsSectionSkeleton ? (
        <TasksHabitSectionSkeleton
          colors={colors}
          cardBg={card}
          habitItemWidth={habitGridItemWidth}
        />
      ) : null}

      {!showHabitsSectionSkeleton
        ? displayHabitSections.map((section) => {
            const isOpen = expandedHabitSections[section.id] ?? true;
            const visibleHabitItems = section.items.filter(
              (it) => !isHabitHiddenByCalendarCycleOnTasks(it.extraData, habitScheduleAnchorDate),
            );
            return (
              <View key={section.id} style={styles.habitSection}>
                <Pressable
                  onPress={() => onToggleSection(section.id)}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isOpen }}
                  accessibilityLabel={`${isOpen ? '收起' : '展开'}习惯分组 ${section.title}`}
                  style={({ pressed }) => [styles.habitSectionToggle, pressed && { opacity: 0.8 }]}>
                  <Text
                    style={[styles.habitSectionToggleText, { color: tf.muted }]}
                    maxFontSizeMultiplier={maxFontScale}>
                    {section.title} · {visibleHabitItems.length}
                  </Text>
                  <View
                    style={[
                      styles.habitSectionLine,
                      { backgroundColor: isDark ? tf.line : 'rgba(226,218,203,0.6)' },
                    ]}
                  />
                  <MaterialIcons
                    name={isOpen ? 'expand-less' : 'expand-more'}
                    size={14}
                    color={tf.faint}
                  />
                </Pressable>

                {isOpen ? (
                  <View style={styles.habitItemsRow} onLayout={onHabitItemsRowLayout}>
                    {[...visibleHabitItems]
                      .map((item) => {
                        const scheduleAllowsToday = item.extraData
                          ? isHabitScheduledToday(item.extraData, habitScheduleAnchorDate)
                          : true;
                        const isBreak = item.kind === 'break';
                        const goalMet = isBreak
                          ? scheduleAllowsToday &&
                            isHabitDayDisplayCompleted({
                              kind: item.kind,
                              todayCount: item.todayCount,
                              dailyGoal: item.dailyGoal,
                              hasDayRecord: item.hasTodayRecord,
                              ymd: logicalTodayYmd,
                              logicalTodayYmd,
                            })
                          : isHabitGridItemCompletedToday(item, logicalTodayYmd);
                        return { item, goalMet };
                      })
                      .sort((a, b) => {
                        if (a.goalMet !== b.goalMet) return a.goalMet ? 1 : -1;
                        return a.item.id.localeCompare(b.item.id);
                      })
                      .map(({ item }) => (
                        <TasksHabitCard
                          key={item.id}
                          item={item}
                          tf={tf}
                          isDark={isDark}
                          colors={colors}
                          taskUi={taskUi}
                          secondary={secondary}
                          habitBreakSuccess={habitBreakSuccess}
                          logicalTodayYmd={logicalTodayYmd}
                          habitScheduleAnchorDate={habitScheduleAnchorDate}
                          hasUnread={sourceBadges.hasEntity('habit', item.id)}
                          onPress={onHabitPress}
                          onLongPressDetail={onHabitLongPressDetail}
                        />
                      ))}
                  </View>
                ) : null}
              </View>
            );
          })
        : null}

      <View style={[styles.paneFoot, { borderTopColor: isDark ? tf.line : 'rgba(232,224,210,0.6)' }]}>
        <Text style={[styles.paneFootLeft, { color: tf.faint }]} numberOfLines={1}>
          {habitsCollapseSummary}
        </Text>
        <ScalePressable
          onPress={onPressManage}
          accessibilityRole="button"
          accessibilityLabel="打卡管理"
          style={({ pressed }) => [styles.paneFootGo, { opacity: pressed ? 0.75 : 1 }]}>
          <Text style={[styles.paneFootGoText, { color: '#6C8567' }]}>打卡管理</Text>
          <MaterialIcons name="chevron-right" size={14} color="#6C8567" />
        </ScalePressable>
      </View>
    </FoldRiseIn>
  );
}

const styles = StyleSheet.create({
  habitsBodyQuiet: { gap: 6, marginTop: 6 },
  habitHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  habitSection: { gap: 2 },
  habitSectionToggle: {
    alignSelf: 'stretch',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: 0,
    paddingHorizontal: 3,
    paddingTop: 6,
    paddingBottom: 4,
    minHeight: 28,
    backgroundColor: 'transparent',
  },
  habitSectionToggleText: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.4,
    color: '#879487',
  },
  habitSectionLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(226,218,203,0.6)',
    marginHorizontal: 4,
  },
  habitItemsRow: { flexDirection: 'column', gap: 0 },
  paneFoot: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 6,
    paddingHorizontal: 3,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  paneFootLeft: { fontSize: 11, fontWeight: '500', flex: 1, minWidth: 0 },
  paneFootGo: { flexDirection: 'row', alignItems: 'center', gap: 2, flexShrink: 0 },
  paneFootGoText: { fontSize: 11, fontWeight: '700' },
});
