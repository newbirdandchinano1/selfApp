import { FoldDateTitle } from '@/components/review/fold-daily-overview-parts';
import { FoldDailyDayStrip } from '@/components/review/fold-daily-journal';
import { FoldSegment, FoldTag, foldFonts } from '@/components/review/fold-ui';
import { ReviewPeriodInsightsSheet } from '@/components/review/review-ai-p2-sheets';
import { ReviewJournalScreen } from '@/components/review/review-journal-screen';
import { PageDateTitle } from '@/components/ui/page-date-title';
import { TabPageHeaderTools } from '@/components/ui/tab-page-header';
import { TabPageWeatherChip } from '@/components/ui/tab-page-weather-chip';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import type { ReviewHubDailyDateTitle, ReviewHubWeeklyTitle } from '@/hooks/review/review-hub-derived';
import type { ReviewHubScreenModel } from '@/hooks/review/use-review-hub-screen';
import { useWeatherAwareFoldTheme as useFoldTheme } from '@/hooks/use-weather-aware-fold-theme';
import { Spacing } from '@/constants/design-tokens';
import { reviewContentMaxWidth } from '@/lib/review/review-layout';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { styles } from './review-hub-screen.styles';

function HubHeaderTools({ onTemplate, onMore }: { onTemplate: () => void; onMore: () => void }) {
  const { fold, pageBackground } = useFoldTheme();
  return (
    <TabPageHeaderTools
      tab="review"
      iconColor={fold.ink2}
      messagesBadgeColor={fold.clay}
      messagesBadgeBorderColor={pageBackground === 'transparent' ? fold.paper : pageBackground}
      onTemplatePress={onTemplate}
      onMorePress={onMore}
      templateAccessibilityLabel="编辑复盘标题与栏目"
    />
  );
}

function HubWeatherChip() {
  const { fold } = useFoldTheme();
  return (
    <TabPageWeatherChip
      ink={fold.ink}
      muted={fold.muted}
      borderColor={fold.line}
      backgroundColor="transparent"
    />
  );
}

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
        <View style={styles.brandSecondRow}>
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
          <HubWeatherChip />
        </View>
      </View>
      <HubHeaderTools onTemplate={onTemplate} onMore={onMore} />
    </View>
  );
}

/** 日 tab：日期标题放顶部，去掉折页品牌头；右侧仍保留模板 / 更多。 */
function HubDailyHeader({
  title,
  onTemplate,
  onMore,
}: {
  title: ReviewHubDailyDateTitle;
  onTemplate: () => void;
  onMore: () => void;
}) {
  return (
    <FoldDateTitle
      dateLabel={title.dateLabel}
      weekdayLabel={title.weekdayLabel}
      subLabel={title.subLabel}
      saveLabel="本地优先"
      trailing={<HubHeaderTools onTemplate={onTemplate} onMore={onMore} />}
      subTrailing={<HubWeatherChip />}
    />
  );
}

