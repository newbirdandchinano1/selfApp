/**
 * useMessagesFeedPanel（7.C.3）：无 JSX。
 * 消息 · 资讯：TrendRadar 热点列表（搜索 / 渠道 Tab / 分页 / 本机已读）。
 */
import type { FoldPalette } from '@/constants/review-fold-theme';
import type { RemoteInboxItem } from '@/hooks/profile/messages-entity-writes';
import {
  loadRemoteInboxPage,
  markAllRemoteFeedRead,
  markRemoteFeedItemRead,
} from '@/hooks/profile/messages-entity-writes';
import { useFoldMotionGate } from '@/hooks/fold-motion';
import { useFoldTheme } from '@/hooks/use-fold-theme';
import { usePullToRefresh } from '@/hooks/use-pull-to-refresh';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Linking } from 'react-native';

export type MessagesFeedPanelHandle = {
  markAllRead: () => void;
};

export type MessagesFeedPanelProps = {
  onStatsChange?: (stats: { total: number; unread: number }) => void;
};

export const ALL_CHANNEL = '__all__';

type ChannelTab = { key: string; label: string; count: number };

export type MessagesFeedPanelModel = {
  fold: FoldPalette;
  motionOn: boolean;
  items: RemoteInboxItem[];
  total: number;
  loadingMore: boolean;
  metaLeft: string;
  emptyTitle: string;
  emptySubtitle: string;
  unreadCount: number;
  searchDraft: string;
  searchQuery: string;
  onChangeSearch: (text: string) => void;
  clearSearch: () => void;
  channel: string;
  setChannel: (channel: string) => void;
  channelTabs: ChannelTab[];
  filtered: RemoteInboxItem[];
  refreshControl: ReturnType<typeof usePullToRefresh>['refreshControl'];
  onEndReached: () => void;
  onPressItem: (item: RemoteInboxItem) => void;
  markAllRead: () => void;
};

function formatReportDate(ymd: string | null | undefined): string {
  const s = String(ymd ?? '').trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return '';
  return `${s.slice(5, 7)}/${s.slice(8, 10)}`;
}

export function channelOf(item: RemoteInboxItem): string {
  const key = String(item.sourceKey ?? '').trim();
  return key || '其他';
}

function matchesQuery(item: RemoteInboxItem, q: string): boolean {
  if (!q) return true;
  const hay = `${item.title}\n${item.body}\n${channelOf(item)}`.toLowerCase();
  return hay.includes(q);
}

