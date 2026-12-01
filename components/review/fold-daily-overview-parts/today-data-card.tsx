import { FoldCard, FoldIconButton, FoldTag, foldFonts } from '@/components/review/fold-ui';
import { DAILY_REVIEW_MOOD_OPTIONS, DAILY_REVIEW_WEATHER_OPTIONS } from '@/components/review/daily-review-grid-parts';
import { Typography } from '@/constants/design-tokens';
import { type FoldSemanticPalette } from '@/constants/review-fold-theme';
import type { ReviewDayFacts } from '@/lib/review/review-day-facts';
import { reviewContentToPlainDisplay } from '@/lib/review/review-journal-format';
import type { ReviewJournalMeta } from '@/lib/repositories/insights/review-journal-body';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useFoldTheme } from '@/hooks/use-fold-theme';

import { styles } from './styles';
import { moneyText } from './helpers';

function FactTaskRow({ title }: { title: string }) {
  const { palette } = useFoldTheme();
  const match = /^\[([^\]]+)\]\s*(.*)$/.exec(title);
  const status = match?.[1] ?? '';
  const label = (match?.[2] ?? title).trim();
  const done = status === '已完成';
  return (
    <View style={styles.taskRow}>
      <View
        style={[
          styles.taskCheck,
          {
            borderColor: done ? palette.pine : palette.lineStrong,
            backgroundColor: done ? palette.pine : 'transparent',
          },
        ]}>
        {done ? <MaterialIcons name="check" size={10} color={palette.onPine} /> : null}
      </View>
      <Text
        style={[
          styles.taskText,
          { color: done ? palette.inkSoft : palette.muted },
          done && { textDecorationLine: 'line-through' },
        ]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.35}>
        {label}
      </Text>
      <Text style={[styles.taskKind, { color: palette.faint }]} maxFontSizeMultiplier={1.35}>
        {status || '任务'}
      </Text>
    </View>
  );
}

export function FoldTodayDataCard({
  facts,
  onViewAll,
  onInsertFacts,
}: {
  facts: ReviewDayFacts;
  onViewAll?: () => void;
  onInsertFacts?: () => void;
}) {
  const { palette } = useFoldTheme();
  const previewItems = useMemo(() => {
    const frogs = facts.frogs ?? [];
    const todos = facts.todos ?? [];
    const habitsDone = (facts.habits ?? []).filter(h => h.done);
    const rows: { id: string; title: string }[] = [];
    for (const f of frogs.slice(0, 3)) {
      rows.push({ id: `frog-${f.id}`, title: f.done ? f.title : `未完成 · ${f.title}` });
    }
    for (const t of todos.slice(0, 2)) {
      if (rows.length >= 4) break;
      rows.push({ id: `todo-${t.id}`, title: t.done ? `待办 · ${t.title}` : `待办未完 · ${t.title}` });
    }
    return { rows, habitsDone, frogs, todos };
  }, [facts]);

  const restCount = Math.max(
    0,
    previewItems.frogs.length + previewItems.todos.length - previewItems.rows.length,
  );
  const restHabits = Math.max(0, previewItems.habitsDone.length - 4);
  const habits = previewItems.habitsDone.slice(0, 4);

  const summaryLines = useMemo(() => {
    const lines: string[] = [];
    const h = facts.health;
    if (h.calories > 0 || h.hydration > 0 || h.protein > 0) {
      lines.push(`健康 · 热量 ${Math.round(h.calories)}kcal`);
    } else if (h.weightKg != null) {
      lines.push(`健康 · 体重 ${h.weightKg}kg`);
    }
    if (facts.finance.txns.length > 0 || facts.finance.income > 0 || facts.finance.expense > 0) {
      lines.push(`财务 · 收入 ${moneyText(facts.finance.income)} · 支出 ${moneyText(facts.finance.expense)}`);
    }
    return lines;
  }, [facts]);

  const frogPending = previewItems.frogs.filter(f => !f.done).length;
  const habitPending = (facts.habits ?? []).filter(h => !h.done).length;

  return (
    <FoldCard style={styles.todayCard}>
      <View style={styles.todayHead}>
        <View style={styles.todayHeadCopy}>
          <Text style={[styles.todayTitle, { color: palette.ink }]} maxFontSizeMultiplier={1.35}>
            今日数据 · 自动汇总
          </Text>
          <Text style={[styles.todayMeta, { color: palette.faint }]} maxFontSizeMultiplier={1.35}>
            任务 {previewItems.frogs.length}
            {frogPending > 0 ? `（未完 ${frogPending}）` : ''} · 待办 {previewItems.todos.length} · 习惯{' '}
            {(facts.habits ?? []).length}
            {habitPending > 0 ? `（未打 ${habitPending}）` : ''}
          </Text>
        </View>
        {onInsertFacts ? (
          <Pressable
            onPress={onInsertFacts}
            accessibilityRole="button"
            accessibilityLabel="一键写入今日健康、任务与财务"
            hitSlop={6}
            style={({ pressed }) => [
              styles.insertBtn,
              { borderColor: palette.pine, backgroundColor: palette.sageSoft, opacity: pressed ? 0.8 : 1 },
            ]}>
            <MaterialIcons name="bolt" size={12} color={palette.pine} />
            <Text style={[styles.insertText, { color: palette.pine }]} maxFontSizeMultiplier={1.3}>
              一键写入
            </Text>
          </Pressable>
        ) : null}
      </View>

      <View style={styles.todayColumns}>
        <View style={styles.todayTasks}>
          {previewItems.rows.length === 0 ? (
            <Text style={[styles.todayEmpty, { color: palette.faint }]} maxFontSizeMultiplier={1.35}>
              今天还没有任务或待办
            </Text>
          ) : (
            previewItems.rows.map(task => <FactTaskRow key={task.id} title={task.title} />)
          )}
        </View>
        <View style={styles.todayHabits}>
          {habits.length === 0 ? (
            <Text style={[styles.todayEmpty, { color: palette.faint }]} maxFontSizeMultiplier={1.35}>
              还没有打卡习惯
            </Text>
          ) : (
            <View style={styles.habitWrap}>
              {habits.map(habit => (
                <View
                  key={habit.id}
                  style={[styles.habitChip, { borderColor: palette.line, backgroundColor: palette.card }]}>
                  <View style={[styles.habitDot, { backgroundColor: palette.sage }]} />
                  <Text
                    style={[styles.habitText, { color: palette.inkSoft }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.35}>
                    {habit.title}
                  </Text>
                </View>
              ))}
            </View>
          )}
        </View>
      </View>

      {summaryLines.length > 0 ? (
        <View style={[styles.todayFacts, { borderTopColor: palette.line }]}>
          {summaryLines.map(line => (
            <Text key={line} style={[styles.todayFactLine, { color: palette.faint }]} maxFontSizeMultiplier={1.35}>
              {line}
            </Text>
          ))}
        </View>
      ) : null}

      {restCount + restHabits > 0 ? (
        <Pressable
          onPress={onViewAll}
          accessibilityRole="button"
          accessibilityLabel="查看全部今日数据"
          style={({ pressed }) => [styles.todayMore, pressed && { opacity: 0.7 }]}>
          <Text style={[styles.todayMoreText, { color: palette.faint }]} maxFontSizeMultiplier={1.35}>
            另有 {restCount} 项 · {restHabits} 习惯未展示
          </Text>
          <Text style={[styles.todayMoreText, { color: palette.sage }]} maxFontSizeMultiplier={1.35}>
            查看全部 ›
          </Text>
        </Pressable>
      ) : null}
    </FoldCard>
  );
}

