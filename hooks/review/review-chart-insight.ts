/**
 * 复盘图表 insight：本地高低/波动统计 + 规则 fallback + Agent 事实摘要 / 指纹。
 * 最终成文句式由 Agent module-observation 生成；失败时用 fallbackInsight。
 */
import type {
  ReviewFinanceDayPoint,
  ReviewHealthDayPoint,
  ReviewTasksDayPoint,
} from '@/lib/review/review-day-facts';
import type {
  ReviewLifeRoadProgressGrain,
  ReviewLifeRoadProgressPoint,
} from '@/lib/review/review-life-road-progress';
import type { ReviewModuleKey } from '@/lib/ai-api-client/review';

export type ReviewChartInsightScope = 'weekly' | 'monthly';

export type ReviewChartInsightParts = {
  /** 无有效数据：仅展示空态引导，不打 AI */
  empty: boolean;
  fallbackInsight: string;
  /** 给 Agent 的事实摘要（含高低/波动数字） */
  statsFactsText: string | null;
  fingerprint: string;
};

export type ReviewChartFinanceBar = {
  key: string;
  label: string;
  income: number;
  expense: number;
  net: number;
};

const WEEKDAY_CN = ['日', '一', '二', '三', '四', '五', '六'] as const;

function weekdayLabelFromYmd(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return ymd;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  if (Number.isNaN(d.getTime())) return ymd;
  return WEEKDAY_CN[d.getDay()] ?? '';
}

function weekdayFullFromKey(key: string): string {
  if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
    const label = weekdayLabelFromYmd(key);
    return label ? `周${label}` : key;
  }
  return key;
}

function stddev(values: number[]): number {
  if (values.length < 2) return 0;
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  const varSum = values.reduce((a, v) => a + (v - mean) ** 2, 0) / values.length;
  return Math.sqrt(varSum);
}

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function hashFingerprint(parts: string[]): string {
  const raw = parts.join('|');
  let h = 2166136261;
  for (let i = 0; i < raw.length; i++) {
    h ^= raw.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16);
}

export function reviewChartInsightCacheKey(
  moduleKey: ReviewModuleKey,
  scope: ReviewChartInsightScope,
  periodKey: string,
): string {
  return `${moduleKey}|${scope}|${periodKey}`;
}

/** 用序列首尾 ymd 作 periodKey；空序列用 scope */
export function periodKeyFromYmds(ymds: string[], scope: ReviewChartInsightScope): string {
  const valid = ymds.filter(y => /^\d{4}-\d{2}-\d{2}$/.test(y));
  if (valid.length === 0) return scope;
  return `${valid[0]}:${valid[valid.length - 1]}`;
}

// —— 任务 ——

