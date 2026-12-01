import {
  FoldCountUpText,
  FoldRiseIn,
  useFoldMotionGate,
} from '@/hooks/fold-motion';
import { useFinanceFoldTheme } from '@/hooks/use-finance-fold-theme';
import type { CashFlowMetrics } from '@/lib/cash-flow/cash-flow-metrics';
import type { CashFlowState } from '@/lib/repositories/cash-flow/cash-flow.types';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';

import { Alert } from '@/lib/app-feedback';
import { CatBar } from './CatBar';
import {
  applyDelete,
  buildConfig,
  formatMoney,
  formatMoney2,
  formatSignedMoney,
  TAG_STYLE,
  type CashFlowDetailTab,
  type DetailItem,
} from './helpers';
import { styles } from './styles';

export function CashFlowFoldDetail({
  detailType,
  state,
  metrics,
  setState,
  showToast,
  onSimulate,
}: {
  detailType: CashFlowDetailTab;
  state: CashFlowState;
  metrics: CashFlowMetrics;
  setState: React.Dispatch<React.SetStateAction<CashFlowState>>;
  showToast: (m: string, t?: 'success' | 'warning') => void;
  onSimulate: () => void;
}) {
  const { ff, isDark, fonts } = useFinanceFoldTheme();
  const { animate } = useFoldMotionGate();
  const config = useMemo(() => buildConfig(detailType, state, metrics), [detailType, state, metrics]);
  const tagColors = TAG_STYLE[config.tagTone];
  const barTotal = Math.max(
    config.total,
    config.bars.reduce((s, b) => s + b.amount, 0),
    1,
  );

  let rise = 0;
  const nextRise = () => {
    const i = rise;
    rise += 1;
    return i;
  };

  const confirmDelete = (item: DetailItem) => {
    if (!item.deleteAction) return;
    Alert.alert('从现金流模型移除？', `「${item.name}」只会从模型中删除，不影响日常流水与真实账户。`, [
      { text: '取消', style: 'cancel' },
      {
        text: '移除',
        style: 'destructive',
        onPress: () => applyDelete(item.deleteAction!, setState, showToast),
      },
    ]);
  };

  return (
    <View style={styles.root}>
      <FoldRiseIn animate={animate} index={nextRise()} fromY={11}>
        <View
          style={[
            styles.hero,
            {
              backgroundColor: isDark ? ff.paper2 : ff.card,
              borderColor: ff.line,
            },
          ]}>
          <View style={styles.heroTop}>
            <Text style={[styles.eyebrow, { color: ff.faint }]}>{config.eyebrow}</Text>
            <View style={[styles.tag, { backgroundColor: isDark ? ff.clay2 : tagColors.bg }]}>
              <Text style={[styles.tagText, { color: isDark ? ff.clayInk : tagColors.fg }]}>{config.tag}</Text>
            </View>
          </View>
          <FoldCountUpText
            value={Math.abs(config.total)}
            animate={animate}
            duration={760}
            textStyle={[styles.big, { color: ff.ink, fontFamily: fonts.mono }]}
            formatter={(n) =>
              config.signedExpense ? formatMoney2(n) : formatMoney(n)
            }
          />
          <View style={styles.meta}>
            <Text style={[styles.metaText, { color: ff.muted }]}>{config.metaLeft}</Text>
            <Text style={[styles.metaText, { color: ff.muted }]}>{config.metaRight}</Text>
          </View>
          <View style={styles.statsGrid}>
            {config.stats.map((s) => (
              <View
                key={s.label}
                style={[
                  styles.statCell,
                  {
                    backgroundColor: isDark ? 'rgba(255,255,255,0.04)' : '#F5F0E5',
                    borderColor: ff.line,
                  },
                ]}>
                <Text style={[styles.statLabel, { color: ff.faint }]}>{s.label}</Text>
                <Text style={[styles.statValue, { color: ff.ink2, fontFamily: fonts.mono }]}>{s.value}</Text>
              </View>
            ))}
          </View>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={nextRise()} fromY={11}>
        <View
          style={[
            styles.catCard,
            {
              backgroundColor: isDark ? ff.paper2 : ff.card,
              borderColor: ff.line,
            },
          ]}>
          <View style={styles.catHead}>
            <Text style={[styles.catTitle, { color: ff.ink }]}>构成</Text>
            <Text style={[styles.catHint, { color: ff.faint }]}>按本月实际</Text>
          </View>
          {config.bars.length === 0 ? (
            <Text style={[styles.emptyHint, { color: ff.muted }]}>暂无构成数据</Text>
          ) : (
            config.bars.map((b, i) => (
              <CatBar
                key={`${b.name}-${i}`}
                name={b.name}
                amount={b.amount}
                total={barTotal}
                color={b.color}
                index={i}
                animate={animate}
                mono={fonts.mono}
                muted={ff.muted}
                ink={ff.ink2}
              />
            ))
          )}
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={nextRise()} fromY={8}>
        <View style={styles.sectionH}>
          <Text style={[styles.sectionT, { color: ff.faint }]}>Items / 条目</Text>
          <Text style={[styles.sectionA, { color: ff.muted }]}>左滑或点删除</Text>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={nextRise()} fromY={11}>
        <View
          style={[
            styles.listCard,
            {
              backgroundColor: isDark ? ff.paper2 : ff.card,
              borderColor: ff.line,
            },
          ]}>
          {config.items.length === 0 ? (
            <Text style={[styles.emptyHint, { color: ff.muted, paddingVertical: 18 }]}>暂无条目</Text>
          ) : (
            config.items.map((item, idx) => {
              const row = (
                <View style={[styles.ledgerRow, idx > 0 && { borderTopColor: ff.line, borderTopWidth: StyleSheet.hairlineWidth }]}>
                  <View style={[styles.lic, { backgroundColor: isDark ? ff.sage2 : item.iconBg }]}>
                    <MaterialIcons name={item.icon} size={14} color={isDark ? ff.sage : item.iconFg} />
                  </View>
                  <View style={styles.lm}>
                    <Text style={[styles.lmTitle, { color: ff.ink }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={[styles.lmSub, { color: ff.faint }]} numberOfLines={1}>
                      {item.sub}
                    </Text>
                  </View>
                  <Text
                    style={[
                      styles.lv,
                      {
                        color: item.signedExpense || item.amount < 0 ? ff.clay : ff.income,
                        fontFamily: fonts.mono,
                      },
                    ]}>
                    {formatSignedMoney(item.amount, item.signedExpense)}
                  </Text>
                  {item.deleteAction ? (
                    <Pressable
                      onPress={() => confirmDelete(item)}
                      hitSlop={6}
                      style={({ pressed }) => [styles.trashBtn, pressed && { opacity: 0.7 }]}
                      accessibilityRole="button"
                      accessibilityLabel={`删除 ${item.name}`}>
                      <MaterialIcons name="delete-outline" size={16} color="#B36A50" />
                    </Pressable>
                  ) : (
                    <View style={{ width: 22 }} />
                  )}
                </View>
              );

              if (!item.deleteAction) {
                return <View key={item.id}>{row}</View>;
              }
              return (
                <Swipeable
                  key={item.id}
                  overshootRight={false}
                  rightThreshold={40}
                  renderRightActions={() => (
                    <Pressable onPress={() => confirmDelete(item)} style={styles.swipeDelete}>
                      <MaterialIcons name="delete" size={18} color="#fff" />
                      <Text style={styles.swipeDeleteText}>删除</Text>
                    </Pressable>
                  )}>
                  {row}
                </Swipeable>
              );
            })
          )}
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={nextRise()} fromY={11}>
        <View
          style={[
            styles.insight,
            {
              backgroundColor: isDark ? 'rgba(216,154,77,0.1)' : '#F7F1E6',
              borderColor: isDark ? ff.line2 : '#E8D9BF',
            },
          ]}>
          <MaterialIcons name="auto-awesome" size={14} color={ff.amber} />
          <Text style={[styles.insightText, { color: isDark ? ff.ink2 : '#5C564A' }]}>
            <Text style={{ fontWeight: '700', color: ff.ink }}>洞察：</Text>
            {config.insight}
          </Text>
        </View>
      </FoldRiseIn>

      <FoldRiseIn animate={animate} index={nextRise()} fromY={10}>
        <Pressable
          onPress={onSimulate}
          style={({ pressed }) => [
            styles.primary,
            { backgroundColor: ff.pine },
            pressed && { opacity: 0.9, transform: [{ scale: 0.985 }] },
          ]}>
          <Text style={[styles.primaryText, { color: ff.onPine }]}>用这组数据做一次模拟</Text>
        </Pressable>
        <Text style={[styles.miniNote, { color: ff.faint }]}>
          模型明细与日常流水分开 · 删除不会影响真实账目
        </Text>
      </FoldRiseIn>
    </View>
  );
}
