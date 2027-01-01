/**
 * 复盘任务 · 某日三类任务完成情况 + 列表（青蛙 / 待办 / 习惯）。
 * 供周月图表点选详情、首页维度卡共用。
 */
import { useFoldTheme } from '@/components/review/fold-ui';
import type { ReviewDayFactItem } from '@/lib/review/review-day-facts';
import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

const KIND_ORDER: ReviewDayFactItem['kind'][] = ['frog', 'todo', 'habit'];

function kindLabel(kind: ReviewDayFactItem['kind']): string {
  if (kind === 'frog') return '青蛙';
  if (kind === 'habit') return '习惯';
  return '待办';
}

function progressOf(items: ReviewDayFactItem[]): { done: number; total: number } {
  return { done: items.filter(i => i.done).length, total: items.length };
}

function DayKindMini({
  label,
  done,
  total,
}: {
  label: string;
  done: number;
  total: number;
}) {
  const { fold } = useFoldTheme();
  return (
    <View style={[styles.kindMini, { backgroundColor: fold.card }]}>
      <Text style={[styles.kindMiniValue, { color: fold.ink }]} maxFontSizeMultiplier={1.2}>
        {done}/{total}
      </Text>
      <Text style={[styles.kindMiniLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
        {label}
      </Text>
    </View>
  );
}

function DayItemRow({ item, last }: { item: ReviewDayFactItem; last?: boolean }) {
  const { fold } = useFoldTheme();
  const done = item.done;
  const status =
    item.kind === 'habit'
      ? done
        ? item.count && item.count > 1
          ? `已打卡 ×${item.count}`
          : '已打卡'
        : '未打卡'
      : done
        ? '已完成'
        : '未完成';

  return (
    <View
      style={[styles.itemRow, last ? styles.itemRowLast : { borderBottomColor: fold.line }]}>
      <View style={[styles.itemIcon, { backgroundColor: fold.card }]}>
        <Text
          style={[styles.itemIconText, { color: done ? fold.sage : fold.muted }]}
          maxFontSizeMultiplier={1.1}>
          {done ? '✓' : '○'}
        </Text>
      </View>
      <View style={styles.itemMain}>
        <Text
          style={[styles.itemTitle, { color: fold.ink2 }]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.25}>
          {item.title}
        </Text>
        <Text
          style={[styles.itemSub, { color: fold.muted }]}
          numberOfLines={1}
          maxFontSizeMultiplier={1.15}>
          {kindLabel(item.kind)}
        </Text>
      </View>
      <Text
        style={[styles.itemStatus, { color: done ? fold.sage : fold.ink2 }]}
        maxFontSizeMultiplier={1.2}>
        {status}
      </Text>
    </View>
  );
}

export function ReviewTasksDayBreakdownPanel({
  title,
  done,
  total,
  pct,
  frogs,
  todos,
  habits,
  loading,
  hasBreakdown,
  onClear,
  emptyText = '当天暂无安排任务',
}: {
  title: string;
  done: number;
  total: number;
  pct: number;
  frogs: ReviewDayFactItem[];
  todos: ReviewDayFactItem[];
  habits: ReviewDayFactItem[];
  loading: boolean;
  hasBreakdown: boolean;
  onClear: () => void;
  emptyText?: string;
}) {
  const { fold } = useFoldTheme();
  const hasWork = total > 0 || hasBreakdown;
  const frogProg = progressOf(frogs);
  const todoProg = progressOf(todos);
  const habitProg = progressOf(habits);
  const groups = KIND_ORDER.map(kind => ({
    kind,
    title: kindLabel(kind),
    items: kind === 'frog' ? frogs : kind === 'todo' ? todos : habits,
  })).filter(g => g.items.length > 0);

  return (
    <View style={[styles.panel, { backgroundColor: fold.paper2 }]}>
      <View style={styles.head}>
        <Text style={[styles.headTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
          {title}
        </Text>
        <Pressable
          onPress={onClear}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="关闭当日详情">
          <Text style={[styles.headClose, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            收起
          </Text>
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={fold.pine} />
          <Text style={[styles.empty, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
            加载当日任务…
          </Text>
        </View>
      ) : !hasWork ? (
        <Text style={[styles.empty, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
          {emptyText}
        </Text>
      ) : (
        <View style={styles.body}>
          <View style={styles.rateRow}>
            <View style={[styles.rateDot, { backgroundColor: '#5F8A6E' }]} />
            <Text style={[styles.rateLabel, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
              完成率
            </Text>
            <Text style={[styles.rateValue, { color: fold.ink2 }]} maxFontSizeMultiplier={1.2}>
              {done} / {total} 项
            </Text>
            <Text style={[styles.ratePct, { color: fold.ink }]} maxFontSizeMultiplier={1.2}>
              {pct}%
            </Text>
          </View>

          <View style={styles.kindMiniRow}>
            <DayKindMini label="青蛙" done={frogProg.done} total={frogProg.total} />
            <DayKindMini label="待办" done={todoProg.done} total={todoProg.total} />
            <DayKindMini label="习惯" done={habitProg.done} total={habitProg.total} />
          </View>

          {hasBreakdown ? (
            <View style={styles.itemGroups}>
              {groups.map((group, gi) => (
                <View key={group.kind} style={styles.itemGroup}>
                  <View style={styles.itemGroupHead}>
                    <Text
                      style={[styles.itemGroupTitle, { color: fold.ink }]}
                      maxFontSizeMultiplier={1.2}>
                      {group.title}
                    </Text>
                    <Text
                      style={[styles.itemGroupCount, { color: fold.muted }]}
                      maxFontSizeMultiplier={1.15}>
                      {group.items.filter(i => i.done).length}/{group.items.length}
                    </Text>
                  </View>
                  {group.items.map((item, i) => (
                    <DayItemRow
                      key={`${group.kind}-${item.id}`}
                      item={item}
                      last={gi === groups.length - 1 && i === group.items.length - 1}
                    />
                  ))}
                </View>
              ))}
            </View>
          ) : (
            <Text style={[styles.empty, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
              未能加载当日任务列表
            </Text>
          )}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    marginTop: 11,
    paddingVertical: 10,
    paddingHorizontal: 11,
    borderRadius: 10,
    gap: 8,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  headTitle: { fontSize: 11, fontWeight: '700' },
  headClose: { fontSize: 10, fontWeight: '600' },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  empty: { fontSize: 10, lineHeight: 15 },
  body: { gap: 10 },
  rateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  rateDot: { width: 6, height: 6, borderRadius: 3 },
  rateLabel: { width: 56, fontSize: 10 },
  rateValue: {
    flex: 1,
    fontSize: 10,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  ratePct: {
    minWidth: 48,
    fontSize: 10,
    fontWeight: '700',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  kindMiniRow: {
    flexDirection: 'row',
    gap: 6,
  },
  kindMini: {
    flex: 1,
    borderRadius: 9,
    paddingVertical: 8,
    paddingHorizontal: 8,
  },
  kindMiniValue: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    marginBottom: 2,
  },
  kindMiniLabel: { fontSize: 9 },
  itemGroups: { gap: 8 },
  itemGroup: { gap: 0 },
  itemGroupHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 2,
  },
  itemGroupTitle: { fontSize: 10, fontWeight: '700' },
  itemGroupCount: { fontSize: 9, fontVariant: ['tabular-nums'] },
  itemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  itemRowLast: {
    borderBottomWidth: 0,
    paddingBottom: 0,
  },
  itemIcon: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemIconText: { fontSize: 12, fontWeight: '700' },
  itemMain: { flex: 1, minWidth: 0 },
  itemTitle: { fontSize: 10, fontWeight: '700', marginBottom: 2 },
  itemSub: { fontSize: 9 },
  itemStatus: { fontSize: 10, fontWeight: '600', flexShrink: 0 },
});
