/**
 * health-analysis 纯展示（2.G.6）。
 */
// @ts-nocheck
import {
  HealthCountUpText,
  HealthGrowBar,
  HealthRiseIn,
  HEALTH_MOTION_EASE,
} from '@/hooks/health/health-motion';
import { HealthIntakeTrendSection } from '@/components/health/health-intake-trend-section';
import { WeightCommentSheet } from '@/components/health/weight-comment-sheet';
import type { HealthAnalysisScreenModel } from '@/hooks/health/use-health-analysis-screen';
import { healthAnalysisScreenStyles as styles } from '@/screens/health/health-analysis-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Animated, Pressable, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function ScoreRing({
  score,
  color,
  track,
  textColor,
  animate,
}: {
  score: number;
  color: string;
  track: string;
  textColor: string;
  animate: boolean;
}) {
  const size = 84;
  const stroke = 7;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, score));
  const targetOffset = c * (1 - clamped / 100);
  const progress = React.useRef(new Animated.Value(animate ? 0 : 1)).current;

  React.useEffect(() => {
    if (!animate) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 1100,
      easing: HEALTH_MOTION_EASE,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [animate, clamped, progress]);

  const dashOffset = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [c, targetOffset],
  });

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg
        width={size}
        height={size}
        style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={color}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={dashOffset}
          strokeLinecap="round"
        />
      </Svg>
      <HealthCountUpText
        value={clamped}
        animate={animate}
        duration={900}
        textStyle={[styles.scoreNum, { color: textColor }]}
      />
    </View>
  );
}

