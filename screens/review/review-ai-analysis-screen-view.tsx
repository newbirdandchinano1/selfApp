/**
 * AI 复盘分析展示（2.F.5）：只消费 Model，无业务落库。
 */
import {
  FoldPopIn,
  FoldRiseIn,
  FoldStreamText,
} from '@/hooks/fold-motion';
import { FoldCard, useFoldTheme } from '@/components/review/fold-ui';
import { Skeleton } from '@/components/ui/skeleton';
import {
  REVIEW_AI_CHART_H,
  REVIEW_AI_CHART_W,
  trendArrow,
} from '@/hooks/review/review-ai-analysis-derived';
import type { ReviewAiAnalysisScreenModel } from '@/hooks/review/use-review-ai-analysis-screen';
import {
  REVIEW_AI_ACTION_META,
  REVIEW_AI_ACTION_ORDER,
} from '@/hooks/bridges/review-ai-quick-create';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { styles } from './review-ai-analysis-screen.styles';

export function ReviewAiAnalysisScreenView({ model }: { model: ReviewAiAnalysisScreenModel }) {
  const { fold } = useFoldTheme();
  const insets = useSafeAreaInsets();
  const {
    visible,
    scopeLabel,
    weekNo,
    canEdit,
    dailyEntries,
    busy,
    hasBody,
    showMotion,
    streamReady,
    headlineDone,
    bodyDone,
    createPickerItem,
    createPickerOpen,
    heroTags,
    headline,
    overviewBody,
    moodValues,
    energyValues,
    suggestionItems,
    tryListTitle,
    chartMoodPath,
    chartMoodArea,
    chartEnergyPath,
    moodEnd,
    energyEnd,
    showShimmer,
    showContent,
    cardsAnimate,
    phase,
    generate,
    writeIn,
    handleClose,
    copyText,
    openCreatePicker,
    closeCreatePicker,
    confirmSuggestionCreate,
    setHeadlineDone,
    setBodyDone,
  } = model;

    return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={() => {
        if (createPickerOpen) {
          closeCreatePicker();
          return;
        }
        handleClose();
      }}
      presentationStyle="fullScreen"
      statusBarTranslucent>
      <View style={[styles.root, { backgroundColor: fold.paper }]}>
        {createPickerOpen ? (
          <View style={styles.createPickerRoot} pointerEvents="box-none">
            <Pressable
              style={styles.createPickerBackdrop}
              onPress={closeCreatePicker}
              accessibilityRole="button"
              accessibilityLabel="关闭"
            />
            <View style={styles.createPickerCenter} pointerEvents="box-none">
              <View
                style={[
                  styles.createPickerDialog,
                  {
                    backgroundColor: fold.card,
                    borderColor: fold.line,
                    shadowColor: 'rgba(20,30,24,1)',
                  },
                ]}>
                <Text
                  style={[styles.createPickerTitle, { color: fold.ink }]}
                  maxFontSizeMultiplier={1.3}>
                  落到哪里
                </Text>
                <Text
                  style={[styles.createPickerHint, { color: fold.muted }]}
                  numberOfLines={2}
                  maxFontSizeMultiplier={1.25}>
                  {createPickerItem?.draftTitle || createPickerItem?.text}
                </Text>
                <View style={styles.createPickerList}>
                  {REVIEW_AI_ACTION_ORDER.map(action => {
                    const meta = REVIEW_AI_ACTION_META[action];
                    return (
                      <Pressable
                        key={action}
                        onPress={() => confirmSuggestionCreate(action)}
                        accessibilityRole="button"
                        accessibilityLabel={meta.createLabel}
                        style={({ pressed }) => [
                          styles.createPickerRow,
                          {
                            borderColor: fold.line,
                            backgroundColor: pressed ? fold.cardSoft : fold.paper2,
                          },
                        ]}>
                        <View style={[styles.createPickerIcon, { backgroundColor: fold.sage2 }]}>
                          <MaterialIcons name={meta.icon} size={17} color={fold.pine} />
                        </View>
                        <Text
                          style={[styles.createPickerLabel, { color: fold.ink }]}
                          maxFontSizeMultiplier={1.3}>
                          {meta.createLabel}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Pressable
                  onPress={closeCreatePicker}
                  accessibilityRole="button"
                  accessibilityLabel="取消"
                  style={({ pressed }) => [
                    styles.createPickerCancel,
                    {
                      backgroundColor: fold.paper2,
                      opacity: pressed ? 0.82 : 1,
                    },
                  ]}>
                  <Text
                    style={[styles.createPickerCancelText, { color: fold.muted }]}
                    maxFontSizeMultiplier={1.3}>
                    取消
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}

      <SafeAreaView style={styles.root} edges={['left', 'right']}>
        <View style={[styles.header, { paddingTop: Math.max(insets.top, 8) }]}>
          <Pressable
            onPress={handleClose}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="返回"
            style={({ pressed }) => [styles.headerBack, { opacity: pressed ? 0.6 : 1 }]}>
            <MaterialIcons name="arrow-back-ios-new" size={18} color={fold.ink2} />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={[styles.headerTitle, { color: fold.ink }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
              AI 复盘分析
            </Text>
            <Text style={[styles.headerSub, { color: fold.muted }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
              GLM · 基于近 7 天日刊
            </Text>
          </View>
          <Pressable
            onPress={() => generate()}
            disabled={!canEdit || busy}
            accessibilityRole="button"
            accessibilityLabel="重新生成 AI 分析"
            style={({ pressed }) => [
              styles.headerPill,
              {
                borderColor: fold.line2,
                backgroundColor: fold.cardSoft,
                opacity: !canEdit || busy ? 0.45 : pressed ? 0.8 : 1,
              },
            ]}>
            {busy ? (
              <ActivityIndicator size="small" color={fold.ink2} />
            ) : (
              <>
                <MaterialIcons name="refresh" size={13} color={fold.ink2} />
                <Text style={[styles.headerPillText, { color: fold.ink2 }]} maxFontSizeMultiplier={1.25}>
                  重新生成
                </Text>
              </>
            )}
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: 12 + Math.max(insets.bottom, 10) },
          ]}>
          <View style={[styles.hero, { backgroundColor: fold.summaryBg }]}>
            <View style={styles.heroRingA} pointerEvents="none" />
            <View style={styles.heroRingB} pointerEvents="none" />
            <View style={styles.heroKicker}>
              <MaterialIcons name="auto-awesome" size={11} color={fold.badgeText} />
              <Text style={[styles.heroKickerText, { color: fold.summaryMuted }]} maxFontSizeMultiplier={1.2}>
                AI OBSERVATION · 第 {weekNo} 周
              </Text>
            </View>
            {showContent ? (
              <>
                <FoldStreamText
                  text={headline}
                  animate={showMotion && streamReady}
                  msPerChar={28}
                  delayMs={80}
                  style={[styles.heroTitle, { color: fold.summaryText }]}
                  maxFontSizeMultiplier={1.25}
                  onDone={() => { setHeadlineDone(true); setBodyDone(true); }}
                />
                <View style={styles.heroTags}>
                  {heroTags.map((tag, i) => (
                    <FoldPopIn
                      key={tag}
                      animate={showMotion && streamReady}
                      index={i}
                      staggerMs={70}
                      delayMs={120}
                      duration={340}>
                      <View
                        style={[
                          styles.heroTag,
                          {
                            borderColor: fold.badgeBorder,
                            backgroundColor: fold.badgeBg,
                          },
                        ]}>
                        <Text
                          style={[styles.heroTagText, { color: fold.badgeText }]}
                          maxFontSizeMultiplier={1.2}>
                          {tag}
                        </Text>
                      </View>
                    </FoldPopIn>
                  ))}
                </View>
              </>
            ) : (
              <>
                <Text style={[styles.heroTitle, { color: fold.summaryText }]} maxFontSizeMultiplier={1.25}>
                  {busy ? '正在观察这一周…' : headline}
                </Text>
                <Text style={[styles.heroBody, { color: fold.summaryMuted }]} maxFontSizeMultiplier={1.3}>
                  {busy
                    ? '骨架准备中，随后会写出标题、概览与可执行建议。'
                    : `写下${scopeLabel}内容后，这里会给出总结标题、复盘概览与可落地的小动作。`}
                </Text>
              </>
            )}
          </View>

          {showShimmer ? (
            <View style={styles.skeletonBlock}>
              <FoldCard style={styles.skeletonCard}>
                <View style={styles.skeletonCol}>
                  <Skeleton width="88%" height={12} borderRadius={4} />
                  <Skeleton width="100%" height={10} borderRadius={4} />
                  <Skeleton width="92%" height={10} borderRadius={4} />
                  <Skeleton width="76%" height={10} borderRadius={4} />
                </View>
              </FoldCard>
            </View>
          ) : null}

          {!showShimmer && !hasBody ? (
            <FoldCard tone="muted" style={styles.emptyCard}>
              <View style={[styles.emptyIcon, { backgroundColor: fold.sage2 }]}>
                <MaterialIcons name="auto-awesome" size={17} color={fold.pine} />
              </View>
              <Text style={[styles.emptyText, { color: fold.muted }]} maxFontSizeMultiplier={1.35}>
                {canEdit
                  ? `写下${scopeLabel}内容后，点「生成 AI 分析」即可看到骨架、流式正文与下一步动作。`
                  : '请在每周复盘日生成 AI 分析；在此之前可以先写日复盘。'}
              </Text>
            </FoldCard>
          ) : null}

          {showContent ? (
            <FoldRiseIn
              animate={cardsAnimate || (showMotion && headlineDone)}
              index={0}
              staggerMs={70}
              delayMs={120}
              duration={350}>
              <FoldCard style={styles.overviewCard}>
                <Text style={[styles.overviewLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
                  复盘概览
                </Text>
                <FoldStreamText
                  text={overviewBody}
                  animate={showMotion && headlineDone}
                  msPerChar={18}
                  delayMs={40}
                  style={[styles.overviewBody, { color: fold.ink2 }]}
                  maxFontSizeMultiplier={1.3}
                />
              </FoldCard>
            </FoldRiseIn>
          ) : null}

          <FoldRiseIn
            animate={showMotion && (bodyDone || (!hasBody && phase === 'idle'))}
            index={1}
            staggerMs={70}
            delayMs={hasBody ? 160 : 0}
            duration={350}>
            <FoldCard style={styles.chartCard}>
              <View style={styles.chartHead}>
                <Text style={[styles.chartTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
                  7 天心情 / 精力
                </Text>
                <Text style={[styles.chartTrend, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
                  心情{' '}
                  <Text style={{ color: fold.sage, fontWeight: '700' }}>{trendArrow(moodValues)}</Text>
                  {' · '}
                  精力{' '}
                  <Text style={{ color: fold.amber, fontWeight: '700' }}>{trendArrow(energyValues)}</Text>
                </Text>
              </View>
              <Svg width="100%" height={REVIEW_AI_CHART_H} viewBox={`0 0 ${REVIEW_AI_CHART_W} ${REVIEW_AI_CHART_H}`}>
                <Defs>
                  <LinearGradient id="moodFill" x1="0" y1="0" x2="0" y2="1">
                    <Stop offset="0" stopColor={fold.sage} stopOpacity={0.3} />
                    <Stop offset="1" stopColor={fold.sage} stopOpacity={0} />
                  </LinearGradient>
                </Defs>
                {chartMoodArea ? <Path d={chartMoodArea} fill="url(#moodFill)" /> : null}
                {chartMoodPath ? (
                  <Path
                    d={chartMoodPath}
                    fill="none"
                    stroke={fold.sage}
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                ) : null}
                {chartEnergyPath ? (
                  <Path
                    d={chartEnergyPath}
                    fill="none"
                    stroke={fold.amber}
                    strokeWidth={1.1}
                    strokeDasharray="2.5 2.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    opacity={0.85}
                  />
                ) : null}
                {moodEnd ? <Circle cx={moodEnd.x} cy={moodEnd.y} r={3} fill={fold.sage} /> : null}
                {energyEnd ? <Circle cx={energyEnd.x} cy={energyEnd.y} r={2.5} fill={fold.amber} /> : null}
              </Svg>
              <View style={styles.chartLabels}>
                {dailyEntries.map(entry => (
                  <Text
                    key={entry.ymd}
                    style={[styles.chartLabel, { color: fold.faint }]}
                    maxFontSizeMultiplier={1.2}>
                    {entry.label.replace(/^\d+月\d+日\s*/, '').replace(/^周/, '')}
                  </Text>
                ))}
              </View>
            </FoldCard>
          </FoldRiseIn>

          {showContent && suggestionItems.length > 0 ? (
            <FoldRiseIn
              animate={cardsAnimate}
              index={2}
              staggerMs={70}
              delayMs={180}
              duration={350}>
              <FoldCard style={styles.suggestCard}>
                <View style={styles.suggestHead}>
                  <Text style={[styles.suggestTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
                    {tryListTitle}
                  </Text>
                  <Text style={[styles.suggestCount, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
                    {suggestionItems.length} 个很小的动作
                  </Text>
                </View>
                {suggestionItems.map((item, index) => (
                  <View key={`suggest-${index}`}>
                    {index > 0 ? <View style={[styles.divider, { backgroundColor: fold.line }]} /> : null}
                    <View style={styles.suggestRow}>
                      <View style={[styles.suggestBadge, { borderColor: '#E7CDA2' }]}>
                        <Text
                          style={[styles.suggestIndex, { color: fold.amber }]}
                          maxFontSizeMultiplier={1.2}>
                          {String(index + 1).padStart(2, '0')}
                        </Text>
                      </View>
                      <Text
                        style={[styles.suggestText, { color: fold.ink2, flex: 1 }]}
                        maxFontSizeMultiplier={1.35}>
                        {item.text}
                      </Text>
                      <Pressable
                        onPress={() => openCreatePicker(index)}
                        accessibilityRole="button"
                        accessibilityLabel={`落到执行：${item.draftTitle || item.text}`}
                        hitSlop={10}
                        style={({ pressed }) => [
                          styles.suggestCreateBtn,
                          {
                            borderColor: fold.line2,
                            backgroundColor: fold.cardSoft,
                            opacity: pressed ? 0.75 : 1,
                          },
                        ]}>
                        <MaterialIcons name="add" size={18} color={fold.pine} />
                      </Pressable>
                    </View>
                  </View>
                ))}
              </FoldCard>
            </FoldRiseIn>
          ) : null}

          <FoldRiseIn
            animate={showMotion && (bodyDone || !hasBody)}
            index={3}
            staggerMs={55}
            delayMs={hasBody ? 220 : 40}
            duration={320}>
            <View style={styles.aiActions}>
              <Pressable
                onPress={() => writeIn()}
                disabled={busy || (!hasBody && !canEdit)}
                accessibilityRole="button"
                accessibilityLabel={hasBody ? '写入 AI 分析' : '生成 AI 分析'}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  {
                    backgroundColor: fold.pineButton,
                    opacity: busy || (!hasBody && !canEdit) ? 0.5 : pressed ? 0.88 : 1,
                  },
                ]}>
                {busy ? (
                  <ActivityIndicator color={fold.onPineButton} />
                ) : (
                  <>
                    <MaterialIcons name="check" size={16} color={fold.onPineButton} />
                    <Text
                      style={[styles.primaryBtnText, { color: fold.onPineButton }]}
                      maxFontSizeMultiplier={1.3}>
                      {hasBody ? '写入 AI 分析' : '生成 AI 分析'}
                    </Text>
                  </>
                )}
              </Pressable>
              <Pressable
                onPress={() => copyText()}
                disabled={!hasBody}
                accessibilityRole="button"
                accessibilityLabel="复制分析"
                style={({ pressed }) => [
                  styles.copyBtn,
                  {
                    borderColor: fold.line2,
                    backgroundColor: fold.cardSoft,
                    opacity: !hasBody ? 0.45 : pressed ? 0.82 : 1,
                  },
                ]}>
                <MaterialIcons name="content-copy" size={14} color={fold.ink2} />
                <Text style={[styles.copyBtnText, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
                  复制
                </Text>
              </Pressable>
            </View>
            <Text style={[styles.footnote, { color: fold.faint }]} maxFontSizeMultiplier={1.25}>
              内容仅基于你本机的复盘数据生成 · 不用于训练
            </Text>
          </FoldRiseIn>
        </ScrollView>
      </SafeAreaView>
      </View>
    </Modal>
  );
}
