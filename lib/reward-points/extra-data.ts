/**
 * reward_points ↔ entities.extra_data 纯读写（4.B.2）。
 * 无授予 / 无钱包；授予留 repositories / hooks（第2/3步）。
 */

import { POINTS_ABS_MAX, normalizeRewardPoints, roundPoints } from './format';

/**
 * 奖励积分：可为负数（完成时扣除），支持小数；范围 [-99999, 99999]
 */
export function parseRewardPointsFromExtraData(extraData: string | null | undefined): number {
  if (!extraData) return 0;
  try {
    const parsed = JSON.parse(extraData) as { reward_points?: unknown };
    return normalizeRewardPoints(parsed?.reward_points);
  } catch {
    return 0;
  }
}

/**
 * 心愿所需积分：非负小数；非法时抛错（供表单/仓库校验）
 */
export function assertNonNegativeCostPoints(raw: unknown): number {
  const n = roundPoints(raw);
  if (!Number.isFinite(n) || n < 0) {
    throw new Error('所需积分须为非负数字（可含小数）');
  }
  return Math.min(POINTS_ABS_MAX, n);
}

/** 将 reward_points 合并进 extra_data JSON 字符串 */
export function mergeRewardPointsIntoExtraData(
  extraData: string | null | undefined,
  rewardPoints: number,
): string {
  let base: Record<string, unknown> = {};
  if (extraData) {
    try {
      const parsed = JSON.parse(extraData) as unknown;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        base = { ...(parsed as Record<string, unknown>) };
      }
    } catch {
      base = {};
    }
  }
  delete base.completion_reward;
  base.reward_points = normalizeRewardPoints(rewardPoints);
  return JSON.stringify(base);
}

export function mergeRewardPointsIntoExtraObject(
  extra: Record<string, unknown>,
  rewardPoints: number,
): Record<string, unknown> {
  const next = { ...extra };
  delete next.completion_reward;
  next.reward_points = normalizeRewardPoints(rewardPoints);
  return next;
}