export function useMessagesFeedPanel({
  onStatsChange,
}: MessagesFeedPanelProps): MessagesFeedPanelModel {
  const { fold } = useFoldTheme();
  const { animate: motionOn } = useFoldMotionGate();
  const [items, setItems] = useState<RemoteInboxItem[]>([]);
  const [reportDate, setReportDate] = useState<string | null>(null);
  const [total, setTotal] = useState(0);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const loadingMoreRef = useRef(false);

  const [searchDraft, setSearchDraft] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [channel, setChannel] = useState<string>(ALL_CHANNEL);

  const unreadCount = useMemo(() => items.filter((i) => !i.readAt).length, [items]);

  useEffect(() => {
    onStatsChange?.({ total: items.length, unread: unreadCount });
  }, [items.length, onStatsChange, unreadCount]);

  useEffect(() => {
    return () => {
      if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    };
  }, []);

  const onChangeSearch = useCallback((text: string) => {
    setSearchDraft(text);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      setSearchQuery(text.trim().toLowerCase());
    }, 220);
  }, []);

  const clearSearch = useCallback(() => {
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    setSearchDraft('');
    setSearchQuery('');
  }, []);

  const reload = useCallback(async () => {
    try {
      const page = await loadRemoteInboxPage({ limit: 500 });
      setItems(Array.isArray(page?.items) ? page.items : []);
      setReportDate(page?.reportDate ?? null);
      setTotal(Number(page?.total ?? page?.items?.length ?? 0));
      setNextCursor(page?.nextCursor ?? null);
    } catch (e) {
      if (__DEV__) console.warn('[messages/feed] fetch failed', e);
      setItems([]);
      setReportDate(null);
      setTotal(0);
      setNextCursor(null);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  const { refreshControl } = usePullToRefresh(reload);

  const loadMore = useCallback(async () => {
    if (!nextCursor || loadingMoreRef.current) return;
    loadingMoreRef.current = true;
    setLoadingMore(true);
    try {
      const page = await loadRemoteInboxPage({
        cursor: nextCursor,
        limit: 120,
        mirrorLocal: false,
      });
      const incoming = Array.isArray(page?.items) ? page.items : [];
      setItems((prev) => {
        const seen = new Set(prev.map((i) => i.id));
        const merged = [...prev];
        for (const row of incoming) {
          if (seen.has(row.id)) continue;
          seen.add(row.id);
          merged.push(row);
        }
        return merged;
      });
      setNextCursor(page?.nextCursor ?? null);
      if (page?.total != null) setTotal(Number(page.total));
    } catch (e) {
      if (__DEV__) console.warn('[messages/feed] load more failed', e);
    } finally {
      loadingMoreRef.current = false;
      setLoadingMore(false);
    }
  }, [nextCursor]);

  const doMarkAllRead = useCallback(() => {
    if (unreadCount === 0) return;
    const now = new Date().toISOString();
    setItems((prev) => prev.map((i) => (i.readAt ? i : { ...i, readAt: now })));
    void markAllRemoteFeedRead().catch((e) => {
      if (__DEV__) console.warn('[messages/feed] mark-all failed', e);
    });
  }, [unreadCount]);

  const onPressItem = useCallback((item: RemoteInboxItem) => {
    if (!item.readAt) {
      const now = new Date().toISOString();
      setItems((prev) =>
        prev.map((i) => (i.id === item.id && !i.readAt ? { ...i, readAt: now } : i)),
      );
    }
    void markRemoteFeedItemRead(item.id).catch((e) => {
      if (__DEV__) console.warn('[messages/feed] mark-read failed', e);
    });
    const href = item.href || item.sourceUrl;
    if (href && /^https?:\/\//i.test(href)) {
      void Linking.openURL(href).catch(() => {});
    }
  }, []);

  /** 搜索命中后再做渠道聚合，避免 Tab 数字与列表脱节 */
  const searchedItems = useMemo(
    () => items.filter((i) => matchesQuery(i, searchQuery)),
    [items, searchQuery],
  );

  const channelTabs = useMemo<ChannelTab[]>(() => {
    const counts = new Map<string, number>();
    for (const item of searchedItems) {
      const key = channelOf(item);
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    const ranked = [...counts.entries()].sort((a, b) => {
      if (b[1] !== a[1]) return b[1] - a[1];
      return a[0].localeCompare(b[0], 'zh-CN');
    });
    return [
      { key: ALL_CHANNEL, label: '全部', count: searchedItems.length },
      ...ranked.map(([key, count]) => ({ key, label: key, count })),
    ];
  }, [searchedItems]);

  useEffect(() => {
    if (channel === ALL_CHANNEL) return;
    if (!channelTabs.some((t) => t.key === channel)) {
      setChannel(ALL_CHANNEL);
    }
  }, [channel, channelTabs]);

  const filtered = useMemo(() => {
    const base =
      channel === ALL_CHANNEL
        ? searchedItems
        : searchedItems.filter((i) => channelOf(i) === channel);
    return [...base].sort((a, b) => {
      const aUnread = a.readAt ? 0 : 1;
      const bUnread = b.readAt ? 0 : 1;
      if (aUnread !== bUnread) return bUnread - aUnread;
      return Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
  }, [channel, searchedItems]);

  const metaLeft = reportDate ? `热点 · ${formatReportDate(reportDate)}` : '热点资讯 · TrendRadar';

  const emptyTitle = searchQuery
    ? '没有匹配结果'
    : channel !== ALL_CHANNEL
      ? '该渠道暂无内容'
      : '暂无热点';
  const emptySubtitle = searchQuery
    ? '试试换个关键词，或清空搜索'
    : '下拉刷新；渠道来自各平台热榜（platformName）';

  const onEndReached = useCallback(() => {
    if (channel === ALL_CHANNEL && !searchQuery) void loadMore();
  }, [channel, loadMore, searchQuery]);

  return {
    fold,
    motionOn,
    items,
    total,
    loadingMore,
    metaLeft,
    emptyTitle,
    emptySubtitle,
    unreadCount,
    searchDraft,
    searchQuery,
    onChangeSearch,
    clearSearch,
    channel,
    setChannel,
    channelTabs,
    filtered,
    refreshControl,
    onEndReached,
    onPressItem,
    markAllRead: doMarkAllRead,
  };
}
