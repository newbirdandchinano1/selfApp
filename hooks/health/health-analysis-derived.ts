/**
 * health-analysis 纯派生（2.G.6）：无 React。
 */
import { formatStoredDatetimeHm } from '@/lib/api-mysql-datetime';
import { parseYmd } from '@/lib/date';
import { getResolvedGlobalIntakeTargets } from '@/lib/home/global-intake-targets';
import type { HealthRecordRow } from '@/lib/repositories/health/health.types';
import type { UserRow } from '@/lib/repositories/users/user.types';
import { getUserDayScheduleKind } from '@/lib/home/user-workout-schedule';
import type { FoodWeeklyInsightsJson } from '@/lib/zhipu-image-parse';
import { MaterialIcons } from '@expo/vector-icons';

export type MetricKey = 'hydration' | 'protein' | 'carbohydrate' | 'calories';

export type DayTotals = {
  ymd: string;
  hydration: number;
  protein: number;
  carbohydrate: number;
  calories: number;
  hourHydration: number[];
  mealCarbShare: { morning: number; noon: number; evening: number };
};

export type MetricStat = {
  key: MetricKey;
  label: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  color: string;
  percent: number;
  prevPercent: number;
  delta: number;
};

export type Insight = {
  key: string;
  title: string;
  body: string;
  icon: keyof typeof MaterialIcons.glyphMap;
  tint: string;
  tintBg: string;
};

export function recordYmd(row: HealthRecordRow): string {
  const raw = typeof row.record_date === 'string' ? row.record_date.trim() : '';
  return /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : raw;
}

export function calcPercent(value: number, target: number): number {
  if (!Number.isFinite(target) || target <= 0) return 0;
  return Math.min(100, Math.round((value / target) * 100));
}

export function hourFromCreatedAt(createdAt: string): number {
  const hm = formatStoredDatetimeHm(createdAt);
  const m = /^(\d{1,2}):/.exec(hm);
  if (!m) return 12;
  return Math.min(23, Math.max(0, Number(m[1])));
}

export function formatRangeLabel(startYmd: string, endYmd: string): string {
  const a = parseYmd(startYmd);
  const b = parseYmd(endYmd);
  if (!a || !b) return `${startYmd} – ${endYmd}`;
  return `${a.getMonth() + 1}.${a.getDate()} – ${b.getMonth() + 1}.${b.getDate()}`;
}

export function buildDayTotalsMap(rows: HealthRecordRow[]): Map<string, DayTotals> {
  const map = new Map<string, DayTotals>();
  for (const row of rows) {
    const ymd = recordYmd(row);
    if (!ymd) continue;
    let day = map.get(ymd);
    if (!day) {
      day = {
        ymd,
        hydration: 0,
        protein: 0,
        carbohydrate: 0,
        calories: 0,
        hourHydration: Array.from({ length: 24 }, () => 0),
        mealCarbShare: { morning: 0, noon: 0, evening: 0 },
      };
      map.set(ymd, day);
    }
    day.hydration += Number(row.hydration) || 0;
    day.protein += Number(row.protein) || 0;
    day.carbohydrate += Number(row.carbohydrate) || 0;
    day.calories += Number(row.calories) || 0;
    const hour = hourFromCreatedAt(row.created_at);
    day.hourHydration[hour] += Number(row.hydration) || 0;
    const carb = Number(row.carbohydrate) || 0;
    if (hour < 11) day.mealCarbShare.morning += carb;
    else if (hour < 16) day.mealCarbShare.noon += carb;
    else day.mealCarbShare.evening += carb;
  }
  return map;
}

export function averageMetricPercents(
  dayMap: Map<string, DayTotals>,
  ymds: string[],
  targets: ReturnType<typeof getResolvedGlobalIntakeTargets>,
): Record<MetricKey, number> {
  let h = 0;
  let p = 0;
  let c = 0;
  let cal = 0;
  let days = 0;
  for (const ymd of ymds) {
    const day = dayMap.get(ymd);
    if (!day) continue;
    days += 1;
    h += calcPercent(day.hydration, targets.hydrationMl);
    p += calcPercent(day.protein, targets.proteinG);
    c += calcPercent(day.carbohydrate, targets.carbohydrateG);
    cal += calcPercent(day.calories, targets.caloriesKcal);
  }
  if (days === 0) {
    return { hydration: 0, protein: 0, carbohydrate: 0, calories: 0 };
  }
  return {
    hydration: Math.round(h / days),
    protein: Math.round(p / days),
    carbohydrate: Math.round(c / days),
    calories: Math.round(cal / days),
  };
}

