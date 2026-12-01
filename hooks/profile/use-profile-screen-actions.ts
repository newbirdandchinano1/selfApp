/**
 * 我的页交互动作（2.E.1 / 2.E.2）：导航、Sheet 显隐、完善度 nudge、更多菜单/快捷工具。
 * 文案/菜单描述经 profile-screen-derived；nudge 经 profile-page-aggregation。
 * 无 repository / page-api / zhipu 直连；主 Hook 只接线。
 */
import type { ProfileMoreMenuItem } from '@/components/profile/ProfileMoreSheet';
import { fetchProfileCompletenessNudge } from '@/hooks/profile/profile-page-aggregation';
import {
  buildProfileMoreMenuDescriptors,
  filterProfileQuickTools,
} from '@/hooks/profile/profile-screen-derived';
import type {
  ProfileCompletenessNudgeJson,
  ProfileWeekRhythmOpenHint,
} from '@/lib/ai-api-client';
import type { ProfileHubStats } from '@/lib/profile/profile-hub-stats';
import type { UserRow } from '@/lib/repositories/users/user.types';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export type UseProfileScreenActionsParams = {
  user: UserRow | null;
  hub: ProfileHubStats | null;
  reloadPage: (forceRefresh?: boolean) => Promise<void>;
};

export function useProfileScreenActions(params: UseProfileScreenActionsParams) {
  const { user, hub, reloadPage } = params;
  const router = useRouter();

  const [moreOpen, setMoreOpen] = useState(false);
  const [weekInsightsOpen, setWeekInsightsOpen] = useState(false);
  const [weightCommentOpen, setWeightCommentOpen] = useState(false);
  const [completenessNudge, setCompletenessNudge] =
    useState<ProfileCompletenessNudgeJson | null>(null);
  const nudgeFetchedKey = useRef<string>('');

  const openEdit = useCallback(
    (tab?: string) => {
      router.push(tab ? `/edit-profile?tab=${tab}` : '/edit-profile');
    },
    [router],
  );
  const openWishBoard = useCallback(() => router.push('/wish-board'), [router]);
  const openLifeRoad = useCallback(() => router.push('/life-road'), [router]);
  const openLifeRoadPanorama = useCallback(
    () => router.push({ pathname: '/life-road', params: { mode: 'panorama' } }),
    [router],
  );
  const openEditDirection = useCallback(
    () => router.push('/edit-life-direction'),
    [router],
  );
  const retryHub = useCallback(() => {
    void reloadPage(true);
  }, [reloadPage]);

  const fillChips = hub?.fillChips ?? [];
  const completenessPercent = hub?.completenessPercent ?? 0;
  const filledCount = hub?.filledCount ?? 0;
  const totalCount = hub?.totalCount ?? 0;
  const unfilledChips = useMemo(() => fillChips.filter((c) => !c.filled), [fillChips]);

  useEffect(() => {
    if (!hub || unfilledChips.length === 0 || completenessPercent >= 100) {
      setCompletenessNudge(null);
      nudgeFetchedKey.current = '';
      return;
    }
    const key = `${completenessPercent}:${unfilledChips.map((c) => c.key).join(',')}`;
    if (nudgeFetchedKey.current === key) return;
    nudgeFetchedKey.current = key;
    let cancelled = false;
    void (async () => {
      try {
        const r = await fetchProfileCompletenessNudge({
          fillChips: unfilledChips.map((c) => ({
            key: c.key,
            label: c.label,
            filled: c.filled,
            tab: c.tab,
          })),
          filledSummary: {
            persona: Boolean(hub.archive.personaFilled),
            dietary: !hub.archive.dietaryEmpty,
            birthday: Boolean(user?.birthday?.trim()),
            body: Boolean(user && user.height > 0 && user.weight > 0),
            goal: hub.archive.goal,
            lifestyle: hub.archive.lifestyle,
          },
          completenessPercent,
        });
        if (cancelled) return;
        if (r.ok) setCompletenessNudge(r.data);
        else setCompletenessNudge(null);
      } catch {
        if (!cancelled) setCompletenessNudge(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [completenessPercent, hub, unfilledChips, user]);

  const primaryNudgeChip = completenessNudge?.primary_chip ?? null;

  const moreItems: ProfileMoreMenuItem[] = useMemo(() => {
    return buildProfileMoreMenuDescriptors(hub).map((row) => ({
      key: row.key,
      title: row.title,
      subtitle: row.subtitle,
      meta: row.meta,
      icon: row.icon,
      onPress: () => {
        if (typeof row.href === 'string') router.push(row.href as never);
        else router.push(row.href as never);
      },
    }));
  }, [hub, router]);

  const quickTools = useMemo(() => filterProfileQuickTools(moreItems), [moreItems]);

  const onOpenHint = useCallback(
    (hint: ProfileWeekRhythmOpenHint) => {
      if (hint === 'tasks') router.push('/(tabs)/tasks');
      else if (hint === 'review') router.push('/daily-review');
      else if (hint === 'life-road') router.push('/life-road');
      else if (hint === 'wish-board') router.push('/wish-board');
    },
    [router],
  );

  const onOpenMessages = useCallback(() => router.push('/messages'), [router]);
  const onOpenInsights = useCallback(() => setWeekInsightsOpen(true), []);
  const onPressHabit = useCallback(() => router.push('/(tabs)/tasks'), [router]);
  const onPressTasks = useCallback(() => router.push('/(tabs)/tasks'), [router]);
  const onPressReview = useCallback(() => router.push('/daily-review'), [router]);

  return {
    moreOpen,
    weekInsightsOpen,
    weightCommentOpen,
    setMoreOpen,
    setWeekInsightsOpen,
    setWeightCommentOpen,
    fillChips,
    completenessPercent,
    filledCount,
    totalCount,
    unfilledChips,
    primaryNudgeChip,
    completenessNudge,
    moreItems,
    quickTools,
    openEdit,
    openWishBoard,
    openLifeRoad,
    openLifeRoadPanorama,
    openEditDirection,
    retryHub,
    onOpenMessages,
    onOpenInsights,
    onPressHabit,
    onPressTasks,
    onPressReview,
    onOpenHint,
  };
}

export type ProfileScreenActionsModel = ReturnType<typeof useProfileScreenActions>;
