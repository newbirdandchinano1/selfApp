/**
 * 复盘维度卡预览模型（事实卡 / 感想卡）——纯计算，无 React。
 * 卡面吃结构化 ReviewDayFacts + 手写栏，不解析文本框。
 */
import { reviewContentToPlainDisplay } from '@/lib/review/review-journal-format';
import type { ReviewDayFacts, ReviewDayFactItem, ReviewFactsScope } from '@/lib/review/review-day-facts';
import type { ReviewFieldValues } from '@/lib/repositories/insights/review-journal-body';
import {
  builtinReviewColumnId,
  builtinReviewDimensionId,
  type ReviewBuiltinModuleKey,
  REVIEW_BUILTIN_MODULE_KEYS,
} from '@/lib/repositories/insights/review-template-defaults';

export type ReviewDimensionCardKind = 'fact' | 'reflection';

export type ReviewDimensionCardPreview = {
  kind: ReviewDimensionCardKind;
  moduleKey: ReviewBuiltinModuleKey | 'custom';
  /** 状态标签文案 */
  tag: string;
  tagTone: 'green' | 'amber' | 'gray';
  /** 主信息（1 行） */
  primary: string;
  /** 辅信息（可空） */
  secondary?: string;
  /** 是否视为「有内容」（进度统计用） */
  hasContent: boolean;
};

const FACT_KEYS = new Set<ReviewBuiltinModuleKey>(['health', 'tasks', 'finance', 'life_road']);

export function isReviewFactModuleKey(key: ReviewBuiltinModuleKey | null | undefined): boolean {
  return !!key && FACT_KEYS.has(key);
}

