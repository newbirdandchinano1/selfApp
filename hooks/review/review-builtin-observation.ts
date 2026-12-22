/**
 * 内置事实维度详情 · 基于本页数据的观察文案（纯计算，无网络）。
 * 对齐设计稿「AI 观察与复盘建议」：给用户可编辑的判断提示，不做评分。
 */
import {
  formatFinanceFactsText,
  formatHealthFactsText,
  formatTasksFactsText,
  type ReviewDayFactItem,
  type ReviewDayFacts,
  type ReviewFactsScope,
} from '@/lib/review/review-day-facts';
import { emptyReviewLifeRoadFacts } from '@/lib/review/review-life-road-facts';
import type { ReviewBuiltinModuleKey } from '@/lib/repositories/insights/review-template-defaults';

export type ReviewFactBuiltinKey = Exclude<ReviewBuiltinModuleKey, 'my_review'>;

const MODULE_LABEL: Record<ReviewFactBuiltinKey, string> = {
  health: '健康',
  tasks: '任务',
  finance: '财务',
  life_road: '我的道路',
};

function periodWord(scope: ReviewFactsScope): '今天' | '本周' | '本月' {
  if (scope === 'weekly') return '本周';
  if (scope === 'monthly') return '本月';
  return '今天';
}

function pct(actual: number, target: number): number | null {
  if (!(target > 0)) return null;
  return Math.min(100, Math.round((actual / target) * 100));
}

