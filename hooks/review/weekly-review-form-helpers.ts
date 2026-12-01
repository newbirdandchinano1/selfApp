export function clockLabel(d: Date): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function isoWeekNumber(ymd: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}

export function compactMonthDay(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return ymd;
  return `${Number(m[2])}.${m[3]}`;
}

export function monthDayLabel(ymd: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return ymd;
  return `${Number(m[2])}/${m[3]}`;
}

export function weekdayOfYmd(ymd: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!m) return 0;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getDay();
}

export type ScoreNote = { label: string; hint: string };

export const SCORE_NOTES: Record<number, ScoreNote> = {
  0: { label: '凭第一直觉选择。', hint: '不需要完美，只是一个坐标。' },
  1: { label: '这周有些偏离。', hint: '先把自己接住，下周只挑一件要紧事。' },
  2: { label: '略显吃力。', hint: '把范围缩小一点，先完成一件。' },
  3: { label: '稳住了这一周。', hint: '没有大起大落，也是一种进展。' },
  4: { label: '略疲惫，但稳定。', hint: '关键事项都收口了，留白比上周多。' },
  5: { label: '完成得漂亮。', hint: '把这次的好节奏记下来，下周沿用。' },
};
