/**
 * 首页健康实体写操作门面（摄入记录 / 删除 / 日积分同步）。
 * Screen 经此调用，不再直连 health repository；第 2 步 Hook 可继续收口业务规则。
 */
import { makeTimestampEntityId } from '@/lib/entity-id';
import {
  createHealthRecord,
  deleteHealthRecord,
} from '@/lib/repositories/health/health';
import type { CreateHealthRecordInput } from '@/lib/repositories/health/health.types';
import { syncHealthMetricPointsForDay } from '@/lib/services/points-grant';

export async function writeHealthRecord(
  ...args: Parameters<typeof createHealthRecord>
): Promise<Awaited<ReturnType<typeof createHealthRecord>>> {
  return createHealthRecord(...args);
}

export async function writeHealthRecordDelete(
  id: string,
): Promise<Awaited<ReturnType<typeof deleteHealthRecord>>> {
  return deleteHealthRecord(id);
}

export async function syncHomeHealthMetricPointsForDay(
  ...args: Parameters<typeof syncHealthMetricPointsForDay>
): Promise<Awaited<ReturnType<typeof syncHealthMetricPointsForDay>>> {
  return syncHealthMetricPointsForDay(...args);
}

/** 插入一条「当日增量」记录；首页与汇总接口按 record_date 对同日多条 SUM。 */
export async function appendManualIntakeToDay(params: {
  userId: string;
  recordDateYmd: string;
  type: 'hydration' | 'protein' | 'carbohydrate' | 'calories';
  amount: number;
  quickAddKey?: string;
  targetHydrationMl: number;
  targetProteinG: number;
  targetCarbohydrateG: number;
  targetCaloriesKcal: number;
}): Promise<void> {
  const {
    userId,
    recordDateYmd,
    type,
    amount,
    quickAddKey,
    targetHydrationMl,
    targetProteinG,
    targetCarbohydrateG,
    targetCaloriesKcal,
  } = params;
  if (!Number.isFinite(amount) || amount <= 0) return;
  const id = makeTimestampEntityId('h_', 8);
  const input: CreateHealthRecordInput = {
    id,
    user_id: userId,
    record_date: recordDateYmd,
    quick_add_key: quickAddKey ?? null,
    hydration: type === 'hydration' ? amount : 0,
    protein: type === 'protein' ? amount : 0,
    carbohydrate: type === 'carbohydrate' ? amount : 0,
    calories: type === 'calories' ? amount : 0,
    target_hydration: targetHydrationMl,
    target_protein: targetProteinG,
    target_carbohydrate: targetCarbohydrateG,
    target_calories: targetCaloriesKcal,
  };
  await writeHealthRecord(input);
}
