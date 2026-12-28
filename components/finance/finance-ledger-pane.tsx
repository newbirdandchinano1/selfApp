/**
 * 财务页账本区：今日 + 历史按日 section（纯展示，含左滑删除壳）。
 */
import {
  FinanceTxnItem,
  type FinanceTxnListItem,
} from '@/components/finance/finance-txn-item';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Reanimated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

/** 侧滑操作条随 progress 显隐，避免半透明/透明行底透出删除钮 */
function LedgerSwipeActionsReveal({
  progress,
  style,
  children,
}: {
  progress: SharedValue<number>;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const animatedStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, progress.value));
    return { opacity: p <= 0.02 ? 0 : Math.min(1, (p - 0.02) / 0.28) };
  });
  return <Reanimated.View style={[style, animatedStyle]}>{children}</Reanimated.View>;
}

export type FinanceLedgerHistorySection = {
  dayKey: string;
  date: Date;
  expense: number;
  items: FinanceTxnListItem[];
};

export type FinanceLedgerPaneProps = {
  /** 兼容旧调用；流水组已与分区同底，不再铺色 */
  bg?: string;
  /** 兼容旧调用；侧滑前景已透明 */
  swipeBg?: string;
  text: string;
  subtle: string;
  ink2: string;
  outlineVariant: string;
  surface: string;
  sage: string;
  sage2: string;
  clay2: string;
  monoFont: string;
  todayTitle: string;
  todayExpenseText: string;
  todayTxns: FinanceTxnListItem[];
  historySections: FinanceLedgerHistorySection[];
  yesterdayDayKey: string;
  weekdayLabels: readonly string[];
  formatCurrency: (n: number) => string;
  hasDisplayTxns: boolean;
  isLoadingMoreDays: boolean;
  hasMoreHistoryDays: boolean;
  onPressTxn: (id: string) => void;
  onDeleteTxn: (id: string, title: string) => void;
  onCancelPending: (id: string) => void;
};

function SwipeDeleteActions({
  clay2,
  title,
  onDelete,
}: {
  clay2: string;
  title: string;
  onDelete: () => void;
}) {
  return (
    <View style={[styles.swipeDeleteTrack, { backgroundColor: clay2 }]}>
      <Pressable
        onPress={onDelete}
        style={({ pressed }) => [
          styles.swipeDeletePill,
          { backgroundColor: '#B8583C' },
          pressed && { opacity: 0.88 },
        ]}
        accessibilityRole="button"
        accessibilityLabel={`删除 ${title}`}>
        <Text style={styles.swipeDeleteText}>删除</Text>
      </Pressable>
    </View>
  );
}

