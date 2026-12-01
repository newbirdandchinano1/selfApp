export function formatMoney(value: number) {
  return `¥${value.toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export function formatSignedMoney(value: number) {
  const sign = value >= 0 ? '+' : '-';
  return `${sign}¥${Math.abs(value).toLocaleString('zh-CN', { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
}

export type ScenarioId = 'A' | 'B';

export type ScenarioParams = {
  label: string;
  price: number;
  downPct: number;
  monthlyIn: number;
  monthlyOut: number;
};

export const SCENARIO_PRESETS: Record<ScenarioId, ScenarioParams> = {
  A: { label: '假设买房', price: 1_800_000, downPct: 30, monthlyIn: 18_600, monthlyOut: 11_200 },
  B: { label: '首付更低方案', price: 1_800_000, downPct: 25, monthlyIn: 18_600, monthlyOut: 10_200 },
};

export const PRICE_MIN = 500_000;
export const PRICE_MAX = 5_000_000;
export const DOWN_MIN = 10;
export const DOWN_MAX = 60;
export const FLOW_MIN = 0;
export const FLOW_MAX = 50_000;

export function clamp(n: number, min: number, max: number) {
  return Math.min(max, Math.max(min, n));
}

export function monthsToCover(progressPct: number, monthlyGainPct: number, target = 50) {
  if (progressPct >= target) return 0;
  if (monthlyGainPct <= 0.01) return 999;
  return Math.ceil((target - progressPct) / monthlyGainPct);
}

