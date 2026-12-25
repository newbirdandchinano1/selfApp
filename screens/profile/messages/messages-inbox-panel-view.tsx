/**
 * MessagesInboxPanelView 纯展示（7.C.3）：本地收件箱通知列表。
 */
import { AppIcon, ScreenEmptyState, type AppIconName } from '@/components/ui';
import { foldFonts } from '@/constants/review-fold-theme';
import { FOLD_MOTION_EASE, FoldRiseIn } from '@/hooks/fold-motion';
import {
  MESSAGES_INBOX_FILTERS,
  type MessagesInboxItem,
  type MessagesInboxPanelModel,
} from '@/hooks/profile/use-messages-inbox-panel';
import { useFoldTheme } from '@/hooks/use-fold-theme';
import { messagesInboxPanelStyles as styles } from '@/screens/profile/messages/messages-inbox-panel.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import { Animated, FlatList, Pressable, ScrollView, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Reanimated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

/** 侧滑操作条随 progress 显隐，避免合上时透出删除钮 */
function InboxSwipeActionsReveal({
  progress,
  style,
  children,
}: {
  progress: SharedValue<number>;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const animatedStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, progress.value));
    return { opacity: p <= 0.02 ? 0 : Math.min(1, (p - 0.02) / 0.28) };
  });
  return <Reanimated.View style={[style, animatedStyle]}>{children}</Reanimated.View>;
}

function formatListTime(iso: string): string {
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return '';
  const d = new Date(t);
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startYest = startToday - 86_400_000;
  if (t >= startToday) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  if (t >= startYest) return '昨天';
  return `${d.getMonth() + 1}月${d.getDate()}日`;
}

function iconForCategory(category: string): { name: AppIconName; bg: string; fg: string } {
  const c = category.trim();
  if (c === 'health-intake-reminder') {
    return { name: 'water-drop', bg: '#E3EFE6', fg: '#3C614F' };
  }
  if (c === 'habit-reminder') {
    return { name: 'stars', bg: '#F4E5CC', fg: '#8B5A1E' };
  }
  if (c === 'schedule-slot-reminder') {
    return { name: 'event', bg: '#E8EFEA', fg: '#3E6556' };
  }
  if (c === 'task-deadline-reminder') {
    return { name: 'notifications', bg: '#F5E8D6', fg: '#8B5A1E' };
  }
  if (c === 'project-progress-reminder') {
    return { name: 'flag', bg: '#E8EFEA', fg: '#3E6556' };
  }
  if (c === 'daily-review-reminder' || c === 'weekly-review-reminder') {
    return { name: 'menu-book', bg: '#E6EBF0', fg: '#2F4557' };
  }
  if (
    c === 'auto-ledger' ||
    c === 'finance-scheduled-expense-reminder' ||
    c === 'finance-budget-threshold-reminder' ||
    c === 'finance-savings-nudge-reminder' ||
    c === 'finance-ledger-wrap-reminder'
  ) {
    return { name: 'receipt-long', bg: '#F0E7DF', fg: '#6B3A26' };
  }
  if (c.includes('wish') || c.includes('points')) {
    return { name: 'card-giftcard', bg: '#F5DED6', fg: '#8F422B' };
  }
  return { name: 'notifications-none', bg: '#ECE8DC', fg: '#5E6D63' };
}

type RowProps = {
  item: MessagesInboxItem;
  focused: boolean;
  animate: boolean;
  index: number;
  onPress: () => void;
  onDelete: () => void;
  markReadAnim: boolean;
};

