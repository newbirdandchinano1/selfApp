/**
 * 激励与心愿卡数据（侧边栏）：积分余额、最近心愿、本周收支。
 * 与我的页 hub.wish 共用 loadProfileWishProgress。
 */
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { loadPointsBalance } from '@/hooks/profile/profile-page-aggregation';
import { buildProfileWishLine } from '@/hooks/profile/profile-screen-derived';
import { useLocalQuery } from '@/hooks/use-local-query';
import { subscribePointsBalanceChanged } from '@/lib/points-balance-events';
import {
  loadProfileWishProgress,
  type ProfileWishProgress,
} from '@/lib/profile/profile-hub-stats';
import { useCallback, useEffect, useState } from 'react';

const TABLES = ['points_ledger', 'wish_board_items'] as const;

const EMPTY_WISH: ProfileWishProgress = {
  nearestWishTitle: null,
  nearestWishCost: 0,
  pointsBalance: 0,
  pointsNeeded: 0,
  canRedeemNearest: false,
  redeemableCount: 0,
  weekEarned: 0,
  weekSpent: 0,
};

export function useProfileIncentiveCard() {
  const { animate } = useFoldMotionGate();
  const [wish, setWish] = useState<ProfileWishProgress>(EMPTY_WISH);

  const reload = useCallback(async () => {
    try {
      const balance = await loadPointsBalance();
      setWish(await loadProfileWishProgress(balance));
    } catch {
      // 保留上次展示
    }
  }, []);

  useEffect(() => {
    void reload();
    return subscribePointsBalanceChanged((balance) => {
      void loadProfileWishProgress(balance)
        .then(setWish)
        .catch(() => {});
    });
  }, [reload]);

  useLocalQuery(TABLES, () => {
    void reload();
  });

  return {
    pointsBalance: wish.pointsBalance,
    redeemableCount: wish.redeemableCount,
    weekEarned: wish.weekEarned,
    weekSpent: wish.weekSpent,
    wishLine: buildProfileWishLine({ wish }),
    animate,
  };
}
