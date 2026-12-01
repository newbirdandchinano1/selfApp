import type { WardrobeImageSource } from '@/hooks/bridges/wardrobe-images';
import { Alert } from 'react-native';

export const WEEKDAY_LABELS = ['一', '二', '三', '四', '五', '六', '日'];

export function promptWardrobeImageSource(
  onPick: (source: WardrobeImageSource) => void,
): void {
  Alert.alert('添加单品图片', undefined, [
    { text: '拍照', onPress: () => onPick('camera') },
    { text: '从相册选择', onPress: () => onPick('library') },
    { text: '取消', style: 'cancel' },
  ]);
}

export function guessColorSwatch(color: string, fallback: string): string {
  const t = color.trim();
  if (/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/.test(t)) return t;
  return fallback;
}

export function normalizePurchasedOn(raw: string): string | null {
  const t = raw.trim().replace(/[./]/g, '-');
  if (!t) return null;
  if (/^\d{4}-\d{1,2}-\d{1,2}$/.test(t)) {
    const [y, m, d] = t.split('-');
    return `${y}-${m.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  return null;
}

export function ymdToDate(ymd: string): Date {
  const n = normalizePurchasedOn(ymd);
  if (!n) {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }
  const [y, m, d] = n.split('-').map((x) => Number(x));
  return new Date(y, m - 1, d);
}

export function dateToYmd(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatYmdDisplay(ymd: string): string {
  const n = normalizePurchasedOn(ymd);
  return n ? n.replace(/-/g, '.') : '';
}

export function optionValuesFor(
  options: { id: string; kind: string; value: string }[] | undefined,
  kind: string,
  current?: string,
): string[] {
  const list = (options ?? [])
    .filter((o) => o.kind === kind)
    .map((o) => o.value.trim())
    .filter(Boolean);
  const cur = (current ?? '').trim();
  if (cur && !list.includes(cur)) return [cur, ...list];
  return list;
}

export function sameYmd(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function buildMonthCells(year: number, month: number): ({ ymd: string; day: number } | null)[] {
  const first = new Date(year, month, 1);
  const pad = (first.getDay() + 6) % 7;
  const days = new Date(year, month + 1, 0).getDate();
  const cells: ({ ymd: string; day: number } | null)[] = [];
  for (let i = 0; i < pad; i++) cells.push(null);
  for (let d = 1; d <= days; d++) {
    cells.push({ ymd: dateToYmd(new Date(year, month, d)), day: d });
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}
