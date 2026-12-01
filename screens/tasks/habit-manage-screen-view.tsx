/**
 * HabitManageScreenView 纯展示（2.G.8）。
 */
// @ts-nocheck
/**
 * 打卡管理 — 对齐设计稿 shot 22
 * 筛选切换 · 迷你热力 · 行内详情/编辑/删除 · 戒除重新开始 · 本周概览
 * 1.G.5：UI 下沉 habit-manage-*；读写经 habit-manage-entity-writes
 */
import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { buildMiniHeat, countWeekDone } from '@/hooks/tasks/habit-manage-helpers';
import { HabitManageRow, type HabitManageItem } from '@/components/tasks/habit-manage-row';
import { habitManageStyles as hmStyles } from '@/components/tasks/habit-manage.styles';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';

import { usePageDayBoundary } from '@/contexts/day-boundary-context';
import { cancelHabitReminder, computeConsecutiveGoalMetDays, computeTaskPeriodGoalProgress, deleteHabitEntity, formatHabitReminderClock, isBreakHabitSucceeded, isBuildHabitSucceeded, isHabitDayGoalMet, loadHabitCheckInPage, loadHabitContextsList, loadHabits, parseBreakHabitCycle, parseBuildHabitCycle, parseBuildHabitExpectedGoal, parseHabitConsecutiveTargetDays, parseHabitDailyGoal, parseHabitKind, parseHabitReminder, parseHabitSubHabitsMeta, parseTaskHabitExpectedGoal, parseTaskRepeatPeriod, restartBreakHabitEntity, syncHabitSuccessFlags, type HabitRow } from '@/hooks/tasks/habit-manage-entity-writes';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { addDaysToYmd } from '@/lib/date';
import { sortHabitGridSections } from '@/lib/tasks/habit-grid-sort';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useRouter } from 'expo-router';
import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import type { HabitManageScreenModel } from '@/hooks/tasks/use-habit-manage-screen';

type ContextTab = {
  id: string;
  name: string;
  count: number;
};
const PAGE_API_KEY = 'habit-manage';

