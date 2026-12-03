import { ensureLocalRowPresent, readLocalRowForWrite } from '@/lib/api-local-row';
import { formatWallClockDatetimeLocal } from '@/lib/api-mysql-datetime';
import { invalidateInflightApiTableFetch } from '@/lib/api-read';
import type { PageApiReadOpts } from '@/lib/page-api-session';
import { getDatabase } from '../../database.native';
import { getSavingsPlanById, SAVINGS_PLAN_MAX_TARGET_AMOUNT } from './savings-plan';
import type {
  CreateSavingsPlanDepositInput,
  SavingsPlanDepositRow,
} from './savings-plan-deposit.types';

function sqlLocalNow(): string {
  return formatWallClockDatetimeLocal();
}

export async function getDepositSumForPlanId(planId: string) {
  const map = await getDepositSumsByActivePlanId();
  return map[planId] ?? 0;
}

export async function createSavingsPlanDeposit(input: CreateSavingsPlanDepositInput) {
  const plan = await getSavingsPlanById(input.savings_plan_id);
  if (!plan) {
    throw new Error('savings plan not found');
  }
  if (input.amount === 0) {
    throw new Error('amount cannot be zero');
  }
  const absAmount = Math.abs(input.amount);
  if (absAmount > SAVINGS_PLAN_MAX_TARGET_AMOUNT) {
    throw new Error('deposit amount must not exceed 8 digits');
  }
  const current = await getDepositSumForPlanId(input.savings_plan_id);

  if (input.amount < 0) {
    if (current + input.amount < 0) {
      throw new Error('withdrawal exceeds saved balance');
    }
  } else if (plan.target_amount > 0 && current + input.amount > plan.target_amount) {
    throw new Error('deposit exceeds plan target');
  }

  const existing = await readLocalRowForWrite<SavingsPlanDepositRow>(
    'savings_plan_deposits',
    input.id,
  );
  if (existing) return;

  const planReady = await ensureLocalRowPresent('savings_plans', input.savings_plan_id);
  if (!planReady) {
    throw new Error('savings plan not found');
  }

  const nowLocal = sqlLocalNow();
  const {
    ensureApiLoggedIn,
    apiCreateRecord,
    apiUpdateRecord,
    isDuplicateRecordApiError,
  } = await import('@/lib/api-client');
  const { attachPushOccFields } = await import('@/lib/sync-write-meta');
  const {
    assertCrudRowPersisted,
    hydrateLocalFromServerRow,
    formatServerFirstWriteError,
  } = await import('@/lib/api/server-first-write');

  const payload = attachPushOccFields({
    id: input.id,
    savings_plan_id: input.savings_plan_id,
    amount: input.amount,
    note: input.note ?? null,
    extra_data: input.extra_data ?? null,
    created_at: nowLocal,
    updated_at: nowLocal,
  });
  delete payload.sync_status;

  try {
    await ensureApiLoggedIn();
    let serverRow: Record<string, unknown>;
    try {
      serverRow = await apiCreateRecord<Record<string, unknown>>('savings_plan_deposits', payload);
    } catch (createErr) {
      if (!isDuplicateRecordApiError(createErr)) throw createErr;
      serverRow = await apiUpdateRecord<Record<string, unknown>>(
        'savings_plan_deposits',
        input.id,
        payload,
      );
    }
    assertCrudRowPersisted(serverRow, '储蓄存入');
    await hydrateLocalFromServerRow('savings_plan_deposits', serverRow);
  } catch (e) {
    throw formatServerFirstWriteError('储蓄存入', e);
  }
  invalidateInflightApiTableFetch('savings_plan_deposits');
}

/** 未删除计划下的存入总额（用于顶部「已存款」） */
export async function getTotalDepositsForActivePlans() {
  const db = await getDatabase();
  if (!db) return 0;
  const [plans, deposits] = await Promise.all([
    db.getAllAsync<{ id: string }>(
      `SELECT id FROM savings_plans WHERE sync_status != 'pending_delete'`,
    ),
    db.getAllAsync<{ savings_plan_id: string; amount: number }>(
      `SELECT savings_plan_id, amount FROM savings_plan_deposits WHERE sync_status != 'pending_delete'`,
    ),
  ]);
  const planIds = new Set((plans ?? []).map((p) => p.id));
  return (deposits ?? [])
    .filter((d) => planIds.has(d.savings_plan_id))
    .reduce((sum, d) => sum + Number(d.amount ?? 0), 0);
}

/** 各未删除计划的存入合计（计划无记录时为 0，由调用方补全） */
export async function getDepositSumsByActivePlanId(opts?: PageApiReadOpts) {
  void opts;
  const db = await getDatabase();
  if (!db) return {} as Record<string, number>;
  const [plans, deposits] = await Promise.all([
    db.getAllAsync<{ id: string }>(
      `SELECT id FROM savings_plans WHERE sync_status != 'pending_delete'`,
    ),
    db.getAllAsync<{ savings_plan_id: string; amount: number }>(
      `SELECT savings_plan_id, amount FROM savings_plan_deposits WHERE sync_status != 'pending_delete'`,
    ),
  ]);
  const planIds = new Set((plans ?? []).map((p) => p.id));
  const map: Record<string, number> = {};
  for (const d of deposits ?? []) {
    if (!planIds.has(d.savings_plan_id)) continue;
    map[d.savings_plan_id] = (map[d.savings_plan_id] ?? 0) + Number(d.amount ?? 0);
  }
  return map;
}