export function overallScore(percents: Record<MetricKey, number>): number {
  return Math.round(
    (percents.hydration + percents.protein + percents.carbohydrate + percents.calories) / 4,
  );
}

export function buildHeadline(score: number, deltas: Record<MetricKey, number>, prevScore: number): string {
  if (score <= 0) return '这一周，还没有足够的摄入数据';
  if (prevScore <= 0) return '这一周，开始有了可对照的节奏';
  if (score >= prevScore + 5) return '这一周，吃得比上周更稳';
  if (score + 5 <= prevScore) return '这一周，节奏比上周略松';
  const top = (Object.entries(deltas) as [MetricKey, number][])
    .filter(([, d]) => d > 0)
    .sort((a, b) => b[1] - a[1])[0];
  if (top && top[1] >= 5) {
    const label =
      top[0] === 'hydration' ? '水分' : top[0] === 'protein' ? '蛋白' : top[0] === 'carbohydrate' ? '碳水' : '热量';
    return `这一周，${label}进步最明显`;
  }
  return '这一周，吃得比上周稳';
}

export function buildSummaryBody(
  percents: Record<MetricKey, number>,
  deltas: Record<MetricKey, number>,
): string {
  const ranked = (Object.entries(percents) as [MetricKey, number][])
    .slice()
    .sort((a, b) => b[1] - a[1]);
  const name = (k: MetricKey) =>
    k === 'hydration' ? '水分' : k === 'protein' ? '蛋白' : k === 'carbohydrate' ? '碳水' : '热量';
  const top2 = ranked.slice(0, 2).map(([k]) => name(k));
  const low = ranked[ranked.length - 1];
  const calOk = percents.calories <= 105;
  const parts = [
    `${top2.join('与')}完成度最高`,
    low && low[1] < 75 ? `${name(low[0])}略偏低` : null,
    calOk ? '热量未超限' : '热量偶有超标',
  ].filter(Boolean);
  const deltaHint =
    deltas.carbohydrate < 0
      ? '；训练日碳水可再补一点'
      : deltas.protein > 0
        ? '；蛋白节奏保持得不错'
        : '';
  return `${parts.join('，')}${deltaHint}。`;
}

export function buildInsights(
  dayMap: Map<string, DayTotals>,
  ymds: string[],
  targets: ReturnType<typeof getResolvedGlobalIntakeTargets>,
  user: UserRow | null,
  nutrients: { hydration: string; protein: string; carbohydrate: string; calories: string },
): Insight[] {
  const insights: Insight[] = [];

  let afternoonHydration = 0;
  let dayHydration = 0;
  for (const ymd of ymds) {
    const day = dayMap.get(ymd);
    if (!day || day.hydration <= 0) continue;
    dayHydration += day.hydration;
    for (let h = 15; h <= 17; h += 1) afternoonHydration += day.hourHydration[h] ?? 0;
  }
  if (dayHydration > 0) {
    const pct = Math.round((afternoonHydration / dayHydration) * 100);
    insights.push({
      key: 'hydration-window',
      title: '水分空窗',
      body:
        pct <= 20
          ? `15:00–18:00 仅占全天水分约 ${pct}%，下午容易忘喝水。`
          : `下午时段水分约占 ${pct}%，可把提醒设在 15:30 左右。`,
      icon: 'water-drop',
      tint: nutrients.hydration,
      tintBg: `${nutrients.hydration}22`,
    });
  }

  if (user) {
    let workoutProtein = 0;
    let workoutDays = 0;
    let restProtein = 0;
    let restDays = 0;
    for (const ymd of ymds) {
      const day = dayMap.get(ymd);
      if (!day) continue;
      const kind = getUserDayScheduleKind(user, ymd);
      const pct = calcPercent(day.protein, targets.proteinG);
      if (kind === 'workout') {
        workoutProtein += pct;
        workoutDays += 1;
      } else if (kind === 'rest') {
        restProtein += pct;
        restDays += 1;
      }
    }
    if (workoutDays > 0 && restDays > 0) {
      const wAvg = Math.round(workoutProtein / workoutDays);
      const rAvg = Math.round(restProtein / restDays);
      insights.push({
        key: 'protein-schedule',
        title: '训练日蛋白',
        body: `训练日蛋白达成约 ${wAvg}%，休息日约 ${rAvg}%。${
          wAvg - rAvg >= 15 ? '休息日可补一顿高蛋白。' : '两边差距不大，节奏稳定。'
        }`,
        icon: 'restaurant',
        tint: nutrients.protein,
        tintBg: `${nutrients.protein}22`,
      });
    }
  }

  let morning = 0;
  let noon = 0;
  let evening = 0;
  for (const ymd of ymds) {
    const day = dayMap.get(ymd);
    if (!day) continue;
    morning += day.mealCarbShare.morning;
    noon += day.mealCarbShare.noon;
    evening += day.mealCarbShare.evening;
  }
  const carbTotal = morning + noon + evening;
  if (carbTotal > 0) {
    const eveningPct = Math.round((evening / carbTotal) * 100);
    insights.push({
      key: 'carb-timing',
      title: '碳水时段',
      body:
        eveningPct >= 45
          ? `碳水集中在晚餐（约 ${eveningPct}%），训练日可把部分前移到中午。`
          : `碳水分布较均匀，晚餐约占 ${eveningPct}%。`,
      icon: 'grain',
      tint: nutrients.carbohydrate,
      tintBg: `${nutrients.carbohydrate}22`,
    });
  }

  return insights.slice(0, 3);
}

