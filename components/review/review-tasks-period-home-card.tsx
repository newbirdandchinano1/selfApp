/**
 * 复盘首页 · 周/月任务维度卡。
 * 与详情页共用 ReviewTasksPeriodSummary（KPI + 执行率图 + 三类进度）。
 */
import { ReviewTasksPeriodSummary } from '@/components/review/review-tasks-summary';
import type { ReviewDayFacts } from '@/lib/review/review-day-facts';
import React from 'react';
import { StyleSheet, View } from 'react-native';

const EMPTY_FACTS: Pick<ReviewDayFacts, 'frogs' | 'todos' | 'habits' | 'tasksDailySeries'> = {
  frogs: [],
  todos: [],
  habits: [],
  tasksDailySeries: [],
};

export function ReviewTasksPeriodHomeCard({
  facts,
  scope,
}: {
  facts: ReviewDayFacts | null;
  scope: 'weekly' | 'monthly';
}) {
  return (
    <View style={styles.root}>
      <ReviewTasksPeriodSummary facts={facts ?? EMPTY_FACTS} scope={scope} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { marginTop: 6 },
});
