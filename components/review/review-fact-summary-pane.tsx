/**
 * 事实卡汇总详情（健康 / 任务 / 财务 / 道路）——只读展示 + 去业务页。
 * 不改业务数据；道路手写区由外层可选传入。
 */
import { FoldPillButton, useFoldTheme } from '@/components/review/fold-ui';
import { ReviewFinanceFlowChartPanel } from '@/components/review/review-finance-flow-chart';
import {
  ReviewHealthOverview,
  compositeNutritionPct,
} from '@/components/review/review-health-overview';
import { ReviewHealthNutritionChartPanel } from '@/components/review/review-health-nutrition-chart';
import { ReviewLifeRoadAcceptanceList } from '@/components/review/review-life-road-acceptance-list';
import { ReviewLifeRoadProgressChartPanel } from '@/components/review/review-life-road-progress-chart';
import { ReviewLifeRoadWeekTree } from '@/components/review/review-life-road-week-tree';
import { ReviewTasksSummary } from '@/components/review/review-tasks-summary';
import { Typography } from '@/constants/design-tokens';
import {
  reviewFactModuleActionLabel,
  reviewFactModuleHref,
} from '@/hooks/review/review-dimension-card-preview';
import { useReviewLifeRoadMonthAcceptance } from '@/hooks/review/use-review-life-road-month-acceptance';
import { useReviewLifeRoadWeekTree } from '@/hooks/review/use-review-life-road-week-tree';
import { emptyReviewDayHealth } from '@/hooks/bridges/review-day-facts';
import { useLifeRoadTheme } from '@/hooks/use-life-road-theme';
import type {
  ReviewDayFacts,
  ReviewDayHealthRecord,
  ReviewFactsScope,
} from '@/lib/review/review-day-facts';
import type { ReviewLifeRoadAcceptanceItem } from '@/lib/review/review-life-road-facts';
import type { ReviewBuiltinModuleKey } from '@/lib/repositories/insights/review-template-defaults';
import type { RoadWeekProgressTree } from '@/lib/life-road/load-road-week-progress-tree';
import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

function emptyTasksFacts(): ReviewDayFacts {
  return {
    frogs: [],
    todos: [],
    habits: [],
    tasks: [],
    health: emptyReviewDayHealth(),
    finance: { income: 0, expense: 0, net: 0, txns: [] },
    tasksDailySeries: [],
  };
}

function formatMoney(n: number): string {
  const abs = Math.abs(n);
  const rounded = Math.round(abs * 100) / 100;
  const body = Number.isInteger(rounded) ? String(Math.round(rounded)) : rounded.toFixed(2);
  return `¥${body}`;
}

function formatMoneySigned(n: number): string {
  if (n > 0) return `+${formatMoney(n)}`;
  if (n < 0) return `-${formatMoney(Math.abs(n))}`;
  return formatMoney(0);
}

