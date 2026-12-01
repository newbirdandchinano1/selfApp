/**
 * assets 纯展示（2.G.4）。数据与回调来自 useAssetsScreen。
 */
// @ts-nocheck
import { Skeleton } from '@/components/ui';
import {
  FoldBreathe,
  FoldCountUpText,
  FoldRiseIn,
  FOLD_MOTION_EASE,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import { Layout } from '@/constants/design-tokens';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';

import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { FINANCE_ACCOUNT_ICON_OPTIONS } from '@/lib/constants/finance-account-icons';
import {
  isAssetsAccountExcludedFromAggregates,
  loadFinanceCatalogForAssets,
  loadFinanceTransactionsForAssets,
} from '@/hooks/finance/assets-entity-writes';
import {
  computeNetWorthTotal,
  computeTotalAssets,
  computeTotalLiabilitiesAbs,
  financeLiabilityDebtMagnitude,
  getTxnNetWorthTotalDelta,
  isFinanceLiabilityAccount,
} from '@/hooks/bridges/finance-net-worth';
import type {
  FinanceAccountBalanceRow,
  FinanceAccountTypeRow,
  FinanceTransactionRow,
} from '@/lib/repositories/finance/finance.types';
import { MaterialIcons } from '@expo/vector-icons';
import { useFocusEffect } from 'expo-router/react-navigation';
import { useRouter } from 'expo-router';
import React from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle } from 'react-native-svg';

const PAGE_API_KEY = 'assets';

type UiAccountType = 'cash_wallet' | 'bank' | 'investment' | 'liability' | 'custom' | 'unknown';

type AllocSegKey = 'bank' | 'invest' | 'cash' | 'other';

type AllocSegment = {
  key: AllocSegKey;
  label: string;
  amount: number;
  color: string;
  groupAnchor: string;
};

const ALLOC_COLORS: Record<AllocSegKey, string> = {
  bank: '#1E4034',
  invest: '#779887',
  cash: '#D7A054',
  other: '#D8CFC0',
};

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

