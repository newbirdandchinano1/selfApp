/**
 * 我的页数据聚合门面（1.E.2 / 2.E.2）：把「用户 / 积分 / hub / 生命道路 / 完善度 nudge」的
 * repository / page-api / AI 直连收敛到这一层，业务 Hook 不再引用底层。
 */
import { fetchProfileLifeRoad } from '@/lib/profile-page-api';
import { loadProfileHubStats, type ProfileHubStats } from '@/lib/profile/profile-hub-stats';
import { getPointsBalance } from '@/lib/repositories/points/points';
import { getDefaultUser } from '@/lib/repositories/users/user';
import type { UserRow } from '@/lib/repositories/users/user.types';
import {
  nudgeProfileCompleteness,
  type NudgeProfileCompletenessOptions,
  type NudgeProfileCompletenessResult,
} from '@/lib/zhipu-image-parse';

/** 拉取生命道路（服务端优先），失败静默，交由本地缓存组装 */
export async function fetchProfileLifeRoadPage(): Promise<void> {
  try {
    await fetchProfileLifeRoad({ serverFallback: true });
  } catch (e) {
    if (__DEV__) console.warn('[profile] life-road fetch failed', e);
  }
}

/** 读取默认用户（本机优先） */
export async function loadDefaultUser(): Promise<UserRow | null> {
  try {
    return await getDefaultUser();
  } catch {
    return null;
  }
}

/** 读取积分余额 */
export async function loadPointsBalance(fallback = 0): Promise<number> {
  try {
    return await getPointsBalance();
  } catch {
    return fallback;
  }
}

/** 组装 hub 统计（本周节奏 / 体重 / 道路 / 档案 / 心愿） */
export async function loadProfileHub(
  user: UserRow | null,
  balance: number,
): Promise<ProfileHubStats | null> {
  try {
    return await loadProfileHubStats(user, balance);
  } catch (e) {
    if (__DEV__) console.warn('[profile] hub stats failed', e);
    return null;
  }
}

/** 资料完善度 AI 引导（经门面，业务 Hook 不直连 zhipu） */
export async function fetchProfileCompletenessNudge(
  options: NudgeProfileCompletenessOptions,
): Promise<NudgeProfileCompletenessResult> {
  return nudgeProfileCompleteness(options);
}