function countProgress(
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

function healthObservation(facts: ReviewDayFacts, scope: ReviewFactsScope): string {
  const h = facts.health;
  const period = periodWord(scope);
  const hasAny =
    h.hydration > 0 ||
    h.protein > 0 ||
    h.carbohydrate > 0 ||
    h.calories > 0 ||
    h.weightKg != null ||
    (h.daysWithData ?? 0) > 0;
  if (!hasAny) {
    return `${period}还没有健康记录。先记几笔摄入或体重后，再回来看趋势与缺口会更有依据。`;
  }

  const water = pct(h.hydration, h.targetHydration);
  const protein = pct(h.protein, h.targetProtein);
  const carb = pct(h.carbohydrate, h.targetCarbohydrate);
  const cal = pct(h.calories, h.targetCalories);
  const parts: string[] = [];

  if (scope === 'daily') {
    const near: string[] = [];
    const low: string[] = [];
    if (water != null) (water >= 80 ? near : low).push('水分');
    if (protein != null) (protein >= 80 ? near : low).push('蛋白质');
    if (carb != null) (carb >= 80 ? near : low).push('碳水');
    if (near.length) parts.push(`${near.join('、')}接近或达到目标`);
    if (low.length) parts.push(`${low.join('、')}仍有补足空间`);
    if (cal != null) {
      parts.push(
        cal > 100
          ? '热量已超过当日预算，适合回看是否有一次性大餐或估算偏高'
          : `热量使用约 ${cal}%，不必用单日数字判断健康趋势`,
      );
    }
    const head = parts.length ? `今天的营养记录里，${parts.join('；')}。` : '今天已有健康记录。';
    return `${head}建议结合饮食明细判断是否某一餐不足；体重变化应放在更长时间里看。`;
  }

  const days = h.daysWithData ?? 0;
  const periodDays = h.periodDays ?? (scope === 'weekly' ? 7 : 0);
  const cover =
    periodDays > 0 ? `${period}有 ${days} / ${periodDays} 天留下记录` : `${period}有 ${days} 天留下记录`;
  const weight =
    h.weightFirstKg != null && h.weightLastKg != null
      ? `体重从 ${h.weightFirstKg}kg 到 ${h.weightLastKg}kg`
      : null;
  const focus =
    protein != null && protein < 75
      ? '蛋白质完成度相对偏低，可回看低值日的饮食安排，找可重复的补充方式'
      : '营养指标可优先看稳定性和记录连续性，而不是某个峰值';
  return `${cover}${weight ? `，${weight}` : ''}。${focus}。`;
}

function tasksObservation(facts: ReviewDayFacts, scope: ReviewFactsScope): string {
  const period = periodWord(scope);
  const frogs = countProgress(facts.frogs, scope);
  const todos = countProgress(facts.todos, scope);
  const habits = countProgress(facts.habits, scope);
  const done = frogs.done + todos.done + habits.done;
  const total = frogs.total + todos.total + habits.total;
  if (total <= 0) {
    return `${period}还没有可汇总的任务事实。安排几项青蛙 / 待办 / 习惯后，再区分「计划过量」与「执行中断」会更清楚。`;
  }
  const rate = Math.round((done / total) * 100);
  const open = total - done;
  if (scope === 'daily') {
    return `今日完成 ${done} 项、执行率 ${rate}%。${
      open > 0 ? `还有 ${open} 项未完成，需要区分：计划过量、优先级变化、时间不足，还是任务拆分不合理。` : '当日事项已清完。'
    }明天优先保留最重要的一项，而不是机械补齐全部欠账。`;
  }
  return `${period}完成 ${done} / ${total} 项，执行率约 ${rate}%。建议对照任务量与低谷日的实际情况，判断问题来自安排过满还是执行中断；下一周期可以减少并行，明确每日最重要的 1—3 项。`;
}

function financeObservation(facts: ReviewDayFacts, scope: ReviewFactsScope): string {
  const period = periodWord(scope);
  const f = facts.finance;
  const hasAny = f.txns.length > 0 || f.income > 0 || f.expense > 0 || (f.daysWithData ?? 0) > 0;
  if (!hasAny) {
    return `${period}还没有流水。记几笔收支后，再区分必要支出、可调整支出和一次性支出会更有意义。`;
  }
  const netLabel = f.net > 0 ? `净额为 +¥${Math.round(f.net)}` : f.net < 0 ? `净额为 −¥${Math.round(Math.abs(f.net))}` : '净额为 0';
  if (scope === 'daily') {
    return `今日${netLabel}，共 ${f.txns.length} 笔流水。单日结余不能代表整体财务状况；建议区分必要支出与可调整支出，再判断今天的消费是否符合预算。`;
  }
  return `${period}${netLabel}（收入 ¥${Math.round(f.income)} · 支出 ¥${Math.round(f.expense)}）。建议检查支出较高的日期或类别，并区分收入变化与偶发支出，不要简单把「少花」当作唯一改善。`;
}

function lifeRoadObservation(facts: ReviewDayFacts, scope: ReviewFactsScope): string {
  const period = periodWord(scope);
  const road = facts.lifeRoad ?? emptyReviewLifeRoadFacts();
  const done = scope === 'monthly' ? road.monthDone : road.weekDone;
  const total = scope === 'monthly' ? road.monthTotal : road.weekTotal;
  if (!road.monthTitle && total <= 0 && road.monthProjectCount <= 0) {
    return `${period}还没有道路推进事实。在「我的道路」设定月目标或关联项目后，再写清「完成事项对长期目标的实际影响」会更有用。`;
  }
  if (scope === 'daily') {
    const title = road.monthTitle ? `当前月目标是「${road.monthTitle}」` : '目标仍在路上';
    return `今天的推进记录显示${title}。建议写清楚完成事项对长期目标产生了什么实际影响，以及下一步最小可执行动作。`;
  }
  if (total > 0) {
    const rate = Math.round((done / total) * 100);
    return `${period}推进 ${done} / ${total} 项（约 ${rate}%）。进度往往集中在少数日期；建议识别哪些项目真正带来了进展，哪些只是忙碌但没有推动目标。`;
  }
  return `${period}道路结构已建立${road.monthTitle ? `（${road.monthTitle}）` : ''}，但推进事项仍较少。可检查项目是否有明确下一步，以及目标范围是否需要收缩。`;
}

/** 基于本页事实生成观察文案；无事实时返回引导空态。 */
export function buildReviewBuiltinObservation(
  moduleKey: ReviewFactBuiltinKey,
  scope: ReviewFactsScope,
  facts: ReviewDayFacts | null,
): string {
  if (!facts) {
    return `暂无${MODULE_LABEL[moduleKey]}页面数据。先在对应业务页留下记录，再回来生成观察与复盘建议。`;
  }
  switch (moduleKey) {
    case 'health':
      return healthObservation(facts, scope);
    case 'tasks':
      return tasksObservation(facts, scope);
    case 'finance':
      return financeObservation(facts, scope);
    case 'life_road':
      return lifeRoadObservation(facts, scope);
    default:
      return '';
  }
}

/** 供 L1 module-observation 的事实摘要；无可用数据时返回 null。 */
export function buildReviewBuiltinObservationFactsText(
  moduleKey: ReviewFactBuiltinKey,
  scope: ReviewFactsScope,
  facts: ReviewDayFacts | null,
  columnFactsText?: string | null,
): string | null {
  const fromColumn = (columnFactsText ?? '').trim();
  if (fromColumn) return fromColumn;
  if (!facts) return null;

  if (moduleKey === 'health') {
    const text = formatHealthFactsText(facts, scope).trim();
    return text || null;
  }
  if (moduleKey === 'tasks') {
    const text = formatTasksFactsText(facts, scope).trim();
    return text || null;
  }
  if (moduleKey === 'finance') {
    const text = formatFinanceFactsText(facts, scope).trim();
    return text || null;
  }
  if (moduleKey === 'life_road') {
    const road = facts.lifeRoad ?? emptyReviewLifeRoadFacts();
    const lines: string[] = ['【我的道路】'];
    if (road.monthTitle) lines.push(`月目标：${road.monthTitle}`);
    if (road.monthStatusLabel) lines.push(`状态：${road.monthStatusLabel}`);
    if (road.weekRangeLabel) lines.push(`本周区间：${road.weekRangeLabel}`);
    if (road.weekTotal > 0) lines.push(`本周推进：${road.weekDone}/${road.weekTotal}`);
    if (road.monthTotal > 0) lines.push(`本月推进：${road.monthDone}/${road.monthTotal}`);
    if (road.monthProjectCount > 0) {
      lines.push(`关联项目：${road.monthProjectCount}（完成 ${road.monthProjectsDone}）`);
    }
    if (road.weekTitles.length) lines.push(`推进预览：${road.weekTitles.slice(0, 3).join('、')}`);
    if (road.monthNote) lines.push(`备注：${road.monthNote}`);
    return lines.length > 1 ? lines.join('\n') : null;
  }
  return null;
}

export function reviewBuiltinComposeTitle(moduleKey: ReviewFactBuiltinKey): string {
  return `我的${MODULE_LABEL[moduleKey]}复盘`;
}

export function reviewBuiltinComposeBadge(scope: ReviewFactsScope): string {
  if (scope === 'weekly') return '本周总结';
  if (scope === 'monthly') return '月度总结';
  return '今日记录';
}

const THINK_PROMPTS = [
  '不同维度之间是否存在因果或相互影响，而不只是同时发生？',
  '本周期最值得保留的做法是什么？哪些投入需要调整？',
  '下一周期最重要的一项改变是什么？',
] as const;

/** 「我的复盘」跨维度综合观察（仅基于已填写维度，不做因果推断）。 */
export function buildMyReviewCrossObservation(filledCount: number): {
  overview: string;
  prompts: readonly string[];
} {
  if (filledCount <= 0) {
    return {
      overview: '当你完成至少一个维度的复盘后，AI 才有内容可供综合分析。',
      prompts: THINK_PROMPTS,
    };
  }
  if (filledCount < 4) {
    return {
      overview: `当前综合分析仅覆盖已填写的 ${filledCount} 个维度。建议补充其他维度后，再判断这些现象是否存在关联。`,
      prompts: THINK_PROMPTS,
    };
  }
  return {
    overview:
      '可以进一步观察：健康状态是否影响任务执行，财务安排是否限制目标推进，以及日常任务是否真正服务于长期道路。',
    prompts: THINK_PROMPTS,
  };
}