export function FinanceLedgerPane({
  text,
  subtle,
  ink2,
  outlineVariant,
  surface,
  sage,
  sage2,
  clay2,
  monoFont,
  todayTitle,
  todayExpenseText,
  todayTxns,
  historySections,
  yesterdayDayKey,
  weekdayLabels,
  formatCurrency,
  hasDisplayTxns,
  isLoadingMoreDays,
  hasMoreHistoryDays,
  onPressTxn,
  onDeleteTxn,
  onCancelPending,
}: FinanceLedgerPaneProps) {
  return (
    <>
      <View style={styles.sectionEyebrowRow}>
        <Text style={[styles.sectionEyebrow, { color: ink2 }]}>LEDGER / 今日流水</Text>
        <Text style={[styles.txnSwipeHint, { color: subtle }]}>左滑删除</Text>
      </View>
      <View style={styles.dayGroups}>
        {/* 与分区壳同底：勿再铺异色直角块 */}
        <View style={styles.ledgerGroup}>
          <View style={styles.ledgerGroupH}>
            <Text style={[styles.ledgerGroupTitle, { color: ink2 }]}>{todayTitle}</Text>
            <Text style={[styles.ledgerGroupSum, { color: subtle, fontFamily: monoFont }]}>
              支出 {todayExpenseText}
            </Text>
          </View>
          {todayTxns.length === 0 ? (
            <View style={styles.dayGroupEmpty}>
              <View style={[styles.emptyStateIconWrap, { backgroundColor: sage2 }]}>
                <MaterialIcons name="event-note" size={18} color={subtle} />
              </View>
              <Text style={[styles.emptyStateTitle, { color: text }]}>这一天暂无记录</Text>
              <Text style={[styles.emptyStateSubTitle, { color: subtle }]}>
                点右下角记一笔，开始第一笔
              </Text>
            </View>
          ) : (
            todayTxns.map((t, index) => {
              const showDivider = index < todayTxns.length - 1;
              const rowBody = (
                <Animated.View
                  style={[
                    styles.txnSwipeForeground,
                    t.isPendingPlaceholder ? styles.txnSwipeForegroundPending : null,
                  ]}>
                  <FinanceTxnItem
                    themeText={text}
                    themeSubtle={subtle}
                    dividerColor={outlineVariant}
                    monoFont={monoFont}
                    item={t}
                    showDivider={showDivider && !t.isPendingPlaceholder}
                    onPress={
                      t.isPendingPlaceholder ? undefined : () => onPressTxn(t.id)
                    }
                  />
                </Animated.View>
              );

              if (t.isPendingPlaceholder) {
                return (
                  <React.Fragment key={t.id}>
                    {rowBody}
                    <Pressable
                      onPress={() => onCancelPending(t.id)}
                      style={({ pressed }) => [
                        styles.pendingAutoLedgerCancelBtn,
                        { borderColor: outlineVariant, backgroundColor: surface },
                        pressed && { opacity: 0.88 },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="取消 AI 识别">
                      <Text style={[styles.pendingAutoLedgerCancelText, { color: subtle }]}>
                        取消识别
                      </Text>
                    </Pressable>
                    {showDivider ? (
                      <View style={[styles.txnRowDivider, { backgroundColor: outlineVariant }]} />
                    ) : null}
                  </React.Fragment>
                );
              }

              return (
                <Swipeable
                  key={t.id}
                  friction={2}
                  overshootRight={false}
                  rightThreshold={40}
                  childrenContainerStyle={styles.swipeChildTransparent}
                  renderRightActions={(progress) => (
                    <LedgerSwipeActionsReveal progress={progress}>
                      <SwipeDeleteActions
                        clay2={clay2}
                        title={t.title}
                        onDelete={() => onDeleteTxn(t.id, t.title)}
                      />
                    </LedgerSwipeActionsReveal>
                  )}>
                  {rowBody}
                </Swipeable>
              );
            })
          )}
        </View>

        {historySections.map((section) => {
          const isYesterday = section.dayKey === yesterdayDayKey;
          const dayTitle = isYesterday
            ? `${section.date.getMonth() + 1}月${section.date.getDate()}日 · 昨天`
            : `${section.date.getMonth() + 1}月${section.date.getDate()}日 · ${weekdayLabels[section.date.getDay()]}`;
          return (
            <View key={section.dayKey} style={styles.ledgerGroup}>
              <View style={styles.ledgerGroupH}>
                <Text style={[styles.ledgerGroupTitle, { color: ink2 }]}>{dayTitle}</Text>
                <Text style={[styles.ledgerGroupSum, { color: subtle, fontFamily: monoFont }]}>
                  支出 {formatCurrency(section.expense)}
                </Text>
              </View>
              {section.items.map((t, index) => (
                <Swipeable
                  key={t.id}
                  friction={2}
                  overshootRight={false}
                  rightThreshold={40}
                  childrenContainerStyle={styles.swipeChildTransparent}
                  renderRightActions={(progress) => (
                    <LedgerSwipeActionsReveal progress={progress}>
                      <SwipeDeleteActions
                        clay2={clay2}
                        title={t.title}
                        onDelete={() => onDeleteTxn(t.id, t.title)}
                      />
                    </LedgerSwipeActionsReveal>
                  )}>
                  <Animated.View style={styles.txnSwipeForeground}>
                    <FinanceTxnItem
                      themeText={text}
                      themeSubtle={subtle}
                      dividerColor={outlineVariant}
                      monoFont={monoFont}
                      item={t}
                      showDivider={index < section.items.length - 1}
                      onPress={() => onPressTxn(t.id)}
                    />
                  </Animated.View>
                </Swipeable>
              ))}
            </View>
          );
        })}

        {hasDisplayTxns && isLoadingMoreDays ? (
          <View style={styles.loadMoreRow}>
            <ActivityIndicator size="small" color={sage} />
            <Text style={[styles.loadMoreText, { color: subtle }]}>正在加载更早的流水</Text>
          </View>
        ) : null}
        {hasDisplayTxns && !hasMoreHistoryDays ? (
          <Text style={[styles.loadMoreText, { color: subtle }]}>没有更早记录了</Text>
        ) : null}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  sectionEyebrowRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
    marginBottom: 4,
    paddingHorizontal: 2,
  },
  sectionEyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.4,
  },
  txnSwipeHint: {
    fontSize: 11,
    fontWeight: '600',
    opacity: 0.85,
  },
  dayGroups: {
    gap: 12,
    paddingTop: 2,
    paddingBottom: 4,
  },
  ledgerGroup: {
    marginBottom: 4,
  },
  ledgerGroupH: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 2,
    marginBottom: 2,
    marginTop: 6,
  },
  ledgerGroupTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  ledgerGroupSum: {
    fontSize: 11,
    fontWeight: '600',
  },
  dayGroupEmpty: {
    paddingVertical: 22,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  emptyStateIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyStateTitle: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  emptyStateSubTitle: {
    fontSize: 12,
    fontWeight: '600',
    opacity: 0.85,
  },
  txnSwipeForeground: {
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  txnSwipeForegroundPending: {
    opacity: 0.92,
  },
  swipeChildTransparent: {
    backgroundColor: 'transparent',
  },
  pendingAutoLedgerCancelBtn: {
    alignSelf: 'flex-end',
    marginTop: -2,
    marginBottom: 10,
    marginRight: 14,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pendingAutoLedgerCancelText: {
    fontSize: 12,
    fontWeight: '600',
  },
  swipeDeleteTrack: {
    width: 65,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingRight: 9,
  },
  swipeDeletePill: {
    height: 27,
    paddingHorizontal: 10,
    borderRadius: 7,
    justifyContent: 'center',
    alignItems: 'center',
  },
  swipeDeleteText: {
    color: '#fff',
    fontSize: 11,
    fontWeight: '700',
  },
  txnRowDivider: {
    height: StyleSheet.hairlineWidth,
    marginLeft: 62,
    opacity: 0.9,
  },
  loadMoreRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
  },
  loadMoreText: {
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    opacity: 0.78,
    paddingTop: 4,
  },
});