export function buildTasksChartInsightParts(
  series: ReviewTasksDayPoint[],
  scope: ReviewChartInsightScope,
): ReviewChartInsightParts {
  const withWork = series.filter(p => p.total > 0);
  const periodKey = periodKeyFromYmds(
    series.map(p => p.ymd),
    scope,
  );
  const fp = hashFingerprint([
    'tasks',
    scope,
    periodKey,
    ...series.map(p => `${p.ymd}:${p.done}/${p.total}:${p.pct}`),
  ]);

  if (withWork.length === 0) {
    const empty =
      scope === 'weekly'
        ? '本周还没有足够的任务安排，排几天日程后再看完成率波动。'
        : '本月还没有足够的任务安排，积累几天后再观察阶段变化。';
    return { empty: true, fallbackInsight: empty, statsFactsText: null, fingerprint: fp };
  }

  if (scope === 'weekly') {
    const best = [...withWork].sort((a, b) => b.pct - a.pct || b.done - a.done)[0]!;
    const worst = [...withWork].sort((a, b) => a.pct - b.pct || a.total - b.total)[0]!;
    const bestLabel = weekdayLabelFromYmd(best.ymd);
    const worstLabel = weekdayLabelFromYmd(worst.ymd);
    const flat = best.ymd === worst.ymd || Math.abs(best.pct - worst.pct) < 8;
    const fallback = flat
      ? '本周完成率起伏不大。建议结合当天安排任务量判断波动，而不是只看完成项数。'
      : `周${bestLabel}完成率较高，周${worstLabel}明显回落。建议结合当天安排任务量判断波动，而不是只看完成项数。`;
    const lines = [
      '【图表统计/高低波动摘要·任务】',
      `周期：周复盘`,
      ...withWork.map(
        p => `周${weekdayLabelFromYmd(p.ymd)}(${p.ymd})：完成率 ${p.pct}%（${p.done}/${p.total}）`,
      ),
      `最高：周${bestLabel} ${best.pct}%（${best.done}/${best.total}）`,
      `最低：周${worstLabel} ${worst.pct}%（${worst.done}/${worst.total}）`,
      `完成率差：${Math.abs(best.pct - worst.pct)} 个百分点`,
      flat ? '起伏判定：较小（<8）' : '起伏判定：明显',
    ];
    return {
      empty: false,
      fallbackInsight: fallback,
      statsFactsText: lines.join('\n'),
      fingerprint: fp,
    };
  }

  const third = Math.max(1, Math.floor(withWork.length / 3));
  const early = withWork.slice(0, third);
  const mid = withWork.slice(third, third * 2);
  const late = withWork.slice(third * 2);
  const avg = (xs: ReviewTasksDayPoint[]) =>
    xs.length === 0 ? 0 : xs.reduce((s, p) => s + p.pct, 0) / xs.length;
  const earlyAvg = avg(early);
  const midAvg = avg(mid);
  const lateAvg = avg(late);
  const bits: string[] = [];
  if (earlyAvg >= 60) bits.push('月初执行较稳定');
  else bits.push('月初执行偏弱');
  if (midAvg < earlyAvg - 8) bits.push('中旬出现低谷');
  else if (midAvg > earlyAvg + 8) bits.push('中旬有所抬升');
  if (lateAvg > midAvg + 5) bits.push('最近几天有所恢复');
  else if (lateAvg < midAvg - 5) bits.push('下旬仍偏弱');
  else bits.push('下旬节奏与中旬接近');
  const fallback = `${bits.join('，')}。比起单一月平均值，这种阶段变化更值得复盘。`;
  const lines = [
    '【图表统计/高低波动摘要·任务】',
    `周期：月复盘`,
    `有安排天数：${withWork.length}`,
    `月初均完成率：${round1(earlyAvg)}%`,
    `中旬均完成率：${round1(midAvg)}%`,
    `下旬均完成率：${round1(lateAvg)}%`,
    `阶段要点：${bits.join('；')}`,
  ];
  return {
    empty: false,
    fallbackInsight: fallback,
    statsFactsText: lines.join('\n'),
    fingerprint: fp,
  };
}

/** @deprecated 兼容旧调用；新代码用 buildTasksChartInsightParts */
export function buildTasksCompletionChartInsight(
  series: ReviewTasksDayPoint[],
  scope: ReviewChartInsightScope,
): string {
  return buildTasksChartInsightParts(series, scope).fallbackInsight;
}

// —— 财务 ——

export function buildFinanceWeekDayBars(series: ReviewFinanceDayPoint[]): ReviewChartFinanceBar[] {
  return series.map(p => ({
    key: p.ymd,
    label: weekdayLabelFromYmd(p.ymd),
    income: p.income,
    expense: p.expense,
    net: p.net,
  }));
}

/** 月：按日号切成第1–4周（1–7 / 8–14 / 15–21 / 22+） */
export function buildFinanceMonthWeekBars(series: ReviewFinanceDayPoint[]): ReviewChartFinanceBar[] {
  const buckets = [
    { key: 'W1', label: '第1周', income: 0, expense: 0 },
    { key: 'W2', label: '第2周', income: 0, expense: 0 },
    { key: 'W3', label: '第3周', income: 0, expense: 0 },
    { key: 'W4', label: '第4周', income: 0, expense: 0 },
  ];
  for (const p of series) {
    const day = Number(p.ymd.slice(8, 10));
    if (!Number.isFinite(day) || day < 1) continue;
    const idx = Math.min(3, Math.floor((day - 1) / 7));
    buckets[idx]!.income += p.income;
    buckets[idx]!.expense += p.expense;
  }
  return buckets.map(b => ({
    ...b,
    net: b.income - b.expense,
  }));
}

