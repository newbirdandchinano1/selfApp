import { FoldCard, FoldIconButton, FoldPillButton, FoldSegment } from '@/components/review/fold-ui';
import { FoldDailyJournal } from '@/components/review/fold-daily-journal';
import { ReviewPeriodInsightsSheet } from '@/components/review/review-ai-p2-sheets';
import { ReviewJournalScreen } from '@/components/review/review-journal-screen';
import { ReviewListSkeleton } from '@/components/skeletons/review';
import { Typography } from '@/constants/design-tokens';
import type { ReviewHubScreenModel } from '@/hooks/review/use-review-hub-screen';
import { useWeatherAwareFoldTheme as useFoldTheme } from '@/hooks/use-weather-aware-fold-theme';
import { reviewContentMaxWidth } from '@/lib/review/review-layout';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { styles } from './review-hub-screen.styles';

function HubBrand({
  dateLabel,
  weeklyHint,
  onTemplate,
  onMore,
}: {
  dateLabel: string;
  weeklyHint: string | null;
  onTemplate: () => void;
  onMore: () => void;
}) {
  const { palette } = useFoldTheme();
  return (
    <View style={styles.brandRow}>
      <View style={styles.brandLeft}>
        <View style={styles.brandTitleRow}>
          <Text style={[styles.brandMark, { color: palette.pine }]} maxFontSizeMultiplier={1.35}>
            折页
          </Text>
          <Text style={[styles.brandEn, { color: palette.sage }]} maxFontSizeMultiplier={1.35}>
            FOLD / REVIEW
          </Text>
        </View>
        <View style={styles.brandDateRow}>
          <View style={[styles.liveDot, { backgroundColor: palette.amber }]} />
          <Text style={[styles.brandDate, { color: palette.inkSoft }]} maxFontSizeMultiplier={1.35}>
            {dateLabel}
          </Text>
          {weeklyHint ? (
            <Text style={[styles.brandDate, { color: palette.faint }]} maxFontSizeMultiplier={1.35}>
              {weeklyHint}
            </Text>
          ) : null}
        </View>
      </View>
      <View style={styles.brandTools}>
        <FoldPillButton label="模板" icon="grid-view" onPress={onTemplate} accessibilityLabel="编辑复盘标题与栏目" />
        <FoldIconButton icon="more-horiz" onPress={onMore} accessibilityLabel="更多：复盘日历与设置" variant="soft" />
      </View>
    </View>
  );
}

/**
 * Hub 右上「更多」浮层：复盘日历 / 近月模式 / 复盘设置。
 * 月复盘已在主切换并列，不再收进这里。轻遮罩淡入 + popover 从 .92 弹性放大，点击外部关闭。
 */
