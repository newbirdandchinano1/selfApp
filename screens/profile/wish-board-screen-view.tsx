/**
 * wish-board 纯展示（2.G.7）。
 */
// @ts-nocheck
import { ScreenEmptyState } from '@/components/crud';
import { AddWishBoardModal } from '@/components/wish-board/add-wish-board-modal';
import { WishBoardBalanceBar } from '@/components/wish-board/wish-board-balance-bar';
import { WishBoardSegment } from '@/components/wish-board/wish-board-segment';
import { WishBoardShelfTile } from '@/components/wish-board/wish-board-shelf-tile';
import { WishBoardSuggestNextSheet } from '@/components/wish-board/wish-board-suggest-next-sheet';
import {
  formatWishBoxPoints,
  greetingByHour,
  greetingMoonByHour,
  monogramFromName,
} from '@/constants/wish-box-ui';
import {
  formatWishBoardRecentAt,
  type WishBoardScreenModel,
} from '@/hooks/wish-board/use-wish-board-screen';
import { useWishBoxTheme, useWishStyles } from '@/hooks/use-wish-box-theme';
import { wishBoardScreenStyles as makeStyles } from '@/screens/profile/wish-board-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useCallback, useEffect, useState } from 'react';
import {
  Animated,
  Easing,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';

export function WishBoardScreenView(model: WishBoardScreenModel) {
  const {
    addInitial, addVisible, balance, bellBadge, c, closeAdd, currentNetWorth, displayName,
    eligibilityById, entranceOn, goDetail, groupLabel, items, latestRedeem,
    listData, loadError, loading, monthEarned, nearestHint, onSuggestNextPick,
    onTabChange, openAdd, readyItems, redeemRecords, refreshControl, reload,
    router, setSuggestNextVisible, shadows, suggestNextVisible, tab, tabCounts,
    unlockShortfall, waitingItems, insets,
  } = model;

  const styles = useWishStyles(makeStyles);

    const renderItem = useCallback(
      ({ item, index }: ListRenderItemInfo<(typeof readyItems)[number]>) => {
        const isReady = tab === 'ready';
        return (
          <View style={styles.cell}>
            <WishBoardEnter index={index} animate={entranceOn}>
              <WishBoardShelfTile
                variant={isReady ? 'ready' : 'waiting'}
                item={item}
                balance={balance}
                eligibility={eligibilityById.get(item.id)}
                currentNetWorth={currentNetWorth}
                onPress={() => goDetail(item.id)}
              />
            </WishBoardEnter>
          </View>
        );
      },
      [balance, currentNetWorth, eligibilityById, entranceOn, goDetail, tab],
    );

    const listHeader = (
      <View>
        <WishBoardBalanceBar
          balance={balance}
          monthEarned={monthEarned}
          unlockShortfall={tab === 'waiting' ? unlockShortfall : undefined}
          redeemCount={redeemRecords.length}
          onFootprints={() => router.push('/wish-board-footprints')}
        />

        {loadError ? <Text style={styles.errorText}>{loadError}</Text> : null}

        <View style={styles.sec}>
          <View style={styles.secLeft}>
            <Text style={[styles.secTitle, { color: c.ink }]}>我的心愿</Text>
            <View style={[styles.countTag, { backgroundColor: c.priSoft }]}>
              <Text style={styles.countTagText}>{items.filter(i => i.status === 'active').length}</Text>
            </View>
          </View>
          <View style={styles.secRight}>
            <Pressable
              onPress={() => openAdd()}
              style={({ pressed }) => [
                styles.addBtn,
                { opacity: pressed ? 0.88 : 1, backgroundColor: c.priSoft },
              ]}
              accessibilityRole="button"
              accessibilityLabel="新增心愿">
              <Text style={styles.addBtnText}>＋ 新增</Text>
            </Pressable>
            <Pressable
              onPress={() => router.push('/wish-board-manage')}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="心愿管理">
              <Text style={[styles.moreText, { color: c.muted }]}>管理 ›</Text>
            </Pressable>
          </View>
        </View>

        <WishBoardSegment tab={tab} counts={tabCounts} onChange={onTabChange} />

        <View style={styles.grouph}>
          <View style={styles.groupLine} />
          <Text style={styles.groupText}>{groupLabel}</Text>
          <View style={styles.groupLine} />
        </View>
      </View>
    );

    const listFooter =
      tab === 'ready' && latestRedeem ? (
        <Pressable
          onPress={() => router.push('/wish-board-footprints')}
          style={({ pressed }) => [
            styles.recent,
            shadows.soft,
            {
              opacity: pressed ? 0.94 : 1,
              backgroundColor: c.card,
              borderColor: c.line,
            },
          ]}
          accessibilityRole="button"
          accessibilityLabel="查看积分足迹">
          <View style={styles.recentIcon}>
            <Text style={styles.recentEmoji}>🎁</Text>
          </View>
          <View style={styles.recentBody}>
            <Text style={[styles.recentTitle, { color: c.ink }]} numberOfLines={1}>
              最近兑换 · {latestRedeem.title}
            </Text>
            <Text style={[styles.recentSub, { color: c.muted }]} numberOfLines={1}>
              {formatWishBoardRecentAt(latestRedeem.redeemed_at)} · 花费{' '}
              {formatWishBoxPoints(latestRedeem.cost_points)} 分
            </Text>
          </View>
          <Text style={styles.recentPts}>-{formatWishBoxPoints(latestRedeem.cost_points)}</Text>
          <Text style={styles.recentArrow}>›</Text>
        </Pressable>
      ) : tab === 'waiting' ? (
        <View style={styles.waitingFooter}>
          {nearestHint ? (
            <Pressable
              onPress={() => goDetail(nearestHint.id)}
              style={({ pressed }) => [
                styles.tipCard,
                { opacity: pressed ? 0.94 : 1, backgroundColor: c.tip, borderColor: c.tipLine },
              ]}
              accessibilityRole="button">
              <View style={styles.tipIcon}>
                <TipIconBackground />
                <Text style={styles.tipEmoji}>💡</Text>
              </View>
              <View style={styles.tipBody}>
                <Text style={[styles.tipTitle, { color: c.ink }]} numberOfLines={1}>
                  {nearestHint.title}
                </Text>
                <Text style={[styles.tipSub, { color: c.muted }]} numberOfLines={2}>
                  {nearestHint.parts.map((part, i) => (
                    <Text key={i} style={part.strong ? styles.tipSubStrong : undefined}>
                      {part.text}
                    </Text>
                  ))}
                </Text>
              </View>
              <Text style={styles.tipArrow}>›</Text>
            </Pressable>
          ) : null}
          <Pressable
            onPress={() => openAdd()}
            style={({ pressed }) => [
              styles.dashAdd,
              { opacity: pressed ? 0.9 : 1, backgroundColor: c.card, borderColor: c.line },
            ]}
            accessibilityRole="button"
            accessibilityLabel="新增心愿">
            <Text style={styles.dashAddText}>＋ 许下新的心愿</Text>
          </Pressable>
          {items.length === 0 || (readyItems.length > 0 && waitingItems.length === 0) ? (
            <Pressable
              onPress={() => setSuggestNextVisible(true)}
              style={({ pressed }) => [
                styles.dashAdd,
                {
                  opacity: pressed ? 0.9 : 1,
                  backgroundColor: c.priSoft,
                  borderColor: c.priLine,
                  marginTop: 8,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="下一颗心愿">
              <Text style={[styles.dashAddText, { color: c.pri }]}>✨ 下一颗心愿建议</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null;

    const empty =
      !loadError && listData.length === 0 ? (
        <ScreenEmptyState
          icon={tab === 'ready' ? 'check-circle-outline' : 'hourglass-empty'}
          title={items.length === 0 ? '还没有心愿' : tab === 'ready' ? '暂无可兑换心愿' : '再攒一点就能兑换'}
          subtitle={
            items.length === 0
              ? '许下第一个心愿，攒够积分就能兑换'
              : tab === 'ready'
                ? waitingItems.length > 0
                  ? '心愿都还差一点积分，先去攒攒吧'
                  : '所有心愿都已兑换过啦'
                : readyItems.length > 0
                  ? '现在就有心愿可以兑换啦'
                  : '完成条件、攒够积分就能兑换'
          }
          actionLabel={
            items.length === 0
              ? '去许愿'
              : tab === 'ready' && waitingItems.length === 0
                ? '下一颗心愿'
                : undefined
          }
          onAction={
            items.length === 0
              ? () => openAdd()
              : tab === 'ready' && waitingItems.length === 0
                ? () => setSuggestNextVisible(true)
                : undefined
          }
          style={styles.empty}
        />
      ) : null;

    return (
      <View style={[styles.root, { paddingTop: insets.top, backgroundColor: c.bg }]}>
        <View style={styles.appbar}>
          <Pressable
            onPress={() => router.back()}
            hitSlop={10}
            style={styles.backHit}
            accessibilityRole="button"
            accessibilityLabel="返回">
            <MaterialIcons name="arrow-back-ios-new" size={16} color={c.ink2} />
          </Pressable>
          <View style={styles.appbarLeft}>
            <Text style={[styles.hello, { color: c.muted }]}>
              {greetingByHour()}，{displayName}
              {greetingMoonByHour()}
            </Text>
            <Text style={[styles.appTitle, { color: c.ink }]}>心愿板</Text>
          </View>
          <View style={styles.appbarRight}>
            <Pressable
              onPress={() => router.push('/wish-board-footprints')}
              style={({ pressed }) => [
                styles.iconBtn,
                shadows.soft,
                { opacity: pressed ? 0.88 : 1, backgroundColor: c.card, borderColor: c.line },
              ]}
              accessibilityRole="button"
              accessibilityLabel="积分足迹">
              <MaterialIcons name="schedule" size={18} color={c.ink2} />
            </Pressable>
            <Pressable
              onPress={() => router.push('/notification-center')}
              style={({ pressed }) => [
                styles.iconBtn,
                shadows.soft,
                { opacity: pressed ? 0.88 : 1, backgroundColor: c.card, borderColor: c.line },
              ]}
              accessibilityRole="button"
              accessibilityLabel="通知">
              <MaterialIcons name="notifications-none" size={19} color={c.ink2} />
              {bellBadge ? <View style={styles.dot} /> : null}
            </Pressable>
            <View style={styles.avatar}>
              <AvatarBackground />
              <Text style={styles.avatarText}>{monogramFromName(displayName)}</Text>
            </View>
          </View>
        </View>

        {loading && items.length === 0 ? (
          <View style={styles.loadingBox}>
            <Text style={styles.loadingText}>加载中…</Text>
          </View>
        ) : (
          <FlatList
            key={tab}
            data={listData}
            keyExtractor={item => item.id}
            numColumns={2}
            renderItem={renderItem}
            ListHeaderComponent={listHeader}
            ListFooterComponent={listFooter}
            ListEmptyComponent={empty}
            contentContainerStyle={styles.listContent}
            columnWrapperStyle={styles.row}
            showsVerticalScrollIndicator={false}
            refreshControl={refreshControl}
          />
        )}

        <AddWishBoardModal
          visible={addVisible}
          initial={addInitial}
          onClose={closeAdd}
          onCreated={() => void reload()}
        />
        <WishBoardSuggestNextSheet
          visible={suggestNextVisible}
          balance={balance}
          onClose={() => setSuggestNextVisible(false)}
          onPick={onSuggestNextPick}
        />
      </View>
    );
  }


function AvatarBackground() {
  const rawId = React.useId();
  const { gradients } = useWishBoxTheme();
  const gradientId = `wishAvatar${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={gradients.avatar[0]} />
          <Stop offset="1" stopColor={gradients.avatar[1]} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId})`} />
    </Svg>
  );
}

/** 提示卡图标渐变底（135° 对角，#FFB37E → #EF5F38） */
function TipIconBackground() {
  const rawId = React.useId();
  const { gradients } = useWishBoxTheme();
  const gradientId = `wishTip${rawId.replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg style={StyleSheet.absoluteFill} pointerEvents="none">
      <Defs>
        <LinearGradient id={gradientId} x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={gradients.avatar[0]} />
          <Stop offset="1" stopColor={gradients.avatar[1]} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${gradientId})`} />
    </Svg>
  );
}

function WishBoardEnter({
  index,
  animate,
  children,
}: {
  index: number;
  animate: boolean;
  children: React.ReactNode;
}) {
  const [value] = useState(() => new Animated.Value(animate ? 0 : 1));

  useEffect(() => {
    if (!animate) {
      value.setValue(1);
      return;
    }
    value.setValue(0);
    const anim = Animated.timing(value, {
      toValue: 1,
      duration: 460,
      delay: index * 55 + 120,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    });
    anim.start();
    return () => {
      anim.stop();
    };
  }, [animate, index, value]);

  const translateY = value.interpolate({ inputRange: [0, 1], outputRange: [14, 0] });

  return (
    <Animated.View style={{ flex: 1, opacity: value, transform: [{ translateY }] }}>
      {children}
    </Animated.View>
  );
}