export function buildFinanceChartInsightParts(
  bars: ReviewChartFinanceBar[],
  scope: ReviewChartInsightScope,
  periodKey?: string,
): ReviewChartInsightParts {
  const pk =
    periodKey ??
    periodKeyFromYmds(
      bars.map(b => b.key).filter(k => /^\d{4}-\d{2}-\d{2}$/.test(k)),
      scope,
    );
  const fp = hashFingerprint([
    'finance',
    scope,
    pk,
    ...bars.map(b => `${b.key}:${round1(b.income)}:${round1(b.expense)}:${round1(b.net)}`),
  ]);
  const active = bars.filter(b => b.income > 0 || b.expense > 0 || Math.abs(b.net) > 0.005);
  if (active.length === 0) {
    const empty =
      scope === 'weekly'
        ? '本周还没有足够的流水记录，记几天账后再看收支与净额变化。'
        : '本月还没有足够的流水记录，积累几周后再观察现金流节奏。';
    return { empty: true, fallbackInsight: empty, statsFactsText: null, fingerprint: fp };
  }

  if (scope === 'weekly') {
    const totalNet = bars.reduce((s, b) => s + b.net, 0);
    const tight = bars.filter(b => b.income > 0 && b.expense / b.income >= 0.85);
    const bits: string[] = [];
    bits.push(totalNet >= 0 ? '本周净额整体为正' : '本周净额整体为负');
    let tightDay: ReviewChartFinanceBar | null = null;
    if (tight.length > 0) {
      tightDay = tight.sort((a, b) => b.expense / b.income - a.expense / a.income)[0]!;
      bits.push(`但${weekdayFullFromKey(tightDay.key)}支出接近收入`);
    }
    const fallback = `${bits.join('，')}。建议关注净额连续变化，而不是只看累计收入。`;
    const lines = [
      '【图表统计/高低波动摘要·财务】',
      `周期：周复盘`,
      ...bars.map(
        b =>
          `${weekdayFullFromKey(b.key)}：收入 ¥${Math.round(b.income)} / 支出 ¥${Math.round(b.expense)} / 净额 ¥${Math.round(b.net)}`,
      ),
      `合计净额：¥${Math.round(totalNet)}`,
      tightDay
        ? `支出接近收入日：${weekdayFullFromKey(tightDay.key)}（支出/收入≈${round1(tightDay.expense / Math.max(tightDay.income, 1))}）`
        : '支出接近收入日：无',
    ];
    return {
      empty: false,
      fallbackInsight: fallback,
      statsFactsText: lines.join('\n'),
      fingerprint: fp,
    };
  }

  const ranked = [...bars].sort((a, b) => b.net - a.net);
  const best = ranked[0]!;
  const worst = ranked[ranked.length - 1]!;
  const bits: string[] = [];
  if (best.net > 0) bits.push(`本月净额主要由${best.label}贡献`);
  else bits.push('本月各周净额偏弱');
  if (worst.key !== best.key && worst.net < best.net - Math.max(50, best.net * 0.25)) {
    bits.push(`${worst.label}净额收窄`);
  }
  const fallback = `${bits.join('，')}。需要结合流水明细判断是收入下降还是支出增加。`;
  const lines = [
    '【图表统计/高低波动摘要·财务】',
    `周期：月复盘`,
    ...bars.map(
      b =>
        `${b.label}：收入 ¥${Math.round(b.income)} / 支出 ¥${Math.round(b.expense)} / 净额 ¥${Math.round(b.net)}`,
    ),
    `净额最高：${best.label} ¥${Math.round(best.net)}`,
    `净额最低：${worst.label} ¥${Math.round(worst.net)}`,
  ];
  return {
    empty: false,
    fallbackInsight: fallback,
    statsFactsText: lines.join('\n'),
    fingerprint: fp,
  };
}

export function buildFinanceFlowChartInsight(
  bars: ReviewChartFinanceBar[],
  scope: ReviewChartInsightScope,
): string {
  return buildFinanceChartInsightParts(bars, scope).fallbackInsight;
}

