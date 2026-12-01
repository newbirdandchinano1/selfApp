/**
 * finance-stats-detail 纯展示（2.G.5）。
 */
// @ts-nocheck
import { FoldRiseIn, FOLD_MOTION_EASE } from '@/hooks/fold-motion';
import { Layout } from '@/constants/design-tokens';
import {
  formatDayLabel,
  formatMoneyPlain,
  formatRankMoney,
} from '@/hooks/finance/finance-stats-detail-derived';
import type { FinanceStatsDetailScreenModel } from '@/hooks/finance/use-finance-stats-detail-screen';
import { financeStatsDetailScreenStyles as styles } from '@/screens/finance/finance-stats-detail-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Alert } from '@/lib/app-feedback';

/** 排行进度条 growX */
function RankBarFill({
  widthPct,
  color,
  animate,
  index,
}: {
  widthPct: number;
  color: string;
  animate: boolean;
  index: number;
}) {
  const progress = React.useRef(new Animated.Value(animate ? 0 : 1)).current;
  const target = Math.max(0, Math.min(100, widthPct));

  React.useEffect(() => {
    if (!animate) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 700,
      delay: 160 + index * 55,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [animate, index, progress, target]);

  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', `${target}%`],
  });

  return <Animated.View style={[styles.rankFill, { width, backgroundColor: color }]} />;
}

