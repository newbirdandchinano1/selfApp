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
  tagTone: 'green' | 'amber' | 'clay' | 'gray';
  /** 主信息（1 行） */
  primary: string;
  /** 辅信息（可空） */
  secondary?: string;
  /**
   * 详情页手写复盘摘录。
   * 事实卡（健康/任务/财务）主区仍吃结构化 facts，手写叠在卡面下方。
   */
  note?: string;
  /** 是否视为「有内容」（进度统计用） */
  hasContent: boolean;
};

const FACT_KEYS = new Set<ReviewBuiltinModuleKey>(['health', 'tasks', 'finance', 'life_road']);

export function isReviewFactModuleKey(key: ReviewBuiltinModuleKey | null | undefined): boolean {
  return !!key && FACT_KEYS.has(key);
}

/** 标题兜底：用户重建过维度时 id 可能不是 rd_*_health，但标题仍是「健康」等 */
const MODULE_TITLE_FALLBACK: Record<string, ReviewBuiltinModuleKey> = {
  健康: 'health',
  本周健康: 'health',
  本月健康: 'health',
  今日健康: 'health',
  任务: 'tasks',
  本周任务: 'tasks',
  本月任务: 'tasks',
  财务: 'finance',
  本周财务: 'finance',
  本月财务: 'finance',
  我的道路: 'life_road',
  本周道路: 'life_road',
  本月道路: 'life_road',
  我的复盘: 'my_review',
  本周复盘: 'my_review',
  本月复盘: 'my_review',
};

export function resolveReviewBuiltinModuleKey(
  scope: ReviewFactsScope,
  dimensionId: string,
  title?: string | null,
): ReviewBuiltinModuleKey | null {
  for (const key of REVIEW_BUILTIN_MODULE_KEYS) {
    if (dimensionId === builtinReviewDimensionId(scope, key)) return key;
  }
  const t = (title ?? '').trim();
  if (t && MODULE_TITLE_FALLBACK[t]) return MODULE_TITLE_FALLBACK[t];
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
  return (
    f.txns.length > 0 ||
    f.income > 0 ||
    f.expense > 0 ||
    (f.daysWithData ?? 0) > 0
  );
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
  const tag = scope === 'daily' ? '记录中' : '有数据';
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
    // 日卡设计稿「进行中」为陶土 warn pill
    tagTone: allClear ? 'green' : 'clay',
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

  const transferOnly = f.income <= 0 && f.expense <= 0 && f.txns.length > 0;
  // 日卡保持原 tag 样式；周/月对齐设计稿琥珀「有流水」/ 灰「仅转账」
  const periodTag = transferOnly
    ? ({ tag: '仅转账', tagTone: 'gray' as const })
    : ({ tag: '有流水', tagTone: 'amber' as const });
  return {
    kind: 'fact',
    moduleKey: 'finance',
    tag: scope === 'daily' ? '有流水' : periodTag.tag,
    tagTone: scope === 'daily' ? 'green' : periodTag.tagTone,
    primary,
    secondary,
    hasContent: true,
  };
}