/** 周 tab：把内容区「第 N 周」块抬到顶栏，替换折页品牌头；右侧保留状态标签 + 模板 / 更多。 */
function HubWeeklyHeader({
  title,
  onTemplate,
  onMore,
}: {
  title: ReviewHubWeeklyTitle;
  onTemplate: () => void;
  onMore: () => void;
}) {
  const { palette } = useFoldTheme();
  return (
    <PageDateTitle
      dateLabel={title.weekLabel}
      weekdayLabel=""
      subLabel={title.subLabel}
      subTrailing={<HubWeatherChip />}
      ink={palette.pine}
      muted={palette.muted}
      serifFontFamily={foldFonts.serif}
      trailing={
        <View style={styles.weeklyHeadTrailing}>
          <FoldTag tone={title.tagTone}>{title.tagLabel}</FoldTag>
          <HubHeaderTools onTemplate={onTemplate} onMore={onMore} />
        </View>
      }
    />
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
  const { pageBackground } = useFoldTheme();
  const { animate } = useFoldMotionGate();
  const { width } = useWindowDimensions();
  const contentMaxWidth = reviewContentMaxWidth(width);
  const moreTop = insets.top + (model.scope === 'daily' || model.scope === 'weekly' ? 72 : 50);
  const moreRight =
    contentMaxWidth != null
      ? Math.max(Spacing.md, (width - contentMaxWidth) / 2 + Spacing.md)
      : Spacing.md;

  return (
    <SafeAreaView
      style={[styles.safe, { backgroundColor: pageBackground }]}
      edges={['left', 'right']}>
      <View style={[styles.header, { paddingTop: insets.top }]}>
        <View style={[styles.headerInner, contentMaxWidth != null ? { maxWidth: contentMaxWidth } : null]}>
          {model.scope === 'daily' ? (
            <HubDailyHeader
              title={model.dailyDateTitle}
              onTemplate={model.openTemplate}
              onMore={model.openHeaderMore}
            />
          ) : model.scope === 'weekly' ? (
            <HubWeeklyHeader
              title={model.weeklyTitle}
              onTemplate={model.openTemplate}
              onMore={model.openHeaderMore}
            />
          ) : (
            <HubBrand
              dateLabel={model.headerDateLabel}
              weeklyHint={model.weeklyHint}
              onTemplate={model.openTemplate}
              onMore={model.openHeaderMore}
            />
          )}

          <FoldSegment
            options={model.scopeOptions}
            value={model.scope}
            onChange={model.onChangeScope}
            style={styles.segment}
          />
        </View>
      </View>

      <View style={[styles.body, contentMaxWidth != null ? { maxWidth: contentMaxWidth } : null]}>
        {/* 三栏常驻叠层：切 tab 不卸载，home 后并行预热，避免周/月再进骨架 */}
        <View
          style={[
            styles.scopePane,
            model.scope === 'daily' ? styles.scopePaneActive : styles.scopePaneHidden,
          ]}
          pointerEvents={model.scope === 'daily' ? 'auto' : 'none'}
          accessibilityElementsHidden={model.scope !== 'daily'}
          importantForAccessibility={model.scope === 'daily' ? 'auto' : 'no-hide-descendants'}>
          <View style={styles.dailyBody}>
            {model.dailyEntries.length > 0 ? (
              <View style={styles.dayStripWrap}>
                <FoldDailyDayStrip
                  entries={model.dailyEntries}
                  todayYmd={model.todayYmd}
                  selectedYmd={model.dailyYmd}
                  reviewCycleEndYmd={model.reviewCycleEndYmd}
                  configuredDow={model.configuredDow}
                  onSelectDay={model.onDailyYmdChange}
                  animate={animate}
                />
              </View>
            ) : null}
            <View style={styles.dailyJournal}>
              <ReviewJournalScreen
                scope="daily"
                ymd={model.dailyYmd}
                onYmdChange={model.onDailyYmdChange}
                pageApiKey={model.pageApiKey}
                refreshControl={model.refreshControl}
                onRegisterReload={model.registerDailyReload}
                onSwitchToWeekly={model.switchToWeekly}
                embedded
                skipMountReload
                active={model.scope === 'daily'}
              />
            </View>
          </View>
        </View>

        <View
          style={[
            styles.scopePane,
            model.scope === 'weekly' ? styles.scopePaneActive : styles.scopePaneHidden,
          ]}
          pointerEvents={model.scope === 'weekly' ? 'auto' : 'none'}
          accessibilityElementsHidden={model.scope !== 'weekly'}
          importantForAccessibility={model.scope === 'weekly' ? 'auto' : 'no-hide-descendants'}>
          <ReviewJournalScreen
            scope="weekly"
            pageApiKey={model.pageApiKey}
            refreshControl={model.refreshControl}
            onRegisterReload={model.registerWeeklyReload}
            onSwitchToMonthly={model.switchToMonthly}
            onWeekMetaChange={model.onWeekMetaChange}
            embedded
            skipMountReload
            active={model.scope === 'weekly'}
          />
        </View>

        <View
          style={[
            styles.scopePane,
            model.scope === 'monthly' ? styles.scopePaneActive : styles.scopePaneHidden,
          ]}
          pointerEvents={model.scope === 'monthly' ? 'auto' : 'none'}
          accessibilityElementsHidden={model.scope !== 'monthly'}
          importantForAccessibility={model.scope === 'monthly' ? 'auto' : 'no-hide-descendants'}>
          <ReviewJournalScreen
            scope="monthly"
            pageApiKey={model.pageApiKey}
            refreshControl={model.refreshControl}
            onRegisterReload={model.registerMonthlyReload}
            onMonthLabelChange={model.setMonthLabel}
            embedded
            skipMountReload
            active={model.scope === 'monthly'}
          />
        </View>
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