export function buildSuggestion(
  percents: Record<MetricKey, number>,
  deltas: Record<MetricKey, number>,
  insights: Insight[],
): string {
  const tips: string[] = [];
  if (percents.hydration >= 80) tips.push('保持水分节奏');
  else tips.push('下午补一次水');
  if (percents.protein >= 80) tips.push('维持蛋白摄入');
  else tips.push('每餐加一点蛋白');
  if (deltas.carbohydrate < 0 || percents.carbohydrate < 75) {
    tips.push('训练日碳水 +20g');
  }
  if (insights.some((i) => i.key === 'hydration-window')) {
    tips.push('15:30 设喝水提醒');
  }
  return `下周建议：${tips.slice(0, 3).join('，')}。`;
}

export function metricIconForHint(
  hint: string | undefined,
  nutrients: { hydration: string; protein: string; carbohydrate: string; calories: string },
): Pick<Insight, 'icon' | 'tint' | 'tintBg'> {
  const key = (hint || '').toLowerCase();
  if (key === 'protein') {
    return { icon: 'restaurant', tint: nutrients.protein, tintBg: `${nutrients.protein}22` };
  }
  if (key === 'carbohydrate' || key === 'carb') {
    return { icon: 'grain', tint: nutrients.carbohydrate, tintBg: `${nutrients.carbohydrate}22` };
  }
  if (key === 'calories' || key === 'calorie') {
    return {
      icon: 'local-fire-department',
      tint: nutrients.calories,
      tintBg: `${nutrients.calories}22`,
    };
  }
  return { icon: 'water-drop', tint: nutrients.hydration, tintBg: `${nutrients.hydration}22` };
}

export function mapAiInsightsToUi(
  data: FoodWeeklyInsightsJson,
  nutrients: { hydration: string; protein: string; carbohydrate: string; calories: string },
): Insight[] {
  return data.insights.map((item, idx) => {
    const style = metricIconForHint(item.metric_hint, nutrients);
    return {
      key: `ai-${idx}-${item.title}`,
      title: item.title,
      body: item.body,
      ...style,
    };
  });
}

export function buildWeeklyInsightsContextBlock(params: {
  weekStartYmd: string;
  weekEndYmd: string;
  weekYmds: string[];
  dayMap: Map<string, DayTotals>;
  targets: ReturnType<typeof getResolvedGlobalIntakeTargets>;
  user: UserRow | null;
  percents: Record<MetricKey, number>;
  score: number;
  weightLines: string[];
}): string {
  const lines: string[] = [];
  lines.push(`分析周期：${params.weekStartYmd} ~ ${params.weekEndYmd}`);
  lines.push(
    `日目标：水分 ${params.targets.hydrationMl}ml / 蛋白 ${params.targets.proteinG}g / 碳水 ${params.targets.carbohydrateG}g / 热量 ${params.targets.caloriesKcal}kcal`,
  );
  lines.push(
    `本周平均达成：水分 ${params.percents.hydration}% / 蛋白 ${params.percents.protein}% / 碳水 ${params.percents.carbohydrate}% / 热量 ${params.percents.calories}%；综合约 ${params.score}`,
  );
  for (const ymd of params.weekYmds) {
    const day = params.dayMap.get(ymd);
    const kind = params.user ? getUserDayScheduleKind(params.user, ymd) : 'unknown';
    if (!day) {
      lines.push(`${ymd}（${kind}）：无记录`);
      continue;
    }
    lines.push(
      `${ymd}（${kind}）：h=${Math.round(day.hydration)} p=${Math.round(day.protein)} c=${Math.round(day.carbohydrate)} kcal=${Math.round(day.calories)}`,
    );
  }
  if (params.weightLines.length) {
    lines.push('近两周体重（本地）：');
    lines.push(...params.weightLines);
  }
  return lines.join('\n');
}