export function HabitManageScreenView(model: HabitManageScreenModel) {
  const {
    cardBg,
    confirmDelete,
    confirmRestart,
    contextTabs,
    foldAnimate,
    fonts,
    footPad,
    goDetail,
    goEdit,
    insets,
    isDark,
    items,
    loading,
    logicalTodayYmd,
    notifyAncestorsDataChanged,
    refreshControl,
    reload,
    restartingId,
    router,
    selectedContext,
    setContextTabs,
    setItems,
    setLoading,
    setRestartingId,
    setSelectedContext,
    setWeekOverview,
    tf,
    visibleItems,
    weekOverview,
    wrapLoad,
  } = model;

  return (
<SafeAreaView style={[hmStyles.container, {
  backgroundColor: tf.paper
}]} edges={['left', 'right']}>
      <View style={[hmStyles.appbar, {
    paddingTop: Math.max(insets.top, 8)
  }]}>
        <Pressable onPress={() => router.back()} hitSlop={8} style={({
      pressed
    }) => [hmStyles.iconbtn, pressed && {
      opacity: 0.75
    }]}>
          <MaterialIcons name="arrow-back" size={20} color={tf.ink2} />
        </Pressable>
        <View style={hmStyles.appbarCenter}>
          <Text style={[hmStyles.appbarTitle, {
        color: tf.ink
      }]}>打卡管理</Text>
          <Text style={[hmStyles.appbarSub, {
        color: tf.muted
      }]} numberOfLines={1}>
            浏览与管理所有的打卡项 · {weekOverview.pendingToday} 个今日待打卡
          </Text>
        </View>
        <Pressable onPress={() => router.push('/add-habit')} style={({
      pressed
    }) => [hmStyles.pillbtn, {
      borderColor: tf.line2,
      backgroundColor: isDark ? 'rgba(255,252,245,0.08)' : 'rgba(255,252,245,0.66)',
      opacity: pressed ? 0.85 : 1
    }]}>
          <MaterialIcons name="add" size={14} color={tf.ink2} />
          <Text style={{
        fontSize: 12,
        fontWeight: '700',
        color: tf.ink2
      }}>新建</Text>
        </Pressable>
      </View>

      <ScrollView refreshControl={refreshControl} contentContainerStyle={[hmStyles.content, {
    paddingBottom: 28 + footPad
  }]} showsVerticalScrollIndicator={false}>
        <FoldRiseIn animate={foldAnimate} index={0} duration={420} staggerMs={32} fromY={6} holdHidden={foldAnimate}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={hmStyles.hmfilter}>
            {contextTabs.map(tab => {
          const active = tab.id === '__all__' ? selectedContext === null : selectedContext === tab.id;
          const label = tab.id === '__all__' ? `全部 ${tab.count}` : tab.name;
          return <Pressable key={tab.id} onPress={() => setSelectedContext(tab.id === '__all__' ? null : tab.id)} style={({
            pressed
          }) => [hmStyles.cat, {
            backgroundColor: active ? tf.lily2 : isDark ? 'rgba(255,252,245,0.06)' : '#F1EDE1',
            borderColor: active ? '#AFC38E' : 'transparent',
            opacity: pressed ? 0.88 : 1
          }]}>
                  <Text style={{
              fontSize: 11,
              fontWeight: active ? '700' : '600',
              color: active ? '#3F5D3E' : tf.muted
            }}>
                    {label}
                  </Text>
                </Pressable>;
        })}
          </ScrollView>
        </FoldRiseIn>

        {loading && items.length === 0 ? <ActivityIndicator color={tf.frog} style={{
      marginTop: 40
    }} /> : visibleItems.length === 0 ? <FoldRiseIn animate={foldAnimate} index={1} duration={460} staggerMs={36} fromY={8} holdHidden={foldAnimate}>
            <View style={[hmStyles.empty, {
        backgroundColor: cardBg,
        borderColor: tf.line2
      }]}>
              <Text style={[hmStyles.emptyTitle, {
          color: tf.ink
        }]}>暂无打卡项</Text>
              <Text style={[hmStyles.emptySub, {
          color: tf.muted
        }]}>
                {selectedContext ? `「${selectedContext}」情境下还没有习惯` : '点右上角新建第一个习惯'}
              </Text>
            </View>
          </FoldRiseIn> : visibleItems.map((item, index) => <HabitManageRow key={item.id} item={item} index={index} foldAnimate={foldAnimate} onDetail={() => goDetail(item)} onEdit={() => goEdit(item)} onDelete={() => confirmDelete(item)} onRestart={() => confirmRestart(item)} restarting={restartingId === item.id} />)}

        <FoldRiseIn animate={foldAnimate} index={Math.min(visibleItems.length + 2, 12)} duration={460} staggerMs={36} fromY={8} holdHidden={foldAnimate}>
          <View style={[hmStyles.overview, {
        backgroundColor: cardBg,
        borderColor: tf.line2
      }]}>
            <View style={hmStyles.overviewHead}>
              <Text style={[hmStyles.overviewTitle, {
            color: tf.ink2
          }]}>本周打卡概览</Text>
              <Text style={[hmStyles.overviewRange, {
            color: tf.faint
          }]}>{weekOverview.rangeLabel}</Text>
              <Pressable onPress={() => void reload(true)} hitSlop={6} style={{
            marginLeft: 'auto'
          }}>
                <Text style={{
              fontSize: 11,
              color: '#6F856B',
              fontWeight: '600'
            }}>刷新 ›</Text>
              </Pressable>
            </View>
            <View style={hmStyles.miniStat3}>
              <View style={[hmStyles.miniStatCell, {
            backgroundColor: isDark ? tf.paper2 : 'rgba(255,252,245,0.62)'
          }]}>
                <Text style={[hmStyles.miniStatNum, {
              color: '#4E6552',
              fontFamily: fonts.mono
            }]}>
                  {weekOverview.checkIns}
                </Text>
                <Text style={[hmStyles.miniStatLabel, {
              color: tf.faint
            }]}>本周打卡</Text>
              </View>
              <View style={[hmStyles.miniStatCell, {
            backgroundColor: isDark ? tf.paper2 : 'rgba(255,252,245,0.62)'
          }]}>
                <Text style={[hmStyles.miniStatNum, {
              color: '#4E6552',
              fontFamily: fonts.mono
            }]}>
                  {weekOverview.streaks}
                </Text>
                <Text style={[hmStyles.miniStatLabel, {
              color: tf.faint
            }]}>连续达标</Text>
              </View>
              <View style={[hmStyles.miniStatCell, {
            backgroundColor: isDark ? tf.paper2 : 'rgba(255,252,245,0.62)'
          }]}>
                <Text style={[hmStyles.miniStatNum, {
              color: '#4E6552',
              fontFamily: fonts.mono
            }]}>
                  {weekOverview.pendingToday}
                </Text>
                <Text style={[hmStyles.miniStatLabel, {
              color: tf.faint
            }]}>今日待打卡</Text>
              </View>
            </View>
            <Text style={[hmStyles.overviewHint, {
          color: tf.faint
        }]}>
              · 按逻辑日归日，补卡不改连续记录起点。
            </Text>
          </View>
        </FoldRiseIn>

        <FoldRiseIn animate={foldAnimate} index={Math.min(visibleItems.length + 3, 12)} duration={460} staggerMs={36} fromY={6} holdHidden={foldAnimate}>
          <View style={hmStyles.managefoot}>
            <Pressable onPress={() => router.push('/habit-context')} style={({
          pressed
        }) => [hmStyles.ghost, {
          borderColor: tf.line2,
          backgroundColor: isDark ? 'rgba(255,252,245,0.05)' : 'rgba(255,252,245,0.7)',
          opacity: pressed ? 0.85 : 1
        }]}>
              <MaterialIcons name="layers" size={14} color={tf.ink2} />
              <Text style={{
            fontSize: 12,
            fontWeight: '700',
            color: tf.ink2
          }}>情境管理</Text>
            </Pressable>
            <Pressable onPress={() => router.push('/add-habit')} style={({
          pressed
        }) => [hmStyles.ghost, {
          borderColor: tf.line2,
          backgroundColor: isDark ? 'rgba(255,252,245,0.05)' : 'rgba(255,252,245,0.7)',
          opacity: pressed ? 0.85 : 1
        }]}>
              <MaterialIcons name="add" size={14} color={tf.ink2} />
              <Text style={{
            fontSize: 12,
            fontWeight: '700',
            color: tf.ink2
          }}>新建习惯</Text>
            </Pressable>
          </View>
          <View style={hmStyles.hintline}>
            <MaterialIcons name="lightbulb-outline" size={13} color={tf.sun} />
            <Text style={[hmStyles.hintText, {
          color: tf.muted
        }]}>
              非打卡日可隐藏「定期」习惯，避免主屏噪声。
            </Text>
          </View>
        </FoldRiseIn>
      </ScrollView>
    </SafeAreaView>
  );
}
