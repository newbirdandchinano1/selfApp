/** 5.B.2 Domain：习惯种类文案/积分格式 */
import type { HabitKind } from '@/lib/repositories/habits/habit-kind';

export const HBT_KIND_META: Record<
  HabitKind,
  {
    label: string;
    sub: string;
    note: string;
    noteTag: string;
    badge: string;
    scoreLabel: string;
    scoreDesc: string;
    toast: string;
    onBg: string;
    onBorder: string;
    bar: string;
    titleOn: string;
  }
> = {
  build: {
    label: '养成习惯',
    sub: '每天 / 每周打卡',
    note: '当日目标达成后计分',
    noteTag: '默认',
    badge: '养成',
    scoreLabel: '奖励积分',
    scoreDesc: '当日目标达成后计分',
    toast: '养成习惯 · 可配循环与目标',
    onBg: '#EDF2E2',
    onBorder: '#BCCF9F',
    bar: '#AFC38E',
    titleOn: '#3F5D3E',
  },
  break: {
    label: '戒除',
    sub: '破戒 · 连续加分',
    note: '破戒扣分 · 未破戒加分 · 连续达成加分',
    noteTag: '强制量化',
    badge: '戒除',
    scoreLabel: '戒除积分',
    scoreDesc: '三轨独立结算',
    toast: '戒除 · 循环固定每天，量化强制开启',
    onBg: '#F7E7E1',
    onBorder: '#E3BBAE',
    bar: '#C47055',
    titleOn: '#A35B41',
  },
  task: {
    label: '周期配额',
    sub: '周期内达标',
    note: '本周期预期目标达成后计分',
    noteTag: '周期达标',
    badge: '配额',
    scoreLabel: '奖励积分',
    scoreDesc: '本周期目标达成后计分',
    toast: '周期配额 · 按周期累计进度',
    onBg: '#FAEEDC',
    onBorder: '#E7C89B',
    bar: '#D6974B',
    titleOn: '#9C6B2B',
  },
};

export function formatSignedPoints(n: number): string {
  if (n > 0) return `+${Number.isInteger(n) ? n : n.toFixed(1)}`;
  if (n < 0) return String(Number.isInteger(n) ? n : n.toFixed(1));
  return '0';
}