export function HealthAnalysisScreenView(model: HealthAnalysisScreenModel) {
  const {
    aiFetchTokenRef,
    aiWeekly,
    aiWeeklyLoading,
    aiWeeklySource,
    analysis,
    analysisEnterOn,
    contentReady,
    displayInsights,
    displayScore,
    displaySuggestion,
    enterTokenRef,
    entranceOn,
    hh,
    insets,
    isThisWeek,
    loading,
    logicalTodayDate,
    logicalTodayYmd,
    nutrients,
    onApplySuggestion,
    openWeightComment,
    prevEndYmd,
    prevRows,
    prevStartYmd,
    prevYmds,
    rangeLabel,
    refreshControl,
    reload,
    router,
    rows,
    setAiWeekly,
    setAiWeeklyLoading,
    setAiWeeklySource,
    setContentReady,
    setLoading,
    setPrevRows,
    setRows,
    setShowTrend,
    setUser,
    setWeekOffset,
    setWeightCommentBusy,
    setWeightCommentCtx,
    setWeightCommentOpen,
    showTrend,
    user,
    weekEndYmd,
    weekOffset,
    weekStartYmd,
    weekYmds,
    weightCommentBusy,
    weightCommentCtx,
    weightCommentOpen,
    wrapLoad,
  } = model;

    return (
    <SafeAreaView style={[styles.safe, { backgroundColor: hh.paper }]} edges={['left', 'right']}>
      <View style={[styles.header, { paddingTop: insets.top + 4, borderBottomColor: hh.line }]}>
        <Pressable style={styles.headerBtn} onPress={() => router.back()} hitSlop={10} accessibilityLabel="返回">
          <MaterialIcons name="arrow-back" size={22} color={hh.ink} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: hh.ink }]}>健康分析</Text>
          <Text style={[styles.headerSub, { color: hh.muted }]}>WEEKLY · {rangeLabel}</Text>
        </View>
        <Pressable
          onPress={() => setWeekOffset((o) => (o === 0 ? -1 : 0))}
          style={[styles.weekPill, { backgroundColor: hh.card, borderColor: hh.line }]}
          accessibilityLabel={isThisWeek ? '切换到上周' : '回到本周'}>
          <Text style={[styles.weekPillText, { color: hh.inkSoft }]}>
            {isThisWeek ? '本周' : '上周'}
          </Text>
        </Pressable>
      </View>

      {loading && rows.length === 0 ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={hh.pine} />
        </View>
      ) : (
        <ScrollView
          refreshControl={refreshControl}
          contentContainerStyle={[styles.scroll, { paddingBottom: 28 + Math.max(insets.bottom, 12) }]}
          showsVerticalScrollIndicator={false}>
          <HealthRiseIn animate={analysisEnterOn} duration={420} fromY={12}>
            <View style={[styles.summaryCard, { backgroundColor: hh.pine, shadowColor: hh.shadow }]}>
              <ScoreRing
                score={displayScore}
                color={hh.sage}
                track="rgba(247,245,236,0.18)"
                textColor={hh.onPine}
                animate={analysisEnterOn}
              />
              <View style={styles.summaryTextCol}>
                <Text style={[styles.summaryHeadline, { color: hh.onPine }]}>{analysis.headline}</Text>
                <Text style={[styles.summaryBody, { color: 'rgba(247,245,236,0.72)' }]}>
                  {analysis.body}
                </Text>
              </View>
            </View>
          </HealthRiseIn>

          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: hh.ink }]}>四项完成度</Text>
            <Text style={[styles.sectionHint, { color: hh.faint }]}>按每日目标对照</Text>
          </View>
          <HealthRiseIn animate={analysisEnterOn} index={1} staggerMs={70} delayMs={120} duration={400}>
            <View style={[styles.card, { backgroundColor: hh.card, borderColor: hh.line }]}>
              {analysis.metrics.map((m, index) => (
                <View
                  key={m.key}
                  style={[
                    styles.metricRow,
                    index < analysis.metrics.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: hh.line,
                    },
                  ]}>
                  <View style={[styles.metricIcon, { backgroundColor: `${m.color}22` }]}>
                    <MaterialIcons name={m.icon} size={16} color={m.color} />
                  </View>
                  <Text style={[styles.metricLabel, { color: hh.ink }]}>{m.label}</Text>
                  <View style={styles.barWrap}>
                    <HealthGrowBar
                      animate={analysisEnterOn}
                      percent={m.percent}
                      color={m.color}
                      trackColor={hh.track}
                      index={index}
                      staggerMs={80}
                      duration={500}
                      height={6}
                    />
                  </View>
                  <Text style={[styles.metricPct, { color: hh.ink }]}>{m.percent}%</Text>
                  <Text
                    style={[
                      styles.metricDelta,
                      { color: m.delta >= 0 ? hh.pine : '#C45C4A' },
                    ]}>
                    {m.delta > 0 ? `+${m.delta}` : String(m.delta)}
                  </Text>
                </View>
              ))}
            </View>
          </HealthRiseIn>

          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: hh.ink }]}>本周洞察</Text>
            <Text style={[styles.sectionHint, { color: hh.faint }]}>
              {aiWeeklyLoading
                ? 'AI 生成中…'
                : aiWeeklySource === 'ai'
                  ? `AI · ${displayInsights.length} 条`
                  : `${displayInsights.length} 条`}
            </Text>
          </View>
          {displayInsights.length === 0 ? (
            <View style={[styles.emptyInsight, { backgroundColor: hh.cardMuted, borderColor: hh.line }]}>
              <Text style={[styles.emptyInsightText, { color: hh.muted }]}>
                {aiWeeklyLoading
                  ? '正在结合本周摄入生成洞察…'
                  : '记录再多几天，这里会生成时段与训练日洞察'}
              </Text>
            </View>
          ) : (
            <View style={styles.insightList}>
              {displayInsights.map((item, insightIndex) => (
                <HealthRiseIn
                  key={item.key}
                  animate={analysisEnterOn}
                  index={insightIndex}
                  staggerMs={70}
                  delayMs={280}
                  duration={420}
                  fromY={12}
                >
                  <View style={[styles.insightCard, { backgroundColor: hh.card, borderColor: hh.line }]}>
                    <View style={[styles.insightIcon, { backgroundColor: item.tintBg }]}>
                      <MaterialIcons name={item.icon} size={16} color={item.tint} />
                    </View>
                    <View style={styles.insightBody}>
                      <Text style={[styles.insightTitle, { color: hh.ink }]}>{item.title}</Text>
                      <Text style={[styles.insightText, { color: hh.inkSoft }]}>{item.body}</Text>
                    </View>
                  </View>
                </HealthRiseIn>
              ))}
            </View>
          )}

          <View style={styles.sectionHead}>
            <Text style={[styles.sectionTitle, { color: hh.ink }]}>与上周对比</Text>
          </View>
          <View style={[styles.card, { backgroundColor: hh.card, borderColor: hh.line }]}>
            {analysis.metrics.map((m, index) => (
              <View
                key={`cmp-${m.key}`}
                style={[
                  styles.compareRow,
                  index < analysis.metrics.length - 1 && {
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    borderBottomColor: hh.line,
                  },
                ]}>
                <Text style={[styles.compareLabel, { color: hh.ink }]}>{m.label}</Text>
                <Text
                  style={[
                    styles.compareDelta,
                    { color: m.delta >= 0 ? hh.pine : '#C45C4A' },
                  ]}>
                  {m.delta > 0 ? `+${m.delta}%` : `${m.delta}%`}
                </Text>
                <Text style={[styles.compareValue, { color: hh.muted }]}>{m.percent}%</Text>
              </View>
            ))}
          </View>

          {analysis.schedule ? (
            <>
              <View style={styles.sectionHead}>
                <Text style={[styles.sectionTitle, { color: hh.ink }]}>训练日 / 休息日</Text>
                <Text style={[styles.sectionHint, { color: hh.faint }]}>蛋白达成</Text>
              </View>
              <View style={[styles.scheduleRow, { backgroundColor: hh.card, borderColor: hh.line }]}>
                <View style={styles.scheduleCell}>
                  <Text style={[styles.scheduleLabel, { color: hh.muted }]}>训练日</Text>
                  <Text style={[styles.scheduleValue, { color: hh.ink }]}>
                    {analysis.schedule.workout.pct}%
                  </Text>
                  <Text style={[styles.scheduleDays, { color: hh.faint }]}>
                    {analysis.schedule.workout.days} 天
                  </Text>
                </View>
                <View style={[styles.scheduleDivider, { backgroundColor: hh.line }]} />
                <View style={styles.scheduleCell}>
                  <Text style={[styles.scheduleLabel, { color: hh.muted }]}>休息日</Text>
                  <Text style={[styles.scheduleValue, { color: hh.ink }]}>
                    {analysis.schedule.rest.pct}%
                  </Text>
                  <Text style={[styles.scheduleDays, { color: hh.faint }]}>
                    {analysis.schedule.rest.days} 天
                  </Text>
                </View>
              </View>
            </>
          ) : null}

          <Text style={[styles.suggestion, { color: hh.inkSoft }]}>{displaySuggestion}</Text>
          <Pressable
            onPress={onApplySuggestion}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: hh.pine, opacity: pressed ? 0.9 : 1, shadowColor: hh.shadow },
            ]}
            accessibilityRole="button"
            accessibilityLabel="把建议加入下周">
            <Text style={[styles.primaryBtnText, { color: hh.onPine }]}>把建议加入下周</Text>
          </Pressable>

          <Pressable
            onPress={() => void openWeightComment()}
            disabled={weightCommentBusy}
            style={({ pressed }) => [
              styles.weightCommentBtn,
              {
                backgroundColor: hh.card,
                borderColor: hh.line,
                opacity: weightCommentBusy || pressed ? 0.75 : 1,
              },
            ]}
            accessibilityRole="button"
            accessibilityLabel="查看体重趋势短评">
            <MaterialIcons name="monitor-weight" size={18} color={hh.pine} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.weightCommentTitle, { color: hh.ink }]}>体重趋势短评</Text>
              <Text style={[styles.weightCommentSub, { color: hh.muted }]}>
                本地体重 + 近周热量 · 非医疗建议
              </Text>
            </View>
            <MaterialIcons name="chevron-right" size={20} color={hh.faint} />
          </Pressable>

          <Pressable
            onPress={() => setShowTrend((v) => !v)}
            style={styles.trendToggle}
            accessibilityRole="button"
            accessibilityLabel={showTrend ? '收起趋势图' : '展开趋势图'}>
            <Text style={[styles.trendToggleText, { color: hh.pine }]}>
              {showTrend ? '收起摄入趋势' : '查看摄入趋势图'}
            </Text>
            <MaterialIcons
              name={showTrend ? 'expand-less' : 'expand-more'}
              size={20}
              color={hh.pine}
            />
          </Pressable>
          {showTrend ? (
            <View style={styles.trendWrap}>
              <HealthIntakeTrendSection
                logicalToday={logicalTodayDate}
                hideSectionHeader
              />
            </View>
          ) : null}
        </ScrollView>
      )}

      <WeightCommentSheet
        visible={weightCommentOpen}
        onClose={() => setWeightCommentOpen(false)}
        context={weightCommentCtx}
      />
    </SafeAreaView>
  );
}
