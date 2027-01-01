/**
 * 单象限达标清单专用编辑 UI（任务树列表，非四象限框体）。
 * 有上层时：先指派上层条目，再为本层起名创建；无上层（年）才自由添加。
 */
import {
  LIFE_ROAD_ACCEPTANCE_MAX_DEPTH,
  LIFE_ROAD_ACCEPTANCE_MAX_ITEMS,
  LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS,
  LIFE_ROAD_ACCEPTANCE_PRIORITY_QUADRANT,
  LIFE_ROAD_ACCEPTANCE_TEXT_MAX,
  acceptanceLinkLabel,
  createAcceptanceItem,
  findAcceptanceById,
  flattenAcceptanceItems,
  parentLinkSectionTitle,
  resolvePriorityFromParentChain,
  removeAcceptanceById,
  updateAcceptanceById,
  type LifeRoadAcceptanceItem,
  type LifeRoadAcceptanceParentLinkMode,
  type LifeRoadAcceptancePriority,
  type LifeRoadItemNoun,
} from '@/lib/life-road/life-road-acceptance';
import React, { useMemo, useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AcceptanceAssignFromParentSheet } from './AcceptanceAssignFromParentSheet';
import { AcceptanceItemDetailSheet } from './AcceptanceItemDetailSheet';

export type AcceptancePriorityListEditorProps = {
  priority: LifeRoadAcceptancePriority;
  items: LifeRoadAcceptanceItem[];
  onChange: (next: LifeRoadAcceptanceItem[]) => void;
  itemNoun?: LifeRoadItemNoun;
  parentLinkMode?: LifeRoadAcceptanceParentLinkMode;
  parentItems?: LifeRoadAcceptanceItem[];
  /** 再上一层溯源（如月←季时传年清单） */
  lineageLayers?: LifeRoadAcceptanceItem[][];
  allowChildren?: boolean;
  ink: string;
  ink3: string;
  muted: string;
  muted2: string;
  faint: string;
  line: string;
  pine: string;
  onRoad: string;
  clay2: string;
  card: string;
  checkEmpty: string;
  chipIdle: string;
  chipOn: string;
  inputBg: string;
};

function RemoveIcon({ color }: { color: string }) {
  return (
    <Svg width={10} height={10} viewBox="0 0 24 24" fill="none">
      <Path
        d="M5 5l14 14M19 5L5 19"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
      />
    </Svg>
  );
}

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

type RowProps = {
  item: LifeRoadAcceptanceItem;
  depth: number;
  roots: LifeRoadAcceptanceItem[];
  onChange: (next: LifeRoadAcceptanceItem[]) => void;
  onOpenDetail: (id: string) => void;
  itemNoun: LifeRoadItemNoun;
  showDetail: boolean;
  parentItems: LifeRoadAcceptanceItem[];
  ink3: string;
  muted: string;
  muted2: string;
  faint: string;
  line: string;
  pine: string;
  onRoad: string;
  clay2: string;
  checkEmpty: string;
  chipIdle: string;
};

function TreeRow({
  item,
  depth,
  roots,
  onChange,
  onOpenDetail,
  itemNoun,
  showDetail,
  parentItems,
  ink3,
  muted,
  muted2,
  faint,
  line,
  pine,
  onRoad,
  clay2,
  checkEmpty,
  chipIdle,
}: RowProps) {
  const children = item.children ?? [];
  const childCount = children.length;
  const linkLabel = acceptanceLinkLabel(item, parentItems);
  const padLeft = 4 + depth * 16;

  return (
    <View>
      <View style={[styles.row, { paddingLeft: padLeft }]}>
        <Pressable
          onPress={() =>
            onChange(updateAcceptanceById(roots, item.id, { done: !item.done }))
          }
          accessibilityRole="checkbox"
          accessibilityState={{ checked: item.done }}
          hitSlop={6}
          style={[
            styles.check,
            item.done
              ? { borderColor: pine, backgroundColor: pine }
              : { borderColor: line, backgroundColor: checkEmpty },
          ]}>
          {item.done ? <CheckMark color={onRoad} /> : null}
        </Pressable>
        <TextInput
          value={item.text}
          onChangeText={(text) =>
            onChange(
              updateAcceptanceById(roots, item.id, {
                text: [...text].slice(0, LIFE_ROAD_ACCEPTANCE_TEXT_MAX).join(''),
              }),
            )
          }
          maxLength={LIFE_ROAD_ACCEPTANCE_TEXT_MAX}
          placeholder={depth > 0 ? '子标准…' : `写一条${itemNoun}…`}
          placeholderTextColor={faint}
          style={[
            styles.input,
            {
              color: item.done ? muted : ink3,
              textDecorationLine: item.done ? 'line-through' : 'none',
            },
          ]}
        />
        {depth === 0 && linkLabel ? (
          <Text
            style={[styles.linkHint, { color: muted2, borderColor: line, backgroundColor: chipIdle }]}
            numberOfLines={1}>
            {linkLabel}
          </Text>
        ) : null}
        {depth === 0 && showDetail ? (
          <Pressable
            onPress={() => onOpenDetail(item.id)}
            hitSlop={4}
            style={[styles.metaChip, { borderColor: line, backgroundColor: chipIdle }]}>
            <Text style={{ fontSize: 10, color: muted2 }}>
              {childCount > 0 ? `子 ${childCount}` : '设置'}
            </Text>
          </Pressable>
        ) : null}
        <Pressable
          onPress={() => onChange(removeAcceptanceById(roots, item.id))}
          hitSlop={8}
          style={({ pressed }) => [
            styles.remove,
            pressed && { backgroundColor: clay2, opacity: 1 },
          ]}>
          <RemoveIcon color={muted2} />
        </Pressable>
      </View>
      {children.map((ch) => (
        <TreeRow
          key={ch.id}
          item={ch}
          depth={depth + 1}
          roots={roots}
          onChange={onChange}
          onOpenDetail={onOpenDetail}
          itemNoun={itemNoun}
          showDetail={showDetail}
          parentItems={parentItems}
          ink3={ink3}
          muted={muted}
          muted2={muted2}
          faint={faint}
          line={line}
          pine={pine}
          onRoad={onRoad}
          clay2={clay2}
          checkEmpty={checkEmpty}
          chipIdle={chipIdle}
        />
      ))}
    </View>
  );
}

