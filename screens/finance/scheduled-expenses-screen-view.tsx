/**
 * scheduled-expenses 纯展示（2.G.5）。
 */
// @ts-nocheck
import {
  FoldBreathe,
  FoldCountUpText,
  FoldRiseIn,
} from '@/hooks/fold-motion';
import { FinanceFoldSwitch } from '@/components/finance/finance-fold-switch';
import { Skeleton } from '@/components/ui';
import { Layout } from '@/constants/design-tokens';
import {
  TEMPLATES,
  formatMoney0,
  formatMoney2,
  formatTriggeredWhen,
  itemVisual,
  metaLine,
} from '@/hooks/finance/scheduled-expenses-derived';
import { scheduledExpenseIdFromTxnExtra } from '@/hooks/finance/scheduled-expenses-entity-writes';
import type { ScheduledExpensesScreenModel } from '@/hooks/finance/use-scheduled-expenses-screen';
import { findNextScheduledExpenseOccurrence } from '@/hooks/bridges/finance-scheduled-expense';
import { scheduledExpensesScreenStyles as styles } from '@/screens/finance/scheduled-expenses-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

function NextChip({
  enabled,
  label,
  flashKey,
  animate,
  mutedBg,
  mutedFg,
  activeBg,
  activeFg,
}: {
  enabled: boolean;
  label: string;
  flashKey: number;
  animate: boolean;
  mutedBg: string;
  mutedFg: string;
  activeBg: string;
  activeFg: string;
}) {
  const opacity = React.useRef(new Animated.Value(1)).current;

  React.useEffect(() => {
    if (!animate || flashKey === 0) return;
    opacity.setValue(0.35);
    const anim = Animated.timing(opacity, {
      toValue: 1,
      duration: 120,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [animate, flashKey, opacity]);

  return (
    <Animated.View
      style={[
        styles.nextChip,
        {
          backgroundColor: enabled ? activeBg : mutedBg,
          opacity,
        },
      ]}>
      {enabled ? <MaterialIcons name="calendar-today" size={10} color={activeFg} /> : null}
      <Text style={[styles.nextChipText, { color: enabled ? activeFg : mutedFg }]} numberOfLines={1}>
        {label}
      </Text>
    </Animated.View>
  );
}

function PageSkeleton({ paper2, line }: { paper2: string; line: string }) {
  return (
    <View style={styles.skeletonWrap}>
      <Skeleton width="100%" height={42} borderRadius={11} />
      <View style={[styles.sumCard, { backgroundColor: paper2, borderColor: line }]}>
        <Skeleton width={33} height={33} borderRadius={10} />
        <View style={{ flex: 1, gap: 8 }}>
          <Skeleton width="55%" height={18} borderRadius={6} />
          <Skeleton width="40%" height={10} borderRadius={5} />
        </View>
      </View>
      {Array.from({ length: 3 }).map((_, i) => (
        <View key={i} style={[styles.itemCard, { backgroundColor: paper2, borderColor: line }]}>
          <Skeleton width={29} height={29} borderRadius={9} />
          <View style={{ flex: 1, gap: 6 }}>
            <Skeleton width="50%" height={14} borderRadius={5} />
            <Skeleton width="80%" height={10} borderRadius={5} />
            <Skeleton width={72} height={16} borderRadius={5} />
          </View>
          <Skeleton width={46} height={28} borderRadius={14} />
        </View>
      ))}
    </View>
  );
}

export function ScheduledExpensesScreenView({ model }: { model: ScheduledExpensesScreenModel }) {
  const {
    accountNameById,
    bg,
    budgetItemCount,
    budgetWithheld,
    card,
    enabledCount,
    faint,
    ff,
    ffFonts,
    foldAnimate,
    handleDelete,
    handleToggle,
    headerScrim,
    headerSub,
    insets,
    isDark,
    items,
    line,
    loading,
    monthlyFixedTotal,
    monthTriggered,
    motionOn,
    nextFlash,
    openAdd,
    paper2,
    pine,
    refreshControl,
    router,
    subtle,
    text,
  } = model;

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: bg }]} edges={['left', 'right']}>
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
          <View style={styles.headerCenter}>
            <Text style={[styles.headerTitle, { color: text, fontFamily: ffFonts.serif }]}>定时支出</Text>
            <Text style={[styles.headerSub, { color: subtle }]} numberOfLines={1}>
              {headerSub}
            </Text>
          </View>
          <Pressable
            onPress={() => openAdd()}
            style={({ pressed }) => [
              styles.foldIconBtnDark,
              { backgroundColor: pine },
              pressed && { opacity: 0.9, transform: [{ scale: 0.94 }] },
            ]}
            accessibilityRole="button"
            accessibilityLabel="添加定时支出">
            <MaterialIcons name="add" size={18} color={ff.onPine} />
          </Pressable>
        </View>
      </View>

      <ScrollView
        refreshControl={refreshControl}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom: insets.bottom + 28,
            maxWidth: Layout.contentMaxWidth,
            alignSelf: 'center',
            width: '100%',
          },
        ]}
        showsVerticalScrollIndicator={false}>
        {loading ? (
          <PageSkeleton paper2={paper2} line={line} />
        ) : items.length === 0 ? (
          <>
            <FoldRiseIn animate={motionOn} index={0} staggerMs={45} fromY={11}>
              <View
                style={[
                  styles.infoBanner,
                  {
                    backgroundColor: isDark ? 'rgba(216,154,77,0.12)' : '#F3EDE0',
                    borderColor: isDark ? ff.line2 : '#E8D9BF',
                  },
                ]}>
                <MaterialIcons name="schedule" size={14} color={ff.amberInk} />
                <Text style={[styles.infoBannerText, { color: isDark ? ff.amberInk : '#776B58' }]}>
                  <Text style={{ fontWeight: '700', color: isDark ? ff.ink : '#50493E' }}>到点自动记账。</Text>
                  错过的可在前台补记近 14 天，并自动参与本月预算预扣。
                </Text>
              </View>
            </FoldRiseIn>

            <FoldRiseIn animate={motionOn} index={1} staggerMs={45} fromY={11}>
              <View
                style={[
                  styles.emptyCard,
                  {
                    backgroundColor: isDark ? 'rgba(255,252,245,0.06)' : 'rgba(255,252,245,0.54)',
                    borderColor: isDark ? line : '#D5C7B3',
                  },
                ]}>
                <FoldBreathe animate={motionOn} style={styles.emptyIllus}>
                  <View style={[styles.emptyEc, styles.emptyEc1, { backgroundColor: isDark ? ff.paper2 : '#F2EBDD', borderColor: line }]} />
                  <View style={[styles.emptyEc, styles.emptyEc2, { backgroundColor: isDark ? ff.cardSoft : '#F8F4EA', borderColor: line }]} />
                  <View
                    style={[
                      styles.emptyEc,
                      styles.emptyEc3,
                      { backgroundColor: card, borderColor: line },
                    ]}>
                    <MaterialIcons name="event-repeat" size={22} color={pine} />
                  </View>
                </FoldBreathe>
                <Text style={[styles.emptyTitle, { color: pine, fontFamily: ffFonts.serif }]}>
                  把固定支出交给账本
                </Text>
                <Text style={[styles.emptyBody, { color: subtle }]}>
                  房租、会员、保险和通勤，不必每月手动记。{'\n'}
                  到点自动写入流水，预算里也会提前留出位置。
                </Text>
                <Pressable
                  onPress={() => openAdd()}
                  style={({ pressed }) => [
                    styles.primaryBtn,
                    { backgroundColor: pine },
                    pressed && { opacity: 0.9, transform: [{ scale: 0.98 }] },
                  ]}>
                  <MaterialIcons name="add" size={16} color={ff.onPine} />
                  <Text style={[styles.primaryBtnText, { color: ff.onPine }]}>添加定时支出</Text>
                </Pressable>
              </View>
            </FoldRiseIn>

            <FoldRiseIn animate={motionOn} index={2} staggerMs={45} fromY={11}>
              <View style={styles.sectionH}>
                <Text style={[styles.sectionT, { color: faint }]}>Start from template / 从模板开始</Text>
                <Text style={[styles.sectionA, { color: subtle }]}>3 个常用</Text>
              </View>
              <View style={styles.templateRow}>
                {TEMPLATES.map((t) => (
                  <Pressable
                    key={t.key}
                    onPress={() => openAdd(t.key)}
                    style={({ pressed }) => [
                      styles.templateCard,
                      { backgroundColor: card, borderColor: line },
                      pressed && { opacity: 0.88, transform: [{ scale: 0.985 }] },
                    ]}>
                    <View style={[styles.templateIcon, { backgroundColor: isDark ? ff.sage2 : '#E8EFE9' }]}>
                      <MaterialIcons name={t.icon} size={16} color={pine} />
                    </View>
                    <Text style={[styles.templateLabel, { color: text }]}>{t.label}</Text>
                    <Text style={[styles.templateSub, { color: faint }]}>{t.sub}</Text>
                  </Pressable>
                ))}
              </View>
            </FoldRiseIn>

            <FoldRiseIn animate={motionOn} index={3} staggerMs={45} fromY={11}>
              <View style={[styles.tipCard, { backgroundColor: card, borderColor: line }]}>
                <View style={styles.tipTop}>
                  <View style={[styles.tipIcon, { backgroundColor: isDark ? ff.amber2 : '#F4E9D7' }]}>
                    <MaterialIcons name="lightbulb-outline" size={14} color={ff.amberInk} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.tipTitle, { color: text }]}>预算预扣是怎么工作的？</Text>
                    <Text style={[styles.tipBody, { color: faint }]}>
                      规则创建后，本月预算会先减去它的金额；到账后不再重复占用。
                    </Text>
                  </View>
                </View>
                <View style={styles.tipMath}>
                  <Text style={[styles.tipMathText, { color: subtle }]}>可用预算</Text>
                  <Text style={[styles.tipMathText, { color: subtle, fontFamily: ffFonts.mono }]}>¥12,000</Text>
                  <Text style={[styles.tipMathText, { color: subtle }]}>− 预扣 ¥3,000</Text>
                  <Text style={[styles.tipMathText, { color: pine, fontWeight: '700', fontFamily: ffFonts.mono }]}>
                    = ¥9,000
                  </Text>
                </View>
              </View>
            </FoldRiseIn>
          </>
        ) : (
          <>
            <FoldRiseIn animate={motionOn} index={0} staggerMs={45} fromY={11}>
              <View
                style={[
                  styles.infoBanner,
                  {
                    backgroundColor: isDark ? 'rgba(216,154,77,0.12)' : '#F3EDE0',
                    borderColor: isDark ? ff.line2 : '#E8D9BF',
                  },
                ]}>
                <MaterialIcons name="schedule" size={14} color={ff.amberInk} />
                <Text style={[styles.infoBannerText, { color: isDark ? ff.amberInk : '#776B58' }]}>
                  <Text style={{ fontWeight: '700', color: isDark ? ff.ink : '#50493E' }}>
                    到点自动记入日常流水。
                  </Text>
                  错过的可在前台补记近 14 天，不影响预算预扣。
                </Text>
              </View>
            </FoldRiseIn>

            <FoldRiseIn animate={motionOn} index={1} staggerMs={45} fromY={11}>
              <View style={[styles.sumCard, { backgroundColor: card, borderColor: line }]}>
                <View style={[styles.sumIcon, { backgroundColor: isDark ? ff.sage2 : '#E8EFE9' }]}>
                  <MaterialIcons name="event-repeat" size={16} color={pine} />
                </View>
                <View style={styles.sumMain}>
                  <FoldCountUpText
                    value={monthlyFixedTotal}
                    animate={motionOn}
                    duration={760}
                    textStyle={[styles.sumAmount, { color: pine, fontFamily: ffFonts.mono }]}
                    formatter={(n) => formatMoney2(n)}
                  />
                  <Text style={[styles.sumSub, { color: faint }]}>
                    每月固定支出 · {enabledCount} 项启用
                  </Text>
                </View>
                <View style={styles.sumRight}>
                  <Text style={[styles.sumRightLab, { color: faint }]}>本月已自动记账</Text>
                  <Text style={[styles.sumRightVal, { color: '#4D6C59', fontFamily: ffFonts.mono }]}>
                    {monthTriggered.length} 笔
                  </Text>
                </View>
              </View>
            </FoldRiseIn>

            {items.map((item, index) => {
              const accountName = accountNameById.get(item.accountId) ?? '未知账户';
              const visual = itemVisual(item.name, item.enabled, isDark);
              const next = findNextScheduledExpenseOccurrence(item);
              const nextLabel = item.enabled
                ? next
                  ? `下次 ${next.shortLabel}`
                  : '下次未安排'
                : '已暂停 · 下次未安排';
              return (
                <FoldRiseIn key={item.id} animate={motionOn} index={index + 2} staggerMs={50} fromY={12} fromScale={0.985}>
                  <View
                    style={[
                      styles.itemCard,
                      {
                        backgroundColor: card,
                        borderColor: line,
                        opacity: item.enabled ? 1 : 0.72,
                      },
                    ]}>
                    <View style={[styles.itemIcon, { backgroundColor: visual.bg }]}>
                      <MaterialIcons name={visual.icon} size={15} color={visual.fg} />
                    </View>
                    <View style={styles.itemMain}>
                      <View style={styles.itemTitleRow}>
                        <Text style={[styles.itemName, { color: text }]} numberOfLines={1}>
                          {item.name}
                        </Text>
                        <View
                          style={[
                            styles.tag,
                            {
                              backgroundColor: item.enabled
                                ? isDark
                                  ? ff.sage2
                                  : '#E7EFE9'
                                : isDark
                                  ? 'rgba(235,219,189,0.12)'
                                  : '#EEEAE1',
                            },
                          ]}>
                          <Text
                            style={[
                              styles.tagText,
                              { color: item.enabled ? pine : faint },
                            ]}>
                            {item.enabled ? '启用' : '暂停'}
                          </Text>
                        </View>
                      </View>
                      <Text style={[styles.itemMeta, { color: faint }]} numberOfLines={2}>
                        {metaLine(item, accountName)}
                      </Text>
                      <NextChip
                        enabled={item.enabled}
                        label={nextLabel}
                        flashKey={nextFlash[item.id] ?? 0}
                        animate={foldAnimate}
                        mutedBg={isDark ? 'rgba(235,219,189,0.1)' : '#F0ECE4'}
                        mutedFg={faint}
                        activeBg={isDark ? ff.sage2 : '#EDF3ED'}
                        activeFg={isDark ? ff.sage : '#4F775F'}
                      />
                    </View>
                    <View style={styles.itemAct}>
                      <Text style={[styles.itemAmt, { color: '#405147', fontFamily: ffFonts.mono }]}>
                        {formatMoney0(item.amount)}
                      </Text>
                      <FinanceFoldSwitch
                        value={item.enabled}
                        onValueChange={(v) => void handleToggle(item, v)}
                        accessibilityLabel={`${item.name}启用开关`}
                      />
                      <View style={styles.itemTools}>
                        <Pressable
                          onPress={() =>
                            router.push({ pathname: '/add-scheduled-expense', params: { id: item.id } })
                          }
                          hitSlop={8}
                          style={({ pressed }) => [pressed && { opacity: 0.7 }]}
                          accessibilityLabel="编辑">
                          <MaterialIcons name="edit" size={15} color={faint} />
                        </Pressable>
                        <Pressable
                          onPress={() => handleDelete(item)}
                          hitSlop={8}
                          style={({ pressed }) => [pressed && { opacity: 0.7 }]}
                          accessibilityLabel="删除">
                          <MaterialIcons name="delete-outline" size={15} color={faint} />
                        </Pressable>
                      </View>
                    </View>
                  </View>
                </FoldRiseIn>
              );
            })}

            {budgetWithheld > 0 ? (
              <FoldRiseIn animate={motionOn} index={items.length + 2} staggerMs={45} fromY={11}>
                <Pressable
                  onPress={() => router.back()}
                  style={({ pressed }) => [
                    styles.budgetLink,
                    {
                      backgroundColor: isDark ? 'rgba(235,219,189,0.08)' : '#F5F0E5',
                      borderColor: isDark ? line : '#E5DBC9',
                    },
                    pressed && { opacity: 0.88 },
                  ]}>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.budgetLinkTitle, { color: text }]}>
                      本月预算已预扣 {formatMoney0(budgetWithheld)}
                    </Text>
                    <Text style={[styles.budgetLinkSub, { color: faint }]}>
                      {budgetItemCount} 项参与预算 · 返回首页可调整预算
                    </Text>
                  </View>
                  <MaterialIcons name="chevron-right" size={18} color={faint} />
                </Pressable>
              </FoldRiseIn>
            ) : null}

            {monthTriggered.length > 0 ? (
              <FoldRiseIn animate={motionOn} index={items.length + 3} staggerMs={45} fromY={11}>
                <View style={styles.sectionH}>
                  <Text style={[styles.sectionT, { color: faint }]}>Recently triggered / 最近触发</Text>
                  <Text style={[styles.sectionA, { color: subtle }]}>本月 {monthTriggered.length} 笔</Text>
                </View>
                <View style={[styles.recentCard, { backgroundColor: card, borderColor: line }]}>
                  {monthTriggered.map((txn, i) => {
                    const expenseId = scheduledExpenseIdFromTxnExtra(txn.extra_data);
                    const rule = expenseId ? items.find((x) => x.id === expenseId) : null;
                    const visual = itemVisual(rule?.name ?? txn.name, true, isDark);
                    const accountName = accountNameById.get(txn.account_id) ?? '';
                    return (
                      <View
                        key={txn.id}
                        style={[
                          styles.recentRow,
                          i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: isDark ? line : '#ECE4D6' },
                        ]}>
                        <View style={[styles.recentIcon, { backgroundColor: visual.bg }]}>
                          <MaterialIcons name={visual.icon} size={13} color={visual.fg} />
                        </View>
                        <View style={{ flex: 1, minWidth: 0 }}>
                          <Text style={[styles.recentName, { color: text }]} numberOfLines={1}>
                            {(rule?.name ?? txn.name)} · 自动记账
                          </Text>
                          <Text style={[styles.recentMeta, { color: faint }]} numberOfLines={1}>
                            {formatTriggeredWhen(txn.happened_at)}
                            {accountName ? ` · ${accountName}` : ''}
                            {` · ${formatMoney0(Math.abs(txn.amount))}`}
                          </Text>
                        </View>
                        <View style={[styles.tag, { backgroundColor: isDark ? ff.sage2 : '#E7EFE9' }]}>
                          <Text style={[styles.tagText, { color: pine }]}>已入账</Text>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </FoldRiseIn>
            ) : null}

            <Text style={[styles.miniNote, { color: faint }]}>
              补记入口会在过期 14 天内出现在每条记录下方
            </Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
