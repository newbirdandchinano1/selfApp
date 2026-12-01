import { resolveAcceptanceCriteria } from '@/lib/acceptance-criteria';

export const WEEKDAY_CN = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

export function priorityShort(p: number): string {
  if (p >= 4) return 'P1';
  if (p === 3) return 'P2';
  if (p === 2) return 'P3';
  if (p === 1) return 'P4';
  return '未设';
}

export function priorityLabel(p: number): string {
  if (p >= 4) return '紧急重要';
  if (p === 3) return '紧急不重要';
  if (p === 2) return '不紧急重要';
  if (p === 1) return '不紧急不重要';
  return '未设优先级';
}

export function formatElapsed(mins: number): string {
  if (mins < 1) return '未开始';
  if (mins < 60) return `已进行 ${mins}m`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return m > 0 ? `已进行 ${h}h ${m}m` : `已进行 ${h}h`;
}

/** 供外部组装 subject 信息时复用 */
export function buildAcceptance(description: string | null, note: string | null): string {
  return resolveAcceptanceCriteria(description, note);
}
