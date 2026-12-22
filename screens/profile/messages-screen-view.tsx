/**
 * MessagesScreenView 纯展示（7.C.3）：通知 / 资讯 / 提醒设置。
 */
import { AppIcon } from '@/components/ui';
import { FoldRiseIn } from '@/hooks/fold-motion';
import type { MessagesScreenModel } from '@/hooks/profile/use-messages-screen';
import { NotificationCenterScreen } from '@/screens/profile/NotificationCenterScreen';
import { MessagesFeedPanel } from '@/screens/profile/messages/MessagesFeedPanel';
import { MessagesInboxPanel } from '@/screens/profile/messages/MessagesInboxPanel';
import { messagesScreenStyles as styles } from '@/screens/profile/messages-screen.styles';
import React from 'react';
import { Animated, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function MessagesScreenView(model: MessagesScreenModel) {
  const {
    fold,
    insets,
    router,
    motionOn,
    tab,
    tabs,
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
  } = model;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: fold.paper }]} edges={['left', 'right']}>
      <View style={[styles.appBar, { paddingTop: insets.top + 4 }]}>
        <Pressable
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="返回"
          hitSlop={10}
          style={({ pressed }) => [
            styles.iconBtn,
            { borderColor: fold.line, backgroundColor: fold.card },
            pressed && { opacity: 0.88, transform: [{ scale: 0.96 }] },
          ]}>
          <AppIcon name="arrow-back" size={18} color={fold.ink2} />
        </Pressable>
        <View style={styles.titleWrap}>
          <Text style={[styles.title, { color: fold.ink }]}>{headerMeta.title}</Text>
          <Text style={[styles.sub, { color: fold.muted }]} numberOfLines={1}>
            {headerMeta.sub}
          </Text>
        </View>
        {headerMeta.action === 'readall' || headerMeta.action === 'clear' ? (
          <Pressable
            onPress={headerMeta.action === 'clear' ? onClearAll : onMarkAllRead}
            disabled={headerMeta.actionDisabled}
            accessibilityRole="button"
            accessibilityLabel={headerMeta.action === 'clear' ? '清除通知' : '全部已读'}
            style={({ pressed }) => [
              styles.pillBtn,
              {
                borderColor: fold.line2,
                backgroundColor: 'rgba(255,252,245,0.66)',
                opacity: headerMeta.actionDisabled ? 0.4 : pressed ? 0.85 : 1,
              },
            ]}>
            <AppIcon
              name={headerMeta.action === 'clear' ? 'delete-outline' : 'check-circle-outline'}
              size={12}
              color={fold.ink2}
            />
            <Text style={[styles.pillLabel, { color: fold.ink2 }]}>
              {headerMeta.action === 'clear' ? '清除' : '全部已读'}
            </Text>
          </Pressable>
        ) : (
          <View
            style={[
              styles.statusTag,
              {
                backgroundColor: masterEnabled ? fold.sage2 : fold.paper2,
              },
            ]}>
            <Text
              style={[
                styles.statusTagText,
                { color: masterEnabled ? '#36594D' : fold.muted },
              ]}>
              {masterEnabled ? '已开启' : '已关闭'}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.body}>
        <FoldRiseIn animate={motionOn} index={0} staggerMs={40} fromY={8}>
          <View
            style={[styles.mseg, { backgroundColor: '#E9E4D9' }]}
            onLayout={(e) => setSegWidth(e.nativeEvent.layout.width)}
            accessibilityRole="tablist">
            {indW > 0 ? (
              <Animated.View
                style={[
                  styles.msegInd,
                  {
                    width: indW,
                    backgroundColor: fold.card,
                    transform: [{ translateX: indX }],
                  },
                ]}
              />
            ) : null}
            {tabs.map((item) => {
              const selected = item.key === tab;
              const unread = unreadFor(item.key);
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setTab(item.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  accessibilityLabel={item.label}
                  style={styles.msegBtn}>
                  <Text
                    style={[
                      styles.msegLabel,
                      { color: selected ? fold.pine : '#8B948D' },
                      selected && styles.msegLabelOn,
                    ]}
                    numberOfLines={1}>
                    {item.label}
                  </Text>
                  {unread > 0 ? (
                    <View style={[styles.ndot, { backgroundColor: fold.clay }]} />
                  ) : null}
                </Pressable>
              );
            })}
          </View>
        </FoldRiseIn>

        <Animated.View
          style={[
            styles.panel,
            { opacity: contentOpacity, transform: [{ translateY: contentY }] },
          ]}>
          {tab === 'inbox' ? (
            <MessagesInboxPanel
              ref={inboxRef}
              focusDedupeKey={focusDedupeKey}
              focusAfter={focusAfter}
              focusNonce={focusNonce}
              onStatsChange={onInboxStats}
            />
          ) : null}
          {tab === 'feed' ? (
            <MessagesFeedPanel ref={feedRef} onStatsChange={onFeedStats} />
          ) : null}
          {tab === 'settings' ? (
            <NotificationCenterScreen embedded onMasterEnabledChange={setMasterEnabled} />
          ) : null}
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}
