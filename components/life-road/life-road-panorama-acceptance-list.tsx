/**
 * 全景只读达标清单：年 / 季 / 月节点内展示，可展开收起。
 */
import { ChevronDownIcon } from '@/components/life-road/life-road-hub-widgets';
import { type LifeRoadPalette } from '@/constants/life-road-theme';
import {
  LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS,
  acceptanceProgress,
  parseAcceptanceCriteria,
  type LifeRoadAcceptanceItem,
} from '@/lib/life-road/life-road-acceptance';
import React, { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export type LifeRoadPanoramaAcceptanceListProps = {
  lr: LifeRoadPalette;
  /** 节点 extra_data；与 items 二选一，items 优先 */
  extraData?: string | null;
  items?: LifeRoadAcceptanceItem[];
  label: string;
  /** 默认展开；月站建议 false，避免全景过长 */
  defaultExpanded?: boolean;
  style?: StyleProp<ViewStyle>;
};

function CheckMark({ color }: { color: string }) {
  return (
    <Svg width={9} height={9} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 12.5l4.5 4.5L19 7"
        stroke={color}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function AcceptanceRow({
  item,
  depth,
  lr,
}: {
  item: LifeRoadAcceptanceItem;
  depth: number;
  lr: LifeRoadPalette;
}) {
  const children = item.children ?? [];
  const pts = Number(item.reward_points) || 0;
  const meta =
    depth === 0
      ? pts > 0
        ? `${LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS[item.priority]} · +${pts}`
        : LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS[item.priority]
      : null;
  return (
    <View>
      <View style={[styles.row, { paddingLeft: 2 + depth * 10 }]}>
        <View
          style={[
            styles.check,
            item.done
              ? { borderColor: lr.sage, backgroundColor: lr.sage }
              : { borderColor: lr.line, backgroundColor: lr.paper2 },
          ]}>
          {item.done ? <CheckMark color={lr.onRoad} /> : null}
        </View>
        <Text
          style={[
            styles.rowText,
            {
              color: item.done ? lr.muted : lr.ink,
              textDecorationLine: item.done ? 'line-through' : 'none',
            },
          ]}
          numberOfLines={2}>
          {item.text.trim() || '未命名'}
        </Text>
        {meta ? (
          <Text style={[styles.meta, { color: lr.muted }]} numberOfLines={1}>
            {meta}
          </Text>
        ) : null}
      </View>
      {children.map((ch) => (
        <AcceptanceRow key={ch.id} item={ch} depth={depth + 1} lr={lr} />
      ))}
    </View>
  );
}

export function LifeRoadPanoramaAcceptanceList({
  lr,
  extraData,
  items: itemsProp,
  label,
  defaultExpanded = true,
  style,
}: LifeRoadPanoramaAcceptanceListProps) {
  const items = useMemo(
    () => itemsProp ?? parseAcceptanceCriteria(extraData),
    [extraData, itemsProp],
  );
  const progress = useMemo(() => acceptanceProgress(items), [items]);
  const [expanded, setExpanded] = useState(defaultExpanded);

  if (progress.total === 0) return null;

  return (
    <View
      style={[styles.wrap, { borderColor: lr.line, backgroundColor: lr.paper2 }, style]}
      collapsable={false}>
      <Pressable
        onPress={() => setExpanded((v) => !v)}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        accessibilityLabel={`${label} ${progress.done}/${progress.total}，${expanded ? '收起' : '展开'}`}
        style={styles.head}>
        <Text style={[styles.label, { color: lr.sage }]} numberOfLines={1}>
          {label}
        </Text>
        <Text style={[styles.count, { color: lr.ink }]}>
          {progress.done}/{progress.total}
        </Text>
        <ChevronDownIcon open={expanded} color={lr.muted} />
      </Pressable>
      {expanded ? (
        <View style={styles.list}>
          {items.map((item) => (
            <AcceptanceRow key={item.id} item={item} depth={0} lr={lr} />
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  label: {
    flex: 1,
    minWidth: 0,
    fontSize: 11,
    fontWeight: '600',
  },
  count: {
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  list: {
    paddingHorizontal: 10,
    paddingBottom: 8,
    gap: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 3,
  },
  check: {
    width: 14,
    height: 14,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    lineHeight: 17,
  },
  meta: {
    fontSize: 9,
    fontWeight: '600',
    maxWidth: 72,
  },
});