export function AcceptancePriorityListEditor({
  priority,
  items,
  onChange,
  itemNoun = '目标',
  parentLinkMode = null,
  parentItems = [],
  lineageLayers = [],
  allowChildren = false,
  ink,
  ink3,
  muted,
  muted2,
  faint,
  line,
  pine,
  onRoad,
  clay2,
  card,
  checkEmpty,
  chipIdle,
  chipOn,
  inputBg,
}: AcceptancePriorityListEditorProps) {
  const [draft, setDraft] = useState('');
  const [detailId, setDetailId] = useState<string | null>(null);
  const [assignOpen, setAssignOpen] = useState(false);
  const total = flattenAcceptanceItems(items).length;
  const detailItem = useMemo(
    () => (detailId ? findAcceptanceById(items, detailId) : null),
    [detailId, items],
  );
  const canNest = allowChildren && LIFE_ROAD_ACCEPTANCE_MAX_DEPTH >= 2;
  /** 设置仅用于子标准等；指派在「从上层创建」完成 */
  const showDetail = canNest;
  const canAdd = total < LIFE_ROAD_ACCEPTANCE_MAX_ITEMS;
  const assignFromParent = parentLinkMode != null;
  const assignTitle = parentLinkSectionTitle(parentLinkMode) ?? '从上层指派';

  const addRootFree = () => {
    if (!canAdd || assignFromParent) return;
    const text = draft.trim();
    if (!text) return;
    onChange([
      ...items,
      createAcceptanceItem(
        [...text].slice(0, LIFE_ROAD_ACCEPTANCE_TEXT_MAX).join(''),
        priority,
      ),
    ]);
    setDraft('');
  };

  const addRootFromParent = (input: { linkItemId: string; text: string }) => {
    if (!canAdd) return;
    const nextPriority = resolvePriorityFromParentChain(
      input.linkItemId,
      parentItems,
      lineageLayers[0] ?? [],
      priority,
    );
    // 本象限只接收同优先级（最终年）上层；不一致则丢弃（应由筛选拦住）
    if (nextPriority !== priority) return;
    onChange([
      ...items,
      createAcceptanceItem(input.text, nextPriority, {
        link_item_id: input.linkItemId,
      }),
    ]);
  };

  return (
    <View style={styles.wrap}>
      <View style={[styles.hero, { borderColor: line, backgroundColor: card }]}>
        <Text style={[styles.heroP, { color: pine }]}>
          {LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS[priority]}
        </Text>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[styles.heroTitle, { color: ink }]}>
            {LIFE_ROAD_ACCEPTANCE_PRIORITY_QUADRANT[priority]}
          </Text>
          <Text style={{ fontSize: 11, color: muted2, marginTop: 2 }}>
            {assignFromParent
              ? `本象限 · 优先级跟随年 · ${total} 条`
              : `本象限 · ${itemNoun}任务树 · ${total} 条`}
          </Text>
        </View>
      </View>

      <View style={[styles.listCard, { borderColor: line, backgroundColor: card }]}>
        {items.length === 0 ? (
          <Text style={[styles.empty, { color: faint }]}>
            {assignFromParent
              ? `暂无。先从同优先级上层指派，再为本层起名。`
              : `暂无。在下方添加本象限的${itemNoun}。`}
          </Text>
        ) : (
          items.map((item) => (
            <TreeRow
              key={item.id}
              item={item}
              depth={0}
              roots={items}
              onChange={onChange}
              onOpenDetail={setDetailId}
              itemNoun={itemNoun}
              showDetail={showDetail}
              parentItems={parentItems}
              ink3={ink3}
              muted={muted}
              muted2={muted2}
              faint={faint}
              line={line}
              pine={pine}
              onRoad={onRoad}
              clay2={clay2}
              checkEmpty={checkEmpty}
              chipIdle={chipIdle}
            />
          ))
        )}

        {canAdd && assignFromParent && parentLinkMode ? (
          <Pressable
            onPress={() => setAssignOpen(true)}
            style={({ pressed }) => [
              styles.assignBtn,
              {
                borderColor: pine,
                backgroundColor: chipOn,
                opacity: pressed ? 0.9 : 1,
              },
            ]}>
            <Text style={{ fontSize: 13, fontWeight: '700', color: pine }}>
              + {assignTitle}
            </Text>
            <Text style={{ fontSize: 11, color: muted2, marginTop: 2 }}>
              仅可选同优先级上层（最终与年一致）
            </Text>
          </Pressable>
        ) : null}

        {canAdd && !assignFromParent ? (
          <View style={styles.addRow}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              maxLength={LIFE_ROAD_ACCEPTANCE_TEXT_MAX}
              placeholder={`加一条${itemNoun}`}
              placeholderTextColor={muted2}
              onSubmitEditing={addRootFree}
              returnKeyType="done"
              style={[
                styles.addInput,
                { color: ink3, borderColor: line, backgroundColor: inputBg },
              ]}
            />
            <Pressable
              onPress={addRootFree}
              disabled={!draft.trim()}
              style={({ pressed }) => [
                styles.addBtn,
                {
                  backgroundColor: pine,
                  opacity: !draft.trim() ? 0.4 : pressed ? 0.9 : 1,
                },
              ]}>
              <Text style={{ color: onRoad, fontSize: 18, fontWeight: '600' }}>+</Text>
            </Pressable>
          </View>
        ) : null}

        {!canAdd ? (
          <Text style={{ fontSize: 11, color: faint, marginTop: 8 }}>
            已达上限 {LIFE_ROAD_ACCEPTANCE_MAX_ITEMS} 条
          </Text>
        ) : null}
      </View>

      {showDetail ? (
        <Text style={{ fontSize: 10, color: muted2 }}>点「设置」可改子标准</Text>
      ) : null}

      {assignFromParent && parentLinkMode ? (
        <AcceptanceAssignFromParentSheet
          visible={assignOpen}
          onClose={() => setAssignOpen(false)}
          onConfirm={addRootFromParent}
          parentLinkMode={parentLinkMode}
          parentItems={parentItems}
          lineageLayers={lineageLayers}
          requiredPriority={priority}
          itemNoun={itemNoun}
          ink={ink}
          ink3={ink3}
          muted={muted}
          muted2={muted2}
          faint={faint}
          line={line}
          pine={pine}
          onRoad={onRoad}
          card={card}
          chipIdle={chipIdle}
          chipOn={chipOn}
          inputBg={inputBg}
        />
      ) : null}

      <AcceptanceItemDetailSheet
        visible={detailId != null && detailItem != null}
        item={detailItem}
        roots={items}
        onChange={onChange}
        onClose={() => setDetailId(null)}
        itemNoun={itemNoun}
        parentLinkMode={parentLinkMode}
        parentItems={parentItems}
        allowChildren={allowChildren}
        showPriorityMatrix={false}
        ink={ink}
        ink3={ink3}
        muted={muted}
        muted2={muted2}
        faint={faint}
        line={line}
        pine={pine}
        onRoad={onRoad}
        clay2={clay2}
        card={card}
        checkEmpty={checkEmpty}
        chipIdle={chipIdle}
        chipOn={chipOn}
        inputBg={inputBg}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 12 },
  hero: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  heroP: { fontSize: 22, fontWeight: '800', letterSpacing: 0.5 },
  heroTitle: { fontSize: 15, fontWeight: '700' },
  listCard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 10,
    paddingVertical: 10,
    gap: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 8,
    paddingRight: 4,
  },
  check: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '500',
    paddingVertical: 2,
  },
  linkHint: {
    maxWidth: 72,
    fontSize: 10,
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  metaChip: {
    minWidth: 36,
    maxWidth: 72,
    paddingHorizontal: 7,
    paddingVertical: 5,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    gap: 1,
  },
  remove: {
    width: 24,
    height: 24,
    borderRadius: 7,
    alignItems: 'center',
    justifyContent: 'center',
    opacity: 0.55,
  },
  assignBtn: {
    marginTop: 10,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    alignItems: 'flex-start',
  },
  addRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 10,
  },
  addInput: {
    flex: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
  },
  addBtn: {
    width: 40,
    height: 40,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    fontSize: 13,
    fontStyle: 'italic',
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
});
