/**
 * useMessagesInboxPanel（7.C.3）：无 JSX。
 * 消息 · 通知列表：本地收件箱、筛选芯片、未读点、一键清除、深链聚焦。
 */
import type { FoldPalette } from '@/constants/review-fold-theme';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { useFoldTheme } from '@/hooks/use-fold-theme';
import { navigateByNotificationType } from '@/hooks/bridges/notification-navigate';
import {
  serializeStrongReminderPayload,
  stripReminderAccessorySuffix,
} from '@/hooks/bridges/notification-strong-reminder';
import {
  clearAllNotifications,
  deleteNotificationById,
  loadInboxByDedupeKey,
  loadNotificationInbox,
  markAllNotificationsRead,
  markNotificationReadByDedupeKey,
  markNotificationReadById,
  subscribeNotificationInboxChanged,
  type NotificationInboxRow,
} from '@/hooks/profile/messages-entity-writes';
import { useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Alert, type FlatList } from 'react-native';

export type MessagesInboxItem = {
  id: string;
  dedupeKey: string;
  category: string;
  title: string;
  body: string;
  createdAt: string;
  readAt: string | null;
  dataJson: string;
};

export type MessagesInboxPanelHandle = {
  markAllRead: () => void;
  clearAll: () => void;
};

export type MessagesInboxPanelProps = {
  focusDedupeKey?: string;
  focusAfter?: 'dispose' | 'navigate';
  focusNonce?: string;
  onStatsChange?: (stats: { total: number; unread: number }) => void;
};

export type MessagesInboxFilterId = 'all' | 'unread' | 'system' | 'social' | 'health';

export const MESSAGES_INBOX_FILTERS: { id: MessagesInboxFilterId; label: string }[] = [
  { id: 'all', label: '全部' },
  { id: 'unread', label: '未读' },
  { id: 'system', label: '系统' },
  { id: 'social', label: '互动' },
  { id: 'health', label: '健康' },
];

type FilterCounts = {
  all: number;
  unread: number;
  system: number;
  social: number;
  health: number;
};

type InboxViewToken = {
  item: MessagesInboxItem;
  key?: string;
  index: number | null;
  isViewable: boolean;
};

type ViewabilityInfo = {
  viewableItems: InboxViewToken[];
  changed: InboxViewToken[];
};

export type MessagesInboxPanelModel = {
  fold: FoldPalette;
  motionOn: boolean;
  filter: MessagesInboxFilterId;
  setFilter: (filter: MessagesInboxFilterId) => void;
  items: MessagesInboxItem[];
  filtered: MessagesInboxItem[];
  filterCounts: FilterCounts;
  focusedKey: string | null;
  markReadAnim: boolean;
  listRef: React.RefObject<FlatList<MessagesInboxItem> | null>;
  onPressItem: (item: MessagesInboxItem) => void;
  onDeleteItem: (item: MessagesInboxItem) => void;
  viewabilityConfig: { itemVisiblePercentThreshold: number };
  onViewableItemsChanged: (info: ViewabilityInfo) => void;
  chipLabel: (id: MessagesInboxFilterId) => string;
  markAllRead: () => void;
  clearAll: () => void;
};

function toListItem(row: NotificationInboxRow): MessagesInboxItem {
  return {
    id: row.id,
    dedupeKey: row.dedupeKey,
    category: row.category,
    title: row.title,
    body: row.body,
    createdAt: row.createdAt,
    readAt: row.readAt,
    dataJson: row.dataJson,
  };
}

function parseItemData(item: MessagesInboxItem): Record<string, unknown> | null {
  try {
    const raw = JSON.parse(item.dataJson || '{}');
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
    return raw as Record<string, unknown>;
  } catch {
    return null;
  }
}

function isStrongData(data: Record<string, unknown> | null): boolean {
  if (!data) return false;
  return data.strong === true || data.strong === 1 || data.strong === 'true';
}

function filterBucket(category: string): Exclude<MessagesInboxFilterId, 'all' | 'unread'> {
  const c = category.trim();
  if (c === 'health-intake-reminder') return 'health';
  if (
    c === 'habit-reminder' ||
    c === 'schedule-slot-reminder' ||
    c === 'task-deadline-reminder' ||
    c === 'project-progress-reminder' ||
    c === 'daily-review-reminder' ||
    c === 'weekly-review-reminder' ||
    c.includes('points') ||
    c.includes('wish')
  ) {
    return 'social';
  }
  return 'system';
}

function matchesFilter(item: MessagesInboxItem, filter: MessagesInboxFilterId): boolean {
  if (filter === 'all') return true;
  if (filter === 'unread') return !item.readAt;
  return filterBucket(item.category) === filter;
}