// —— 健康 ——

export function buildNutritionChartInsightParts(
  series: ReviewHealthDayPoint[],
  scope: ReviewChartInsightScope,
): ReviewChartInsightParts {
  const periodKey = periodKeyFromYmds(
    series.map(p => p.ymd),
    scope,
  );
  const fp = hashFingerprint([
    'health',
    scope,
    periodKey,
    ...series.map(
      p =>
        `${p.ymd}:${p.hasIntake ? 1 : 0}:${p.hydrationPct}:${p.proteinPct}:${p.carbohydratePct}:${p.caloriesPct}`,
    ),
  ]);
  const withIntake = series.filter(p => p.hasIntake);
  if (withIntake.length === 0) {
    const empty =
      scope === 'weekly'
        ? '本周还没有足够的营养记录，记几天摄入后再看完成度波动。'
        : '本月还没有足够的营养记录，积累几天后再观察稳定性。';
    return { empty: true, fallbackInsight: empty, statsFactsText: null, fingerprint: fp };
  }

  const carbSd = stddev(withIntake.map(p => p.carbohydratePct));
  const proteinSd = stddev(withIntake.map(p => p.proteinPct));
  const waterSd = stddev(withIntake.map(p => p.hydrationPct));
  const calSd = stddev(withIntake.map(p => p.caloriesPct));

  if (scope === 'weekly') {
    const carbStable = carbSd <= 12;
    const proteinLowDays = withIntake.filter(p => p.proteinPct < 55).length;
    const bits: string[] = [];
    bits.push(carbStable ? '本周碳水完成度较稳定' : '本周碳水完成度波动偏大');
    if (proteinLowDays >= 2) bits.push('蛋白质有几天明显偏低');
    else if (proteinSd > 15) bits.push('蛋白质完成度起伏较大');
    else bits.push('蛋白质节奏尚可');
    const fallback = `${bits.join('；')}。热量线表示目标使用比例，越接近 100% 越接近目标上限。`;
    const lines = [
      '【图表统计/高低波动摘要·健康】',
      `周期：周复盘`,
      `有摄入天数：${withIntake.length}`,
      `碳水完成度标准差：${round1(carbSd)}`,
      `蛋白质完成度标准差：${round1(proteinSd)}`,
      `水分完成度标准差：${round1(waterSd)}`,
      `热量使用比例标准差：${round1(calSd)}`,
      `蛋白质低于55%天数：${proteinLowDays}`,
      ...withIntake.map(
        p =>
          `${p.ymd}：水${p.hydrationPct}% 蛋白${p.proteinPct}% 碳水${p.carbohydratePct}% 热量${p.caloriesPct}%`,
      ),
    ];
    return {
      empty: false,
      fallbackInsight: fallback,
      statsFactsText: lines.join('\n'),
      fingerprint: fp,
    };
  }

  const waterStable = waterSd <= 12;
  const carbStable = carbSd <= 12;
  const proteinVolatile = proteinSd > 14;
  const bits: string[] = [];
  if (waterStable && carbStable) bits.push('本月水分与碳水相对稳定');
  else if (waterStable) bits.push('本月水分相对稳定');
  else if (carbStable) bits.push('本月碳水相对稳定');
  else bits.push('本月各营养完成度波动都较明显');
  if (proteinVolatile) bits.push('蛋白质完成度波动较大');
  const fallback = `${bits.join('，')}。月视图重点看稳定性，不用某一天的峰值代表整月。`;
  const lines = [
    '【图表统计/高低波动摘要·健康】',
    `周期：月复盘`,
    `有摄入天数：${withIntake.length}`,
    `水分标准差：${round1(waterSd)}`,
    `碳水标准差：${round1(carbSd)}`,
    `蛋白质标准差：${round1(proteinSd)}`,
    `热量标准差：${round1(calSd)}`,
    `要点：${bits.join('；')}`,
  ];
  return {
    empty: false,
    fallbackInsight: fallback,
    statsFactsText: lines.join('\n'),
    fingerprint: fp,
  };
}

