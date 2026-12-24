/**
 * 复盘详情：月达标清单只读列表（P0–P3 分层；含子任务）。
 */
import {
  LIFE_ROAD_ACCEPTANCE_LIST_PRIORITIES,
  LIFE_ROAD_ACCEPTANCE_PRIORITY_HINTS,
  LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS,
  LIFE_ROAD_ACCEPTANCE_PRIORITY_QUADRANT,
  groupAcceptanceByPriority,
  flattenAcceptanceItems,
  parsePriority,
  type LifeRoadAcceptanceItem,
  type LifeRoadAcceptancePriority,
} from '@/lib/life-road/life-road-acceptance';
import type { ReviewLifeRoadAcceptanceItem } from '@/lib/review/review-life-road-facts';
import { useFoldTheme } from '@/components/review/fold-ui';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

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

function toLifeRoadItems(items: ReviewLifeRoadAcceptanceItem[]): LifeRoadAcceptanceItem[] {
  return items.map((it) => ({
    id: it.id,
    text: it.text,
    done: it.done,
    priority: parsePriority(it.priority),
    children: it.children?.length ? toLifeRoadItems(it.children) : [],
  }));
}

function PreviewRow({
  item,
  depth,
}: {
  item: LifeRoadAcceptanceItem;
  depth: number;
}) {
  const { fold } = useFoldTheme();
  const children = item.children ?? [];
  return (
    <View>
      <View style={[styles.row, { paddingLeft: 2 + depth * 10 }]}>
        <View
          style={[
            styles.check,
            item.done
              ? { borderColor: fold.pine, backgroundColor: fold.pine }
              : { borderColor: fold.line, backgroundColor: fold.paper2 },
          ]}>
          {item.done ? <CheckMark color={fold.onPineButton} /> : null}
        </View>
        <Text
          style={[
            styles.rowText,
            {
              color: item.done ? fold.muted : fold.ink2,
              textDecorationLine: item.done ? 'line-through' : 'none',
            },
          ]}
          numberOfLines={2}
          maxFontSizeMultiplier={1.3}>
          {item.text.trim() || '未命名'}
        </Text>
      </View>
      {children.map((ch) => (
        <PreviewRow key={ch.id} item={ch} depth={depth + 1} />
      ))}
    </View>
  );
}

function PriorityLayer({
  priority,
  layer,
}: {
  priority: LifeRoadAcceptancePriority;
  layer: LifeRoadAcceptanceItem[];
}) {
  const { fold } = useFoldTheme();
  if (layer.length === 0) return null;
  return (
    <View style={[styles.layer, { borderColor: fold.line, backgroundColor: fold.paper2 }]}>
      <View style={[styles.layerHead, { borderBottomColor: fold.line }]}>
        <Text style={[styles.layerP, { color: fold.pine }]} maxFontSizeMultiplier={1.2}>
          {LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS[priority]}
        </Text>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.layerTitle, { color: fold.ink2 }]} numberOfLines={1} maxFontSizeMultiplier={1.25}>
            {LIFE_ROAD_ACCEPTANCE_PRIORITY_QUADRANT[priority]}
          </Text>
          <Text style={{ fontSize: 9, color: fold.muted }} numberOfLines={1} maxFontSizeMultiplier={1.2}>
            {LIFE_ROAD_ACCEPTANCE_PRIORITY_HINTS[priority]} · {layer.length}
          </Text>
        </View>
      </View>
      <View style={styles.layerBody}>
        {layer.map((item) => (
          <PreviewRow key={item.id} item={item} depth={0} />
        ))}
      </View>
    </View>
  );
}

export function ReviewLifeRoadAcceptanceList({
  items,
}: {
  items: ReviewLifeRoadAcceptanceItem[];
}) {
  const { fold } = useFoldTheme();
  const lifeItems = useMemo(() => toLifeRoadItems(items), [items]);
  const groups = useMemo(() => groupAcceptanceByPriority(lifeItems), [lifeItems]);
  const total = flattenAcceptanceItems(lifeItems).length;
  const done = flattenAcceptanceItems(lifeItems).filter((i) => i.done).length;

  if (total === 0) {
    return (
      <View style={[styles.wrap, { borderColor: fold.line, backgroundColor: fold.card }]}>
        <Text style={[styles.headTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
          月达标清单
        </Text>
        <Text style={[styles.empty, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
          本月尚未写下达标任务。可在「我的道路」月目标里编辑。
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.wrap, { borderColor: fold.line, backgroundColor: fold.card }]}>
      <View style={styles.headRow}>
        <Text style={[styles.headTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.3}>
          月达标清单
        </Text>
        <Text style={[styles.headRight, { color: fold.muted }]} maxFontSizeMultiplier={1.2}>
          {done}/{total}
        </Text>
      </View>
      <View style={styles.layers}>
        {LIFE_ROAD_ACCEPTANCE_LIST_PRIORITIES.map((priority) => (
          <PriorityLayer key={priority} priority={priority} layer={groups[priority]} />
        ))}
        {groups.p4.length > 0 ? <PriorityLayer priority="p4" layer={groups.p4} /> : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
    gap: 10,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  headTitle: { fontSize: 14, fontWeight: '700' },
  headRight: { fontSize: 11 },
  empty: { fontSize: 12, lineHeight: 18 },
  layers: { gap: 8 },
  layer: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  layerHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  layerP: { fontSize: 11, fontWeight: '800', width: 24 },
  layerTitle: { fontSize: 12, fontWeight: '600' },
  layerBody: { paddingVertical: 6, paddingHorizontal: 8, gap: 2 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingVertical: 5,
  },
  check: {
    width: 16,
    height: 16,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  rowText: { flex: 1, fontSize: 13, lineHeight: 18, minWidth: 0 },
});
