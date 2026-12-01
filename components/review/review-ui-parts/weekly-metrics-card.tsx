import type { WeeklyReviewMetrics } from '@/lib/repositories/insights/weekly-review';
import {
  getFilledFieldsFromTemplate,
  type ReviewFieldValues,
} from '@/hooks/bridges/repositories/insights/review-journal-body';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import { useAppTheme } from '@/hooks/use-app-theme';
import { Radius, Shadows } from '@/constants/design-tokens';
import { MaterialIcons } from '@expo/vector-icons';
import React, { type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { formatMetricInt, formatMetricMoney } from '@/components/review/review-utils';

import { MetricTile } from './basic';
import { styles } from './styles';

export function WeeklyMetricsReferenceCard({
  open,
  onToggle,
  metrics,
  isDark,
  surface,
  text,
  outline,
  outlineVariant,
  primary,
  secondary,
  tertiary,
}: {
  open: boolean;
  onToggle: () => void;
  metrics: WeeklyReviewMetrics | null;
  isDark: boolean;
  surface: string;
  text: string;
  outline: string;
  outlineVariant: string;
  primary: string;
  secondary: string;
  tertiary: string;
}) {
  const { colors } = useAppTheme();
  const cardBg = isDark ? colors.surface : surface;
  const tileBg = isDark ? colors.input : colors.primaryMuted;
  const iconWrap = (bg: string) => ({
    width: 40,
    height: 40,
    borderRadius: Radius.md,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    backgroundColor: bg,
  });

  const preview =
    metrics == null
      ? '点开展开 · 加载失败时可稍后再试'
      : `${formatMetricInt(metrics.tasksCompleted)} 项完成 · ${formatMetricInt(metrics.habitCheckInTotal)} 次打卡 · 存钱 ${formatMetricMoney(metrics.savingsWeekTotal)}`;

  return (
    <View
      style={[
        styles.metricsCard,
        Shadows.card,
        {
          backgroundColor: cardBg,
          borderColor: outlineVariant,
          shadowColor: isDark ? '#000' : primary,
        },
      ]}>
      <View style={[styles.metricsCardAccent, { backgroundColor: primary }]} />
      <View style={styles.metricsCardInner}>
        <Pressable
          onPress={onToggle}
          style={({ pressed }) => [styles.metricsCardHead, { opacity: pressed ? 0.88 : 1 }]}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={open ? '收起本周数据参考' : '展开本周数据参考'}>
          <View style={iconWrap(isDark ? `${primary}22` : `${primary}14`)}>
            <MaterialIcons name="insights" size={22} color={primary} />
          </View>
          <View style={styles.metricsCardHeadText}>
            <Text style={[styles.metricsCardTitle, { color: text }]}>本周数据参考</Text>
            <Text style={[styles.metricsCardSubtitle, { color: outline }]} numberOfLines={open ? 2 : 1}>
              {open ? '以下为应用内自动汇总，可与上方文字复盘对照，不必逐条一致。' : preview}
            </Text>
          </View>
          <View style={[styles.metricsChevronWrap, { backgroundColor: colors.primaryMuted }]}>
            <MaterialIcons name={open ? 'expand-less' : 'expand-more'} size={26} color={primary} />
          </View>
        </Pressable>

        {open ? (
          <View style={[styles.metricsExpanded, { borderTopColor: outlineVariant }]}>
            {!metrics ? (
              <View style={[styles.metricsEmpty, { borderColor: outlineVariant }]}>
                <MaterialIcons name="cloud-off" size={32} color={outline} />
                <Text style={[styles.metricsEmptyText, { color: outline }]}>本周统计数据暂不可用</Text>
              </View>
            ) : (
              <>
                <View style={styles.metricsGrid}>
                  <View style={styles.metricsGridRow}>
                    <MetricTile
                      label="任务完成"
                      value={formatMetricInt(metrics.tasksCompleted)}
                      unit="项"
                      icon="task-alt"
                      iconColor={primary}
                      iconBg={isDark ? `${primary}28` : `${primary}18`}
                      tileBg={tileBg}
                      borderColor={outlineVariant}
                      textColor={text}
                      mutedColor={outline}
                    />
                    <MetricTile
                      label="新建任务"
                      value={formatMetricInt(metrics.tasksCreated)}
                      unit="项"
                      icon="post-add"
                      iconColor={secondary}
                      iconBg={isDark ? `${secondary}28` : `${secondary}18`}
                      tileBg={tileBg}
                      borderColor={outlineVariant}
                      textColor={text}
                      mutedColor={outline}
                    />
                  </View>
                  <View style={styles.metricsGridRow}>
                    <MetricTile
                      label="习惯打卡"
                      value={formatMetricInt(metrics.habitCheckInTotal)}
                      unit="次"
                      icon="local-fire-department"
                      iconColor={colors.dangerSoft}
                      iconBg={isDark ? `${colors.danger}22` : `${colors.danger}10`}
                      tileBg={tileBg}
                      borderColor={outlineVariant}
                      textColor={text}
                      mutedColor={outline}
                    />
                    <MetricTile
                      label="存钱入账"
                      value={formatMetricMoney(metrics.savingsWeekTotal)}
                      unit=""
                      icon="savings"
                      iconColor={tertiary}
                      iconBg={isDark ? `${tertiary}30` : `${tertiary}20`}
                      tileBg={tileBg}
                      borderColor={outlineVariant}
                      textColor={text}
                      mutedColor={outline}
                    />
                  </View>
                  <View style={styles.metricsGridRow}>
                    <MetricTile
                      label="记账收入"
                      value={formatMetricMoney(metrics.financeIncome)}
                      unit=""
                      icon="trending-up"
                      iconColor={secondary}
                      iconBg={isDark ? `${secondary}28` : `${secondary}18`}
                      tileBg={tileBg}
                      borderColor={outlineVariant}
                      textColor={text}
                      mutedColor={outline}
                    />
                    <MetricTile
                      label="记账支出"
                      value={formatMetricMoney(metrics.financeExpense)}
                      unit=""
                      icon="trending-down"
                      iconColor={colors.danger}
                      iconBg={isDark ? `${colors.danger}22` : `${colors.danger}10`}
                      tileBg={tileBg}
                      borderColor={outlineVariant}
                      textColor={text}
                      mutedColor={outline}
                    />
                  </View>
                </View>
                <Text style={[styles.metricsFootnote, { color: outline }]}>
                  {metrics.rangeKind === 'rolling-7'
                    ? '周期：复盘日当天起向前连续 7 个自然日（含当天），按本地日期汇总。收入/支出仅含对应类型的记账流水。'
                    : '周期：本周一至周日（本地日期）。收入/支出仅含对应类型的记账流水。'}
                </Text>
              </>
            )}
          </View>
        ) : null}
      </View>
    </View>
  );
}

