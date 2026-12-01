/**
 * MessagesFeedPanelView 纯展示（7.C.3）：TrendRadar 热点列表。
 */
import { AppIcon, ScreenEmptyState, type AppIconName } from '@/components/ui';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { ALL_CHANNEL, channelOf } from '@/hooks/profile/use-messages-feed-panel';
import type { MessagesFeedPanelModel } from '@/hooks/profile/use-messages-feed-panel';
import { messagesFeedPanelStyles as styles } from '@/screens/profile/messages/messages-feed-panel.styles';
import React from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, Text, TextInput, View } from 'react-native';

const COVER_PALETTES: { bg: [string, string]; fg: string; icon: AppIconName }[] = [
  { bg: ['#CBDCCB', '#8FB49F'], fg: '#22483B', icon: 'spa' },
  { bg: ['#F0DFC2', '#D9A45E'], fg: '#7A4E12', icon: 'whatshot' },
  { bg: ['#D6DEE8', '#8FA3B8'], fg: '#2F4557', icon: 'menu-book' },
  { bg: ['#E4D5CE', '#C08E77'], fg: '#6B3A26', icon: 'favorite-border' },
];

function coverFor(id: string, index: number) {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return COVER_PALETTES[(hash + index) % COVER_PALETTES.length]!;
}

export function MessagesFeedPanelView(model: MessagesFeedPanelModel) {
  const {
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
  } = model;

  return (
    <View style={styles.root}>
      <View style={styles.metaRow}>
        <Text style={[styles.metaLeft, { color: fold.muted }]}>{metaLeft}</Text>
        <Text style={[styles.metaRight, { color: '#8B6126' }]}>
          {unreadCount > 0 ? `未读 ${unreadCount}` : items.length > 0 ? '已读完' : '暂无'}
        </Text>
      </View>

      <View style={[styles.searchBox, { borderColor: fold.line, backgroundColor: fold.card }]}>
        <AppIcon name="search" size={14} color={fold.muted} />
        <TextInput
          value={searchDraft}
          onChangeText={onChangeSearch}
          placeholder="搜索标题、渠道…"
          placeholderTextColor="#A5A9A1"
          style={[styles.searchInput, { color: fold.ink }]}
          returnKeyType="search"
          clearButtonMode="never"
          autoCorrect={false}
          autoCapitalize="none"
        />
        {searchDraft.trim() ? (
          <Pressable
            onPress={clearSearch}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="清空搜索">
            <AppIcon name="close" size={14} color={fold.muted} />
          </Pressable>
        ) : null}
      </View>

      {channelTabs.length > 1 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.pills}
          style={styles.pillsScroll}
          keyboardShouldPersistTaps="handled">
          {channelTabs.map((tab) => {
            const on = channel === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setChannel(tab.key)}
                accessibilityRole="button"
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [
                  styles.pill,
                  {
                    backgroundColor: on ? fold.pineButton : fold.card,
                    borderColor: on ? fold.pineButton : fold.line,
                  },
                  pressed && { transform: [{ scale: 0.96 }] },
                ]}>
                <Text
                  style={[
                    styles.pillText,
                    {
                      color: on ? fold.onPineButton : fold.muted,
                      fontWeight: on ? '800' : ('650' as never),
                    },
                  ]}
                  numberOfLines={1}>
                  {tab.label} {tab.count}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {filtered.length === 0 ? (
        <ScrollView
          contentContainerStyle={styles.emptyList}
          refreshControl={refreshControl}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <ScreenEmptyState
            icon="article"
            title={emptyTitle}
            subtitle={emptySubtitle}
            style={styles.empty}
          />
        </ScrollView>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(item) => item.id}
          refreshControl={refreshControl}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          onEndReachedThreshold={0.35}
          onEndReached={onEndReached}
          ListFooterComponent={
            <View style={styles.footerBlock}>
              <View style={styles.footerRow}>
                <Text style={styles.footerHint}>
                  本栏 {filtered.length} 条
                  {channel === ALL_CHANNEL && total > items.length
                    ? ` · 已载 ${items.length}/${total}`
                    : ''}
                </Text>
              </View>
              {loadingMore ? (
                <ActivityIndicator size="small" color={fold.sage} style={{ marginVertical: 8 }} />
              ) : null}
              <View
                style={[styles.noteCard, { borderColor: fold.line, backgroundColor: fold.card }]}>
                <AppIcon name="refresh" size={12} color={fold.sage} />
                <Text style={[styles.noteText, { color: fold.muted }]}>
                  分类按新闻渠道（今日头条、微博、知乎等）；搜索可筛标题与渠道。
                </Text>
              </View>
            </View>
          }
          renderItem={({ item, index }) => {
            const unread = !item.readAt;
            const cover = coverFor(item.id, index);
            const source = channelOf(item);
            const sectionLabel = item.section === 'rss' ? 'RSS' : '热榜';
            return (
              <FoldRiseIn
                animate={motionOn}
                index={Math.min(index, 6)}
                staggerMs={50}
                fromY={16}
                duration={300}>
                <Pressable
                  onPress={() => onPressItem(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`${unread ? '未读，' : ''}${item.title}`}
                  style={({ pressed }) => [
                    styles.card,
                    {
                      borderColor: fold.line,
                      backgroundColor: fold.card,
                      opacity: unread ? 1 : 0.82,
                    },
                    pressed && { transform: [{ scale: 0.985 }] },
                  ]}>
                  <View style={[styles.cover, { backgroundColor: cover.bg[1] }]}>
                    <AppIcon name={cover.icon} size={18} color={cover.fg} />
                  </View>
                  <View style={styles.cardMain}>
                    <View style={styles.titleRow}>
                      <Text style={[styles.cardTitle, { color: '#3E4B43' }]} numberOfLines={2}>
                        {item.title}
                      </Text>
                      {unread ? (
                        <View style={[styles.unreadDot, { backgroundColor: fold.clay }]} />
                      ) : null}
                    </View>
                    {item.body ? (
                      <Text style={styles.cardBody} numberOfLines={2}>
                        {item.body}
                      </Text>
                    ) : null}
                    <View style={styles.cardMeta}>
                      <Text style={styles.cardMetaText} numberOfLines={1}>
                        {source} · {sectionLabel}
                      </Text>
                      <View
                        style={[
                          styles.tag,
                          {
                            backgroundColor: unread ? fold.amber2 : '#EAE6DC',
                          },
                        ]}>
                        <Text
                          style={[
                            styles.tagText,
                            { color: unread ? '#8B5A1E' : '#777B75' },
                          ]}>
                          {unread ? '新' : '已读'}
                        </Text>
                      </View>
                    </View>
                  </View>
                </Pressable>
              </FoldRiseIn>
            );
          }}
        />
      )}
    </View>
  );
}
