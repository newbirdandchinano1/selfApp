/**
 * 复盘任务「总览」：青蛙 / 待办 / 习惯完成计数。
 * 日卡片对齐移动端设计稿：主完成数 + 完成比例 + 三轴 mini + 分段条 + 页脚。
 */
import { useFoldTheme } from '@/components/review/fold-ui';
import { countFactItemProgress } from '@/hooks/review/review-dimension-card-preview';
import type { ReviewDayFactItem, ReviewDayFacts, ReviewFactsScope } from '@/lib/review/review-day-facts';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

/** 设计稿 stack：青蛙松绿 / 待办金 / 习惯浅绿 */
const STACK_COLORS = {
  frogs: '#5F8A6E',
  todos: '#E0B35A',
  habits: '#C7D2C4',
} as const;

type AxisProgress = { done: number; total: number };

function axisProgress(
  frogs: ReviewDayFactItem[],
  todos: ReviewDayFactItem[],
  habits: ReviewDayFactItem[],
  scope: ReviewFactsScope,
): { frogs: AxisProgress; todos: AxisProgress; habits: AxisProgress; done: number; total: number } {
  const f = countFactItemProgress(frogs, scope);
  const t = countFactItemProgress(todos, scope);
  const h = countFactItemProgress(habits, scope);
  return {
    frogs: f,
    todos: t,
    habits: h,
    done: f.done + t.done + h.done,
    total: f.total + t.total + h.total,
  };
}

function MiniStat({ done, total, label }: { done: number; total: number; label: string }) {
  const { fold } = useFoldTheme();
  return (
    <View style={[styles.miniStat, { backgroundColor: fold.paper2 }]}>
      <Text style={[styles.miniStatValue, { color: fold.ink }]} maxFontSizeMultiplier={1.2}>
        {done} / {total}
      </Text>
      <Text style={[styles.miniStatLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
        {label}
      </Text>
    </View>
  );
}

function StackBar({
  frogs,
  todos,
  habits,
  total,
}: {
  frogs: AxisProgress;
  todos: AxisProgress;
  habits: AxisProgress;
  total: number;
}) {
  const { fold } = useFoldTheme();
  const segments = useMemo(() => {
    if (!(total > 0)) return [];
    return [
      { key: 'frogs', widthPct: (frogs.done / total) * 100, color: STACK_COLORS.frogs },
      { key: 'todos', widthPct: (todos.done / total) * 100, color: STACK_COLORS.todos },
      { key: 'habits', widthPct: (habits.done / total) * 100, color: STACK_COLORS.habits },
    ].filter(s => s.widthPct > 0);
  }, [frogs.done, todos.done, habits.done, total]);

  return (
    <View style={[styles.stack, { backgroundColor: fold.paper2 }]}>
      {segments.map(s => (
        <View
          key={s.key}
          style={[styles.stackSeg, { width: `${Math.max(s.widthPct, 1.5)}%`, backgroundColor: s.color }]}
        />
      ))}
    </View>
  );
}

function DailyPrimary({ done, total }: { done: number; total: number }) {
  const { fold } = useFoldTheme();
  const remaining = Math.max(0, total - done);
  const pct = total > 0 ? Math.round((done / total) * 100) : null;
  const caption =
    total <= 0
      ? '今日暂无安排'
      : remaining > 0
        ? `今日执行率 · 还有 ${remaining} 项未完成`
        : '今日执行率 · 全部完成';

  return (
    <View style={styles.primary}>
      <View style={styles.primaryMain}>
        <View style={styles.primaryNumRow}>
          <Text style={[styles.primaryNum, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
            {done}
          </Text>
          <Text style={[styles.primaryNumSuffix, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            {' '}
            / {total} 项完成
          </Text>
        </View>
        <Text style={[styles.primaryCaption, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          {caption}
        </Text>
      </View>
      <View style={styles.sideStat}>
        <Text style={[styles.sideStatValue, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
          {pct != null ? `${pct}%` : '—'}
        </Text>
        <Text style={[styles.sideStatLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          完成比例
        </Text>
      </View>
    </View>
  );
}

function DailyFoot({ remaining }: { remaining: number }) {
  const { fold } = useFoldTheme();
  return (
    <View style={[styles.foot, { borderTopColor: fold.line }]}>
      <Text style={[styles.footLeft, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
        未完成 <Text style={{ color: fold.pine, fontWeight: '600' }}>{remaining} 项</Text>
      </Text>
      <Text style={[styles.footRight, { color: fold.pine }]} maxFontSizeMultiplier={1.2}>
        查看详情 →
      </Text>
    </View>
  );
}

export function ReviewTasksOverview({
  facts,
  scope = 'daily',
  compact = true,
  showFoot = false,
}: {
  facts: Pick<ReviewDayFacts, 'frogs' | 'todos' | 'habits'> | null;
  scope?: ReviewFactsScope;
  /** 卡片内更紧凑（日 tab 卡） */
  compact?: boolean;
  /** 日卡片页脚：未完成数 + 查看详情 */
  showFoot?: boolean;
}) {
  const progress = axisProgress(facts?.frogs ?? [], facts?.todos ?? [], facts?.habits ?? [], scope);
  const remaining = Math.max(0, progress.total - progress.done);

  return (
    <View style={compact ? styles.rootCard : styles.root}>
      <DailyPrimary done={progress.done} total={progress.total} />
      <View style={styles.miniRow}>
        <MiniStat done={progress.frogs.done} total={progress.frogs.total} label="青蛙" />
        <MiniStat done={progress.todos.done} total={progress.todos.total} label="待办" />
        <MiniStat done={progress.habits.done} total={progress.habits.total} label="习惯" />
      </View>
      <StackBar frogs={progress.frogs} todos={progress.todos} habits={progress.habits} total={progress.total} />
      {showFoot ? <DailyFoot remaining={remaining} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 10 },
  rootCard: { gap: 10, marginTop: 2 },
  primary: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 2,
  },
  primaryMain: { flex: 1, minWidth: 0 },
  primaryNumRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap' },
  primaryNum: {
    fontSize: 25,
    fontWeight: '700',
    letterSpacing: -0.8,
    lineHeight: 28,
  },
  primaryNumSuffix: {
    fontSize: 10,
    fontWeight: '500',
  },
  primaryCaption: {
    fontSize: 9,
    marginTop: 5,
  },
  sideStat: { alignItems: 'flex-end', flexShrink: 0 },
  sideStatValue: { fontSize: 13, fontWeight: '700' },
  sideStatLabel: { fontSize: 9, marginTop: 2 },
  miniRow: {
    flexDirection: 'row',
    gap: 7,
  },
  miniStat: {
    flex: 1,
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderRadius: 11,
  },
  miniStatValue: {
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 3,
  },
  miniStatLabel: {
    fontSize: 9,
  },
  stack: {
    height: 7,
    borderRadius: 10,
    overflow: 'hidden',
    flexDirection: 'row',
  },
  stackSeg: {
    height: '100%',
  },
  foot: {
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 2,
    paddingTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  footLeft: { fontSize: 9 },
  footRight: { fontSize: 9, fontWeight: '600' },
});
