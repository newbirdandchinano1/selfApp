/**
 * 我的页业务 Hook（2.E.2）：只组装 load + actions + chrome/派生。
 * 聚合加载 → use-profile-screen-load；交互 → use-profile-screen-actions；
 * 展示文案 → profile-screen-derived。无 JSX / 无 repository / zhipu 直连。
 */
import type { ProfileMoreMenuItem } from '@/components/profile/ProfileMoreSheet';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { Layout, Spacing } from '@/constants/design-tokens';
import { useWeatherAwareFoldTheme as useFoldTheme } from '@/hooks/use-weather-aware-fold-theme';
import { useProfileScreenActions } from '@/hooks/profile/use-profile-screen-actions';
import { useProfileScreenLoad } from '@/hooks/profile/use-profile-screen-load';
import {
  buildProfileBodyDisplay,
  buildProfileWeekRange,
  buildProfileWeightDeltaLabel,
  buildProfileWishLine,
} from '@/hooks/profile/profile-screen-derived';
import {
  formatInboxBadgeCount,
  useNotificationInboxBadges,
} from '@/hooks/use-notification-inbox-badges';
import type {
  ProfileCompletenessNudgeJson,
  ProfileWeekRhythmOpenHint,
} from '@/lib/ai-api-client';
import { formatYmd } from '@/lib/date';
import type { ProfileHubStats } from '@/lib/profile/profile-hub-stats';
import type { UserRow } from '@/lib/repositories/users/user.types';
import { useEffect, useMemo, useRef, type ReactElement } from 'react';
import {
  Animated,
  Easing,
  type RefreshControlProps,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type ProfileScreenModel = {
  fold: ReturnType<typeof useFoldTheme>['fold'];
  pageBackground: string;
  motionOn: boolean;
  toolBtnBg: string;
  insetsTop: number;
  insetsBottom: number;
  contentMaxWidth: number | undefined;
  scrollBottomPad: number;
  refreshControl: ReactElement<RefreshControlProps>;
  reloadPage: (forceRefresh?: boolean) => Promise<void>;
  user: UserRow | null;
  hub: ProfileHubStats | null;
  syncClock: string;
  pointsBalance: number;
  bellBadgeLabel: string | undefined;
  bellRotate: Animated.AnimatedInterpolation<string | number>;
  displayName: string;
  hasRealName: boolean;
  heightText: string;
  weightText: string;
  ageText: string;
  bmiText: string;
  wishLine: string;
  fillChips: ProfileHubStats['fillChips'];
  completenessPercent: number;
  filledCount: number;
  totalCount: number;
  unfilledChips: ProfileHubStats['fillChips'];
  primaryNudgeChip: string | null;
  completenessNudge: ProfileCompletenessNudgeJson | null;
  moreItems: ProfileMoreMenuItem[];
  quickTools: ProfileMoreMenuItem[];
  weekRange: string;
  weightDeltaLabel: string;
  archive: ProfileHubStats['archive'] | null;
  externalRefreshToken: number;
  moreOpen: boolean;
  weekInsightsOpen: boolean;
  weightCommentOpen: boolean;
  setMoreOpen: (open: boolean) => void;
  setWeekInsightsOpen: (open: boolean) => void;
  setWeightCommentOpen: (open: boolean) => void;
  openEdit: (tab?: string) => void;
  openWishBoard: () => void;
  openLifeRoad: () => void;
  openLifeRoadPanorama: () => void;
  openEditDirection: () => void;
  retryHub: () => void;
  onOpenMessages: () => void;
  onOpenInsights: () => void;
  onPressHabit: () => void;
  onPressTasks: () => void;
  onPressReview: () => void;
  onOpenHint: (hint: ProfileWeekRhythmOpenHint) => void;
  todayYmd: string;
};

export function useProfileScreen(): ProfileScreenModel {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { fold, pageBackground, atmosphereActive, isDark } = useFoldTheme();
  const { animate: motionOn } = useFoldMotionGate();
  const toolBtnBg = atmosphereActive
    ? isDark
      ? fold.cardSoft
      : fold.card
    : 'rgba(255,252,245,0.62)';

  const load = useProfileScreenLoad();
  const actions = useProfileScreenActions({
    user: load.user,
    hub: load.hub,
    reloadPage: load.reloadPage,
  });

  const inboxBadges = useNotificationInboxBadges();
  const bellBadgeLabel = formatInboxBadgeCount(inboxBadges.total);
  const bellShake = useRef(new Animated.Value(0)).current;
  const prevBadgeRef = useRef(0);

  useEffect(() => {
    const total = inboxBadges.total;
    if (total > prevBadgeRef.current && motionOn) {
      bellShake.setValue(0);
      Animated.sequence([
        Animated.timing(bellShake, {
          toValue: 1,
          duration: 120,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(bellShake, {
          toValue: -1,
          duration: 140,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(bellShake, {
          toValue: 0,
          duration: 160,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]).start();
    }
    prevBadgeRef.current = total;
  }, [bellShake, inboxBadges.total, motionOn]);

  const bellRotate = bellShake.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-8deg', '0deg', '8deg'],
  });

  const contentMaxWidth = windowWidth >= 768 ? Layout.contentMaxWidthWide : undefined;
  const scrollBottomPad = Spacing['6xl'];

  const body = useMemo(
    () => buildProfileBodyDisplay(load.user, load.hub),
    [load.user, load.hub],
  );
  const wishLine = useMemo(() => buildProfileWishLine(load.hub), [load.hub]);
  const weekRange = useMemo(() => buildProfileWeekRange(load.hub), [load.hub]);
  const weightDeltaLabel = useMemo(
    () => buildProfileWeightDeltaLabel(load.hub),
    [load.hub],
  );
  const archive = load.hub?.archive ?? null;
  const todayYmd = formatYmd(new Date());

  return {
    fold,
    pageBackground,
    motionOn,
    toolBtnBg,
    insetsTop: insets.top,
    insetsBottom: insets.bottom,
    contentMaxWidth,
    scrollBottomPad,
    refreshControl: load.refreshControl,
    reloadPage: load.reloadPage,
    user: load.user,
    hub: load.hub,
    syncClock: load.syncClock,
    pointsBalance: load.pointsBalance,
    bellBadgeLabel,
    bellRotate,
    displayName: body.displayName,
    hasRealName: body.hasRealName,
    heightText: body.heightText,
    weightText: body.weightText,
    ageText: body.ageText,
    bmiText: body.bmiText,
    wishLine,
    fillChips: actions.fillChips,
    completenessPercent: actions.completenessPercent,
    filledCount: actions.filledCount,
    totalCount: actions.totalCount,
    unfilledChips: actions.unfilledChips,
    primaryNudgeChip: actions.primaryNudgeChip,
    completenessNudge: actions.completenessNudge,
    moreItems: actions.moreItems,
    quickTools: actions.quickTools,
    weekRange,
    weightDeltaLabel,
    archive,
    externalRefreshToken: load.externalRefreshToken,
    moreOpen: actions.moreOpen,
    weekInsightsOpen: actions.weekInsightsOpen,
    weightCommentOpen: actions.weightCommentOpen,
    setMoreOpen: actions.setMoreOpen,
    setWeekInsightsOpen: actions.setWeekInsightsOpen,
    setWeightCommentOpen: actions.setWeightCommentOpen,
    openEdit: actions.openEdit,
    openWishBoard: actions.openWishBoard,
    openLifeRoad: actions.openLifeRoad,
    openLifeRoadPanorama: actions.openLifeRoadPanorama,
    openEditDirection: actions.openEditDirection,
    retryHub: actions.retryHub,
    onOpenMessages: actions.onOpenMessages,
    onOpenInsights: actions.onOpenInsights,
    onPressHabit: actions.onPressHabit,
    onPressTasks: actions.onPressTasks,
    onPressReview: actions.onPressReview,
    onOpenHint: actions.onOpenHint,
    todayYmd,
  };
}