export function resolveReviewBuiltinModuleKey(
  scope: ReviewFactsScope,
  dimensionId: string,
): ReviewBuiltinModuleKey | null {
  for (const key of REVIEW_BUILTIN_MODULE_KEYS) {
    if (dimensionId === builtinReviewDimensionId(scope, key)) return key;
  }
  return null;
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

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function mlToLitersLabel(ml: number): string {
  if (ml >= 1000) return `${round1(ml / 1000)}L`;
  return `${Math.round(ml)}ml`;
}

function ratioLabel(actual: number, target: number, unit = ''): string {
  const a = unit === 'kcal' ? Math.round(actual) : round1(actual);
  if (!(target > 0)) return `${a}${unit ? ` ${unit}` : ''}`.trim();
  const t = unit === 'kcal' ? Math.round(target) : round1(target);
  return `${a} / ${t}${unit ? unit : ''}`;
}

function periodWord(scope: ReviewFactsScope): '今天' | '本周' | '本月' {
  if (scope === 'weekly') return '本周';
  if (scope === 'monthly') return '本月';
  return '今天';
}

function plainFieldPreview(fields: ReviewFieldValues, columnIds: string[]): string {
  const parts: string[] = [];
  for (const id of columnIds) {
    const plain = reviewContentToPlainDisplay(fields[id] ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    if (plain) parts.push(plain);
  }
  return parts.join(' · ');
}

function truncateMiddle(text: string, maxChars = 12): string {
  const t = text.trim();
  if (t.length <= maxChars) return t;
  if (maxChars <= 2) return `${t.slice(0, maxChars)}…`;
  const head = Math.ceil((maxChars - 1) / 2);
  const tail = Math.floor((maxChars - 1) / 2);
  return `${t.slice(0, head)}…${t.slice(-tail)}`;
}

function hasHealthFacts(facts: ReviewDayFacts): boolean {
  const h = facts.health;
  return (
    h.weightKg != null ||
    h.hydration > 0 ||
    h.protein > 0 ||
    h.carbohydrate > 0 ||
    h.calories > 0 ||
    h.records.length > 0 ||
    (h.daysWithData ?? 0) > 0
  );
}

function hasTaskFacts(facts: ReviewDayFacts): boolean {
  return facts.frogs.length > 0 || facts.todos.length > 0 || facts.habits.length > 0;
}

function hasFinanceFacts(facts: ReviewDayFacts): boolean {
  const f = facts.finance;
  return f.txns.length > 0 || f.income > 0 || f.expense > 0;
}

/** 日：done/总数；周月：优先累加 doneDays/scheduledDays */
export function countFactItemProgress(
  items: ReviewDayFactItem[],
  scope: ReviewFactsScope,
): { done: number; total: number } {
  if (scope === 'daily') {
    return { done: items.filter(i => i.done).length, total: items.length };
  }
  let done = 0;
  let total = 0;
  for (const i of items) {
    if (i.scheduledDays != null && i.doneDays != null) {
      total += i.scheduledDays;
      done += i.doneDays;
    } else {
      total += 1;
      done += i.done ? 1 : 0;
    }
  }
  return { done, total };
}

function frogAux(items: ReviewDayFactItem[], scope: ReviewFactsScope): string | null {
  if (items.length === 0) return null;
  if (scope === 'daily') {
    if (items.length === 1) return items[0]!.done ? '青蛙 ✓' : '青蛙 ✗';
    const { done, total } = countFactItemProgress(items, scope);
    return `青蛙 ${done}/${total}`;
  }
  const { done, total } = countFactItemProgress(items, scope);
  return `青蛙 ${done}/${total}`;
}

function ratioAux(label: string, items: ReviewDayFactItem[], scope: ReviewFactsScope): string | null {
  if (items.length === 0) return null;
  const { done, total } = countFactItemProgress(items, scope);
  return `${label} ${done}/${total}`;
}

function buildHealthPreview(
  scope: ReviewFactsScope,
  facts: ReviewDayFacts | null,
): ReviewDimensionCardPreview {
  const empty: ReviewDimensionCardPreview = {
    kind: 'fact',
    moduleKey: 'health',
    tag: '暂无',
    tagTone: 'gray',
    primary: `${periodWord(scope)}还没记健康`,
    secondary: scope === 'daily' ? '去健康页记一笔' : undefined,
    hasContent: false,
  };
  if (!facts || !hasHealthFacts(facts)) return empty;

  const h = facts.health;
  const tag = '有数据';
  const tagTone = 'green' as const;

  if (scope === 'daily') {
    if (h.calories > 0 || h.targetCalories > 0) {
      const primary = `热量 ${ratioLabel(h.calories, h.targetCalories, 'kcal')}`.replace(' kcal', '');
      const water =
        h.hydration > 0 || h.targetHydration > 0
          ? `喝水 ${
              h.targetHydration > 0
                ? `${mlToLitersLabel(h.hydration).replace(/L$|ml$/, '')} / ${mlToLitersLabel(h.targetHydration)}`
                : mlToLitersLabel(h.hydration)
            }`
          : null;
      const weight = h.weightKg != null ? `体重 ${h.weightKg}` : null;
      const secondary = [water, weight].filter(Boolean).join(' · ') || undefined;
      return { kind: 'fact', moduleKey: 'health', tag, tagTone, primary, secondary, hasContent: true };
    }
    if (h.protein > 0 || h.targetProtein > 0) {
      return {
        kind: 'fact',
        moduleKey: 'health',
        tag,
        tagTone,
        primary: `蛋白 ${ratioLabel(h.protein, h.targetProtein, 'g')}`,
        secondary:
          h.hydration > 0 || h.targetHydration > 0
            ? `喝水 ${ratioLabel(h.hydration, h.targetHydration, 'ml')}`
            : undefined,
        hasContent: true,
      };
    }
    if (h.hydration > 0 || h.targetHydration > 0) {
      return {
        kind: 'fact',
        moduleKey: 'health',
        tag,
        tagTone,
        primary: `水分 ${ratioLabel(h.hydration, h.targetHydration, 'ml')}`,
        secondary: h.weightKg != null ? `体重 ${h.weightKg}` : undefined,
        hasContent: true,
      };
    }
    if (h.weightKg != null) {
      return {
        kind: 'fact',
        moduleKey: 'health',
        tag,
        tagTone,
        primary: `体重 ${h.weightKg} kg`,
        secondary: '仅记了体重',
        hasContent: true,
      };
    }
    return empty;
  }

  // 周 / 月：合计热量优先，其次有记天数
  const periodLabel = scope === 'weekly' ? '本周' : '本月';
  let primary: string;
  if (h.calories > 0) {
    primary = `${periodLabel}热量 ${Math.round(h.calories).toLocaleString('zh-CN')} kcal`;
  } else if ((h.daysWithData ?? 0) > 0) {
    primary = `有记 ${h.daysWithData} 天`;
  } else if (h.weightKg != null || h.weightFirstKg != null) {
    primary = `体重 ${h.weightLastKg ?? h.weightKg}`;
  } else {
    return empty;
  }

  const bits: string[] = [];
  if ((h.daysWithData ?? 0) > 0 && h.calories > 0) {
    const denom = h.periodDays;
    bits.push(denom && denom > 0 ? `有记 ${h.daysWithData}/${denom} 天` : `有记 ${h.daysWithData} 天`);
  }
  const first = h.weightFirstKg;
  const last = h.weightLastKg ?? h.weightKg;
  if (first != null && last != null && first !== last) {
    bits.push(`体重 ${first}→${last}`);
  } else if (last != null) {
    bits.push(`体重 ${last}`);
  }
  return {
    kind: 'fact',
    moduleKey: 'health',
    tag,
    tagTone,
    primary,
    secondary: bits.join(' · ') || undefined,
    hasContent: true,
  };
}

function buildTasksPreview(
  scope: ReviewFactsScope,
  facts: ReviewDayFacts | null,
): ReviewDimensionCardPreview {
  const empty: ReviewDimensionCardPreview = {
    kind: 'fact',
    moduleKey: 'tasks',
    tag: '暂无',
    tagTone: 'gray',
    primary: `${periodWord(scope)}没有任务记录`,
    hasContent: false,
  };
  if (!facts || !hasTaskFacts(facts)) return empty;

  const frogs = countFactItemProgress(facts.frogs, scope);
  const todos = countFactItemProgress(facts.todos, scope);
  const habits = countFactItemProgress(facts.habits, scope);
  const done = frogs.done + todos.done + habits.done;
  const total = frogs.total + todos.total + habits.total;
  const allClear = total > 0 && done >= total;
  const prefix = scope === 'daily' ? '完成' : scope === 'weekly' ? '本周完成' : '本月完成';

  const aux = [
    frogAux(facts.frogs, scope),
    ratioAux('待办', facts.todos, scope),
    ratioAux('习惯', facts.habits, scope),
  ].filter(Boolean);

  return {
    kind: 'fact',
    moduleKey: 'tasks',
    tag: allClear ? '全清' : '进行中',
    tagTone: allClear ? 'green' : 'amber',
    primary: `${prefix} ${done} / ${total}`,
    secondary: aux.join(' · ') || undefined,
    hasContent: true,
  };
}

function buildFinancePreview(
  scope: ReviewFactsScope,
  facts: ReviewDayFacts | null,
): ReviewDimensionCardPreview {
  const empty: ReviewDimensionCardPreview = {
    kind: 'fact',
    moduleKey: 'finance',
    tag: '暂无',
    tagTone: 'gray',
    primary: `${periodWord(scope)}没有流水`,
    hasContent: false,
  };
  if (!facts || !hasFinanceFacts(facts)) return empty;

  const f = facts.finance;
  const primary = `支出 ${formatMoney(f.expense)} · 收入 ${formatMoney(f.income)}`;

  let secondary: string | undefined;
  if (scope === 'daily') {
    const expenses = f.txns.filter(t => t.typeLabel === '支出');
    const incomes = f.txns.filter(t => t.typeLabel === '收入');
    if (expenses.length > 0) {
      const max = expenses.reduce((a, b) => (b.amount > a.amount ? b : a));
      secondary = `最大：${truncateMiddle(max.name || max.category || '支出', 8)} ${formatMoney(max.amount)}`;
    } else if (incomes.length > 0) {
      const max = incomes.reduce((a, b) => (b.amount > a.amount ? b : a));
      secondary = `最大：${truncateMiddle(max.name || max.category || '收入', 8)} ${formatMoney(max.amount)}`;
    } else {
      secondary = `净 ${formatMoneySigned(f.net)}`;
    }
  } else {
    const bits = [`净 ${formatMoneySigned(f.net)}`];
    const expenses = f.txns.filter(t => t.typeLabel === '支出');
    if (expenses.length > 0) {
      const max = expenses.reduce((a, b) => (b.amount > a.amount ? b : a));
      bits.push(`最大：${truncateMiddle(max.name || max.category || '支出', 8)} ${formatMoney(max.amount)}`);
    }
    secondary = bits.join(' · ');
  }

  return {
    kind: 'fact',
    moduleKey: 'finance',
    tag: '有流水',
    tagTone: 'green',
    primary,
    secondary,
    hasContent: true,
  };
}

function buildLifeRoadPreview(
  scope: ReviewFactsScope,
  fields: ReviewFieldValues,
  columnIds: string[],
): ReviewDimensionCardPreview {
  const text = plainFieldPreview(fields, columnIds);
  if (!text) {
    return {
      kind: 'fact',
      moduleKey: 'life_road',
      tag: '暂无',
      tagTone: 'gray',
      primary: `${periodWord(scope)}道路上没动静`,
      secondary: scope === 'daily' ? '对照本周道路目标想想' : undefined,
      hasContent: false,
    };
  }
  // 第一期：无自动推进列表，手写降级
  const firstSentence = text.split(/[。！？\n]/)[0]?.trim() || text;
  const periodPrefix = scope === 'daily' ? '' : scope === 'weekly' ? '本周' : '本月';
  return {
    kind: 'fact',
    moduleKey: 'life_road',
    tag: '已记',
    tagTone: 'green',
    primary: scope === 'daily'
      ? `推进了「${truncateMiddle(firstSentence, 12)}」`
      : `${periodPrefix}有手写道路记录`,
    secondary: scope === 'daily' ? undefined : truncateMiddle(firstSentence, 16),
    hasContent: true,
  };
}

function buildReflectionPreview(
  moduleKey: ReviewBuiltinModuleKey | 'custom',
  fields: ReviewFieldValues,
  columnIds: string[],
  opts?: { highlight?: boolean; placeholder?: string },
): ReviewDimensionCardPreview {
  const text = plainFieldPreview(fields, columnIds);
  if (!text) {
    return {
      kind: 'reflection',
      moduleKey,
      tag: opts?.highlight ? '先写' : '待填',
      tagTone: opts?.highlight ? 'amber' : 'gray',
      primary: opts?.placeholder || '写两句今天的观察…',
      hasContent: false,
    };
  }
  return {
    kind: 'reflection',
    moduleKey,
    tag: '已填',
    tagTone: 'green',
    primary: text,
    hasContent: true,
  };
}

export function buildReviewDimensionCardPreview(opts: {
  scope: ReviewFactsScope;
  moduleKey: ReviewBuiltinModuleKey | null;
  fields: ReviewFieldValues;
  columnIds: string[];
  facts: ReviewDayFacts | null;
  highlight?: boolean;
  placeholder?: string;
}): ReviewDimensionCardPreview {
  const { scope, moduleKey, fields, columnIds, facts, highlight, placeholder } = opts;
  if (moduleKey === 'health') return buildHealthPreview(scope, facts);
  if (moduleKey === 'tasks') return buildTasksPreview(scope, facts);
  if (moduleKey === 'finance') return buildFinancePreview(scope, facts);
  if (moduleKey === 'life_road') return buildLifeRoadPreview(scope, fields, columnIds);
  return buildReflectionPreview(moduleKey ?? 'custom', fields, columnIds, { highlight, placeholder });
}

/** 业务页跳转路径（详情「去 xx 页」） */
export function reviewFactModuleHref(moduleKey: ReviewBuiltinModuleKey): string | null {
  switch (moduleKey) {
    case 'health':
      return '/(tabs)/';
    case 'tasks':
      return '/(tabs)/tasks';
    case 'finance':
      return '/(tabs)/finance';
    case 'life_road':
      return '/life-road';
    default:
      return null;
  }
}

export function reviewFactModuleActionLabel(moduleKey: ReviewBuiltinModuleKey): string | null {
  switch (moduleKey) {
    case 'health':
      return '去健康页';
    case 'tasks':
      return '去任务页';
    case 'finance':
      return '去财务页';
    case 'life_road':
      return '去道路页';
    default:
      return null;
  }
}

/** 内置栏目 id（按 scope） */
export function builtinColumnIdForModule(scope: ReviewFactsScope, key: ReviewBuiltinModuleKey): string {
  return builtinReviewColumnId(scope, key);
}