function MoreMenu({
  open,
  anim,
  top,
  right,
  onClose,
  onCalendar,
  onPeriodInsights,
  onSettings,
}: {
  open: boolean;
  anim: Animated.Value;
  top: number;
  right: number;
  onClose: () => void;
  onCalendar: () => void;
  onPeriodInsights: () => void;
  onSettings: () => void;
}) {
  const { fold, palette } = useFoldTheme();
  const items = [
    { key: 'calendar', label: '复盘日历', sub: '42 格 · 找到任意一天', icon: 'date-range' as const, onPress: onCalendar },
    {
      key: 'insights',
      label: '近月模式',
      sub: '跨周期只读洞察',
      icon: 'insights' as const,
      onPress: onPeriodInsights,
    },
    { key: 'settings', label: '复盘设置', sub: '复盘日 / 提醒 / 积分', icon: 'settings' as const, onPress: onSettings },
  ];

  return (
    <>
      <Animated.View
        pointerEvents={open ? 'auto' : 'none'}
        style={[
          styles.scrim,
          {
            opacity: anim.interpolate({ inputRange: [0, 1], outputRange: [0, 0.16] }),
          },
        ]}>
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="关闭更多菜单"
        />
      </Animated.View>
      <Animated.View
        pointerEvents={open ? 'auto' : 'none'}
        style={[
          styles.popover,
          {
            top,
            right,
            backgroundColor: fold.card,
            borderColor: fold.line2,
            opacity: anim,
            transform: [
              { scale: anim.interpolate({ inputRange: [0, 1], outputRange: [0.92, 1] }) },
            ],
          },
        ]}>
        <View style={[styles.popoverCaret, { backgroundColor: fold.card, borderColor: fold.line2 }]} />
        <View style={[styles.popoverHead, { borderBottomColor: fold.line }]}>
          <Text style={[styles.popoverHeadTitle, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
            MORE · 更多
          </Text>
          <Text style={[styles.popoverHeadSub, { color: fold.faint }]} maxFontSizeMultiplier={1.25}>
            日历 · 模式 · 设置
          </Text>
        </View>
        {items.map(item => (
          <Pressable
            key={item.key}
            onPress={item.onPress}
            accessibilityRole="button"
            accessibilityLabel={`${item.label}，${item.sub}`}
            style={({ pressed }) => [
              styles.popoverItem,
              { borderTopColor: fold.line, backgroundColor: pressed ? fold.paper2 : 'transparent' },
            ]}>
            <View style={[styles.popoverIcon, { backgroundColor: fold.paper2 }]}>
              <MaterialIcons name={item.icon} size={15} color={palette.pine} />
            </View>
            <View style={styles.popoverTextWrap}>
              <Text style={[styles.popoverTitle, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
                {item.label}
              </Text>
              <Text style={[styles.popoverSub, { color: fold.faint }]} numberOfLines={1} maxFontSizeMultiplier={1.25}>
                {item.sub}
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={16} color={fold.faint} />
          </Pressable>
        ))}
      </Animated.View>
    </>
  );
}

export function ReviewHubScreenView({ model }: { model: ReviewHubScreenModel }) {
  const insets = useSafeAreaInsets();
  const { palette, pageBackground } = useFoldTheme();
  const { width } = useWindowDimensions();
  const contentMaxWidth = reviewContentMaxWidth(width);
  const moreTop = insets.top + 50;
  const moreRight =
    contentMaxWidth != null ? Math.max(16, (width - contentMaxWidth) / 2 + 16) : 16;

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: pageBackground }]}
      edges={['left', 'right']}>
      <View style={[styles.header, { paddingTop: insets.top + 4 }]}>
        <View style={[styles.headerInner, contentMaxWidth != null ? { maxWidth: contentMaxWidth } : null]}>
          <HubBrand
            dateLabel={model.headerDateLabel}
            weeklyHint={model.weeklyHint}
            onTemplate={model.openTemplate}
            onMore={model.openHeaderMore}
          />

          <FoldSegment
            options={model.scopeOptions}
            value={model.scope}
            onChange={model.onChangeScope}
            style={styles.segment}
          />
        </View>
      </View>

      <View style={[styles.body, contentMaxWidth != null ? { maxWidth: contentMaxWidth } : null]}>
        {model.scope === 'daily' ? (
          model.loading && model.entries.length === 0 ? (
            <ReviewListSkeleton />
          ) : model.dailyTemplate.length === 0 && model.entries.length === 0 ? (
            <ScrollView contentContainerStyle={styles.emptyWrap} refreshControl={model.refreshControl}>
              <FoldCard tone="muted" style={styles.emptyCard}>
                <Text style={[Typography.bodyStrong, { color: palette.ink }]} maxFontSizeMultiplier={1.35}>
                  还没有日刊
                </Text>
                <Text style={[Typography.body, { color: palette.muted, lineHeight: 20 }]} maxFontSizeMultiplier={1.35}>
                  请先在右上角「模板」里设置日复盘维度，再回来写今天。
                </Text>
              </FoldCard>
            </ScrollView>
          ) : (
            <FoldDailyJournal
              entries={model.entries}
              template={model.dailyTemplate}
              todayYmd={model.todayYmd}
              yesterdayYmd={model.yesterdayYmd}
              filledCount={model.filledCount}
              totalCount={model.totalCount}
              streak={model.streak}
              configuredDow={model.configuredDow}
              reviewCycleEndYmd={model.reviewCycleEndYmd}
              lastSyncLabel={model.lastSyncLabel}
              weekNumber={model.weekNumber}
              onOpenDay={model.openDay}
              refreshControl={model.refreshControl}
            />
          )
        ) : model.scope === 'weekly' ? (
          <ReviewJournalScreen
            scope="weekly"
            pageApiKey={model.pageApiKey}
            refreshControl={model.refreshControl}
            onRegisterReload={model.registerWeeklyReload}
            onSwitchToMonthly={model.switchToMonthly}
          />
        ) : (
          <ReviewJournalScreen
            scope="monthly"
            pageApiKey={model.pageApiKey}
            refreshControl={model.refreshControl}
            onRegisterReload={model.registerMonthlyReload}
            onMonthLabelChange={model.setMonthLabel}
          />
        )}
      </View>

      <MoreMenu
        open={model.moreOpen}
        anim={model.moreAnim}
        top={moreTop}
        right={moreRight}
        onClose={model.closeHeaderMore}
        onCalendar={model.openCalendar}
        onPeriodInsights={model.openPeriodInsights}
        onSettings={model.openSettings}
      />

      <ReviewPeriodInsightsSheet
        visible={model.insightsOpen}
        loading={model.insightsBusy}
        error={model.insightsError}
        data={model.insightsData}
        scopeLabel={model.insightsScopeLabel}
        onClose={model.closeInsights}
        onRetry={model.runPeriodInsights}
        onAddSuggestion={model.onAddInsightSuggestion}
      />
    </SafeAreaView>
  );
}
