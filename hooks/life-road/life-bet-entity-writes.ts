/**
 * 道路赌注（Life Bet）读写门面（2.I.8）。
 * Hook 经此调用，不再直连 life-bet repository。
 */
import {
  countActiveYearBetsLocal,
  createLifeBet,
  getLifeBetById,
  updateLifeBet,
} from '@/hooks/bridges/repositories/life-road/life-bet';
import type {
  CreateLifeBetInput,
  LifeBetRow,
  UpdateLifeBetInput,
} from '@/lib/repositories/life-road/life-bet.types';
import {
  getLifeBetDerivedStats,
  getLifeBetProgressRatio,
  listActiveProjectsForLifeBet,
  resolveLifeBetProgressRatio,
  type LifeBetActiveProjectRef,
} from '@/hooks/bridges/life-road/life-road-derived';

export type { CreateLifeBetInput, LifeBetActiveProjectRef, LifeBetRow, UpdateLifeBetInput };

export async function loadLifeBetById(
  ...args: Parameters<typeof getLifeBetById>
): Promise<LifeBetRow | null> {
  return getLifeBetById(...args);
}

export async function loadActiveYearBetCount(
  ...args: Parameters<typeof countActiveYearBetsLocal>
): Promise<number> {
  return countActiveYearBetsLocal(...args);
}

export async function writeLifeBetCreate(
  ...args: Parameters<typeof createLifeBet>
): Promise<LifeBetRow> {
  return createLifeBet(...args);
}

export async function writeLifeBetUpdate(
  ...args: Parameters<typeof updateLifeBet>
): Promise<LifeBetRow> {
  return updateLifeBet(...args);
}

export async function loadLifeBetLinkedProjects(
  ...args: Parameters<typeof listActiveProjectsForLifeBet>
): Promise<{ projects: LifeBetActiveProjectRef[]; total: number } | null> {
  return listActiveProjectsForLifeBet(...args);
}

export async function loadLifeBetDerivedStats(
  ...args: Parameters<typeof getLifeBetDerivedStats>
): Promise<Awaited<ReturnType<typeof getLifeBetDerivedStats>>> {
  return getLifeBetDerivedStats(...args);
}

export async function loadLifeBetProgressRatio(
  ...args: Parameters<typeof getLifeBetProgressRatio>
): Promise<Awaited<ReturnType<typeof getLifeBetProgressRatio>>> {
  return getLifeBetProgressRatio(...args);
}

export function resolveLifeBetProgressPct(
  ...args: Parameters<typeof resolveLifeBetProgressRatio>
): number {
  return resolveLifeBetProgressRatio(...args);
}