function buildLifeRoadPreview(
  scope: ReviewFactsScope,
  fields: ReviewFieldValues,
  columnIds: string[],
  facts: ReviewDayFacts | null,
): ReviewDimensionCardPreview {
  const road = facts?.lifeRoad;
  const handwritten = plainFieldPreview(fields, columnIds);
  const hasStructure = Boolean(
    road &&
      (road.monthTitle ||
        road.weekTotal > 0 ||
        road.monthProjectCount > 0 ||
        road.monthTotal > 0),
  );

  if (hasStructure && road) {
    const useMonth = scope === 'monthly';
    const done = useMonth ? road.monthDone : road.weekDone;
    const total = useMonth ? road.monthTotal : road.weekTotal;
    const pct = total > 0 ? Math.round((done / total) * 100) : null;
    const tag =
      road.monthStatusLabel ||
      (road.monthTitle ? '在路上' : total > 0 ? '推进中' : '有目标');
    const primary = road.monthTitle
      ? truncateMiddle(road.monthTitle, 16)
      : `${periodWord(scope)}推进 ${done}/${total}`;
    const secondary =
      total > 0
        ? `${useMonth ? '本月' : '本周'} ${done}/${total}${pct != null ? ` · ${pct}%` : ''}`
        : road.monthProjectCount > 0
          ? `本月项目 ${road.monthProjectCount} 个`
          : handwritten
            ? truncateMiddle(handwritten.split(/[。！？\n]/)[0]?.trim() || handwritten, 16)
            : undefined;
    return {
      kind: 'fact',
      moduleKey: 'life_road',
      tag,
      tagTone: road.monthStatus === 'paused' ? 'amber' : 'green',
      primary,
      secondary,
      hasContent: true,
    };
  }

  if (!handwritten) {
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
  // 仅手写：辅轴，不抢「自动推进」语义
  const firstSentence = handwritten.split(/[。！？\n]/)[0]?.trim() || handwritten;
  const periodPrefix = scope === 'daily' ? '' : scope === 'weekly' ? '本周' : '本月';
  return {
    kind: 'fact',
    moduleKey: 'life_road',
    tag: '已记',
    tagTone: 'green',
    primary:
      scope === 'daily'
        ? `推进了「${truncateMiddle(firstSentence, 12)}」`
        : `${periodPrefix}有手写道路记录`,
    secondary: scope === 'daily' ? undefined : truncateMiddle(firstSentence, 16),
    hasContent: true,
  };
}

const FACT_PREVIEW_ORDER: ReviewBuiltinModuleKey[] = ['health', 'tasks', 'finance', 'life_road'];
const FACT_PREVIEW_LABEL: Record<ReviewBuiltinModuleKey, string> = {
  health: '健康',
  tasks: '任务',
  finance: '财务',
  life_road: '我的道路',
  my_review: '我的复盘',
};

/** 把各内置事实维度的复盘栏拼成「我的复盘」卡面预览（与详情源笔记同源）。 */
function aggregateFactDimensionNotes(
  scope: ReviewFactsScope,
  fields: ReviewFieldValues,
): { count: number; snippets: string } {
  const notes: { name: string; text: string }[] = [];
  for (const key of FACT_PREVIEW_ORDER) {
    const colId = builtinReviewColumnId(scope, key);
    const plain = reviewContentToPlainDisplay(fields[colId] ?? '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!plain) continue;
    notes.push({ name: FACT_PREVIEW_LABEL[key], text: plain });
  }
  const snippets = notes
    .slice(0, 2)
    .map(n => `${n.name}：${n.text.slice(0, 42)}`)
    .join('；');
  return { count: notes.length, snippets };
}

function buildMyReviewPreview(
  scope: ReviewFactsScope,
  fields: ReviewFieldValues,
  columnIds: string[],
  opts?: { highlight?: boolean },
): ReviewDimensionCardPreview {
  const text = plainFieldPreview(fields, columnIds);
  const period =
    scope === 'weekly' ? '本周' : scope === 'monthly' ? '本月' : '今日';
  const periodWordShort = scope === 'weekly' ? '本周' : scope === 'monthly' ? '本月' : '今天';
  const aggregated = aggregateFactDimensionNotes(scope, fields);

  if (!text && aggregated.count === 0) {
    return {
      kind: 'reflection',
      moduleKey: 'my_review',
      // 设计稿 warn pill「待完善」
      tag: opts?.highlight ? '先写' : '待完善',
      tagTone: 'clay',
      primary:
        '各维度的复盘内容会在这里自动汇总，并由 AI 提炼共同趋势、问题和下一步重点。',
      hasContent: false,
    };
  }

  if (!text && aggregated.count > 0) {
    return {
      kind: 'reflection',
      moduleKey: 'my_review',
      tag: '待完善',
      tagTone: 'amber',
      primary: `AI 综合解读 · ${periodWordShort}已收集 ${aggregated.count} 个维度的复盘。${aggregated.snippets}。`,
      hasContent: true,
    };
  }

  return {
    kind: 'reflection',
    moduleKey: 'my_review',
    tag: `${period}已记录`,
    tagTone: 'green',
    primary: text,
    hasContent: true,
  };
}

function buildReflectionPreview(
  moduleKey: ReviewBuiltinModuleKey | 'custom',
  fields: ReviewFieldValues,
  columnIds: string[],
  opts?: { highlight?: boolean; placeholder?: string; scope?: ReviewFactsScope },
): ReviewDimensionCardPreview {
  if (moduleKey === 'my_review') {
    return buildMyReviewPreview(opts?.scope ?? 'daily', fields, columnIds, {
      highlight: opts?.highlight,
    });
  }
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

/** 事实卡叠详情页手写栏；无事实时用「已记」标记，避免卡面仍显示「暂无」。 */
function attachFactHandwrittenNote(
  preview: ReviewDimensionCardPreview,
  fields: ReviewFieldValues,
  columnIds: string[],
): ReviewDimensionCardPreview {
  const note = plainFieldPreview(fields, columnIds);
  if (!note) return preview;
  return {
    ...preview,
    note,
    hasContent: true,
    tag: preview.hasContent ? preview.tag : '已记',
    tagTone: preview.hasContent ? preview.tagTone : 'green',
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
  if (moduleKey === 'health') {
    return attachFactHandwrittenNote(buildHealthPreview(scope, facts), fields, columnIds);
  }
  if (moduleKey === 'tasks') {
    return attachFactHandwrittenNote(buildTasksPreview(scope, facts), fields, columnIds);
  }
  if (moduleKey === 'finance') {
    return attachFactHandwrittenNote(buildFinancePreview(scope, facts), fields, columnIds);
  }
  if (moduleKey === 'life_road') return buildLifeRoadPreview(scope, fields, columnIds, facts);
  return buildReflectionPreview(moduleKey ?? 'custom', fields, columnIds, {
    highlight,
    placeholder,
    scope,
  });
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
