/**
 * 道路清单四象限框体：只读展示；点某一格进入该象限的专用编辑页。
 */
import {
  LIFE_ROAD_ACCEPTANCE_PRIORITY_HINTS,
  LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS,
  LIFE_ROAD_ACCEPTANCE_PRIORITY_QUADRANT,
  acceptanceLinkLabel,
  flattenAcceptanceItems,
  groupAcceptanceByPriority,
  type LifeRoadAcceptanceItem,
  type LifeRoadAcceptancePriority,
  type LifeRoadItemNoun,
} from '@/lib/life-road/life-road-acceptance';
import React, { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

export type AcceptanceChecklistEditorProps = {
  items: LifeRoadAcceptanceItem[];
  /** 点某一象限框 → 编辑该列表 */
  onPressQuadrant: (priority: LifeRoadAcceptancePriority) => void;
  itemNoun?: LifeRoadItemNoun;
  ink2: string;
  ink3: string;
  muted: string;
  muted2: string;
  faint: string;
  line: string;
  pine: string;
  onRoad: string;
  card: string;
  checkEmpty: string;
  inputBg: string;
};

const QUADRANT_LAYOUT: {
  key: LifeRoadAcceptancePriority;
  row: 'urgent' | 'later';
  col: 'important' | 'casual';
}[] = [
  { key: 'p1', row: 'urgent', col: 'important' },
  { key: 'p2', row: 'urgent', col: 'casual' },
  { key: 'p3', row: 'later', col: 'important' },
  { key: 'p4', row: 'later', col: 'casual' },
];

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

function PreviewRow({
  item,
  depth,
  ink3,
  muted,
  muted2,
  line,
  pine,
  onRoad,
  checkEmpty,
}: {
  item: LifeRoadAcceptanceItem;
  depth: number;
  ink3: string;
  muted: string;
  muted2: string;
  line: string;
  pine: string;
  onRoad: string;
  checkEmpty: string;
}) {
  const children = item.children ?? [];
  const linkLabel = acceptanceLinkLabel(item);
  return (
    <View>
      <View style={[styles.previewRow, { paddingLeft: 2 + depth * 10 }]}>
        <View
          style={[
            styles.check,
            item.done
              ? { borderColor: pine, backgroundColor: pine }
              : { borderColor: line, backgroundColor: checkEmpty },
          ]}>
          {item.done ? <CheckMark color={onRoad} /> : null}
        </View>
        <Text
          style={[
            styles.previewText,
            {
              color: item.done ? muted : ink3,
              textDecorationLine: item.done ? 'line-through' : 'none',
            },
          ]}
          numberOfLines={2}>
          {item.text.trim() || '未命名'}
        </Text>
        {depth === 0 && linkLabel ? (
          <Text style={{ fontSize: 9, color: muted2 }} numberOfLines={1}>
            {linkLabel}
          </Text>
        ) : null}
      </View>
      {children.map((ch) => (
        <PreviewRow
          key={ch.id}
          item={ch}
          depth={depth + 1}
          ink3={ink3}
          muted={muted}
          muted2={muted2}
          line={line}
          pine={pine}
          onRoad={onRoad}
          checkEmpty={checkEmpty}
        />
      ))}
    </View>
  );
}

export function AcceptanceChecklistEditor({
  items,
  onPressQuadrant,
  itemNoun = '目标',
  ink2,
  ink3,
  muted,
  muted2,
  faint,
  line,
  pine,
  onRoad,
  card,
  checkEmpty,
  inputBg,
}: AcceptanceChecklistEditorProps) {
  const groups = useMemo(() => groupAcceptanceByPriority(items), [items]);
  const total = flattenAcceptanceItems(items).length;

  const renderCell = (row: 'urgent' | 'later', col: 'important' | 'casual') => {
    const cell = QUADRANT_LAYOUT.find((c) => c.row === row && c.col === col);
    if (!cell) return null;
    const layer = groups[cell.key];
    return (
      <Pressable
        key={cell.key}
        onPress={() => onPressQuadrant(cell.key)}
        accessibilityRole="button"
        accessibilityLabel={`编辑${LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS[cell.key]} ${LIFE_ROAD_ACCEPTANCE_PRIORITY_QUADRANT[cell.key]}`}
        style={({ pressed }) => [
          styles.cell,
          {
            borderColor: line,
            backgroundColor: card,
            opacity: pressed ? 0.92 : 1,
          },
        ]}>
        <View style={[styles.cellHead, { borderBottomColor: line }]}>
          <Text style={[styles.cellP, { color: pine }]}>
            {LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS[cell.key]}
          </Text>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.cellTitle, { color: ink3 }]} numberOfLines={1}>
              {LIFE_ROAD_ACCEPTANCE_PRIORITY_QUADRANT[cell.key]}
            </Text>
            <Text style={{ fontSize: 9, color: muted2 }} numberOfLines={1}>
              {LIFE_ROAD_ACCEPTANCE_PRIORITY_HINTS[cell.key]} · {layer.length}
            </Text>
          </View>
        </View>
        <View style={styles.cellBody}>
          {layer.length === 0 ? (
            <Text style={[styles.cellEmpty, { color: faint }]}>点此编辑</Text>
          ) : (
            layer.slice(0, 4).map((item) => (
              <PreviewRow
                key={item.id}
                item={item}
                depth={0}
                ink3={ink3}
                muted={muted}
                muted2={muted2}
                line={line}
                pine={pine}
                onRoad={onRoad}
                checkEmpty={checkEmpty}
              />
            ))
          )}
          {layer.length > 4 ? (
            <Text style={{ fontSize: 9, color: muted2, paddingHorizontal: 4 }}>
              还有 {layer.length - 4} 条…
            </Text>
          ) : null}
        </View>
      </Pressable>
    );
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.board, { borderColor: line, backgroundColor: inputBg }]}>
        <View style={styles.gridRow}>
          {renderCell('urgent', 'important')}
          {renderCell('urgent', 'casual')}
        </View>
        <View style={styles.gridRow}>
          {renderCell('later', 'important')}
          {renderCell('later', 'casual')}
        </View>
      </View>
      <Text style={{ fontSize: 10, color: muted2 }}>
        {total > 0
          ? `点某个象限框编辑该列表 · 共 ${total} 条${itemNoun}`
          : `点某个象限框开始写${itemNoun}`}
      </Text>
      {items.length === 0 ? (
        <Text style={[styles.empty, { color: ink2 }]}>
          四象限各自一份列表；点框进入专用编辑页。
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 4, marginTop: 2 },
  board: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 8,
    gap: 6,
  },
  gridRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
  },
  cell: {
    flex: 1,
    minWidth: 0,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 11,
    overflow: 'hidden',
    minHeight: 100,
  },
  cellHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  cellP: { fontSize: 12, fontWeight: '800' },
  cellTitle: { fontSize: 11, fontWeight: '700' },
  cellBody: {
    flexGrow: 1,
    paddingHorizontal: 4,
    paddingVertical: 4,
  },
  cellEmpty: {
    fontSize: 11,
    fontStyle: 'italic',
    paddingHorizontal: 6,
    paddingVertical: 8,
  },
  previewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 3,
    paddingRight: 2,
  },
  check: {
    width: 14,
    height: 14,
    borderRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  previewText: {
    flex: 1,
    minWidth: 0,
    fontSize: 11,
    lineHeight: 15,
    fontWeight: '500',
  },
  empty: { fontSize: 12, lineHeight: 18, fontStyle: 'italic', marginTop: 2 },
});
