/**
 * 我的页纯展示（1.E.2）：全部数据与回调来自 useProfileScreen，View 只负责组装 pane。
 */
import { AgentHeaderEntry } from '@/components/assistant';
import { MessagesHeaderEntry } from '@/components/notifications';
import { AiProfileWeightCommentSheet } from '@/components/profile/ai-profile-weight-comment-sheet';
import { ProfileBodyPane } from '@/components/profile/profile-body-pane';
import { ProfileHeroPane } from '@/components/profile/profile-hero-pane';
import { ProfileHoroscopeCard } from '@/components/profile/ProfileHoroscopeCard';
import { ProfileMoreSheet } from '@/components/profile/ProfileMoreSheet';
import { ProfileRoadCard } from '@/components/profile/ProfileRoadCard';
import { ProfileWeatherCard } from '@/components/profile/ProfileWeatherCard';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { AppIcon } from '@/components/ui/app-icon';
import { PageDateTitle } from '@/components/ui/page-date-title';
import { glassTabBarContentInset } from '@/components/recipe/recipe-glass-tab-bar';
import { appFonts } from '@/constants/app-fonts';
import { Spacing } from '@/constants/design-tokens';
import type { ProfileScreenModel } from '@/hooks/profile/use-profile-screen';
import { formatPageDateParts } from '@/lib/datetime';
import { reportTabBarScroll } from '@/lib/tab-bar-auto-hide';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function ProfileScreenView({ state }: { state: ProfileScreenModel }) {
  const { dateLabel, weekdayLabel } = formatPageDateParts(state.todayYmd);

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
            paddingHorizontal: Spacing.md,
          },
        ]}
        onScroll={(e) => reportTabBarScroll(e.nativeEvent.contentOffset.y)}
        scrollEventThrottle={16}>
        {/* AppBar — 与复盘同款日期标题 */}
        <FoldRiseIn animate={state.motionOn} index={0} staggerMs={45} fromY={10}>
          <PageDateTitle
            dateLabel={dateLabel}
            weekdayLabel={weekdayLabel}
            subLabel={`PROFILE · 本机优先 · ${state.syncClock} 已同步`}
            ink={state.fold.ink}
            muted={state.fold.muted}
            serifFontFamily={appFonts.serif}
            trailing={
              <>
                <AgentHeaderEntry
                  color={state.fold.ink2}
                  size={18}
                  style={[
                    styles.iconBtn,
                    {
                      borderColor: state.fold.line,
                      backgroundColor: state.toolBtnBg,
                      minWidth: 33,
                      minHeight: 33,
                    },
                  ]}
                />
                <MessagesHeaderEntry
                  color={state.fold.ink2}
                  size={18}
                  badgeColor={state.fold.clay}
                  badgeBorderColor={state.fold.paper}
                  style={[
                    styles.iconBtn,
                    {
                      borderColor: state.fold.line,
                      backgroundColor: state.toolBtnBg,
                      minWidth: 33,
                      minHeight: 33,
                    },
                  ]}
                />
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
              </>
            }
          />
        </FoldRiseIn>

        {/* 身份 + 身体资料（合并一卡） */}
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
            onEdit={state.openEdit}>
            <ProfileBodyPane
              embedded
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
              completeness={
                state.unfilledChips.length > 0
                  ? {
                      fillChips: state.fillChips,
                      completenessNudge: state.completenessNudge,
                      primaryNudgeChip: state.primaryNudgeChip,
                      completenessPercent: state.completenessPercent,
                      onEdit: state.openEdit,
                    }
                  : null
              }
            />
          </ProfileHeroPane>
        </FoldRiseIn>

        {/* 人生方向 */}
        <FoldRiseIn animate={state.motionOn} index={2} staggerMs={45} fromY={12}>
          <ProfileRoadCard
            road={state.hub?.road}
            loading={state.hub == null}
            onOpen={state.openLifeRoad}
            onRetry={state.retryHub}
            onWriteDirection={state.openEditDirection}
          />
        </FoldRiseIn>

        {/* 环境与运势 */}
        <FoldRiseIn animate={state.motionOn} index={3} staggerMs={45} fromY={10}>
          <ProfileWeatherCard refreshToken={state.externalRefreshToken} />
        </FoldRiseIn>
        {state.hub?.zodiacLabel ? (
          <FoldRiseIn animate={state.motionOn} index={4} staggerMs={45} fromY={12}>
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
  iconBtn: {
    width: 33,
    height: 33,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
