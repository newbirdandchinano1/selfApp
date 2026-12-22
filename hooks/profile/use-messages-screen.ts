/**
 * useMessagesScreen（7.C.3）：无 JSX。
 * 「我的 · 消息」壳页状态：分段 Tab、未读汇总、通知一键清除 / 资讯全部已读、切换动效。
 */
import type { FoldPalette } from '@/constants/review-fold-theme';
import { FOLD_MOTION_EASE, useFoldMotionGate } from '@/hooks/fold-motion';
import { useFoldTheme } from '@/hooks/use-fold-theme';
import type { MessagesFeedPanelHandle } from '@/screens/profile/messages/MessagesFeedPanel';
import type { MessagesInboxPanelHandle } from '@/screens/profile/messages/MessagesInboxPanel';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type MessagesTabId = 'inbox' | 'feed' | 'settings';

export type MessagesTab = { key: MessagesTabId; label: string };

export const MESSAGES_TABS: MessagesTab[] = [
  { key: 'inbox', label: '通知' },
  { key: 'feed', label: '资讯' },
  { key: 'settings', label: '提醒设置' },
];

type HeaderMeta = {
  title: string;
  sub: string;
  action: 'readall' | 'clear' | 'status';
  actionDisabled: boolean;
};

type PanelStats = { total: number; unread: number };

export type MessagesScreenModel = {
  fold: FoldPalette;
  insets: ReturnType<typeof useSafeAreaInsets>;
  router: ReturnType<typeof useRouter>;
  motionOn: boolean;
  tab: MessagesTabId;
  tabs: MessagesTab[];
  headerMeta: HeaderMeta;
  onMarkAllRead: () => void;
  onClearAll: () => void;
  setTab: (next: MessagesTabId) => void;
  segWidth: number;
  setSegWidth: (width: number) => void;
  contentOpacity: Animated.Value;
  contentY: Animated.Value;
  indW: number;
  indX: ReturnType<Animated.Value['interpolate']>;
  unreadFor: (key: MessagesTabId) => number;
  inboxRef: React.RefObject<MessagesInboxPanelHandle | null>;
  feedRef: React.RefObject<MessagesFeedPanelHandle | null>;
  focusDedupeKey: string | undefined;
  focusAfter: 'dispose' | 'navigate' | undefined;
  focusNonce: string | undefined;
  masterEnabled: boolean;
  setMasterEnabled: (enabled: boolean) => void;
  onInboxStats: (stats: PanelStats) => void;
  onFeedStats: (stats: PanelStats) => void;
};

function firstParam(raw: string | string[] | undefined): string | undefined {
  if (Array.isArray(raw)) return raw[0];
  return raw;
}

function parseTab(raw: string | string[] | undefined): MessagesTabId {
  const value = firstParam(raw);
  if (value === 'feed' || value === 'settings' || value === 'inbox') return value;
  return 'inbox';
}

function tabIndex(tab: MessagesTabId): number {
  return MESSAGES_TABS.findIndex((t) => t.key === tab);
}

export function useMessagesScreen(): MessagesScreenModel {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { fold } = useFoldTheme();
  const { animate: motionOn } = useFoldMotionGate();
  const params = useLocalSearchParams<{
    tab?: string | string[];
    focus?: string | string[];
    after?: string | string[];
    focusNonce?: string | string[];
  }>();
  const tab = parseTab(params.tab);
  const focusDedupeKey = firstParam(params.focus);
  const focusNonce = firstParam(params.focusNonce);
  const focusAfterRaw = firstParam(params.after);
  const focusAfter =
    focusAfterRaw === 'dispose' || focusAfterRaw === 'navigate' ? focusAfterRaw : undefined;

  const inboxRef = useRef<MessagesInboxPanelHandle>(null);
  const feedRef = useRef<MessagesFeedPanelHandle>(null);
  const [inboxUnread, setInboxUnread] = useState(0);
  const [feedUnread, setFeedUnread] = useState(0);
  const [inboxTotal, setInboxTotal] = useState(0);
  const [masterEnabled, setMasterEnabled] = useState(true);

  const [segWidth, setSegWidth] = useState(0);
  const segAnim = useRef(new Animated.Value(tabIndex(tab))).current;
  const contentOpacity = useRef(new Animated.Value(1)).current;
  const contentY = useRef(new Animated.Value(0)).current;
  const prevTabRef = useRef(tab);

  useEffect(() => {
    const next = tabIndex(tab);
    Animated.timing(segAnim, {
      toValue: next,
      duration: motionOn ? 300 : 1,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: true,
    }).start();

    if (prevTabRef.current !== tab) {
      prevTabRef.current = tab;
      if (!motionOn) {
        contentOpacity.setValue(1);
        contentY.setValue(0);
        return;
      }
      contentOpacity.setValue(0);
      contentY.setValue(18);
      Animated.parallel([
        Animated.timing(contentOpacity, {
          toValue: 1,
          duration: 300,
          easing: FOLD_MOTION_EASE,
          useNativeDriver: true,
        }),
        Animated.timing(contentY, {
          toValue: 0,
          duration: 300,
          easing: FOLD_MOTION_EASE,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [contentOpacity, contentY, motionOn, segAnim, tab]);

  const setTab = useCallback(
    (next: MessagesTabId) => {
      if (next === tab) return;
      router.setParams({ tab: next });
    },
    [router, tab],
  );

  const onMarkAllRead = useCallback(() => {
    if (tab === 'feed') feedRef.current?.markAllRead();
  }, [tab]);

  const onClearAll = useCallback(() => {
    if (tab === 'inbox') inboxRef.current?.clearAll();
  }, [tab]);

  const headerMeta = useMemo<HeaderMeta>(() => {
    if (tab === 'feed') {
      return {
        title: '消息',
        sub: '资讯 · 热点热榜',
        action: 'readall' as const,
        actionDisabled: feedUnread === 0,
      };
    }
    if (tab === 'settings') {
      return {
        title: '提醒设置',
        sub: '本地调度 · 不上传服务器',
        action: 'status' as const,
        actionDisabled: false,
      };
    }
    return {
      title: '消息',
      sub: inboxTotal > 0 ? `收件箱 · 本机通知 ${inboxTotal} 条` : '收件箱 · 本机通知',
      action: 'clear' as const,
      actionDisabled: inboxTotal === 0,
    };
  }, [feedUnread, inboxTotal, tab]);

  const indW = segWidth > 0 ? (segWidth - 6) / 3 : 0;
  const indX = segAnim.interpolate({
    inputRange: [0, 1, 2],
    outputRange: [0, indW, indW * 2],
  });

  const unreadFor = (key: MessagesTabId) => {
    if (key === 'inbox') return inboxUnread;
    if (key === 'feed') return feedUnread;
    return 0;
  };

  const onInboxStats = useCallback((stats: PanelStats) => {
    setInboxTotal(stats.total);
    setInboxUnread(stats.unread);
  }, []);

  const onFeedStats = useCallback((stats: PanelStats) => {
    setFeedUnread(stats.unread);
  }, []);

  return {
    fold,
    insets,
    router,
    motionOn,
    tab,
    tabs: MESSAGES_TABS,
    headerMeta,
    onMarkAllRead,
    onClearAll,
    setTab,
    segWidth,
    setSegWidth,
    contentOpacity,
    contentY,
    indW,
    indX,
    unreadFor,
    inboxRef,
    feedRef,
    focusDedupeKey,
    focusAfter,
    focusNonce,
    masterEnabled,
    setMasterEnabled,
    onInboxStats,
    onFeedStats,
  };
}
