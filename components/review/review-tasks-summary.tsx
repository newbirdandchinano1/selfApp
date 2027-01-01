/**
 * 复盘任务详情汇总（日 / 周 / 月）——对齐移动端设计稿。
 * 周/月：完成 KPI + 执行率图 + 三类进度；首页维度卡共用本主体。
 */
import { useFoldTheme } from '@/components/review/fold-ui';
import { ReviewTasksCompletionChartPanel } from '@/components/review/review-tasks-completion-chart';
import { countFactItemProgress } from '@/hooks/review/review-dimension-card-preview';
import type {
  ReviewDayFactItem,
  ReviewDayFacts,
  ReviewFactsScope,
} from '@/lib/review/review-day-facts';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

function PanelHead({ title, right }: { title: string; right?: string }) {
  const { fold } = useFoldTheme();
  return (
    <View style={styles.panelHead}>
      <Text style={[styles.panelHeadTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
        {title}
      </Text>
      {right ? (
        <Text style={[styles.panelHeadRight, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          {right}
        </Text>
      ) : null}
    </View>
  );
}

function KpiGrid({
  leftLabel,
  leftValue,
  leftUnit,
  rightLabel,
  rightValue,
  rightUnit,
}: {
  leftLabel: string;
  leftValue: string;
  leftUnit?: string;
  rightLabel: string;
  rightValue: string;
  rightUnit?: string;
}) {
  const { fold } = useFoldTheme();
  return (
    <View style={styles.kpiGrid}>
      <View style={[styles.kpi, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <Text style={[styles.kpiLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          {leftLabel}
        </Text>
        <Text style={[styles.kpiValue, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
          {leftValue}
          {leftUnit ? (
            <Text style={[styles.kpiUnit, { color: fold.muted }]}>{leftUnit}</Text>
          ) : null}
        </Text>
      </View>
      <View style={[styles.kpi, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <Text style={[styles.kpiLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          {rightLabel}
        </Text>
        <Text style={[styles.kpiValue, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
          {rightValue}
          {rightUnit ? (
            <Text style={[styles.kpiUnit, { color: fold.muted }]}>{rightUnit}</Text>
          ) : null}
        </Text>
      </View>
    </View>
  );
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

function MiniStatsPanel({
  title,
  right,
  frogs,
  todos,
  habits,
}: {
  title: string;
  right: string;
  frogs: { done: number; total: number };
  todos: { done: number; total: number };
  habits: { done: number; total: number };
}) {
  const { fold } = useFoldTheme();
  return (
    <View style={[styles.panel, { backgroundColor: fold.card, borderColor: fold.line }]}>
      <PanelHead title={title} right={right} />
      <View style={styles.miniRow}>
        <MiniStat done={frogs.done} total={frogs.total} label="青蛙" />
        <MiniStat done={todos.done} total={todos.total} label="待办" />
        <MiniStat done={habits.done} total={habits.total} label="习惯" />
      </View>
    </View>
  );
}

function kindLabel(kind: ReviewDayFactItem['kind']): string {
  if (kind === 'frog') return '青蛙';
  if (kind === 'habit') return '习惯';
  return '待办';
}

function DailyListRow({
  item,
  last,
}: {
  item: ReviewDayFactItem;
  last?: boolean;
}) {
  const { fold } = useFoldTheme();
  const done = item.done;
  const status =
    item.kind === 'habit'
      ? done
        ? item.count && item.count > 1
          ? `已打卡 ×${item.count}`
          : '已打卡'
        : '未打卡'
      : done
        ? '已完成'
        : '未完成';
  const sub = done
    ? `${kindLabel(item.kind)} · 今日完成`
    : `${kindLabel(item.kind)} · ${item.kind === 'habit' ? '尚未打卡' : '尚未完成'}`;

  return (
    <View
      style={[
        styles.listRow,
        last ? styles.listRowLast : { borderBottomColor: fold.line },
      ]}>
      <View style={[styles.listIcon, { backgroundColor: fold.paper2 }]}>
        <Text style={[styles.listIconText, { color: done ? fold.sage : fold.muted }]} maxFontSizeMultiplier={1.1}>
          {done ? '✓' : '○'}
        </Text>
      </View>
      <View style={styles.listMain}>
        <Text style={[styles.listTitle, { color: fold.ink2 }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {item.title}
        </Text>
        <Text style={[styles.listSub, { color: fold.muted }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {sub}
        </Text>
      </View>
      <Text
        style={[styles.listValue, { color: done ? fold.sage : fold.ink2 }]}
        maxFontSizeMultiplier={1.25}>
        {status}
      </Text>
    </View>
  );
}

function DailyListPanel({
  title,
  right,
  items,
  emptyText,
}: {
  title: string;
  right?: string;
  items: ReviewDayFactItem[];
  emptyText: string;
}) {
  const { fold } = useFoldTheme();
  return (
    <View style={[styles.panel, { backgroundColor: fold.card, borderColor: fold.line }]}>
      <PanelHead title={title} right={right} />
      {items.length === 0 ? (
        <View style={[styles.noData, { backgroundColor: fold.paper2 }]}>
          <Text style={[styles.noDataText, { color: fold.muted, textAlign: 'center' }]}>
            {emptyText}
          </Text>
        </View>
      ) : (
        items.map((item, i) => (
          <DailyListRow key={item.id} item={item} last={i === items.length - 1} />
        ))
      )}
    </View>
  );
}

const UNFINISHED_KIND_ORDER: ReviewDayFactItem['kind'][] = ['frog', 'todo', 'habit'];

function groupUnfinishedByKind(items: ReviewDayFactItem[]) {
  return UNFINISHED_KIND_ORDER.map(kind => ({
    kind,
    title: kindLabel(kind),
    items: items.filter(i => i.kind === kind),
  })).filter(group => group.items.length > 0);
}

/** 未完成事项按青蛙 / 待办 / 习惯分组展示 */
function UnfinishedByKindPanel({ items }: { items: ReviewDayFactItem[] }) {
  const { fold } = useFoldTheme();
  const groups = groupUnfinishedByKind(items);
  const total = items.length;

  return (
    <View style={[styles.panel, { backgroundColor: fold.card, borderColor: fold.line }]}>
      <PanelHead title="未完成事项" right={`${total} 项`} />
      {total === 0 ? (
        <View style={[styles.noData, { backgroundColor: fold.paper2 }]}>
          <Text style={[styles.noDataText, { color: fold.muted, textAlign: 'center' }]}>
            今日事项都已完成
          </Text>
        </View>
      ) : (
        <View style={styles.kindGroups}>
          {groups.map((group, groupIndex) => (
            <View key={group.kind} style={styles.kindGroup}>
              <View style={styles.kindHead}>
                <Text style={[styles.kindTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.2}>
                  {group.title}
                </Text>
                <Text style={[styles.kindCount, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
                  {group.items.length} 项
                </Text>
              </View>
              {group.items.map((item, i) => (
                <DailyListRow
                  key={item.id}
                  item={item}
                  last={groupIndex === groups.length - 1 && i === group.items.length - 1}
                />
              ))}
            </View>
          ))}
        </View>
      )}
    </View>
  );
}

function DailyTasksSummary({ facts }: { facts: ReviewDayFacts }) {
  const frogs = countFactItemProgress(facts.frogs, 'daily');
  const todos = countFactItemProgress(facts.todos, 'daily');
  const habits = countFactItemProgress(facts.habits, 'daily');
  const done = frogs.done + todos.done + habits.done;
  const total = frogs.total + todos.total + habits.total;
  const pct = total > 0 ? Math.round((done / total) * 100) : null;
  const unfinished = [...facts.frogs, ...facts.todos, ...facts.habits].filter(i => !i.done);

  return (
    <View style={styles.blockGap}>
      <KpiGrid
        leftLabel="今日完成"
        leftValue={String(done)}
        leftUnit={` / ${total} 项`}
        rightLabel="执行率"
        rightValue={pct != null ? String(pct) : '—'}
        rightUnit={pct != null ? '%' : undefined}
      />
      <MiniStatsPanel
        title="三类任务"
        right="完成 / 总数"
        frogs={frogs}
        todos={todos}
        habits={habits}
      />
      <DailyListPanel
        title="今日青蛙"
        right="优先事项"
        items={facts.frogs}
        emptyText="今日没有青蛙任务"
      />
      <UnfinishedByKindPanel items={unfinished} />
    </View>
  );
}

/** 周/月任务汇总主体：首页维度卡与详情页共用。 */
export function ReviewTasksPeriodSummary({
  facts,
  scope,
}: {
  facts: Pick<ReviewDayFacts, 'frogs' | 'todos' | 'habits' | 'tasksDailySeries'>;
  scope: 'weekly' | 'monthly';
}) {
  const frogs = countFactItemProgress(facts.frogs, scope);
  const todos = countFactItemProgress(facts.todos, scope);
  const habits = countFactItemProgress(facts.habits, scope);
  const done = frogs.done + todos.done + habits.done;
  const total = frogs.total + todos.total + habits.total;
  const pct = total > 0 ? Math.round((done / total) * 100) : null;
  const series = facts.tasksDailySeries ?? [];
  const isWeek = scope === 'weekly';

  return (
    <View style={styles.blockGap}>
      <KpiGrid
        leftLabel={isWeek ? '本周完成' : '本月完成'}
        leftValue={String(done)}
        leftUnit={` / ${total} 项`}
        rightLabel="执行密度"
        rightValue={pct != null ? String(pct) : '—'}
        rightUnit={pct != null ? '%' : undefined}
      />
      <ReviewTasksCompletionChartPanel series={series} scope={scope} />
      <MiniStatsPanel
        title={isWeek ? '三类任务完成情况' : '分类完成情况'}
        right={isWeek ? '本周累计' : '本月累计'}
        frogs={frogs}
        todos={todos}
        habits={habits}
      />
    </View>
  );
}

export function ReviewTasksSummary({
  facts,
  scope,
}: {
  facts: ReviewDayFacts;
  scope: ReviewFactsScope;
}) {
  if (scope === 'daily') return <DailyTasksSummary facts={facts} />;
  return <ReviewTasksPeriodSummary facts={facts} scope={scope} />;
}

const styles = StyleSheet.create({
  blockGap: { gap: 11 },
  panel: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 15,
  },
  panelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  panelHeadTitle: { fontSize: 12, fontWeight: '700' },
  panelHeadRight: { fontSize: 9 },
  kpiGrid: { flexDirection: 'row', gap: 9 },
  kpi: {
    flex: 1,
    borderRadius: 15,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 13,
  },
  kpiLabel: { fontSize: 9 },
  kpiValue: {
    fontSize: 23,
    fontWeight: '700',
    letterSpacing: -0.6,
    marginTop: 5,
  },
  kpiUnit: { fontSize: 10, fontWeight: '500' },
  miniRow: {
    flexDirection: 'row',
    gap: 7,
    marginTop: 6,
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
  miniStatLabel: { fontSize: 9 },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 11,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  listRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  listIcon: {
    width: 30,
    height: 30,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listIconText: { fontSize: 13, fontWeight: '700' },
  listMain: { flex: 1, minWidth: 0 },
  listTitle: { fontSize: 10, fontWeight: '700', marginBottom: 4 },
  listSub: { fontSize: 9 },
  listValue: { fontSize: 10, fontWeight: '600', flexShrink: 0 },
  kindGroups: { gap: 10, marginTop: 2 },
  kindGroup: { gap: 0 },
  kindHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    marginBottom: 2,
  },
  kindTitle: { fontSize: 10, fontWeight: '700' },
  kindCount: { fontSize: 9 },
  noData: {
    paddingVertical: 20,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginTop: 4,
  },
  noDataText: { fontSize: 10 },
});
