/**
 * useGlobalSettingsPanel（2.I.7）：无 JSX。
 * 日界重置、主题与天气背景编排。
 */
import { useDayBoundary } from '@/contexts/day-boundary-context';
import { useThemePreference } from '@/contexts/theme-preference-context';
import { useAgentPetEnabledSetting } from '@/hooks/assistant/use-agent-pet-enabled';
import { useWeatherAtmosphereWebpBgSetting } from '@/hooks/use-weather-atmosphere-webp';
import { toast, toUserMessage } from '@/lib/app-feedback';
import type { WeatherAtmosphereWebpPick } from '@/lib/weather-atmosphere-webp-assets';
import {
  DEFAULT_TASKS_DAY_BOUNDARY,
  type DayBoundaryPageId,
  type TasksDayBoundary,
} from '@/hooks/bridges/tasks-logical-day';
import type { ThemePreference } from '@/lib/theme-preference';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Gesture } from 'react-native-gesture-handler';
import type { SettingsSection } from '@/contexts/settings-drawer-context';
import { useSettingsDrawer } from '@/contexts/settings-drawer-context';
import { useProfileIncentiveCard } from '@/hooks/profile/use-profile-incentive-card';
import { useFoldTheme } from '@/hooks/use-fold-theme';
import type {
  GlobalSettingsPanelProps,
  ScrollHandle,
} from '@/components/settings-drawer/global-settings-panel/types';

export type GlobalSettingsPanelModel = ReturnType<typeof useGlobalSettingsPanel>;

export function useGlobalSettingsPanel({
  initialSection,
  onSectionScrolled,
  panCloseGesture,
}: GlobalSettingsPanelProps) {
  const router = useRouter();
  const { close: closeSettingsDrawer } = useSettingsDrawer();
  const incentive = useProfileIncentiveCard();
  const { preference, colorScheme, setPreference } = useThemePreference();
  const { palette, fold, isDark } = useFoldTheme();
  const isNight = colorScheme === 'dark';
  const {
    enabled: weatherWebpBgEnabled,
    pick: weatherWebpPick,
    setEnabled: setWeatherWebpBgEnabled,
    setPick: setWeatherWebpPick,
  } = useWeatherAtmosphereWebpBgSetting();
  const { enabled: agentPetEnabled, setEnabled: setAgentPetEnabled } = useAgentPetEnabledSetting();

  const scrollRef = useRef<ScrollHandle | null>(null);
  const sectionOffsets = useRef<Partial<Record<SettingsSection, number>>>({});
  const pendingScroll = useRef(initialSection);

  const {
    boundary: dayBoundary,
    pages: dayBoundaryPages,
    setBoundary: persistDayBoundary,
    setPages: persistDayBoundaryPages,
  } = useDayBoundary();
  const [draftBoundary, setDraftBoundary] = useState<TasksDayBoundary>(() => ({
    ...DEFAULT_TASKS_DAY_BOUNDARY,
  }));
  const [dayBoundaryPickerVisible, setDayBoundaryPickerVisible] = useState(false);

  useEffect(() => {
    setDraftBoundary(dayBoundary);
  }, [dayBoundary]);

  useEffect(() => {
    pendingScroll.current = initialSection;
    if (initialSection && sectionOffsets.current[initialSection] != null) {
      scrollRef.current?.scrollTo({ y: sectionOffsets.current[initialSection]!, animated: true });
      onSectionScrolled?.();
      pendingScroll.current = null;
    }
  }, [initialSection, onSectionScrolled]);

  const scrollToPendingSection = useCallback(() => {
    const target = pendingScroll.current;
    if (!target) return;
    const y = sectionOffsets.current[target];
    if (y == null) return;
    scrollRef.current?.scrollTo({ y, animated: true });
    pendingScroll.current = null;
    onSectionScrolled?.();
  }, [onSectionScrolled]);

  const onSectionLayout = useCallback(
    (section: SettingsSection, y: number) => {
      sectionOffsets.current[section] = y;
      if (pendingScroll.current === section) scrollToPendingSection();
    },
    [scrollToPendingSection],
  );

  const saveDayBoundary = useCallback(async () => {
    try {
      await persistDayBoundary(draftBoundary);
      setDayBoundaryPickerVisible(false);
      toast.success('已保存');
    } catch (e) {
      toast.error(toUserMessage(e, '未能保存日界设置，请稍后重试。'));
    }
  }, [draftBoundary, persistDayBoundary]);

  const toggleDayBoundaryPage = useCallback(
    (page: DayBoundaryPageId, enabled: boolean) => {
      const next = enabled
        ? [...new Set([...dayBoundaryPages, page])]
        : dayBoundaryPages.filter(p => p !== page);
      void persistDayBoundaryPages(next).catch(e => {
        toast.error(toUserMessage(e, '未能更新日界作用页面，请稍后重试。'));
      });
    },
    [dayBoundaryPages, persistDayBoundaryPages],
  );

  const onNightModeSwitch = useCallback(
    (enabled: boolean) => {
      void setPreference(enabled ? 'dark' : 'light');
    },
    [setPreference],
  );

  const onWeatherWebpBgSwitch = useCallback(
    (enabled: boolean) => {
      void setWeatherWebpBgEnabled(enabled).catch(e => {
        toast.error(toUserMessage(e, '未能保存天气背景设置'));
      });
    },
    [setWeatherWebpBgEnabled],
  );

  const onWeatherWebpPick = useCallback(
    (pick: WeatherAtmosphereWebpPick) => {
      void setWeatherWebpPick(pick).catch(e => {
        toast.error(toUserMessage(e, '未能保存背景选图'));
      });
    },
    [setWeatherWebpPick],
  );

  const onAgentPetEnabledSwitch = useCallback(
    (enabled: boolean) => {
      void setAgentPetEnabled(enabled).catch(e => {
        toast.error(toUserMessage(e, '未能保存 Agent 宠物设置'));
      });
    },
    [setAgentPetEnabled],
  );

  const setThemeMode = useCallback(
    (pref: ThemePreference) => {
      void setPreference(pref);
    },
    [setPreference],
  );

  const go = useCallback(
    (href: string | { pathname: string; params?: Record<string, string> }) => {
      closeSettingsDrawer();
      router.push(href as never);
    },
    [closeSettingsDrawer, router],
  );

  const scrollGesture = panCloseGesture
    ? Gesture.Simultaneous(Gesture.Native(), panCloseGesture as never)
    : Gesture.Native();

  return {
    scrollGesture,
    scrollRef,
    palette,
    fold,
    isDark,
    go,
    incentive,
    onSectionLayout,
    isNight,
    onNightModeSwitch,
    preference,
    setThemeMode,
    weatherWebpBgEnabled,
    onWeatherWebpBgSwitch,
    weatherWebpPick,
    onWeatherWebpPick,
    agentPetEnabled,
    onAgentPetEnabledSwitch,
    dayBoundary,
    draftBoundary,
    setDraftBoundary,
    dayBoundaryPages,
    toggleDayBoundaryPage,
    dayBoundaryPickerVisible,
    setDayBoundaryPickerVisible,
    saveDayBoundary,
  };
}
