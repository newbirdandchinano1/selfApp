/**
 * intake-history 纯展示（2.G.6）。
 */
// @ts-nocheck
import { HealthIntakeDeleteConfirmSheet } from '@/components/health/health-intake-delete-confirm-sheet';
import { IntakeHistoryTrendChart } from '@/components/health/intake-history-trend-chart';
import { HealthRiseIn } from '@/hooks/health/health-motion';
import {
  DATE_RANGES,
  FILTERS,
  LOAD_MORE_STEP,
  formatLocaleNum,
} from '@/hooks/health/intake-history-derived';
import type { IntakeHistoryScreenModel } from '@/hooks/health/use-intake-history-screen';
import { intakeHistoryScreenStyles as styles } from '@/screens/health/intake-history-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { SafeAreaView } from 'react-native-safe-area-context';

export function IntakeHistoryScreenView(model: IntakeHistoryScreenModel) {
  const {
    confirmDelete,
    date,
    dateRange,
    dayGroups,
    deleteConfirm,
    deletingId,
    entranceOn,
    filter,
    filterIconColor,
    filteredLines,
    firstPaintRef,
    focusYmd,
    hasMore,
    hh,
    insets,
    lines,
    listAnimKey,
    nutrients,
    performDelete,
    query,
    rangeStats,
    refreshControl,
    reload,
    router,
    searchOpen,
    setDateRange,
    setDeleteConfirm,
    setDeletingId,
    setFilter,
    setLines,
    setListAnimKey,
    setQuery,
    setSearchOpen,
    setTrendSelectedIndex,
    setVisibleCount,
    trendPoints,
    trendScrollable,
    trendSelectedIndex,
    visibleCount,
    visibleLines,
    wrapLoad,
  } = model;

    return (
    <SafeAreaView style={[styles.safe, { backgroundColor: hh.paper }]} edges={['left', 'right']}>
      <View style={[styles.header, { paddingTop: insets.top + 4, borderBottomColor: hh.line }]}>
        <Pressable
          style={styles.headerBtn}
          onPress={() => router.back()}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="返回">
          <MaterialIcons name="arrow-back" size={22} color={hh.ink} />
        </Pressable>
        <View style={styles.headerCenter}>
          <Text style={[styles.headerTitle, { color: hh.ink }]} maxFontSizeMultiplier={1.3}>
            摄入历史
          </Text>
          <Text style={[styles.headerSub, { color: hh.muted }]} maxFontSizeMultiplier={1.2}>
            HISTORY · 共 {rangeStats.totalCount} 条
          </Text>
        </View>
        <Pressable
          style={styles.headerBtn}
          onPress={() => setSearchOpen((v) => !v)}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="搜索">
          <MaterialIcons name="search" size={22} color={hh.ink} />
        </Pressable>
      </View>

      <ScrollView
        refreshControl={refreshControl}
        contentContainerStyle={[styles.scroll, { paddingBottom: 28 + Math.max(insets.bottom, 12) }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        {(searchOpen || query.length > 0) && (
          <View style={styles.searchRow}>
            <View style={[styles.searchBox, { backgroundColor: hh.card, borderColor: hh.line }]}>
              <MaterialIcons name="search" size={18} color={hh.faint} />
              <TextInput
                value={query}
                onChangeText={setQuery}
                placeholder="搜索食物、备注或 AI 评价"
                placeholderTextColor={hh.faint}
                style={[styles.searchInput, { color: hh.ink }]}
                autoFocus={searchOpen && query.length === 0}
                returnKeyType="search"
                clearButtonMode="while-editing"
              />
            </View>
            <Pressable
              style={[styles.filterRound, { backgroundColor: hh.card, borderColor: hh.line }]}
              onPress={() => setFilter((f) => (f === 'all' ? 'photo' : 'all'))}
              accessibilityRole="button"
              accessibilityLabel="切换拍照筛选">
              <MaterialIcons name="tune" size={18} color={hh.inkSoft} />
            </Pressable>
          </View>
        )}

        <View style={styles.rangeRow}>
          {DATE_RANGES.map((item) => {
            const active = dateRange === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setDateRange(item.key)}
                style={[
                  styles.rangeChip,
                  {
                    backgroundColor: active ? hh.pine : hh.card,
                    borderColor: active ? hh.pine : hh.line,
                  },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`筛选${item.label}`}>
                <Text style={[styles.rangeChipText, { color: active ? hh.onPine : hh.inkSoft }]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <IntakeHistoryTrendChart
          points={trendPoints}
          accent={nutrients.calories}
          ink={hh.ink}
          muted={hh.muted}
          card={hh.card}
          line={hh.line}
          selectedIndex={trendSelectedIndex}
          onSelectIndex={setTrendSelectedIndex}
          scrollable={trendScrollable}
        />

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
          style={styles.chipScroll}>
          {FILTERS.map((item) => {
            const active = filter === item.key;
            return (
              <Pressable
                key={item.key}
                onPress={() => setFilter(item.key)}
                style={[
                  styles.chip,
                  {
                    backgroundColor: active ? hh.pine : hh.card,
                    borderColor: active ? hh.pine : hh.line,
                  },
                ]}>
                {item.icon ? (
                  <MaterialIcons name={item.icon} size={14} color={filterIconColor(item.key, active)} />
                ) : null}
                <Text style={[styles.chipText, { color: active ? hh.onPine : hh.inkSoft }]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.statsRow}>
          {[
            { value: formatLocaleNum(rangeStats.recordCount), label: '区间记录' },
            { value: formatLocaleNum(rangeStats.avgKcal), label: '日均 kcal' },
            { value: `${rangeStats.photoPct}%`, label: '拍照来源' },
          ].map((stat) => (
            <View
              key={stat.label}
              style={[styles.statCard, { backgroundColor: hh.card, borderColor: hh.line, shadowColor: hh.shadow }]}>
              <Text style={[styles.statValue, { color: hh.ink }]}>{stat.value}</Text>
              <Text style={[styles.statLabel, { color: hh.muted }]}>{stat.label}</Text>
            </View>
          ))}
        </View>

        {focusYmd && filter === 'all' && !query ? (
          <Text style={[styles.focusHint, { color: hh.muted }]}>从首页进入 · 可浏览全部历史</Text>
        ) : null}

        {dayGroups.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: hh.card, borderColor: hh.line }]}>
            <MaterialIcons name="restaurant" size={28} color={hh.faint} />
            <Text style={[styles.emptyText, { color: hh.muted }]}>
              {lines.length === 0 ? '暂无摄入记录' : '没有符合筛选的记录'}
            </Text>
          </View>
        ) : (
          (() => {
            let staggerIndex = 0;
            return dayGroups.map((group, groupIndex) => (
              <View key={`${group.ymd}-${listAnimKey}`} style={styles.dayBlock}>
                <HealthRiseIn
                  animate={entranceOn}
                  index={groupIndex}
                  staggerMs={55}
                  duration={300}
                  fromY={8}
                >
                  <View style={styles.dayHead}>
                    <Text style={[styles.dayLabel, { color: hh.ink }]}>{group.label}</Text>
                    <Text style={[styles.daySummary, { color: hh.muted }]}>{group.summary}</Text>
                  </View>
                </HealthRiseIn>
                {group.lines.map((line, index) => {
                  const isLast = index === group.lines.length - 1;
                  const rowStagger = Math.min(staggerIndex++, 24);
                  const rowInner = (
                    <View style={styles.timelineRow}>
                      <View style={styles.timeCol}>
                        <Text style={[styles.timeText, { color: hh.muted }]}>{line.time}</Text>
                        <View style={[styles.railDot, { backgroundColor: line.iconColor }]} />
                        {!isLast ? <View style={[styles.railLine, { backgroundColor: hh.lineStrong }]} /> : null}
                      </View>
                      <View
                        style={[
                          styles.itemCard,
                          {
                            backgroundColor: hh.card,
                            borderColor: hh.line,
                            shadowColor: hh.shadow,
                          },
                        ]}>
                        <View style={[styles.itemIcon, { backgroundColor: line.iconBg }]}>
                          <MaterialIcons name={line.icon} size={18} color={line.iconColor} />
                        </View>
                        <View style={styles.itemBody}>
                          <Text style={[styles.itemTitle, { color: hh.ink }]} numberOfLines={1}>
                            {line.title}
                          </Text>
                          <Text style={[styles.itemMeta, { color: hh.muted }]} numberOfLines={1}>
                            {line.meta}
                          </Text>
                        </View>
                        <Text style={[styles.itemAmount, { color: hh.ink }]} numberOfLines={2}>
                          {line.amount}
                        </Text>
                      </View>
                    </View>
                  );

                  return (
                    <Swipeable
                      key={`${line.key}-${listAnimKey}`}
                      overshootRight={false}
                      rightThreshold={44}
                      // 入场动画放在 Swipeable 内；不透明底挡住常驻后方的删除条
                      childrenContainerStyle={{ backgroundColor: hh.paper }}
                      renderRightActions={() => (
                        <Pressable
                          onPress={() => confirmDelete(line.recordId)}
                          style={[styles.swipeDelete, { backgroundColor: '#C45C4A' }]}
                          accessibilityRole="button"
                          accessibilityLabel="删除这条记录">
                          <MaterialIcons name="delete" size={20} color="#fff" />
                          <Text style={styles.swipeDeleteText}>删除</Text>
                        </Pressable>
                      )}>
                      <HealthRiseIn
                        animate={entranceOn}
                        index={rowStagger}
                        staggerMs={30}
                        delayMs={80}
                        duration={300}
                        fromY={10}
                      >
                        <Pressable
                          onPress={() =>
                            router.push({
                              pathname: '/intake-record-detail',
                              params: {
                                recordId: line.recordId,
                                date: line.ymd,
                                metric: line.metric,
                              },
                            })
                          }
                          onLongPress={() => confirmDelete(line.recordId)}
                          delayLongPress={280}
                          style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }]}>
                          {rowInner}
                        </Pressable>
                      </HealthRiseIn>
                    </Swipeable>
                  );
                })}
              </View>
            ));
          })()
        )}

        {hasMore ? (
          <Pressable
            onPress={() => setVisibleCount((c) => c + LOAD_MORE_STEP)}
            style={[styles.loadMore, { backgroundColor: hh.cardMuted, borderColor: hh.line }]}>
            <Text style={[styles.loadMoreText, { color: hh.pine }]}>
              滚动加载更多 · 已显示 {visibleLines.length} / {filteredLines.length}
            </Text>
          </Pressable>
        ) : filteredLines.length > 0 ? (
          <Text style={[styles.endHint, { color: hh.faint }]}>
            已显示全部 {filteredLines.length} 条
          </Text>
        ) : null}

        <View style={styles.footerHint}>
          <MaterialIcons name="schedule" size={13} color={hh.faint} />
          <Text style={[styles.footerHintText, { color: hh.faint }]}>
            左滑或长按任意记录可删除；删除后重算当天总量与积分
          </Text>
        </View>
      </ScrollView>

      <HealthIntakeDeleteConfirmSheet
        visible={deleteConfirm != null}
        preview={
          deleteConfirm
            ? {
                title: deleteConfirm.title,
                detail: deleteConfirm.detail,
                icon: deleteConfirm.icon,
                iconColor: deleteConfirm.iconColor,
              }
            : null
        }
        confirming={deletingId != null}
        onClose={() => {
          if (deletingId) return;
          setDeleteConfirm(null);
        }}
        onConfirm={() => {
          void performDelete();
        }}
      />
    </SafeAreaView>
  );
}