function SectionTitle({ title }: { title: string }) {
  const { fold } = useFoldTheme();
  return (
    <Text style={[styles.sectionTitle, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
      {title}
    </Text>
  );
}

function EmptyBlock({
  title,
  actionLabel,
  onAction,
}: {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { fold } = useFoldTheme();
  return (
    <View style={[styles.emptyBox, { backgroundColor: fold.card, borderColor: fold.line }]}>
      <Text style={[Typography.body, { color: fold.muted, textAlign: 'center' }]}>{title}</Text>
      {actionLabel && onAction ? (
        <FoldPillButton label={actionLabel} variant="solid" onPress={onAction} />
      ) : null}
    </View>
  );
}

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

function HealthKpiGrid({ health }: { health: ReviewDayFacts['health'] }) {
  const { fold } = useFoldTheme();
  const pct = compositeNutritionPct(health);
  return (
    <View style={styles.kpiGrid}>
      <View style={[styles.kpi, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <Text style={[styles.kpiLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          营养目标完成度
        </Text>
        <Text style={[styles.kpiValue, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
          {pct != null ? pct : '—'}
          {pct != null ? (
            <Text style={[styles.kpiUnit, { color: fold.muted }]}>%</Text>
          ) : null}
        </Text>
      </View>
    </View>
  );
}

/** 周/月详情 KPI：有记天数 */
function HealthPeriodKpiGrid({
  health,
  scope,
}: {
  health: ReviewDayFacts['health'];
  scope: 'weekly' | 'monthly';
}) {
  const { fold } = useFoldTheme();
  const periodLabel = scope === 'weekly' ? '本周' : '本月';
  const days = health.daysWithData ?? 0;
  const periodDays = health.periodDays;

  return (
    <View style={styles.kpiGrid}>
      <View style={[styles.kpi, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <Text style={[styles.kpiLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          {periodLabel}有记录
        </Text>
        <Text style={[styles.kpiValue, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
          {days}
          <Text style={[styles.kpiUnit, { color: fold.muted }]}>
            {periodDays != null && periodDays > 0 ? ` / ${periodDays} 天` : ' 天'}
          </Text>
        </Text>
      </View>
    </View>
  );
}

function healthIntakeAmountLabel(record: ReviewDayHealthRecord): string {
  if (record.calories > 0) return `约 ${Math.round(record.calories)} kcal`;
  const hydration = Number(record.hydration ?? 0) || 0;
  if (hydration > 0) return `${Math.round(hydration)} ml`;
  return '—';
}

function HealthIntakeRow({ record, last }: { record: ReviewDayHealthRecord; last?: boolean }) {
  const { fold } = useFoldTheme();
  const comment = (record.comment ?? '').trim();
  const hydration = Number(record.hydration ?? 0) || 0;
  const isWater =
    (hydration > 0 && record.calories <= 0) ||
    (/水|饮|hydration/i.test(record.title) && record.calories <= 0);
  return (
    <View
      style={[
        styles.listRow,
        last ? styles.listRowLast : { borderBottomColor: fold.line },
      ]}>
      <View style={[styles.listIcon, { backgroundColor: fold.paper2 }]}>
        <Text style={styles.listIconText} maxFontSizeMultiplier={1.1}>
          {isWater ? '◒' : '◉'}
        </Text>
      </View>
      <View style={styles.listMain}>
        <Text style={[styles.listTitle, { color: fold.ink2 }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
          {record.title || '摄入'}
        </Text>
        {comment ? (
          <Text style={[styles.listSub, { color: fold.muted }]} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {comment}
          </Text>
        ) : null}
      </View>
      <Text style={[styles.listValue, { color: fold.ink2 }]} maxFontSizeMultiplier={1.25}>
        {healthIntakeAmountLabel(record)}
      </Text>
    </View>
  );
}

function HealthSummary({ facts, scope }: { facts: ReviewDayFacts; scope: ReviewFactsScope }) {
  const { fold } = useFoldTheme();
  const h = facts.health;

  if (scope === 'daily') {
    return (
      <View style={styles.blockGap}>
        <HealthKpiGrid health={h} />
        <View style={[styles.panel, { backgroundColor: fold.card, borderColor: fold.line }]}>
          <PanelHead title="四项营养进度" right="实际 / 目标" />
          <Text style={[styles.panelHint, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
            热量采用预算余量语义，不与其他指标共用「越高越好」的判断。
          </Text>
          <ReviewHealthOverview health={h} scope="daily" showPrimary={false} />
        </View>
        <View style={[styles.panel, { backgroundColor: fold.card, borderColor: fold.line }]}>
          <PanelHead title="今日摄入流水" right={`${h.records.length} 笔记录`} />
          {h.records.length === 0 ? (
            <View style={[styles.noData, { backgroundColor: fold.paper2 }]}>
              <Text style={[styles.muted, { color: fold.muted, textAlign: 'center' }]}>
                今天没有逐条摄入记录
              </Text>
            </View>
          ) : (
            h.records.map((r, i) => (
              <HealthIntakeRow key={r.id} record={r} last={i === h.records.length - 1} />
            ))
          )}
        </View>
      </View>
    );
  }

  const periodScope = scope === 'monthly' ? 'monthly' : 'weekly';
  const series = h.dailySeries ?? [];

  return (
    <View style={styles.blockGap}>
      <HealthPeriodKpiGrid health={h} scope={periodScope} />
      <ReviewHealthNutritionChartPanel series={series} scope={periodScope} />
    </View>
  );
}

function FinanceMiniStats({
  income,
  expense,
  net,
  title,
  right,
}: {
  income: number;
  expense: number;
  net: number;
  title: string;
  right: string;
}) {
  const { fold } = useFoldTheme();
  return (
    <View style={[styles.panel, { backgroundColor: fold.card, borderColor: fold.line }]}>
      <PanelHead title={title} right={right} />
      <View style={[styles.financeCols, { marginTop: 8 }]}>
        <View style={[styles.financeMini, { backgroundColor: fold.paper2 }]}>
          <Text style={[styles.financeMiniValue, { color: fold.ink }]}>{formatMoney(income)}</Text>
          <Text style={[styles.muted, { color: fold.muted }]}>收入</Text>
        </View>
        <View style={[styles.financeMini, { backgroundColor: fold.paper2 }]}>
          <Text style={[styles.financeMiniValue, { color: fold.ink }]}>{formatMoney(expense)}</Text>
          <Text style={[styles.muted, { color: fold.muted }]}>支出</Text>
        </View>
        <View style={[styles.financeMini, { backgroundColor: fold.paper2 }]}>
          <Text
            style={[
              styles.financeMiniValue,
              { color: net !== 0 ? '#5F8A6E' : fold.ink },
            ]}>
            {formatMoneySigned(net)}
          </Text>
          <Text style={[styles.muted, { color: fold.muted }]}>净额</Text>
        </View>
      </View>
    </View>
  );
}

function FinanceSummary({ facts, scope }: { facts: ReviewDayFacts; scope: ReviewFactsScope }) {
  const { fold } = useFoldTheme();
  const f = facts.finance;
  const series = facts.financeDailySeries ?? [];

  if (scope === 'weekly' || scope === 'monthly') {
    const isWeek = scope === 'weekly';
    return (
      <View style={styles.blockGap}>
        <ReviewFinanceFlowChartPanel series={series} scope={scope} />
        <FinanceMiniStats
          income={f.income}
          expense={f.expense}
          net={f.net}
          title={isWeek ? '区间汇总' : '本月汇总'}
          right={isWeek ? '本周' : '累计'}
        />
      </View>
    );
  }

  return (
    <View style={styles.blockGap}>
      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.financeCols}>
          <View style={styles.financeCol}>
            <Text style={[styles.muted, { color: fold.muted }]}>收入</Text>
            <Text style={[styles.financeNum, { color: fold.ink2 }]}>{formatMoney(f.income)}</Text>
          </View>
          <View style={styles.financeCol}>
            <Text style={[styles.muted, { color: fold.muted }]}>支出</Text>
            <Text style={[styles.financeNum, { color: fold.ink2 }]}>{formatMoney(f.expense)}</Text>
          </View>
          <View style={styles.financeCol}>
            <Text style={[styles.muted, { color: fold.muted }]}>净额</Text>
            <Text
              style={[
                styles.financeNum,
                { color: f.net > 0 ? '#10B981' : f.net < 0 ? '#F43F5E' : fold.ink2 },
              ]}>
              {formatMoneySigned(f.net)}
            </Text>
          </View>
        </View>
      </View>
      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <SectionTitle title="流水" />
        {f.txns.length === 0 ? (
          <Text style={[styles.muted, { color: fold.muted }]}>今天没有记账</Text>
        ) : (
          f.txns.map(t => (
            <View key={t.id} style={[styles.itemRow, { borderBottomColor: fold.line }]}>
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={[styles.itemTitle, { color: fold.ink2 }]} numberOfLines={1}>
                  {t.typeLabel}
                  {t.category ? ` · ${t.category}` : ''} · {t.name || '未命名'}
                </Text>
                {t.note ? (
                  <Text style={[styles.muted, { color: fold.faint }]} numberOfLines={1}>
                    {t.note}
                  </Text>
                ) : null}
              </View>
              <Text style={[styles.itemStatus, { color: fold.ink2 }]}>{formatMoney(t.amount)}</Text>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

function LifeRoadSummary({
  handwritten,
  facts,
  scope,
  weekTreeLoading = false,
  weekProgressTree = null,
  monthAcceptanceLoading = false,
  monthAcceptanceItems = [],
}: {
  handwritten: string;
  facts: ReviewDayFacts | null;
  scope: ReviewFactsScope;
  weekTreeLoading?: boolean;
  weekProgressTree?: RoadWeekProgressTree | null;
  monthAcceptanceLoading?: boolean;
  monthAcceptanceItems?: ReviewLifeRoadAcceptanceItem[];
}) {
  const { fold } = useFoldTheme();
  const { lr } = useLifeRoadTheme();
  const road = facts?.lifeRoad;
  const useMonth = scope === 'monthly';
  const done = useMonth ? road?.monthDone ?? 0 : road?.weekDone ?? 0;
  const total = useMonth ? road?.monthTotal ?? 0 : road?.weekTotal ?? 0;
  const weekTitles = useMonth
    ? []
    : (road?.weekTitles ?? []).map(t => t.trim()).filter(Boolean).slice(0, 3);
  /** 本地清单优先（与 Hub 同口径）；period-facts 仅作回退 */
  const acceptanceItems =
    monthAcceptanceItems.length > 0
      ? monthAcceptanceItems
      : (road?.acceptanceItems ?? []);
  const hasStructure = Boolean(
    acceptanceItems.length > 0 ||
      (road &&
        (road.monthTitle ||
          road.weekTotal > 0 ||
          road.monthProjectCount > 0 ||
          road.monthTotal > 0 ||
          weekTitles.length > 0)),
  );
  const series = road?.progressSeries ?? [];
  const grain = road?.progressGrain ?? (useMonth ? 'week' : 'day');

  // 周复盘详情：推进节奏图 + 本周推进项目树；手写由下方 roadEditor 承担
  if (scope === 'weekly') {
    const tree = weekProgressTree;
    return (
      <View style={styles.blockGap}>
        <ReviewLifeRoadProgressChartPanel series={series} grain={grain} scope="weekly" />
        <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
          {weekTreeLoading ? (
            <ActivityIndicator color={fold.pine} style={{ marginVertical: 16 }} />
          ) : tree ? (
            <ReviewLifeRoadWeekTree
              lr={lr}
              weekRangeLabel={tree.weekRangeLabel}
              weekDone={tree.weekDone}
              weekTotal={tree.weekTotal}
              weekTree={tree.weekTree}
              weekEmptyReason={tree.weekEmptyReason}
            />
          ) : null}
        </View>
        {handwritten.trim() ? (
          <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
            <SectionTitle title="手写记录" />
            <Text style={[Typography.body, { color: fold.ink2, lineHeight: 22 }]}>
              {handwritten.trim()}
            </Text>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View style={styles.blockGap}>
      {scope === 'monthly' ? (
        <ReviewLifeRoadProgressChartPanel series={series} grain={grain} scope="monthly" />
      ) : null}
      {scope === 'monthly' ? (
        monthAcceptanceLoading && acceptanceItems.length === 0 ? (
          <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
            <ActivityIndicator color={fold.pine} style={{ marginVertical: 12 }} />
          </View>
        ) : (
          <ReviewLifeRoadAcceptanceList items={acceptanceItems} />
        )
      ) : null}
      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <SectionTitle title={hasStructure ? '道路推进' : handwritten.trim() ? '手写记录' : '道路'} />
        {hasStructure ? (
          <View style={{ gap: 8 }}>
            {road?.monthTitle ? (
              <Text style={[Typography.bodyStrong, { color: fold.ink2, lineHeight: 22 }]}>
                {road.monthTitle}
                {road.monthStatusLabel ? ` · ${road.monthStatusLabel}` : ''}
              </Text>
            ) : null}
            {road ? (
              <Text style={[styles.muted, { color: fold.muted }]}>
                {useMonth ? '本月' : '本周'}推进 {done}/{total}
                {road.monthProjectCount > 0 ? ` · 本月项目 ${road.monthProjectCount} 个` : ''}
              </Text>
            ) : null}
            {weekTitles.length > 0 ? (
              <View style={{ gap: 0 }}>
                <Text style={[styles.muted, { color: fold.muted, marginBottom: 2 }]}>推进预览</Text>
                {weekTitles.map((title, idx) => (
                  <View
                    key={`${idx}:${title}`}
                    style={[
                      styles.itemRow,
                      idx === weekTitles.length - 1
                        ? { borderBottomWidth: 0, paddingBottom: 0 }
                        : { borderBottomColor: fold.line },
                    ]}>
                    <Text
                      style={[styles.itemTitle, { color: fold.ink2 }]}
                      numberOfLines={1}
                      maxFontSizeMultiplier={1.3}>
                      {title}
                    </Text>
                  </View>
                ))}
              </View>
            ) : null}
            {handwritten.trim() ? (
              <Text style={[Typography.body, { color: fold.ink2, lineHeight: 22, marginTop: 4 }]}>
                {handwritten.trim()}
              </Text>
            ) : null}
          </View>
        ) : handwritten.trim() ? (
          <Text style={[Typography.body, { color: fold.ink2, lineHeight: 22 }]}>{handwritten.trim()}</Text>
        ) : (
          <Text style={[styles.muted, { color: fold.muted }]}>
            暂无自动推进；可在下方补充一句。首页道路卡优先显示自动推进，没有时才用手写。
          </Text>
        )}
      </View>
    </View>
  );
}

export function ReviewFactSummaryPane({
  moduleKey,
  scope,
  facts,
  handwritten = '',
  roadEditor,
  onCopySummary,
  periodYmd = null,
}: {
  moduleKey: ReviewBuiltinModuleKey;
  scope: ReviewFactsScope;
  facts: ReviewDayFacts | null;
  handwritten?: string;
  /** 道路手写编辑区（外层传入，保持分层） */
  roadEditor?: React.ReactNode;
  onCopySummary?: () => void;
  /** 周复盘起日；用于拉本周推进完整树 */
  periodYmd?: string | null;
}) {
  const { fold } = useFoldTheme();
  const router = useRouter();
  const href = reviewFactModuleHref(moduleKey);
  const actionLabel = reviewFactModuleActionLabel(moduleKey);
  const weekTreeEnabled = moduleKey === 'life_road' && scope === 'weekly';
  const monthAcceptanceEnabled = moduleKey === 'life_road' && scope === 'monthly';
  const { loading: weekTreeLoading, tree: weekProgressTree } = useReviewLifeRoadWeekTree({
    enabled: weekTreeEnabled,
    weekStartYmd: weekTreeEnabled ? periodYmd : null,
  });
  const { loading: monthAcceptanceLoading, bundle: monthAcceptance } =
    useReviewLifeRoadMonthAcceptance({
      enabled: monthAcceptanceEnabled,
      monthStartYmd: monthAcceptanceEnabled ? periodYmd : null,
    });

  const goBusiness = () => {
    if (href) router.push(href as never);
  };

  const isEmpty = useMemo(() => {
    if (moduleKey === 'life_road') {
      if (scope === 'weekly') {
        return (
          !weekTreeLoading &&
          weekProgressTree.weekTree.length === 0 &&
          weekProgressTree.weekTotal === 0 &&
          !handwritten.trim()
        );
      }
      if (scope === 'monthly' && monthAcceptanceLoading) return false;
      const road = facts?.lifeRoad;
      const hasStructure = Boolean(
        road &&
          (road.monthTitle ||
            road.weekTotal > 0 ||
            road.monthProjectCount > 0 ||
            road.monthTotal > 0 ||
            (road.acceptanceItems?.length ?? 0) > 0 ||
            monthAcceptance.items.length > 0 ||
            monthAcceptance.monthTitle),
      );
      return !hasStructure && !handwritten.trim();
    }
    if (!facts) return true;
    if (moduleKey === 'health') {
      const h = facts.health;
      return !(
        h.weightKg != null ||
        h.hydration > 0 ||
        h.protein > 0 ||
        h.carbohydrate > 0 ||
        h.calories > 0 ||
        h.records.length > 0 ||
        (h.daysWithData ?? 0) > 0
      );
    }
    if (moduleKey === 'tasks') {
      return facts.frogs.length + facts.todos.length + facts.habits.length === 0;
    }
    if (moduleKey === 'finance') {
      return facts.finance.txns.length === 0 && facts.finance.income <= 0 && facts.finance.expense <= 0;
    }
    return true;
  }, [
    facts,
    handwritten,
    moduleKey,
    monthAcceptance.items.length,
    monthAcceptance.monthTitle,
    monthAcceptanceLoading,
    scope,
    weekProgressTree.weekTotal,
    weekProgressTree.weekTree.length,
    weekTreeLoading,
  ]);

  const emptyTitle =
    moduleKey === 'health'
      ? '这一天还没有健康记录'
      : moduleKey === 'tasks'
        ? '这一天没有任务、待办或习惯安排'
        : moduleKey === 'finance'
          ? '今天没有记账'
          : '今天道路上还没有推进痕迹';

  const isHealth = moduleKey === 'health';
  const isDailyHealth = isHealth && scope === 'daily';
  const isTasks = moduleKey === 'tasks';
  // 健康 / 任务 / 周道路树始终走结构（含空态）；其它事实卡仍可整页空态
  const showEmptyBlock = isEmpty && moduleKey !== 'life_road' && !isHealth && !isTasks;

  const periodSub =
    scope === 'daily' ? '当日记录 · 只读事实' : scope === 'weekly' ? '周趋势 · 只读事实' : '月趋势 · 只读事实';

  return (
    <View style={styles.root}>
      {isHealth ? (
        <View style={styles.detailHero}>
          <Text style={[styles.detailEyebrow, { color: fold.sage }]} maxFontSizeMultiplier={1.2}>
            BODY & NUTRITION
          </Text>
          <Text style={[styles.detailTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
            健康
          </Text>
          <Text style={[styles.detailSub, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
            {periodSub}
          </Text>
        </View>
      ) : isTasks ? (
        <View style={styles.detailHero}>
          <Text style={[styles.detailEyebrow, { color: fold.sage }]} maxFontSizeMultiplier={1.2}>
            FOCUS & EXECUTION
          </Text>
          <Text style={[styles.detailTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
            任务
          </Text>
          <Text style={[styles.detailSub, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
            {periodSub}
          </Text>
        </View>
      ) : (
        <Text style={[styles.hint, { color: fold.faint }]} maxFontSizeMultiplier={1.25}>
          只读 · 数据来自业务页
        </Text>
      )}

      {showEmptyBlock ? (
        <EmptyBlock title={emptyTitle} actionLabel={actionLabel ?? undefined} onAction={href ? goBusiness : undefined} />
      ) : isHealth && facts ? (
        <HealthSummary facts={facts} scope={scope} />
      ) : isHealth && !facts ? (
        <HealthSummary
          facts={emptyTasksFacts()}
          scope={scope === 'monthly' ? 'monthly' : scope === 'weekly' ? 'weekly' : 'daily'}
        />
      ) : isTasks ? (
        <ReviewTasksSummary facts={facts ?? emptyTasksFacts()} scope={scope} />
      ) : moduleKey === 'finance' && facts ? (
        <FinanceSummary facts={facts} scope={scope} />
      ) : moduleKey === 'life_road' ? (
        <LifeRoadSummary
          handwritten={handwritten}
          facts={facts}
          scope={scope}
          weekTreeLoading={weekTreeLoading}
          weekProgressTree={weekTreeEnabled ? weekProgressTree : null}
          monthAcceptanceLoading={monthAcceptanceEnabled ? monthAcceptanceLoading : false}
          monthAcceptanceItems={monthAcceptanceEnabled ? monthAcceptance.items : []}
        />
      ) : null}

      {moduleKey === 'life_road' && roadEditor ? <View style={{ marginTop: 4 }}>{roadEditor}</View> : null}

      <View style={styles.footerActions}>
        {onCopySummary ? (
          <Pressable onPress={onCopySummary} accessibilityRole="button" accessibilityLabel="复制汇总到剪贴板">
            <Text style={[styles.secondaryLink, { color: fold.muted }]}>复制汇总到剪贴板</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: 12 },
  hint: { fontSize: 11, marginBottom: 2 },
  detailHero: { gap: 4, marginBottom: 4 },
  detailEyebrow: {
    fontSize: 9,
    letterSpacing: 1.7,
    fontWeight: '700',
    marginTop: 2,
  },
  detailTitle: {
    fontSize: 25,
    fontWeight: '700',
    letterSpacing: -0.7,
  },
  detailSub: { fontSize: 10 },
  blockGap: { gap: 11 },
  card: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 8,
  },
  panel: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 15,
    gap: 0,
  },
  panelHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 5,
  },
  panelHeadTitle: { fontSize: 12, fontWeight: '700' },
  panelHeadRight: { fontSize: 9 },
  panelHint: { fontSize: 9, lineHeight: 14, marginBottom: 11 },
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
  listIconText: { fontSize: 13 },
  listMain: { flex: 1, minWidth: 0 },
  listTitle: { fontSize: 10, fontWeight: '700', marginBottom: 4 },
  listSub: { fontSize: 9 },
  listValue: { fontSize: 10, fontWeight: '600', flexShrink: 0 },
  noData: {
    paddingVertical: 20,
    paddingHorizontal: 12,
    borderRadius: 12,
    marginTop: 4,
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  muted: { fontSize: 12, lineHeight: 18 },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemTitle: { flex: 1, fontSize: 13, minWidth: 0 },
  itemStatus: { fontSize: 11, flexShrink: 0 },
  financeCols: { flexDirection: 'row', gap: 8 },
  financeCol: { flex: 1, gap: 4 },
  financeNum: { fontSize: 15, fontWeight: '700' },
  financeMini: {
    flex: 1,
    borderRadius: 11,
    paddingVertical: 9,
    paddingHorizontal: 10,
    gap: 3,
  },
  financeMiniValue: { fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  emptyBox: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
    alignItems: 'center',
    gap: 12,
  },
  footerActions: { gap: 10, marginTop: 8, alignItems: 'center' },
  primaryBtn: {
    alignSelf: 'stretch',
    borderRadius: 12,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 14, fontWeight: '700' },
  secondaryLink: { fontSize: 12, textDecorationLine: 'underline' },
});
