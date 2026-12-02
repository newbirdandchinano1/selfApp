/**
 * 我的页聚合加载（2.E.1）：user / points / hub / life-road 经 profile-page-aggregation；
 * focus / pull / local 刷新与积分余额订阅。主 Hook 只接线。
 */
import {
  fetchProfileLifeRoadPage,
  loadDefaultUser,
  loadPointsBalance,
  loadProfileHub,
} from '@/hooks/profile/profile-page-aggregation';
import { useLocalQuery } from '@/hooks/use-local-query';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { usePageFocusReload } from '@/hooks/use-page-focus-reload';
import { listUiRefreshTables } from '@/lib/page-api-scope';
import { markTabHomeUiLoadEnd, markTabHomeUiLoadStart } from '@/lib/page-api-ui-load-timing';
import { subscribePointsBalanceChanged } from '@/lib/points-balance-events';
import type { ProfileHubStats } from '@/lib/profile/profile-hub-stats';
import type { UserRow } from '@/lib/repositories/users/user.types';
import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';

export const PROFILE_PAGE_API_KEY = 'tabs/profile';
const LOCAL_TABLES = listUiRefreshTables(PROFILE_PAGE_API_KEY);

function formatSyncClock(d = new Date()): string {
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export function useProfileScreenLoad() {
  const { wrapLoad } = usePageApiSync(PROFILE_PAGE_API_KEY);
  const reloadPageRef = useRef<((forceRefresh?: boolean) => Promise<void>) | null>(null);

  const [user, setUser] = useState<UserRow | null>(null);
  const [pointsBalance, setPointsBalance] = useState(0);
  const [hub, setHub] = useState<ProfileHubStats | null>(null);
  const [syncClock, setSyncClock] = useState(formatSyncClock);
  const [externalRefreshToken, setExternalRefreshToken] = useState(0);
  const userRef = useRef(user);
  userRef.current = user;
  const pointsBalanceRef = useRef(pointsBalance);
  pointsBalanceRef.current = pointsBalance;

  const loadHub = useCallback(async (nextUser: UserRow | null, balance: number) => {
    const nextHub = await loadProfileHub(nextUser, balance);
    setHub(nextHub);
    setSyncClock(formatSyncClock());
  }, []);

  const reloadPage = useCallback(
    async (forceRefresh = false) => {
      markTabHomeUiLoadStart(PROFILE_PAGE_API_KEY, { forceRefresh });
      try {
        await wrapLoad(async () => {
          await Promise.all([
            loadDefaultUser().then((row) => {
              if (row) setUser(row);
            }),
            loadPointsBalance().then((balance) => {
              setPointsBalance(balance);
            }),
            fetchProfileLifeRoadPage(),
          ]);
        }, forceRefresh);
        const [currentUser, balance] = await Promise.all([
          loadDefaultUser(),
          loadPointsBalance(pointsBalanceRef.current),
        ]);
        if (currentUser) setUser(currentUser);
        setPointsBalance(balance);
        await loadHub(currentUser, balance);
        if (forceRefresh) setExternalRefreshToken((n) => n + 1);
      } catch {
        // ignore
      } finally {
        markTabHomeUiLoadEnd(PROFILE_PAGE_API_KEY);
      }
    },
    [wrapLoad, loadHub],
  );
  reloadPageRef.current = reloadPage;

  const { refreshControl } = usePagePullRefresh(PROFILE_PAGE_API_KEY, reloadPage);

  usePageFocusReload(
    PROFILE_PAGE_API_KEY,
    () => {
      void reloadPageRef.current?.(false).catch((e) => {
        if (__DEV__) console.warn('[profile] reload failed', e);
      });
    },
    { observeLocal: false },
  );
  useLocalQuery(LOCAL_TABLES, () => {
    void reloadPageRef.current?.(false).catch((e) => {
      if (__DEV__) console.warn('[profile] reload failed', e);
    });
  });

  useFocusEffect(
    useCallback(() => {
      let cancelled = false;
      const unsubscribePoints = subscribePointsBalanceChanged((balance) => {
        if (cancelled) return;
        setPointsBalance(balance);
        void loadHub(userRef.current, balance);
      });
      return () => {
        cancelled = true;
        unsubscribePoints();
      };
    }, [loadHub]),
  );

  return {
    user,
    pointsBalance,
    hub,
    syncClock,
    externalRefreshToken,
    reloadPage,
    refreshControl,
  };
}

export type ProfileScreenLoadModel = ReturnType<typeof useProfileScreenLoad>;