function formatMoney2(value: number) {
  const abs = Math.abs(value);
  return `¥${abs.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatSignedMoneyTrunc2(value: number) {
  if (!Number.isFinite(value)) return '¥0.00';
  const factor = 100;
  const truncated =
    value >= 0 ? Math.floor(value * factor + 1e-9) / factor : Math.ceil(value * factor - 1e-9) / factor;
  const abs = Math.abs(truncated);
  const prefix = truncated < 0 ? '-¥' : '¥';
  return `${prefix}${abs.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatDebtMoney2(value: number) {
  const abs = Math.abs(value);
  if (abs === 0) return '¥0.00';
  return `-¥${abs.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function formatCompactMoney(value: number) {
  const abs = Math.abs(value);
  if (abs >= 10000) {
    const wan = abs / 10000;
    const text = wan >= 100 ? wan.toFixed(0) : wan.toFixed(1).replace(/\.0$/, '');
    return `¥${text}万`;
  }
  if (abs >= 1000) return `¥${(abs / 1000).toFixed(1).replace(/\.0$/, '')}k`;
  return `¥${abs.toFixed(0)}`;
}

function AssetsPageSkeleton({ paper2, line }: { paper2: string; line: string }) {
  return (
    <View style={styles.skeletonWrap}>
      <View style={[styles.heroCard, { backgroundColor: paper2, borderColor: line }]}>
        <Skeleton width={110} height={12} borderRadius={6} />
        <Skeleton width={200} height={36} borderRadius={10} style={{ marginTop: 12 }} />
        <Skeleton width={160} height={14} borderRadius={7} style={{ marginTop: 10 }} />
        <View style={styles.splitRow}>
          <Skeleton width="48%" height={58} borderRadius={10} />
          <Skeleton width="48%" height={58} borderRadius={10} />
        </View>
      </View>
      <View style={[styles.allocCard, { backgroundColor: paper2, borderColor: line }]}>
        <Skeleton width={72} height={14} borderRadius={6} />
        <View style={[styles.allocWrap, { marginTop: 14 }]}>
          <Skeleton width={94} height={94} borderRadius={47} />
          <View style={{ flex: 1, gap: 10 }}>
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} width="100%" height={14} borderRadius={6} />
            ))}
          </View>
        </View>
      </View>
      {Array.from({ length: 2 }).map((_, g) => (
        <View key={g} style={{ gap: 8 }}>
          <Skeleton width={120} height={12} borderRadius={6} />
          <View style={[styles.acctList, { backgroundColor: paper2, borderColor: line }]}>
            {Array.from({ length: 2 }).map((_, i) => (
              <View key={i} style={[styles.acctItem, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: line }]}>
                <Skeleton width={27} height={27} borderRadius={8} />
                <View style={{ flex: 1, gap: 6 }}>
                  <Skeleton width="55%" height={13} borderRadius={5} />
                  <Skeleton width="35%" height={10} borderRadius={5} />
                </View>
                <Skeleton width={72} height={14} borderRadius={6} />
              </View>
            ))}
          </View>
        </View>
      ))}
    </View>
  );
}

/** 资产配置环图：多段 stroke + 入场生长（设计稿 800ms）+ 轻呼吸 */
function AllocDonut({
  segments,
  total,
  animate,
  holeColor,
  holeBorder,
  monoFont,
  pine,
  muted,
}: {
  segments: AllocSegment[];
  total: number;
  animate: boolean;
  holeColor: string;
  holeBorder: string;
  monoFont?: string;
  pine: string;
  muted: string;
}) {
  const size = 94;
  const stroke = 18;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const segKey = segments.map((s) => `${s.key}:${s.amount}`).join('|');
  const progress = React.useRef(new Animated.Value(animate ? 0 : 1)).current;
  const breathe = React.useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    if (!animate) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 800,
      delay: 80,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [animate, progress, segKey]);

  React.useEffect(() => {
    if (!animate) {
      breathe.setValue(1);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(breathe, {
          toValue: 1.035,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
        Animated.timing(breathe, {
          toValue: 1,
          duration: 1700,
          easing: Easing.inOut(Easing.sin),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [animate, breathe]);

  let offset = 0;
  const arcs = segments
    .filter((s) => s.amount > 0 && total > 0)
    .map((s) => {
      const ratio = s.amount / total;
      const len = Math.max(c * ratio, 0.8);
      const start = offset;
      offset += len;
      return { ...s, len, start };
    });

  const hole = size - stroke * 2 + 2;

  return (
    <Animated.View style={{ width: size, height: size, transform: [{ scale: breathe }] }}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={holeBorder}
          strokeWidth={stroke}
          fill="none"
          opacity={0.35}
        />
        {arcs.map((arc) => (
          <AnimatedCircle
            key={arc.key}
            cx={size / 2}
            cy={size / 2}
            r={r}
            stroke={arc.color}
            strokeWidth={stroke}
            fill="none"
            strokeDasharray={`${arc.len} ${c}`}
            strokeDashoffset={progress.interpolate({
              inputRange: [0, 1],
              outputRange: [arc.len + (c - arc.start), c - arc.start],
            })}
          />
        ))}
      </Svg>
      <View
        pointerEvents="none"
        style={[
          styles.allocHole,
          {
            backgroundColor: holeColor,
            borderColor: holeBorder,
            width: hole,
            height: hole,
            borderRadius: hole / 2,
            top: (size - hole) / 2,
            left: (size - hole) / 2,
          },
        ]}>
        <Text style={[styles.allocCenterPct, { color: pine, fontFamily: monoFont }]}>100%</Text>
        <Text style={[styles.allocCenterSub, { color: muted }]}>
          {total > 0 ? formatCompactMoney(total) : '¥0'}
        </Text>
      </View>
    </Animated.View>
  );
}
import { assetsScreenStyles as styles } from '@/screens/finance/assets-screen.styles';

import type { AssetsScreenModel } from '@/hooks/finance/use-assets-screen';

export type AssetsScreenViewProps = AssetsScreenModel;

export function AssetsScreenView(m: AssetsScreenViewProps) {
  const {
    LIST_ENTRANCE_BASE_MS,
    LIST_GROUP_GAP_MS,
    LIST_ROW_STAGGER_MS,
    accountDotLabel,
    accountIcon,
    accountTypes,
    accounts,
    allocSegments,
    bg,
    card,
    clay,
    contentOpacity,
    contentRevealDoneRef,
    customTypeGroups,
    entranceReady,
    fabBottom,
    faint,
    ff,
    ffFonts,
    foldAnimate,
    formatAccountRowBalance,
    groupMixedLedgerSum,
    groupYRef,
    grouped,
    hasAnyAccount,
    hasAssets,
    headerScrim,
    income,
    initialLoadPending,
    insets,
    isDark,
    isLiabilityAccount,
    line,
    monthTrend,
    motionOn,
    motionReady,
    netWorth,
    onGroupLayout,
    openAccountDetail,
    paper2,
    parseUiMeta,
    pine,
    refreshControl,
    reload,
    router,
    scrollBottomPad,
    scrollRef,
    scrollToGroup,
    setAccountTypes,
    setAccounts,
    setEntranceReady,
    setInitialLoadPending,
    setSkeletonMounted,
    setSyncLabel,
    setTransactions,
    showContent,
    skeletonMounted,
    skeletonOpacity,
    subtle,
    sumAssetBalanceForDisplay,
    sumLiabilityDebtMagnitudes,
    syncLabel,
    text,
    totalAssets,
    totalLiabilitiesAbs,
    transactions,
    trendColor,
    trendPctLabel,
    trendTone,
    wrapLoad,
  } = m;


  const renderAccountGroup = (
    key: string,
    title: string,
    titleEn: string,
    tone: 'bank' | 'invest' | 'debt' | 'neutral',
    rows: FinanceAccountBalanceRow[],
    sumLabel: string,
    groupIndex: number,
    debtStyle = false,
  ) => {
    if (rows.length === 0) return null;
    const dotBg =
      tone === 'invest'
        ? isDark
          ? 'rgba(215,160,84,0.22)'
          : '#F4E9D7'
        : tone === 'debt'
          ? isDark
            ? 'rgba(198,106,76,0.22)'
            : '#F3E0D9'
          : isDark
            ? 'rgba(134,167,149,0.2)'
            : '#E9EFE8';
    const dotFg =
      tone === 'invest' ? ff.amberInk : tone === 'debt' ? ff.clayInk : isDark ? ff.sage : '#486654';
    const groupDelay = LIST_ENTRANCE_BASE_MS + groupIndex * LIST_GROUP_GAP_MS;

    return (
      <View key={key} style={styles.acctGroup} onLayout={(e) => onGroupLayout(key, e)}>
        <FoldRiseIn
          animate={motionOn}
          delayMs={groupDelay}
          duration={420}
          fromY={16}
          fromScale={0.97}
          staggerMs={0}>
          <View style={styles.acctGroupH}>
            <Text style={[styles.acctGroupTitle, { color: debtStyle ? clay : '#4D5C52' }]}>
              {title} <Text style={{ color: faint }}>/ {titleEn}</Text>
            </Text>
            <Text style={[styles.acctGroupSum, { color: debtStyle ? clay : subtle, fontFamily: ffFonts.mono }]}>
              {sumLabel}
            </Text>
          </View>
        </FoldRiseIn>
        <View style={[styles.acctList, { backgroundColor: card, borderColor: line }]}>
          {rows.map((acc, index) => {
            const meta = parseUiMeta(acc);
            const subParts = [
              meta.uiType === 'bank'
                ? '储蓄卡'
                : meta.uiType === 'investment'
                  ? '基金'
                  : meta.uiType === 'cash_wallet'
                    ? '现金'
                    : meta.uiType === 'liability'
                      ? '负债'
                      : meta.customTypeName || '账户',
              acc.account_no ? (acc.account_no.length <= 6 ? acc.account_no : `尾号 ${acc.account_no.slice(-4)}`) : null,
              acc.note?.trim() || null,
            ].filter(Boolean);
            return (
              <FoldRiseIn
                key={acc.id}
                animate={motionOn}
                index={index}
                staggerMs={LIST_ROW_STAGGER_MS}
                delayMs={groupDelay + 55}
                duration={400}
                fromY={14}
                fromScale={0.98}>
                <Pressable
                  onPress={() => openAccountDetail(acc)}
                  accessibilityRole="button"
                  accessibilityLabel={`${acc.name} ${formatAccountRowBalance(acc)}`}
                  style={({ pressed }) => [
                    styles.acctItem,
                    index > 0
                      ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: isDark ? line : '#ECE4D6' }
                      : null,
                    pressed && { opacity: 0.82, transform: [{ scale: 0.985 }] },
                  ]}>
                  <View style={[styles.acctDot, { backgroundColor: dotBg }]}>
                    {tone === 'invest' || tone === 'debt' ? (
                      <MaterialIcons name={accountIcon(acc)} size={14} color={dotFg} />
                    ) : (
                      <Text style={[styles.acctDotText, { color: dotFg }]}>{accountDotLabel(acc)}</Text>
                    )}
                  </View>
                  <View style={styles.acctMain}>
                    <Text style={[styles.acctName, { color: text }]} numberOfLines={1}>
                      {acc.name}
                      {acc.account_no && meta.uiType === 'bank' ? ` · ${acc.account_no.slice(-4)}` : ''}
                    </Text>
                    {subParts.length > 0 ? (
                      <Text style={[styles.acctSub, { color: faint }]} numberOfLines={1}>
                        {subParts.join(' · ')}
                      </Text>
                    ) : null}
                  </View>
                  <Text
                    style={[
                      styles.acctValue,
                      {
                        color: debtStyle || isLiabilityAccount(acc) ? clay : '#405147',
                        fontFamily: ffFonts.mono,
                      },
                    ]}>
                    {formatAccountRowBalance(acc)}
                  </Text>
                  <MaterialIcons name="chevron-right" size={16} color={faint} />
                </Pressable>
              </FoldRiseIn>
            );
          })}
        </View>
      </View>
    );
  };

return (
    <SafeAreaView style={[styles.container, { backgroundColor: bg }]} edges={['left', 'right']}>
      <View style={[styles.header, { paddingTop: insets.top, backgroundColor: headerScrim, borderBottomColor: line }]}>
        <View style={styles.headerInner}>
          <Pressable
            onPress={() => router.back()}
            style={({ pressed }) => [
              styles.foldIconBtn,
              { borderColor: line, backgroundColor: card },
              pressed && { opacity: 0.85, transform: [{ scale: 0.94 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="返回">
            <MaterialIcons name="arrow-back" size={16} color={ff.ink2} />
          </Pressable>
          <View style={styles.headerText}>
            <Text style={[styles.headerTitle, { color: text, fontFamily: ffFonts.serif }]}>资产</Text>
            <Text style={[styles.headerSub, { color: subtle }]} numberOfLines={1}>
              {hasAnyAccount ? `真实账户 · ${syncLabel}` : '真实账户 · 还没有开始'}
            </Text>
          </View>
          <View style={styles.headerActions}>
            <Pressable
              onPress={() => router.push('/finance-calendar')}
              style={({ pressed }) => [
                styles.foldIconBtn,
                { borderColor: line, backgroundColor: card },
                pressed && { opacity: 0.85, transform: [{ scale: 0.94 }] },
              ]}
              accessibilityRole="button"
              accessibilityLabel="财务日历">
              <MaterialIcons name="calendar-today" size={16} color={ff.ink2} />
            </Pressable>
          </View>
        </View>
      </View>

      <View style={styles.body}>
        {skeletonMounted ? (
          <Animated.View
            pointerEvents={initialLoadPending || !showContent ? 'auto' : 'none'}
            style={[StyleSheet.absoluteFill, { opacity: skeletonOpacity, zIndex: 2 }]}>
            <ScrollView
              contentContainerStyle={[
                styles.content,
                {
                  paddingBottom: scrollBottomPad,
                  maxWidth: Layout.contentMaxWidth,
                  alignSelf: 'center',
                  width: '100%',
                },
              ]}
              showsVerticalScrollIndicator={false}>
              <AssetsPageSkeleton paper2={paper2} line={line} />
            </ScrollView>
          </Animated.View>
        ) : null}

        {/* 仅 entranceReady 后挂载：FoldRiseIn 首屏 animate=true 从 0 起，无终态闪屏 */}
        {showContent ? (
        <Animated.View style={{ flex: 1, opacity: contentOpacity }}>
          <ScrollView
            ref={scrollRef}
            refreshControl={refreshControl}
            contentContainerStyle={[
              styles.content,
              {
                paddingBottom: scrollBottomPad,
                maxWidth: Layout.contentMaxWidth,
                alignSelf: 'center',
                width: '100%',
              },
            ]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled">
            <FoldRiseIn animate={motionOn} duration={460} fromY={20} fromScale={0.96} delayMs={0}>
              <View
                style={[
                  styles.heroCard,
                  {
                    backgroundColor: isDark ? ff.paper2 : undefined,
                    borderColor: line,
                  },
                  !isDark && styles.heroCardLight,
                ]}>
                {!isDark ? <View pointerEvents="none" style={styles.heroDecor} /> : null}
                <Text style={[styles.eyebrow, { color: faint, textAlign: hasAnyAccount ? 'left' : 'center' }]}>
                  Net worth / 净资产
                </Text>
                {!hasAnyAccount ? (
                  <Text
                    style={[
                      styles.assetAmount,
                      { color: faint, fontFamily: ffFonts.mono, fontSize: 28, textAlign: 'center' },
                    ]}>
                    ¥ —
                  </Text>
                ) : (
                  <FoldCountUpText
                    value={netWorth}
                    animate={motionOn}
                    duration={760}
                    delayMs={90}
                    textStyle={[
                      styles.assetAmount,
                      {
                        color: netWorth < 0 ? clay : pine,
                        fontFamily: ffFonts.mono,
                      },
                    ]}
                    formatter={(n) => formatSignedMoneyTrunc2(n)}
                  />
                )}
                <FoldRiseIn animate={motionOn} delayMs={120} duration={360} fromY={10}>
                  <View style={[styles.assetChange, !hasAnyAccount && { justifyContent: 'center' }]}>
                    {!hasAnyAccount ? (
                      <Text style={{ color: faint, fontSize: 12 }}>添加第一个账户后开始计算</Text>
                    ) : (
                      <>
                        {trendPctLabel ? (
                          <Text style={{ color: trendColor, fontFamily: ffFonts.mono, fontWeight: '700', fontSize: 12 }}>
                            {trendPctLabel}
                          </Text>
                        ) : null}
                        <Text style={{ color: trendColor, fontSize: 12, flexShrink: 1 }}>
                          {monthTrend.hasActivity && Math.abs(monthTrend.delta) >= 0.01
                            ? `较月初 ${monthTrend.delta >= 0 ? '+' : '−'}${formatMoney2(Math.abs(monthTrend.delta))}`
                            : '较月初持平'}
                        </Text>
                        {trendTone === 'up' ? (
                          <View style={[styles.tagGreen, { marginLeft: 'auto' }]}>
                            <Text style={styles.tagGreenText}>跑赢预算</Text>
                          </View>
                        ) : null}
                      </>
                    )}
                  </View>
                </FoldRiseIn>
                <View style={styles.splitRow}>
                  <FoldRiseIn
                    animate={motionOn}
                    index={0}
                    staggerMs={55}
                    delayMs={160}
                    duration={400}
                    fromY={12}
                    fromScale={0.96}
                    style={{ flex: 1 }}>
                    <View
                      style={[
                        styles.splitCell,
                        {
                          backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F4EEE2',
                          borderColor: isDark ? line : '#E7DDCC',
                        },
                      ]}>
                      <Text style={[styles.splitLabel, { color: faint }]}>总资产</Text>
                      <Text
                        style={[
                          styles.splitValue,
                          { color: hasAnyAccount ? '#3A4C41' : faint, fontFamily: ffFonts.mono },
                        ]}>
                        {formatMoney2(totalAssets)}
                      </Text>
                    </View>
                  </FoldRiseIn>
                  <FoldRiseIn
                    animate={motionOn}
                    index={1}
                    staggerMs={55}
                    delayMs={160}
                    duration={400}
                    fromY={12}
                    fromScale={0.96}
                    style={{ flex: 1 }}>
                    <View
                      style={[
                        styles.splitCell,
                        {
                          backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : '#F4EEE2',
                          borderColor: isDark ? line : '#E7DDCC',
                        },
                      ]}>
                      <Text style={[styles.splitLabel, { color: faint }]}>总负债</Text>
                      <Text
                        style={[
                          styles.splitValue,
                          { color: hasAnyAccount ? clay : faint, fontFamily: ffFonts.mono },
                        ]}>
                        {formatMoney2(totalLiabilitiesAbs)}
                      </Text>
                    </View>
                  </FoldRiseIn>
                </View>
              </View>
            </FoldRiseIn>

            {hasAnyAccount ? (
              <FoldRiseIn animate={motionOn} delayMs={90} duration={460} fromY={18} fromScale={0.96}>
                <View style={[styles.allocCard, { backgroundColor: card, borderColor: line }]}>
                  <View style={styles.allocHeader}>
                    <Text style={[styles.allocTitle, { color: text }]}>资产配置</Text>
                    <Text style={[styles.allocHint, { color: faint }]}>按当前市值</Text>
                  </View>
                  {allocSegments.length === 0 ? (
                    <Text style={{ color: subtle, fontSize: 13, marginTop: 8 }}>暂无资产分布</Text>
                  ) : (
                    <View style={styles.allocWrap}>
                      <AllocDonut
                        segments={allocSegments}
                        total={totalAssets}
                        animate={motionOn}
                        holeColor={card}
                        holeBorder={isDark ? line : '#EDE4D5'}
                        monoFont={ffFonts.mono}
                        pine={pine}
                        muted={faint}
                      />
                      <View style={styles.legend}>
                        {allocSegments.map((seg, i) => {
                          const pct = hasAssets ? Math.round((seg.amount / totalAssets) * 100) : 0;
                          return (
                            <FoldRiseIn
                              key={seg.key}
                              animate={motionOn}
                              index={i}
                              staggerMs={50}
                              delayMs={200}
                              duration={400}
                              fromY={12}
                              fromScale={0.97}>
                              <Pressable
                                onPress={() => scrollToGroup(seg.groupAnchor)}
                                accessibilityRole="button"
                                accessibilityLabel={`${seg.label} ${pct}% ${formatMoney2(seg.amount)}`}
                                style={({ pressed }) => [styles.legendRow, pressed && { opacity: 0.75 }]}>
                                <View style={[styles.legendDot, { backgroundColor: seg.color }]} />
                                <Text style={[styles.legendLabel, { color: subtle }]}>{seg.label}</Text>
                                <Text style={[styles.legendPct, { color: '#3E5045', fontFamily: ffFonts.mono }]}>
                                  {pct}%
                                </Text>
                                <Text style={[styles.legendAmt, { color: faint }]}>
                                  {formatCompactMoney(seg.amount)}
                                </Text>
                              </Pressable>
                            </FoldRiseIn>
                          );
                        })}
                      </View>
                    </View>
                  )}
                </View>
              </FoldRiseIn>
            ) : null}

            {!hasAnyAccount ? (
              <View style={styles.emptyBlock}>
                <FoldRiseIn animate={motionOn} delayMs={100} duration={460} fromY={18} fromScale={0.96}>
                  <View
                    style={[
                      styles.emptyCard,
                      {
                        borderColor: isDark ? line : '#D5C7B3',
                        backgroundColor: isDark ? ff.cardSoft : 'rgba(255,252,245,0.54)',
                      },
                    ]}>
                    <FoldBreathe animate={motionOn} style={styles.emptyIllus}>
                      <View
                        style={[
                          styles.emptySheet,
                          styles.emptySheet1,
                          { backgroundColor: isDark ? ff.paper2 : '#F2EBDD', borderColor: isDark ? line : '#DACDB9' },
                        ]}
                      />
                      <View
                        style={[
                          styles.emptySheet,
                          styles.emptySheet2,
                          { backgroundColor: isDark ? ff.paper2 : '#F8F4EA', borderColor: isDark ? line : '#DACDB9' },
                        ]}
                      />
                      <View
                        style={[
                          styles.emptySheet,
                          styles.emptySheet3,
                          { backgroundColor: card, borderColor: isDark ? line : '#DACDB9' },
                        ]}>
                        <MaterialIcons name="add" size={18} color="#9CAB9F" />
                      </View>
                    </FoldBreathe>
                    <Text style={[styles.emptyTitle, { color: pine, fontFamily: ffFonts.serif }]}>
                      先放进一个真实账户
                    </Text>
                    <Text style={[styles.emptyBody, { color: subtle }]}>
                      银行卡、支付宝、现金或投资账户。{'\n'}余额只用于看总览，不会连接银行。
                    </Text>
                    <Pressable
                      onPress={() => router.push('/add-account')}
                      style={({ pressed }) => [
                        styles.emptyCta,
                        { backgroundColor: pine },
                        pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
                      ]}>
                      <MaterialIcons name="add" size={16} color={ff.onPine} />
                      <Text style={[styles.emptyCtaText, { color: ff.onPine }]}>添加账户</Text>
                    </Pressable>
                  </View>
                </FoldRiseIn>

                <FoldRiseIn animate={motionOn} delayMs={180} duration={400} fromY={14} fromScale={0.98}>
                  <View
                    style={[
                      styles.ghostAccount,
                      {
                        borderColor: isDark ? line : '#CFC0AA',
                        backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : 'rgba(255,252,245,0.35)',
                      },
                    ]}>
                    <MaterialIcons name="account-balance" size={16} color={faint} />
                    <Text style={{ color: faint, fontSize: 12 }}>账户列表会出现在这里</Text>
                  </View>
                </FoldRiseIn>

                <FoldRiseIn animate={motionOn} delayMs={240} duration={360} fromY={10}>
                  <View style={styles.sectionH}>
                    <Text style={[styles.sectionHT, { color: subtle }]}>Add later / 以后也可以</Text>
                    <Text style={[styles.sectionHA, { color: faint }]}>从首页或账户详情</Text>
                  </View>
                </FoldRiseIn>
                <FoldRiseIn animate={motionOn} index={0} staggerMs={55} delayMs={280} duration={400} fromY={12} fromScale={0.98}>
                  <View
                    style={[
                      styles.rowLink,
                      {
                        backgroundColor: isDark ? ff.paper2 : '#F5F0E5',
                        borderColor: isDark ? line : '#E5DBC9',
                      },
                    ]}>
                    <View style={[styles.rowLinkIcon, { backgroundColor: isDark ? ff.sage2 : '#E8EFE8' }]}>
                      <MaterialIcons name="repeat" size={14} color={isDark ? ff.sage : '#4B6B59'} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.rowLinkTitle, { color: text }]}>房贷、信用卡也可以登记</Text>
                      <Text style={[styles.rowLinkSub, { color: faint }]}>负债会从净资产中扣除</Text>
                    </View>
                  </View>
                </FoldRiseIn>
                <FoldRiseIn animate={motionOn} index={1} staggerMs={55} delayMs={280} duration={400} fromY={12} fromScale={0.98}>
                  <View
                    style={[
                      styles.rowLink,
                      {
                        backgroundColor: isDark ? ff.paper2 : '#F5F0E5',
                        borderColor: isDark ? line : '#E5DBC9',
                      },
                    ]}>
                    <View style={[styles.rowLinkIcon, { backgroundColor: isDark ? ff.amber2 : '#F4E9D7' }]}>
                      <MaterialIcons name="shield" size={14} color={ff.amberInk} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.rowLinkTitle, { color: text }]}>随时可关闭「计入总资产」</Text>
                      <Text style={[styles.rowLinkSub, { color: faint }]}>不影响账户本身与流水</Text>
                    </View>
                  </View>
                </FoldRiseIn>
              </View>
            ) : (
              <View style={styles.accounts}>
                {(() => {
                  let gi = 0;
                  const nodes: React.ReactNode[] = [];
                  const push = (
                    key: string,
                    title: string,
                    titleEn: string,
                    tone: 'bank' | 'invest' | 'debt' | 'neutral',
                    rows: FinanceAccountBalanceRow[],
                    sumLabel: string,
                    debtStyle = false,
                  ) => {
                    if (rows.length === 0) return;
                    nodes.push(
                      renderAccountGroup(key, title, titleEn, tone, rows, sumLabel, gi, debtStyle),
                    );
                    gi += 1;
                  };
                  push(
                    'cash',
                    '现金',
                    'Cash',
                    'neutral',
                    grouped.cash_wallet,
                    formatMoney2(sumAssetBalanceForDisplay(grouped.cash_wallet)),
                  );
                  push(
                    'bank',
                    '银行',
                    'Bank',
                    'bank',
                    grouped.bank,
                    formatMoney2(sumAssetBalanceForDisplay(grouped.bank)),
                  );
                  push(
                    'invest',
                    '投资',
                    'Invest',
                    'invest',
                    grouped.investment,
                    formatMoney2(sumAssetBalanceForDisplay(grouped.investment)),
                  );
                  for (const g of customTypeGroups) {
                    push(
                      `custom-${g.name}`,
                      g.name,
                      'Custom',
                      'neutral',
                      g.rows,
                      formatMoney2(groupMixedLedgerSum(g.rows)),
                    );
                  }
                  if (grouped.unknown.length > 0) {
                    push(
                      'unknown',
                      '其他',
                      'Other',
                      'neutral',
                      grouped.unknown,
                      formatMoney2(groupMixedLedgerSum(grouped.unknown)),
                    );
                  }
                  push(
                    'liability',
                    '负债',
                    'Debt',
                    'debt',
                    grouped.liability,
                    formatDebtMoney2(sumLiabilityDebtMagnitudes(grouped.liability)),
                    true,
                  );
                  return nodes;
                })()}
                <FoldRiseIn animate={motionOn} delayMs={LIST_ENTRANCE_BASE_MS + 160} duration={360} fromY={8}>
                  <Text style={[styles.miniNote, { color: faint }]}>
                    合计 {accounts.length} 个账户 · 负债不计入配置比例
                  </Text>
                </FoldRiseIn>
              </View>
            )}
          </ScrollView>
        </Animated.View>
        ) : null}

        <Pressable
          onPress={() => router.push('/add-account')}
          accessibilityRole="button"
          accessibilityLabel="添加账户"
          style={({ pressed }) => [
            styles.fab,
            {
              bottom: fabBottom,
              backgroundColor: pine,
              shadowColor: ff.shadow,
            },
            pressed && { opacity: 0.92, transform: [{ scale: 0.96 }] },
          ]}>
          <MaterialIcons name="add" size={24} color={ff.onPine} />
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