function InboxRow({ item, focused, animate, index, onPress, onDelete, markReadAnim }: RowProps) {
  const { fold } = useFoldTheme();
  const unread = !item.readAt;
  const icon = iconForCategory(item.category);
  const dotScale = useRef(new Animated.Value(unread ? 1 : 0)).current;
  const bgFlash = useRef(new Animated.Value(unread ? 1 : 0)).current;

  useEffect(() => {
    if (!markReadAnim || unread) return;
    Animated.parallel([
      Animated.timing(dotScale, {
        toValue: 0,
        duration: 200,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: true,
      }),
      Animated.timing(bgFlash, {
        toValue: 0,
        duration: 480,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: false,
      }),
    ]).start();
  }, [bgFlash, dotScale, markReadAnim, unread]);

  useEffect(() => {
    if (unread) {
      dotScale.setValue(1);
      bgFlash.setValue(1);
    }
  }, [bgFlash, dotScale, unread]);

  const unreadBg = bgFlash.interpolate({
    inputRange: [0, 1],
    outputRange: ['rgba(255,252,245,0.86)', '#FBF6E9'],
  });

  return (
    <FoldRiseIn animate={animate} index={Math.min(index, 8)} staggerMs={45} fromY={14}>
      <Swipeable
        overshootRight={false}
        friction={2}
        rightThreshold={40}
        childrenContainerStyle={styles.swipeChild}
        renderRightActions={(progress) => (
          <InboxSwipeActionsReveal progress={progress} style={styles.swipeDeleteReveal}>
            <Pressable
              onPress={onDelete}
              style={({ pressed }) => [
                styles.swipeDeleteAction,
                { backgroundColor: fold.clay, opacity: pressed ? 0.9 : 1 },
              ]}
              accessibilityRole="button"
              accessibilityLabel={`删除 ${item.title}`}>
              <MaterialIcons name="delete-outline" size={20} color="#FFFCF5" />
              <Text style={styles.swipeDeleteText}>删除</Text>
            </Pressable>
          </InboxSwipeActionsReveal>
        )}>
        <Pressable
          onPress={onPress}
          accessibilityRole="button"
          accessibilityLabel={`${unread ? '未读，' : ''}${item.title}`}
          style={({ pressed }) => [pressed && { transform: [{ scale: 0.985 }] }]}>
          <Animated.View
            style={[
              styles.row,
              {
                backgroundColor: focused ? fold.amber2 : unreadBg,
                borderColor: focused ? fold.amber : unread ? '#E6D6B4' : fold.line,
              },
            ]}>
            <View style={[styles.iconBox, { backgroundColor: icon.bg }]}>
              <AppIcon name={icon.name} size={15} color={icon.fg} />
            </View>
            <View style={styles.rowMain}>
              <View style={styles.titleRow}>
                <Text style={[styles.rowTitle, { color: '#3E4B43' }]} numberOfLines={1}>
                  {item.title}
                </Text>
                {unread || markReadAnim ? (
                  <Animated.View
                    style={[
                      styles.unreadDot,
                      { backgroundColor: fold.clay, transform: [{ scale: dotScale }] },
                    ]}
                  />
                ) : null}
              </View>
              {item.body ? (
                <Text style={styles.rowBody} numberOfLines={2}>
                  {item.body}
                </Text>
              ) : null}
            </View>
            <Text style={[styles.rowTime, { fontFamily: foldFonts.mono }]}>
              {formatListTime(item.createdAt)}
            </Text>
          </Animated.View>
        </Pressable>
      </Swipeable>
    </FoldRiseIn>
  );
}

export function MessagesInboxPanelView(model: MessagesInboxPanelModel) {
  const {
    fold,
    motionOn,
    filter,
    setFilter,
    items,
    filtered,
    focusedKey,
    markReadAnim,
    listRef,
    onPressItem,
    onDeleteItem,
    viewabilityConfig,
    onViewableItemsChanged,
    chipLabel,
  } = model;

  return (
    <View style={styles.root}>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.pills}
        style={styles.pillsScroll}>
        {MESSAGES_INBOX_FILTERS.map((f) => {
          const on = filter === f.id;
          return (
            <Pressable
              key={f.id}
              onPress={() => setFilter(f.id)}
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
                ]}>
                {chipLabel(f.id)}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {filtered.length === 0 ? (
        <ScreenEmptyState
          icon="notifications-none"
          title={filter === 'unread' ? '没有未读' : '暂无通知'}
          subtitle="本地提醒弹出后会出现在这里"
          style={styles.empty}
        />
      ) : (
        <FlatList
          ref={listRef}
          data={filtered}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          viewabilityConfig={viewabilityConfig}
          onViewableItemsChanged={onViewableItemsChanged as never}
          onScrollToIndexFailed={() => {}}
          ListFooterComponent={
            <View style={styles.footerBlock}>
              <View style={styles.footerRow}>
                <Text style={styles.footerHint}>
                  已显示 {filtered.length} 条 · 共 {items.length} 条
                </Text>
              </View>
              <View style={[styles.noteCard, { borderColor: fold.line, backgroundColor: fold.card }]}>
                <AppIcon name="notifications-none" size={12} color={fold.sage} />
                <Text style={[styles.noteText, { color: fold.muted }]}>
                  点任意一条会跳到对应业务并标记已读；左滑可删除单条，右上角「清除」可一键清空。
                </Text>
              </View>
            </View>
          }
          renderItem={({ item, index }) => (
            <InboxRow
              item={item}
              index={index}
              animate={motionOn}
              focused={focusedKey != null && item.dedupeKey === focusedKey}
              markReadAnim={markReadAnim && !item.readAt}
              onPress={() => onPressItem(item)}
              onDelete={() => onDeleteItem(item)}
            />
          )}
        />
      )}
    </View>
  );
}
