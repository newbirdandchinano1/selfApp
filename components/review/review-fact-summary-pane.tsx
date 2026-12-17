/**
 * 事实卡汇总详情（健康 / 任务 / 财务 / 道路）——只读展示 + 去业务页。
 * 不改业务数据；道路手写区由外层可选传入。
 */
import { FoldPillButton, useFoldTheme } from '@/components/review/fold-ui';
import { ReviewHealthOverview } from '@/components/review/review-health-overview';
import { Typography } from '@/constants/design-tokens';
import {
  countFactItemProgress,
  reviewFactModuleActionLabel,
  reviewFactModuleHref,
} from '@/hooks/review/review-dimension-card-preview';
import type { ReviewDayFacts, ReviewDayFactItem, ReviewFactsScope } from '@/lib/review/review-day-facts';
import type { ReviewBuiltinModuleKey } from '@/lib/repositories/insights/review-template-defaults';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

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

function FactItemRow({ item, scope }: { item: ReviewDayFactItem; scope: ReviewFactsScope }) {
  const { fold } = useFoldTheme();
  const status =
    scope === 'daily'
      ? item.done
        ? item.kind === 'habit'
          ? item.count && item.count > 1
            ? `已打卡 ×${item.count}`
            : '已打卡'
          : '已完成'
        : item.kind === 'habit'
          ? '未打卡'
          : '未完成'
      : item.scheduledDays != null && item.doneDays != null
        ? `${item.doneDays}/${item.scheduledDays} 天`
        : item.done
          ? '有完成'
          : '未完成';
  return (
    <View style={[styles.itemRow, { borderBottomColor: fold.line }]}>
      <MaterialIcons
        name={item.done ? 'check-circle' : 'radio-button-unchecked'}
        size={16}
        color={item.done ? fold.sage : fold.faint}
      />
      <Text style={[styles.itemTitle, { color: fold.ink2 }]} numberOfLines={2} maxFontSizeMultiplier={1.3}>
        {item.title}
      </Text>
      <Text style={[styles.itemStatus, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
        {status}
      </Text>
    </View>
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

function HealthSummary({ facts, scope }: { facts: ReviewDayFacts; scope: ReviewFactsScope }) {
  const { fold } = useFoldTheme();
  const h = facts.health;
  // 日复盘：总览已搬到首页健康卡片；周/月详情仍展示总览
  return (
    <View style={styles.blockGap}>
      {scope !== 'daily' ? (
        <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
          <ReviewHealthOverview health={h} scope={scope} showTitle />
        </View>
      ) : null}
      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <SectionTitle title="摄入明细" />
        {h.records.length === 0 ? (
          <Text style={[styles.muted, { color: fold.muted }]}>今天没有逐条摄入记录</Text>
        ) : (
          h.records.map(r => (
            <View key={r.id} style={[styles.itemRow, { borderBottomColor: fold.line }]}>
              <Text style={[styles.itemTitle, { color: fold.ink2 }]} numberOfLines={1}>
                {r.title || '摄入'}
              </Text>
              <Text style={[styles.itemStatus, { color: fold.muted }]}>{Math.round(r.calories)} kcal</Text>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

function TasksSummary({ facts, scope }: { facts: ReviewDayFacts; scope: ReviewFactsScope }) {
  const { fold } = useFoldTheme();
  const frogs = countFactItemProgress(facts.frogs, scope);
  const todos = countFactItemProgress(facts.todos, scope);
  const habits = countFactItemProgress(facts.habits, scope);
  const done = frogs.done + todos.done + habits.done;
  const total = frogs.total + todos.total + habits.total;

  const renderSection = (title: string, items: ReviewDayFactItem[], emptyText: string) => (
    <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
      <SectionTitle title={title} />
      {items.length === 0 ? (
        <Text style={[styles.muted, { color: fold.muted }]}>{emptyText}</Text>
      ) : (
        items.map(item => <FactItemRow key={item.id} item={item} scope={scope} />)
      )}
    </View>
  );

  return (
    <View style={styles.blockGap}>
      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <Text style={[styles.bigStat, { color: fold.ink }]}>
          {done} / {total} 已完成
        </Text>
        <Text style={[styles.muted, { color: fold.muted }]}>
          青蛙 {frogs.done}/{frogs.total} · 待办 {todos.done}/{todos.total} · 习惯 {habits.done}/{habits.total}
        </Text>
      </View>
      {renderSection('青蛙', facts.frogs, scope === 'daily' ? '今日没有青蛙任务' : '本周期没有青蛙任务')}
      {renderSection('待办', facts.todos, '没有待办')}
      {renderSection('小习惯', facts.habits, '没有习惯安排')}
    </View>
  );
}

function FinanceSummary({ facts }: { facts: ReviewDayFacts }) {
  const { fold } = useFoldTheme();
  const f = facts.finance;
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
            <Text style={[styles.financeNum, { color: fold.ink2 }]}>{formatMoneySigned(f.net)}</Text>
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

function LifeRoadSummary({ handwritten }: { handwritten: string }) {
  const { fold } = useFoldTheme();
  return (
    <View style={styles.blockGap}>
      <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <SectionTitle title={handwritten.trim() ? '今日有手写记录' : '道路'} />
        {handwritten.trim() ? (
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
}: {
  moduleKey: ReviewBuiltinModuleKey;
  scope: ReviewFactsScope;
  facts: ReviewDayFacts | null;
  handwritten?: string;
  /** 道路手写编辑区（外层传入，保持分层） */
  roadEditor?: React.ReactNode;
  onCopySummary?: () => void;
}) {
  const { fold } = useFoldTheme();
  const router = useRouter();
  const href = reviewFactModuleHref(moduleKey);
  const actionLabel = reviewFactModuleActionLabel(moduleKey);

  const goBusiness = () => {
    if (href) router.push(href as never);
  };

  const isEmpty = useMemo(() => {
    if (moduleKey === 'life_road') return !handwritten.trim();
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
  }, [facts, handwritten, moduleKey]);

  const emptyTitle =
    moduleKey === 'health'
      ? '这一天还没有健康记录'
      : moduleKey === 'tasks'
        ? '这一天没有任务、待办或习惯安排'
        : moduleKey === 'finance'
          ? '今天没有记账'
          : '今天道路上还没有推进痕迹';

  return (
    <View style={styles.root}>
      <Text style={[styles.hint, { color: fold.faint }]} maxFontSizeMultiplier={1.25}>
        只读 · 数据来自业务页
      </Text>

      {isEmpty && moduleKey !== 'life_road' ? (
        <EmptyBlock title={emptyTitle} actionLabel={actionLabel ?? undefined} onAction={href ? goBusiness : undefined} />
      ) : moduleKey === 'health' && facts ? (
        <HealthSummary facts={facts} scope={scope} />
      ) : moduleKey === 'tasks' && facts ? (
        <TasksSummary facts={facts} scope={scope} />
      ) : moduleKey === 'finance' && facts ? (
        <FinanceSummary facts={facts} />
      ) : moduleKey === 'life_road' ? (
        <LifeRoadSummary handwritten={handwritten} />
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
  blockGap: { gap: 10 },
  card: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 8,
  },
  sectionTitle: { fontSize: 14, fontWeight: '700', marginBottom: 2 },
  muted: { fontSize: 12, lineHeight: 18 },
  bigStat: { fontSize: 22, fontWeight: '700' },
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