export function FinanceStatsDetailScreenView({ model }: { model: FinanceStatsDetailScreenModel }) {
  const {
    aiBusy,
    aiError,
    aiText,
    bg,
    card,
    daysWithRecord,
    entranceKey,
    expandedDays,
    expenseColor,
    expenseRank,
    faint,
    fallbackInsight,
    ff,
    ffFonts,
    headerScrim,
    hiddenCount,
    incomeColor,
    incomeRank,
    insets,
    isDark,
    line,
    motionOn,
    periodTag,
    pine,
    refreshControl,
    router,
    saveSummary,
    saving,
    scrollBottomPad,
    setExpandedDays,
    subtle,
    text,
    trackBg,
    visibleRows,
  } = model;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: bg }]} edges={['left', 'right']}>
      <View
        style={[
          styles.header,
          { paddingTop: insets.top, backgroundColor: headerScrim, borderBottomColor: line },
        ]}>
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
          <View style={styles.headerCenter}>
            <Text style={[styles.headerTitle, { color: text, fontFamily: ffFonts.serif }]}>统计明细</Text>
            <Text style={[styles.headerSub, { color: subtle }]}>DAILY · RANKING</Text>
          </View>
          <Pressable
            onPress={() => Alert.alert('导出', '导出本月明细即将支持，当前可先截图保存。')}
            style={({ pressed }) => [
              styles.pillBtn,
              {
                borderColor: ff.line2,
                backgroundColor: isDark ? ff.cardSoft : 'rgba(255,252,245,0.66)',
              },
              pressed && { opacity: 0.85 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="导出">
            <Text style={[styles.pillBtnText, { color: ff.ink2 }]}>导出</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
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
        showsVerticalScrollIndicator={false}>
        <FoldRiseIn key={`table-${entranceKey}`} animate={motionOn} index={0} fromY={11}>
          <View style={[styles.card, { backgroundColor: card, borderColor: line }]}>
            <View style={styles.tableHeadRow}>
              <Text style={[styles.cardTitle, { color: text }]}>按日汇总</Text>
              <View
                style={[
                  styles.tag,
                  { backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#EEEAE1' },
                ]}>
                <Text style={[styles.tagText, { color: subtle }]}>
                  {periodTag} · {daysWithRecord} 天有记录
                </Text>
              </View>
            </View>
            <View style={styles.tableHead}>
              <Text style={[styles.th, { color: faint }]}>日期</Text>
              <Text style={[styles.th, { color: faint }]}>收入</Text>
              <Text style={[styles.th, { color: faint }]}>支出</Text>
              <Text style={[styles.th, { color: faint }]}>净额</Text>
            </View>
            {visibleRows.length ? (
              visibleRows.map((row) => {
                const net = row.balance;
                return (
                  <View
                    key={row.day}
                    style={[styles.tableRow, { borderBottomColor: isDark ? line : '#F0E9DD' }]}>
                    <Text style={[styles.tdDay, { color: text, fontFamily: ffFonts.mono }]}>
                      {formatDayLabel(row.day)}
                    </Text>
                    <Text style={[styles.td, { color: incomeColor, fontFamily: ffFonts.mono }]}>
                      {row.income > 0 ? formatMoneyPlain(row.income) : '—'}
                    </Text>
                    <Text style={[styles.td, { color: expenseColor, fontFamily: ffFonts.mono }]}>
                      {row.expense > 0 ? formatMoneyPlain(row.expense) : '—'}
                    </Text>
                    <Text
                      style={[
                        styles.td,
                        {
                          color: net > 0 ? incomeColor : net < 0 ? text : faint,
                          fontFamily: ffFonts.mono,
                        },
                      ]}>
                      {net > 0 ? `+${formatMoneyPlain(net)}` : net < 0 ? `-${formatMoneyPlain(net)}` : '—'}
                    </Text>
                  </View>
                );
              })
            ) : (
              <Text style={[styles.empty, { color: faint }]}>本期暂无按日数据</Text>
            )}
            {hiddenCount > 0 ? (
              <Pressable
                onPress={() => setExpandedDays((v) => !v)}
                style={({ pressed }) => [styles.expandBtn, pressed && { opacity: 0.75 }]}
                accessibilityRole="button"
                accessibilityLabel={expandedDays ? '收起' : `展开剩余 ${hiddenCount} 天`}>
                <Text style={[styles.expandText, { color: faint }]}>
                  {expandedDays ? '收起' : `展开剩余 ${hiddenCount} 天`}
                </Text>
                <MaterialIcons
                  name={expandedDays ? 'keyboard-arrow-up' : 'keyboard-arrow-down'}
                  size={16}
                  color={faint}
                />
              </Pressable>
            ) : null}
          </View>
        </FoldRiseIn>

        <FoldRiseIn animate={motionOn} index={1} fromY={10}>
          <View style={styles.sectionH}>
            <Text style={[styles.sectionT, { color: '#4D5C52' }]}>
              Top expenses <Text style={{ color: faint }}>/ 单笔排行</Text>
            </Text>
            <Text style={[styles.sectionA, { color: subtle }]}>支出 · {periodTag}</Text>
          </View>
        </FoldRiseIn>

        <FoldRiseIn key={`exp-${entranceKey}`} animate={motionOn} index={2} fromY={12}>
          <View style={[styles.rankCard, { backgroundColor: card, borderColor: line }]}>
            {expenseRank.length ? (
              expenseRank.map((item, index) => (
                <View
                  key={item.id}
                  style={[
                    styles.rankBig,
                    index < expenseRank.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: isDark ? line : '#ECE4D6',
                    },
                  ]}>
                  <View
                    style={[
                      styles.rno,
                      {
                        backgroundColor: isDark ? 'rgba(216,154,77,0.18)' : '#F2E8D8',
                      },
                    ]}>
                    <Text style={[styles.rnoText, { color: '#A37736', fontFamily: ffFonts.mono }]}>
                      {String(item.rank).padStart(2, '0')}
                    </Text>
                  </View>
                  <View style={styles.rm}>
                    <Text style={[styles.rmTitle, { color: text }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.rmMeta, { color: faint }]} numberOfLines={1}>
                      {item.meta}
                    </Text>
                    <View style={[styles.rbar, { backgroundColor: trackBg }]}>
                      <RankBarFill
                        widthPct={item.widthPct}
                        color="#CF7B5D"
                        animate={motionOn}
                        index={index}
                      />
                    </View>
                  </View>
                  <Text style={[styles.rv, { color: expenseColor, fontFamily: ffFonts.mono }]}>
                    {formatRankMoney(item.amount, 'expense')}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={[styles.empty, { color: faint }]}>暂无支出排行</Text>
            )}
          </View>
        </FoldRiseIn>

        <FoldRiseIn animate={motionOn} index={3} fromY={10}>
          <View style={styles.sectionH}>
            <Text style={[styles.sectionT, { color: '#4D5C52' }]}>
              Top income <Text style={{ color: faint }}>/ 收入排行</Text>
            </Text>
            <Text style={[styles.sectionA, { color: subtle }]}>{periodTag}</Text>
          </View>
        </FoldRiseIn>

        <FoldRiseIn key={`inc-${entranceKey}`} animate={motionOn} index={4} fromY={12}>
          <View style={[styles.rankCard, { backgroundColor: card, borderColor: line }]}>
            {incomeRank.length ? (
              incomeRank.map((item, index) => (
                <View
                  key={item.id}
                  style={[
                    styles.rankBig,
                    index < incomeRank.length - 1 && {
                      borderBottomWidth: StyleSheet.hairlineWidth,
                      borderBottomColor: isDark ? line : '#ECE4D6',
                    },
                  ]}>
                  <View
                    style={[
                      styles.rno,
                      {
                        backgroundColor: isDark ? 'rgba(134,167,149,0.22)' : '#E4EFE7',
                      },
                    ]}>
                    <Text style={[styles.rnoText, { color: '#3F755A', fontFamily: ffFonts.mono }]}>
                      {String(item.rank).padStart(2, '0')}
                    </Text>
                  </View>
                  <View style={styles.rm}>
                    <Text style={[styles.rmTitle, { color: text }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.rmMeta, { color: faint }]} numberOfLines={1}>
                      {item.meta}
                    </Text>
                    <View style={[styles.rbar, { backgroundColor: trackBg }]}>
                      <RankBarFill
                        widthPct={item.widthPct}
                        color="#6D9A80"
                        animate={motionOn}
                        index={index}
                      />
                    </View>
                  </View>
                  <Text style={[styles.rv, { color: incomeColor, fontFamily: ffFonts.mono }]}>
                    {formatRankMoney(item.amount, 'income')}
                  </Text>
                </View>
              ))
            ) : (
              <Text style={[styles.empty, { color: faint }]}>暂无收入排行</Text>
            )}
          </View>
        </FoldRiseIn>

        <FoldRiseIn animate={motionOn} index={5} fromY={11}>
          <View
            style={[
              styles.aiInsight,
              {
                backgroundColor: isDark ? 'rgba(216,154,77,0.12)' : '#F3EDE0',
                borderColor: isDark ? 'rgba(216,154,77,0.25)' : '#E8D9BF',
              },
            ]}>
            {aiBusy && !aiText ? (
              <ActivityIndicator size="small" color={ff.amberInk} />
            ) : (
              <MaterialIcons name="auto-awesome" size={16} color={ff.amberInk} />
            )}
            <Text style={[styles.aiInsightText, { color: isDark ? ff.ink2 : '#6D6658' }]}>
              <Text style={{ fontWeight: '700', color: isDark ? ff.amberInk : '#514B40' }}>AI 分析：</Text>
              {aiError ? `获取失败（${aiError}）。${fallbackInsight}` : aiText ?? fallbackInsight}
            </Text>
          </View>
        </FoldRiseIn>

        <FoldRiseIn animate={motionOn} index={6} fromY={10}>
          <Pressable
            onPress={() => void saveSummary()}
            disabled={saving}
            style={({ pressed }) => [
              styles.primaryBtn,
              { backgroundColor: pine },
              pressed && !saving && { opacity: 0.92, transform: [{ scale: 0.99 }] },
              saving && { opacity: 0.7 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="保存分析摘要">
            {saving ? (
              <ActivityIndicator size="small" color={ff.onPine} />
            ) : (
              <Text style={[styles.primaryBtnText, { color: ff.onPine }]}>保存分析摘要</Text>
            )}
          </Pressable>
        </FoldRiseIn>
      </ScrollView>
    </SafeAreaView>
  );
}
