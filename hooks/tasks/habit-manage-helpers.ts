/**
 * habit-manage 纯工具（迷你热力 / 周达成计数）
 */
import { addDaysToYmd } from '@/lib/date';
import type { HabitKind } from '@/hooks/tasks/habit-manage-entity-writes';
import { isHabitDayGoalMet } from '@/hooks/tasks/habit-manage-entity-writes';

export type HeatLevel = 0 | 1 | 2 | 3;

export const MINI_HEAT_WEEKS = 18;
export const MINI_HEAT_ROWS = 3;
export const MINI_HEAT_CELLS = MINI_HEAT_WEEKS * MINI_HEAT_ROWS;

export function heatLevelFromCount(count: number, kind: HabitKind, dailyGoal: number | null): HeatLevel {
  if (kind === 'break') {
    if (count <= 0) return 2;
    return 0;
  }
  if (count <= 0) return 0;
  if (dailyGoal != null && dailyGoal > 0) {
    if (count >= dailyGoal) return 3;
    if (count >= Math.ceil(dailyGoal / 2)) return 2;
    return 1;
  }
  if (count >= 3) return 3;
  if (count === 2) return 2;
  return 1;
}

export function buildMiniHeat(
  checkIns: Record<string, number>,
  endYmd: string,
  kind: HabitKind,
  dailyGoal: number | null,
): HeatLevel[] {
  const cells: HeatLevel[] = [];
  for (let i = MINI_HEAT_CELLS - 1; i >= 0; i -= 1) {
    const ymd = addDaysToYmd(endYmd, -i);
    const count = checkIns[ymd] ?? 0;
    const hasRecord = Object.prototype.hasOwnProperty.call(checkIns, ymd);
    if (kind === 'break') {
      if (!hasRecord) {
        cells.push(0);
      } else {
        cells.push(
          isHabitDayGoalMet({
            kind,
            todayCount: count,
            dailyGoal,
            hasDayRecord: true,
            ymd,
            logicalTodayYmd: endYmd,
          })
            ? 2
            : 0,
        );
      }
    } else {
      cells.push(heatLevelFromCount(count, kind, dailyGoal));
    }
  }
  return cells;
}

export function countWeekDone(
  checkIns: Record<string, number>,
  endYmd: string,
  kind: HabitKind,
  dailyGoal: number | null,
): number {
  let n = 0;
  for (let i = 0; i < 7; i += 1) {
    const ymd = addDaysToYmd(endYmd, -i);
    const count = checkIns[ymd] ?? 0;
    const hasDayRecord = Object.prototype.hasOwnProperty.call(checkIns, ymd);
    if (
      isHabitDayGoalMet({
        kind,
        todayCount: count,
        dailyGoal,
        hasDayRecord: kind === 'break' ? hasDayRecord : undefined,
        ymd: kind === 'break' ? ymd : undefined,
        logicalTodayYmd: endYmd,
      })
    ) {
      n += 1;
    }
  }
  return n;
}