export function buildNutritionChartInsight(
  series: ReviewHealthDayPoint[],
  scope: ReviewChartInsightScope,
): string {
  return buildNutritionChartInsightParts(series, scope).fallbackInsight;
}

// —— 我的道路 ——

export function buildLifeRoadChartInsightParts(
  series: ReviewLifeRoadProgressPoint[],
  grain: ReviewLifeRoadProgressGrain,
): ReviewChartInsightParts {
  const scope: ReviewChartInsightScope = grain === 'day' ? 'weekly' : 'monthly';
  const periodKey = series.map(p => p.key).join(',') || scope;
  const fp = hashFingerprint([
    'life_road',
    grain,
    periodKey,
    ...series.map(p => `${p.key}:${p.added}:${p.cumulative}`),
  ]);
  const active = series.filter(p => p.added > 0);
  if (active.length === 0) {
    const empty =
      grain === 'day'
        ? '本周还没有关联任务完成记录。可对照道路本周推进，检查是否被任务阻塞。'
        : '本月还没有足够的关联任务完成记录。月复盘应先确认目标是否仍在路上、项目是否持续产生推进。';
    return { empty: true, fallbackInsight: empty, statsFactsText: null, fingerprint: fp };
  }

  if (grain === 'day') {
    const ranked = [...active].sort((a, b) => b.added - a.added || a.key.localeCompare(b.key));
    const top = ranked.slice(0, 2);
    const topLabels = top.map(p => p.label).join('和');
    const flatDays = series.length - active.length;
    let fallback: string;
    if (active.length === 1) {
      fallback = `本周推进主要集中在${top[0]!.label}，其他日期没有新增完成项。可进一步检查推进是否被任务阻塞。`;
    } else if (flatDays >= 3) {
      fallback = `本周推进主要集中在${topLabels}，其他日期没有新增完成项。可进一步检查推进是否被任务阻塞。`;
    } else {
      fallback = `本周推进分布在${active.length}天，其中${topLabels}新增较多。可结合任务安排判断节奏是否可持续。`;
    }
    const peak = series[series.length - 1]?.cumulative ?? 0;
    const lines = [
      '【图表统计/高低波动摘要·我的道路】',
      `周期：周复盘（按日）`,
      ...series.map(p => `${p.label}：新增 ${p.added} · 累计 ${p.cumulative}`),
      `有新增天数：${active.length}`,
      `无新增天数：${flatDays}`,
      `周末累计：${peak}`,
      `新增最多：${top.map(p => `${p.label}(+${p.added})`).join('、')}`,
    ];
    return {
      empty: false,
      fallbackInsight: fallback,
      statsFactsText: lines.join('\n'),
      fingerprint: fp,
    };
  }

  const ranked = [...active].sort((a, b) => b.added - a.added);
  const fastest = ranked[0]!;
  const slowest = ranked[ranked.length - 1]!;
  const bits: string[] = [`${fastest.label}推进较快`];
  if (slowest.key !== fastest.key && slowest.added < fastest.added) {
    const later =
      series.findIndex(p => p.key === slowest.key) > series.findIndex(p => p.key === fastest.key);
    bits.push(later ? `${slowest.label}增速放缓` : `${slowest.label}相对偏弱`);
  }
  const fallback = `${bits.join('，')}。月复盘应重点看目标是否仍在路上、关联项目是否持续产生实际推进。`;
  const lines = [
    '【图表统计/高低波动摘要·我的道路】',
    `周期：月复盘（按周）`,
    ...series.map(p => `${p.label}：新增 ${p.added} · 累计 ${p.cumulative}`),
    `最快：${fastest.label} +${fastest.added}`,
    `最慢：${slowest.label} +${slowest.added}`,
  ];
  return {
    empty: false,
    fallbackInsight: fallback,
    statsFactsText: lines.join('\n'),
    fingerprint: fp,
  };
}

export function buildLifeRoadChartInsight(
  series: ReviewLifeRoadProgressPoint[],
  grain: ReviewLifeRoadProgressGrain,
): string {
  return buildLifeRoadChartInsightParts(series, grain).fallbackInsight;
}
