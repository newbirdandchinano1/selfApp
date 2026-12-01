/**
 * PointsLedgerScreenView 纯展示（7.C.3）。
 */
import { AppCard, AppScreen, ScreenHeader } from '@/components/ui';
import { Spacing } from '@/constants/design-tokens';
import type { PointsLedgerScreenModel } from '@/hooks/profile/use-points-ledger-screen';
import { pointsLedgerScreenStyles as styles } from '@/screens/profile/points-ledger-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  Text,
  View,
} from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

export function PointsLedgerScreenView(model: PointsLedgerScreenModel) {
  const {
    accent,
    balance,
    canLoadMore,
    colors,
    deletingId,
    formatDelta,
    formatLedgerAt,
    formatPoints,
    gainColor,
    isDark,
    items,
    ledgerItemRefTitle,
    ledgerItemTitle,
    loadError,
    loading,
    loadingMore,
    loadPage,
    lossColor,
    muted,
    onDelete,
    onRefresh,
    page,
    router,
    total,
  } = model;

  return (
    <AppScreen
      loading={loading && items.length === 0}
      onRefreshData={onRefresh}
      header={<ScreenHeader title="积分记录" onBack={() => router.back()} />}
      contentContainerStyle={styles.content}>
      <AppCard variant="accent" style={styles.balanceCard}>
        <Text style={[styles.balanceLabel, { color: 'rgba(255,255,255,0.72)' }]}>当前积分</Text>
        <Text style={[styles.balanceValue, { color: colors.onAccent }]}>{formatPoints(balance)}</Text>
        <Text style={[styles.balanceHint, { color: 'rgba(255,255,255,0.65)' }]}>
          {total > 0 ? `共 ${total} 条变动记录` : '暂无积分变动'}
        </Text>
      </AppCard>

      <Text style={[styles.sectionTitle, { color: colors.text }]}>变动明细</Text>
      <Text style={[styles.sectionHint, { color: muted }]}>
        左滑可删除并回退该笔积分变动
      </Text>

      {loadError ? (
        <Text style={[styles.empty, { color: colors.danger }]}>{loadError}</Text>
      ) : null}

      {!loadError && !loading && items.length === 0 ? (
        <View style={styles.emptyWrap}>
          <MaterialIcons name="receipt-long" size={36} color={muted} />
          <Text style={[styles.empty, { color: muted }]}>还没有积分记录</Text>
        </View>
      ) : null}

      {items.map(item => {
        const isGain = item.delta > 0;
        const deltaColor = item.delta === 0 ? muted : isGain ? gainColor : lossColor;
        const timeLabel = formatLedgerAt(item.created_at);
        const refTitle = ledgerItemRefTitle(item);
        const subtitleParts = [
          refTitle ? `「${refTitle}」` : null,
          item.note ? item.note : null,
        ].filter(Boolean);
        const isDeleting = deletingId === item.id;
        return (
          <Swipeable
            key={item.id}
            overshootRight={false}
            enabled={!isDeleting}
            childrenContainerStyle={{ backgroundColor: colors.background }}
            renderRightActions={() => (
              <View style={styles.swipeTrack}>
                <Pressable
                  onPress={() => onDelete(item)}
                  disabled={isDeleting}
                  style={[styles.swipeAction, { backgroundColor: colors.danger }]}>
                  {isDeleting ? (
                    <ActivityIndicator color="#fff" size="small" />
                  ) : (
                    <>
                      <MaterialIcons name="delete-outline" size={20} color="#fff" />
                      <Text style={styles.swipeText}>删除</Text>
                    </>
                  )}
                </Pressable>
              </View>
            )}>
            <AppCard style={[styles.itemCard, isDeleting ? { opacity: 0.55 } : null]}>
              <View style={styles.itemRow}>
                <View
                  style={[
                    styles.deltaBadge,
                    {
                      backgroundColor: isGain
                        ? isDark
                          ? 'rgba(52,211,153,0.16)'
                          : 'rgba(5,150,105,0.12)'
                        : isDark
                          ? 'rgba(251,113,133,0.16)'
                          : 'rgba(225,29,72,0.1)',
                    },
                  ]}>
                  <MaterialIcons
                    name={isGain ? 'arrow-upward' : 'arrow-downward'}
                    size={16}
                    color={deltaColor}
                  />
                </View>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={[styles.itemTitle, { color: colors.text }]} numberOfLines={2}>
                    {ledgerItemTitle(item)}
                  </Text>
                  {subtitleParts.length > 0 ? (
                    <Text style={[styles.itemSub, { color: muted }]} numberOfLines={2}>
                      {subtitleParts.join(' · ')}
                    </Text>
                  ) : null}
                  {timeLabel ? (
                    <Text style={[styles.itemTime, { color: muted }]}>{timeLabel}</Text>
                  ) : null}
                </View>
                <View style={styles.amountCol}>
                  <Text style={[styles.deltaText, { color: deltaColor }]}>
                    {formatDelta(item.delta)}
                  </Text>
                  <Text style={[styles.afterText, { color: muted }]}>
                    余额 {formatPoints(item.balance_after)}
                  </Text>
                </View>
              </View>
            </AppCard>
          </Swipeable>
        );
      })}

      {canLoadMore ? (
        <Pressable
          onPress={() => void loadPage(page + 1, true)}
          style={({ pressed }) => [
            styles.loadMoreBtn,
            {
              borderColor: colors.outline,
              opacity: pressed ? 0.85 : 1,
              backgroundColor: isDark ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.03)',
            },
          ]}>
          <Text style={[styles.loadMoreText, { color: accent }]}>加载更多</Text>
        </Pressable>
      ) : null}

      {loadingMore ? (
        <ActivityIndicator color={accent} style={{ marginVertical: Spacing.md }} />
      ) : null}
    </AppScreen>
  );
}
