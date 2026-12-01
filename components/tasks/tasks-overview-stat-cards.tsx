/**
 * tasks-overview · 概况统计卡片（1.G.5.tasks-overview.1）：STAT_CARDS 与点击交互的纯展示卡片网格。
 */
import type { TasksOverviewInsightCounts, TasksOverviewStatKey } from '@/lib/tasks/tasks-overview-api';
import { tasksOverviewStyles as styles, type TasksOverviewPalette } from '@/components/tasks/tasks-overview-styles';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

export { STAT_CARDS, type TasksOverviewStatCardDef } from '@/hooks/tasks/tasks-overview-stat-cards-def';

export type TasksOverviewStatCardsProps = {
  palette: TasksOverviewPalette;
  counts: TasksOverviewInsightCounts | null;
  selectedStatKey: TasksOverviewStatKey | null;
  onCardPress: (key: TasksOverviewStatKey) => void;
};

export function TasksOverviewStatCards({ palette, counts, selectedStatKey, onCardPress }: TasksOverviewStatCardsProps) {
  const { isDark, surface, surfaceLow, border, outline, primary, secondary, text } = palette;

  const valColorOf = (card: TasksOverviewStatCardDef) =>
    card.valueColor === 'secondary' ? secondary : card.valueColor === 'primary' ? primary : text;
  const selectedBg = isDark ? 'rgba(169,199,185,0.14)' : 'rgba(30,57,50,0.08)';

  return (
    <View style={[styles.card, { backgroundColor: surface, borderColor: border }]}>
      <Text style={[styles.sectionLabel, { color: outline }]}>概况</Text>
      {counts ? (
        <View style={styles.statsGrid}>
          {STAT_CARDS.map((card) => {
            const selected = selectedStatKey === card.key;
            return (
              <Pressable
                key={card.key}
                onPress={() => onCardPress(card.key)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${card.label}，${counts[card.countKey]}，点击查看明细`}
                style={({ pressed }) => [
                  styles.statBox,
                  {
                    backgroundColor: selected ? selectedBg : surfaceLow,
                    borderColor: selected ? primary : border,
                    borderWidth: selected ? 2 : 1,
                    opacity: pressed ? 0.88 : 1,
                  },
                ]}>
                <Text style={[styles.statVal, { color: valColorOf(card) }]}>{counts[card.countKey]}</Text>
                <Text style={[styles.statLbl, { color: outline }]}>{card.label}</Text>
                {selected ? (
                  <Text style={[styles.statTapHint, { color: primary }]}>已选中 · 见下方列表</Text>
                ) : (
                  <Text style={[styles.statTapHint, { color: outline }]}>点击查看</Text>
                )}
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Text style={{ color: outline, fontWeight: '600' }}>加载中…</Text>
      )}
    </View>
  );
}
