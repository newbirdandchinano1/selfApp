/**
 * 我的页纯展示（1.E.2）：全部数据与回调来自 useProfileScreen，View 只负责组装 pane。
 */
import { AiProfileWeightCommentSheet } from '@/components/profile/ai-profile-weight-comment-sheet';
import { AiWeekRhythmInsightsSheet } from '@/components/profile/ai-week-rhythm-insights-sheet';
import { ProfileBodyPane } from '@/components/profile/profile-body-pane';
import { ProfileCompletenessPane } from '@/components/profile/profile-completeness-pane';
import { ProfileHeroPane } from '@/components/profile/profile-hero-pane';
import { ProfileHoroscopeCard } from '@/components/profile/ProfileHoroscopeCard';
import { ProfileMoreSheet } from '@/components/profile/ProfileMoreSheet';
import { ProfilePointsPane } from '@/components/profile/profile-points-pane';
import { ProfileRoadBelow } from '@/components/profile/ProfileRoadBelow';
import { ProfileRoadCard } from '@/components/profile/ProfileRoadCard';
import { ProfileToolsPane } from '@/components/profile/profile-tools-pane';
import { ProfileWeekRhythmPane } from '@/components/profile/profile-week-rhythm-pane';
import { ProfileWeatherCard } from '@/components/profile/ProfileWeatherCard';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { AppIcon } from '@/components/ui/app-icon';
import { glassTabBarContentInset } from '@/components/recipe/recipe-glass-tab-bar';
import type { ProfileScreenModel } from '@/hooks/profile/use-profile-screen';
import { reportTabBarScroll } from '@/lib/tab-bar-auto-hide';
import React from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function ProfileScreenView({ state }: { state: ProfileScreenModel }) {
  return (
    <SafeAreaView style={[styles.container, { backgroundColor: state.pageBackground }]} edges={['left', 'right']}>
      <ScrollView
        refreshControl={state.refreshControl}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: state.insetsTop + 8,
            paddingBottom: state.scrollBottomPad + glassTabBarContentInset(state.insetsBottom),
            maxWidth: state.contentMaxWidth,
            width: '100%',
            alignSelf: 'center',
            paddingHorizontal: 16,
          },
        ]}
        onScroll={(e) => reportTabBarScroll(e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}>
        {/* AppBar */}
        <FoldRiseIn animate={state.motionOn} index={0} staggerMs={45} fromY={10}>
          <View style={styles.appBar}>
            <View style={styles.appBarTitleWrap}>
              <Text style={[styles.appTitle, { color: state.fold.ink }]}>我的</Text>
              <Text style={[styles.appSub, { color: state.fold.muted }]}>
                PROFILE · 本机优先 · {state.syncClock} 已同步
              </Text>
            </View>
            <View style={styles.appBarTools}>
              <Animated.View style={{ transform: [{ rotate: state.bellRotate }] }}>
                <Pressable
                  onPress={state.onOpenMessages}
                  accessibilityRole="button"
                  accessibilityLabel={
                    state.bellBadgeLabel ? `消息，${state.bellBadgeLabel} 条未读` : '消息'
                  }
                  style={({ pressed }) => [
                    styles.iconBtn,
                    {
                      borderColor: state.fold.line,
                      backgroundColor: pressed ? state.fold.paper2 : state.toolBtnBg,
                      minWidth: 33,
                      minHeight: 33,
                    },
                  ]}>
                  <AppIcon name="notifications-none" size={18} color={state.fold.ink2} />
                  {state.bellBadgeLabel ? (
                    <View
                      pointerEvents="none"
                      style={[styles.bellBadge, { backgroundColor: state.fold.clay, borderColor: state.fold.paper }]}>
                      <Text style={styles.bellBadgeText}>{state.bellBadgeLabel}</Text>
                    </View>
                  ) : null}
                </Pressable>
              </Animated.View>
              <Pressable
                onPress={() => state.setMoreOpen(true)}
                accessibilityRole="button"
                accessibilityLabel="更多菜单"
                style={({ pressed }) => [
                  styles.iconBtn,
                  {
                    borderColor: state.fold.line,
                    backgroundColor: pressed ? state.fold.paper2 : state.toolBtnBg,
                    minWidth: 33,
                    minHeight: 33,
                  },
                ]}>
                <AppIcon name="more-horiz" size={18} color={state.fold.ink2} />
              </Pressable>
            </View>
          </View>
        </FoldRiseIn>

        {/* 身份 */}
        <FoldRiseIn animate={state.motionOn} index={1} staggerMs={45} fromY={12}>
          <ProfileHeroPane
            displayName={state.displayName}
            hasRealName={state.hasRealName}
            completenessPercent={state.completenessPercent}
            filledCount={state.filledCount}
            totalCount={state.totalCount}
            zodiacLabel={state.hub?.zodiacLabel ?? undefined}
            animate={state.motionOn}
            toolBtnBg={state.toolBtnBg}
            onEdit={state.openEdit}
          />
        </FoldRiseIn>

        {state.unfilledChips.length > 0 ? (
          <FoldRiseIn animate={state.motionOn} index={2} staggerMs={45} fromY={12}>
            <ProfileCompletenessPane
              fillChips={state.fillChips}
              completenessNudge={state.completenessNudge}
              primaryNudgeChip={state.primaryNudgeChip}
              completenessPercent={state.completenessPercent}
              animate={state.motionOn}
              onEdit={state.openEdit}
            />
          </FoldRiseIn>
        ) : null}

        {/* 本周动态 */}
        <FoldRiseIn animate={state.motionOn} index={3} staggerMs={45} fromY={10}>
          <ProfileWeekRhythmPane
            weekRange={state.weekRange}
            week={state.hub?.week ?? null}
            animate={state.motionOn}
            onOpenInsights={state.onOpenInsights}
            onPressHabit={state.onPressHabit}
            onPressTasks={state.onPressTasks}
            onPressReview={state.onPressReview}
          />
        </FoldRiseIn>

        {/* 激励与心愿 */}
        <FoldRiseIn animate={state.motionOn} index={4} staggerMs={45} fromY={10}>
          <ProfilePointsPane
            pointsBalance={state.pointsBalance}
            redeemableCount={state.hub?.wish.redeemableCount ?? 0}
            weekEarned={state.hub?.wish.weekEarned ?? 0}
            weekSpent={state.hub?.wish.weekSpent ?? 0}
            wishLine={state.wishLine}
            animate={state.motionOn}
            onOpenWishBoard={state.openWishBoard}
          />
        </FoldRiseIn>

        {/* 人生方向 */}
        <FoldRiseIn animate={state.motionOn} index={5} staggerMs={45} fromY={12}>
          <ProfileRoadCard
            road={state.hub?.road}
            loading={state.hub == null}
            onOpen={state.openLifeRoad}
            onRetry={state.retryHub}
            onWriteDirection={state.openEditDirection}
          />
        </FoldRiseIn>
        <FoldRiseIn animate={state.motionOn} index={6} staggerMs={45} fromY={10}>
          <ProfileRoadBelow
            road={state.hub?.road}
            animate={state.motionOn}
            onOpen={state.openLifeRoadPanorama}
          />
        </FoldRiseIn>

        {/* 身体与档案 */}
        <FoldRiseIn animate={state.motionOn} index={7} staggerMs={45} fromY={10}>
          <ProfileBodyPane
            heightText={state.heightText}
            weightText={state.weightText}
            bmiText={state.bmiText}
            ageText={state.ageText}
            weightDeltaLabel={state.weightDeltaLabel}
            pointsLength={state.hub?.weightTrend.points.length ?? 0}
            points={state.hub?.weightTrend.points ?? []}
            lastRecordYmd={state.hub?.weightTrend.lastRecordYmd ?? null}
            animate={state.motionOn}
            onEditBody={() => state.openEdit('body')}
            onOpenWeightComment={() => state.setWeightCommentOpen(true)}
            onEditBasic={() => state.openEdit('basic')}
            archive={state.archive}
          />
        </FoldRiseIn>

        {/* 常用工具 */}
        <FoldRiseIn animate={state.motionOn} index={8} staggerMs={45} fromY={10}>
          <ProfileToolsPane
            tools={state.quickTools}
            animate={state.motionOn}
            onOpenMore={() => state.setMoreOpen(true)}
          />
        </FoldRiseIn>

        {/* 环境与运势 */}
        <FoldRiseIn animate={state.motionOn} index={9} staggerMs={45} fromY={10}>
          <ProfileWeatherCard refreshToken={state.externalRefreshToken} />
        </FoldRiseIn>
        {state.hub?.zodiacLabel ? (
          <FoldRiseIn animate={state.motionOn} index={10} staggerMs={45} fromY={12}>
            <ProfileHoroscopeCard
              zodiacLabel={state.hub.zodiacLabel}
              refreshToken={state.externalRefreshToken}
            />
          </FoldRiseIn>
        ) : null}
      </ScrollView>

      <ProfileMoreSheet
        visible={state.moreOpen}
        items={state.moreItems}
        onClose={() => state.setMoreOpen(false)}
      />

      <AiWeekRhythmInsightsSheet
        visible={state.weekInsightsOpen}
        onClose={() => state.setWeekInsightsOpen(false)}
        todayYmd={state.todayYmd}
        week={
          state.hub?.week
            ? {
                habit_check_in_rate_percent: state.hub.week.habitCheckInRatePercent,
                habit_check_in_total: state.hub.week.habitCheckInTotal,
                habit_expected_slots: state.hub.week.habitExpectedSlots,
                tasks_completed: state.hub.week.tasksCompleted,
                tasks_delta_vs_last_week: state.hub.week.tasksDeltaVsLastWeek,
                daily_review_days: state.hub.week.dailyReviewDays,
                days_elapsed_inclusive: state.hub.week.daysElapsedInclusive,
                weekly_review_done: state.hub.week.weeklyReviewDone,
              }
            : undefined
        }
        roadFocusLine={state.hub?.road.yearFocus ?? state.hub?.road.direction}
        wishGapLine={state.wishLine}
        personaOneLiner={
          state.hub?.archive.personaFilled
            ? `画像已填 · ${state.hub.archive.personaCharCount} 字`
            : '画像未填'
        }
        onOpenHint={state.onOpenHint}
      />

      <AiProfileWeightCommentSheet
        visible={state.weightCommentOpen}
        onClose={() => state.setWeightCommentOpen(false)}
        points={(state.hub?.weightTrend.points ?? []).map((p) => ({ ymd: p.ymd, kg: p.weight_kg }))}
        goal={state.user?.goal ?? null}
        heightCm={state.user?.height ?? null}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  scrollContent: { gap: 8 },
  appBar: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 2,
  },
  appBarTitleWrap: { flex: 1, minWidth: 0 },
  appTitle: { fontSize: 17, fontWeight: '700' },
  appSub: { fontSize: 10, marginTop: 2 },
  appBarTools: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  iconBtn: {
    width: 33,
    height: 33,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 16,
    height: 16,
    paddingHorizontal: 4,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bellBadgeText: {
    color: '#fff',
    fontSize: 9,
    fontWeight: '800',
    lineHeight: 11,
  },
});