export function useMessagesInboxPanel({
  focusDedupeKey,
  focusAfter,
  focusNonce,
  onStatsChange,
}: MessagesInboxPanelProps): MessagesInboxPanelModel {
  const router = useRouter();
  const { fold } = useFoldTheme();
  const { animate: motionOn } = useFoldMotionGate();
  const [items, setItems] = useState<MessagesInboxItem[]>([]);
  const [filter, setFilter] = useState<MessagesInboxFilterId>('all');
  const [focusedKey, setFocusedKey] = useState<string | null>(null);
  const [markReadAnim, setMarkReadAnim] = useState(false);
  const listRef = useRef<FlatList<MessagesInboxItem>>(null);
  const consumedFocusTokenRef = useRef<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const rows = await loadNotificationInbox({ source: 'local' });
      setItems(rows.map(toListItem));
    } catch (e) {
      console.warn('[MessagesInboxPanel] listInbox failed', e);
    }
  }, []);

  useEffect(() => {
    void reload();
    return subscribeNotificationInboxChanged(() => {
      void reload();
    });
  }, [reload]);

  const unreadCount = useMemo(() => items.filter((i) => !i.readAt).length, [items]);

  useEffect(() => {
    onStatsChange?.({ total: items.length, unread: unreadCount });
  }, [items.length, onStatsChange, unreadCount]);

  const filtered = useMemo(() => items.filter((i) => matchesFilter(i, filter)), [filter, items]);

  const filterCounts = useMemo<FilterCounts>(() => {
    const unread = items.filter((i) => !i.readAt).length;
    return {
      all: items.length,
      unread,
      system: items.filter((i) => filterBucket(i.category) === 'system').length,
      social: items.filter((i) => filterBucket(i.category) === 'social').length,
      health: items.filter((i) => filterBucket(i.category) === 'health').length,
    };
  }, [items]);

  const openDisposeFromItem = useCallback(
    (item: MessagesInboxItem, data: Record<string, unknown>) => {
      const title =
        (typeof data.disposeTitle === 'string' && data.disposeTitle) || item.title || '提醒';
      const body =
        (typeof data.disposeBody === 'string' && data.disposeBody) || item.body || '';
      router.push({
        pathname: '/reminder-dispose',
        params: {
          payload: serializeStrongReminderPayload({
            baseIdentifier: item.dedupeKey,
            title,
            body,
            data,
          }),
        },
      });
    },
    [router],
  );

  const navigateFromItem = useCallback(
    (item: MessagesInboxItem) => {
      const data = parseItemData(item);
      navigateByNotificationType(router as never, data);
    },
    [router],
  );

  const onPressItem = useCallback(
    (item: MessagesInboxItem) => {
      void markNotificationReadById(item.id).then(() => {
        void reload();
        navigateFromItem(item);
      });
    },
    [navigateFromItem, reload],
  );

  const onDeleteItem = useCallback((item: MessagesInboxItem) => {
    setItems((prev) => prev.filter((row) => row.id !== item.id));
    void deleteNotificationById(item.id).then((ok) => {
      if (!ok) void reload();
    });
  }, [reload]);

  useEffect(() => {
    const rawFocus = focusDedupeKey?.trim();
    if (!rawFocus) return;
    const key = stripReminderAccessorySuffix(rawFocus);
    if (!key) return;
    const token = `${key}::${focusNonce ?? ''}`;
    if (consumedFocusTokenRef.current === token) return;
    consumedFocusTokenRef.current = token;

    let highlightTimer: ReturnType<typeof setTimeout> | undefined;

    const run = async () => {
      await markNotificationReadByDedupeKey(key);
      await reload();
      setFocusedKey(key);
      highlightTimer = setTimeout(() => setFocusedKey(null), 2400);

      const row = await loadInboxByDedupeKey(key);
      if (!row) return;
      const item = toListItem(row);

      setTimeout(() => {
        const data = parseItemData(item);
        if (focusAfter === 'dispose' || (focusAfter !== 'navigate' && isStrongData(data))) {
          openDisposeFromItem(item, data ?? {});
        } else {
          navigateByNotificationType(router as never, data);
        }
      }, 320);
    };

    void run();
    return () => {
      if (highlightTimer) clearTimeout(highlightTimer);
    };
  }, [focusDedupeKey, focusAfter, focusNonce, openDisposeFromItem, reload, router]);

  useEffect(() => {
    if (!focusedKey) return;
    const idx = filtered.findIndex((i) => i.dedupeKey === focusedKey);
    if (idx < 0) return;
    requestAnimationFrame(() => {
      listRef.current?.scrollToIndex({ index: idx, animated: true, viewPosition: 0.2 });
    });
  }, [focusedKey, filtered]);

  const doMarkAllRead = useCallback(() => {
    if (unreadCount === 0) return;
    setMarkReadAnim(true);
    void markAllNotificationsRead({ source: 'local' }).then(() => {
      void reload().then(() => {
        setTimeout(() => setMarkReadAnim(false), 520);
      });
    });
  }, [reload, unreadCount]);

  const doClearAll = useCallback(() => {
    if (items.length === 0) return;
    Alert.alert('清除通知', '清除后历史通知将不再显示，确定吗？', [
      { text: '取消', style: 'cancel' },
      {
        text: '清除',
        style: 'destructive',
        onPress: () => {
          void clearAllNotifications({ source: 'local' }).then(() => {
            void reload();
          });
        },
      },
    ]);
  }, [items.length, reload]);

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 40 }).current;
  const onViewableItemsChanged = useRef<() => void>(() => {}).current;

  const chipLabel = (id: MessagesInboxFilterId) => {
    const base = MESSAGES_INBOX_FILTERS.find((f) => f.id === id)?.label ?? '';
    if (id === 'all') return `${base} ${filterCounts.all}`;
    if (id === 'unread') return `${base} ${filterCounts.unread}`;
    return base;
  };

  return {
    fold,
    motionOn,
    filter,
    setFilter,
    items,
    filtered,
    filterCounts,
    focusedKey,
    markReadAnim,
    listRef,
    onPressItem,
    onDeleteItem,
    viewabilityConfig,
    onViewableItemsChanged,
    chipLabel,
    markAllRead: doMarkAllRead,
    clearAll: doClearAll,
  };
}
