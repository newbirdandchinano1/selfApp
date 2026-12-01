/**
 * 达标清单条目详情：四象限优先级 / 连接季月 / 子标准（不挤在主列表里）。
 */
import {
  LIFE_ROAD_ACCEPTANCE_MAX_DEPTH,
  LIFE_ROAD_ACCEPTANCE_MAX_ITEMS,
  LIFE_ROAD_ACCEPTANCE_PRIORITY_HINTS,
  LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS,
  LIFE_ROAD_ACCEPTANCE_PRIORITY_QUADRANT,
  LIFE_ROAD_ACCEPTANCE_TEXT_MAX,
  acceptanceLinkLabel,
  addChildAcceptance,
  createAcceptanceItem,
  flattenAcceptanceItems,
  removeAcceptanceById,
  updateAcceptanceById,
  type LifeRoadAcceptanceItem,
  type LifeRoadAcceptancePriority,
  type LifeRoadItemNoun,
} from '@/lib/life-road/life-road-acceptance';
import { monthLabel, quarterLabel } from '@/lib/life-road/life-road-node-model';
import React, { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

/** 2×2：紧急×重要，P1–P4 */
const PRIORITY_MATRIX: {
  key: LifeRoadAcceptancePriority;
  row: 'urgent' | 'later';
  col: 'important' | 'casual';
}[] = [
  { key: 'p1', row: 'urgent', col: 'important' },
  { key: 'p2', row: 'urgent', col: 'casual' },
  { key: 'p3', row: 'later', col: 'important' },
  { key: 'p4', row: 'later', col: 'casual' },
];

export type AcceptanceLinkMode = 'quarter' | 'month' | null;

export type AcceptanceItemDetailSheetProps = {
  visible: boolean;
  item: LifeRoadAcceptanceItem | null;
  roots: LifeRoadAcceptanceItem[];
  onChange: (next: LifeRoadAcceptanceItem[]) => void;
  onClose: () => void;
  itemNoun: LifeRoadItemNoun;
  linkMode: AcceptanceLinkMode;
  linkMonthOptions: number[];
  allowChildren: boolean;
  /** 单象限编辑页关掉「移到其他象限」 */
  showPriorityMatrix?: boolean;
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

export function AcceptanceItemDetailSheet({
  visible,
  item,
  roots,
  onChange,
  onClose,
  itemNoun,
  linkMode,
  linkMonthOptions,
  allowChildren,
  showPriorityMatrix = true,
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
}: AcceptanceItemDetailSheetProps) {
  const insets = useSafeAreaInsets();
  const [childDraft, setChildDraft] = useState('');

  if (!item) return null;

  const children = item.children ?? [];
  const canNest = allowChildren && LIFE_ROAD_ACCEPTANCE_MAX_DEPTH >= 2;
  const total = flattenAcceptanceItems(roots).length;
  const linkLabel = acceptanceLinkLabel(item);

  const addChild = () => {
    const text = childDraft.trim();
    if (!text || total >= LIFE_ROAD_ACCEPTANCE_MAX_ITEMS) return;
    onChange(
      addChildAcceptance(
        roots,
        item.id,
        createAcceptanceItem([...text].slice(0, LIFE_ROAD_ACCEPTANCE_TEXT_MAX).join('')),
      ),
    );
    setChildDraft('');
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: card, paddingBottom: Math.max(insets.bottom, 14) },
          ]}>
          <View style={[styles.handle, { backgroundColor: line }]} />
          <View style={styles.sheetHead}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.kicker, { color: muted2 }]}>DETAIL · 条目设置</Text>
              <Text style={[styles.title, { color: ink }]} numberOfLines={2}>
                {item.text.trim() || `未命名${itemNoun}`}
              </Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={{ fontSize: 13, color: muted }}>完成</Text>
            </Pressable>
          </View>

          <ScrollView
            style={{ maxHeight: 460 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scroll}>
            {showPriorityMatrix ? (
              <>
                <Text style={[styles.sectionLabel, { color: muted2 }]}>
                  移到其他象限
                </Text>
                <View style={[styles.matrixBoard, { borderColor: line, backgroundColor: inputBg }]}>
                  <View style={styles.matrixHeaderRow}>
                    <View style={styles.matrixRowLabelSlot} />
                    <Text style={[styles.matrixAxis, { color: muted2 }]}>重要</Text>
                    <Text style={[styles.matrixAxis, { color: muted2 }]}>不重要</Text>
                  </View>
                  {(['urgent', 'later'] as const).map((row) => (
                    <View key={row} style={styles.matrixGridRow}>
                      <Text style={[styles.matrixRowLabel, { color: muted2 }]}>
                        {row === 'urgent' ? '紧急' : '不紧急'}
                      </Text>
                      {(['important', 'casual'] as const).map((col) => {
                        const cell = PRIORITY_MATRIX.find(
                          (c) => c.row === row && c.col === col,
                        );
                        if (!cell) return null;
                        const on = (item.priority ?? 'p1') === cell.key;
                        return (
                          <Pressable
                            key={cell.key}
                            onPress={() =>
                              onChange(
                                updateAcceptanceById(roots, item.id, {
                                  priority: cell.key,
                                }),
                              )
                            }
                            accessibilityRole="button"
                            accessibilityState={{ selected: on }}
                            style={[
                              styles.matrixCell,
                              {
                                borderColor: on ? pine : line,
                                backgroundColor: on ? chipOn : chipIdle,
                                borderWidth: on ? 1.5 : StyleSheet.hairlineWidth,
                              },
                            ]}>
                            <Text
                              style={{
                                fontSize: 12,
                                fontWeight: on ? '800' : '600',
                                color: on ? pine : ink3,
                              }}>
                              {LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS[cell.key]}
                            </Text>
                            <Text
                              style={{
                                fontSize: 10,
                                fontWeight: on ? '700' : '500',
                                color: on ? pine : muted,
                                textAlign: 'center',
                              }}
                              numberOfLines={1}>
                              {LIFE_ROAD_ACCEPTANCE_PRIORITY_QUADRANT[cell.key]}
                            </Text>
                            <Text
                              style={{
                                fontSize: 9,
                                color: on ? pine : muted2,
                                textAlign: 'center',
                              }}>
                              {LIFE_ROAD_ACCEPTANCE_PRIORITY_HINTS[cell.key]}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View>
                  ))}
                </View>
              </>
            ) : null}

            {linkMode === 'quarter' ? (
              <>
                <Text style={[styles.sectionLabel, { color: muted2, marginTop: 16 }]}>
                  连接季度
                </Text>
                <View style={styles.chipRow}>
                  {([1, 2, 3, 4] as const).map((q) => {
                    const on = item.link_quarter === q;
                    return (
                      <Pressable
                        key={q}
                        onPress={() =>
                          onChange(
                            updateAcceptanceById(roots, item.id, {
                              link_quarter: on ? null : q,
                              link_month: null,
                            }),
                          )
                        }
                        style={[
                          styles.chip,
                          {
                            borderColor: on ? pine : line,
                            backgroundColor: on ? chipOn : chipIdle,
                          },
                        ]}>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: on ? '700' : '500',
                            color: on ? pine : muted,
                          }}>
                          {quarterLabel(q)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={{ fontSize: 11, color: muted2, marginTop: 6 }}>
                  {linkLabel ?? '未连接'}
                </Text>
              </>
            ) : null}

            {linkMode === 'month' ? (
              <>
                <Text style={[styles.sectionLabel, { color: muted2, marginTop: 16 }]}>
                  连接月份
                </Text>
                <View style={styles.chipRow}>
                  {(linkMonthOptions.length ? linkMonthOptions : [1, 2, 3]).map((m) => {
                    const on = item.link_month === m;
                    return (
                      <Pressable
                        key={m}
                        onPress={() =>
                          onChange(
                            updateAcceptanceById(roots, item.id, {
                              link_month: on ? null : m,
                              link_quarter: null,
                            }),
                          )
                        }
                        style={[
                          styles.chip,
                          {
                            borderColor: on ? pine : line,
                            backgroundColor: on ? chipOn : chipIdle,
                          },
                        ]}>
                        <Text
                          style={{
                            fontSize: 12,
                            fontWeight: on ? '700' : '500',
                            color: on ? pine : muted,
                          }}>
                          {monthLabel(m)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                <Text style={{ fontSize: 11, color: muted2, marginTop: 6 }}>
                  {linkLabel ?? '未连接'}
                </Text>
              </>
            ) : null}

            {canNest ? (
              <>
                <Text style={[styles.sectionLabel, { color: muted2, marginTop: 16 }]}>
                  子标准 · {children.length}
                </Text>
                {children.length === 0 ? (
                  <Text style={{ fontSize: 12, color: faint, fontStyle: 'italic' }}>
                    把这条{itemNoun}拆成可勾选的子标准
                  </Text>
                ) : null}
                {children.map((ch) => (
                  <View key={ch.id} style={styles.childRow}>
                    <Pressable
                      onPress={() =>
                        onChange(
                          updateAcceptanceById(roots, ch.id, { done: !ch.done }),
                        )
                      }
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: ch.done }}
                      hitSlop={6}
                      style={[
                        styles.check,
                        ch.done
                          ? { borderColor: pine, backgroundColor: pine }
                          : { borderColor: line, backgroundColor: checkEmpty },
                      ]}>
                      {ch.done ? <CheckMark color={onRoad} /> : null}
                    </Pressable>
                    <TextInput
                      value={ch.text}
                      onChangeText={(text) =>
                        onChange(
                          updateAcceptanceById(roots, ch.id, {
                            text: [...text]
                              .slice(0, LIFE_ROAD_ACCEPTANCE_TEXT_MAX)
                              .join(''),
                          }),
                        )
                      }
                      maxLength={LIFE_ROAD_ACCEPTANCE_TEXT_MAX}
                      placeholder="子标准…"
                      placeholderTextColor={faint}
                      style={[
                        styles.childInput,
                        {
                          color: ch.done ? muted : ink3,
                          textDecorationLine: ch.done ? 'line-through' : 'none',
                          backgroundColor: 'transparent',
                        },
                      ]}
                    />
                    <Pressable
                      onPress={() => onChange(removeAcceptanceById(roots, ch.id))}
                      hitSlop={8}
                      style={({ pressed }) => [
                        styles.remove,
                        pressed && { backgroundColor: clay2, opacity: 1 },
                      ]}>
                      <Text style={{ fontSize: 12, color: muted2 }}>删</Text>
                    </Pressable>
                  </View>
                ))}
                {total < LIFE_ROAD_ACCEPTANCE_MAX_ITEMS ? (
                  <View style={styles.addChildRow}>
                    <TextInput
                      value={childDraft}
                      onChangeText={setChildDraft}
                      maxLength={LIFE_ROAD_ACCEPTANCE_TEXT_MAX}
                      placeholder="加一条子标准"
                      placeholderTextColor={muted2}
                      onSubmitEditing={addChild}
                      returnKeyType="done"
                      style={[
                        styles.addChildInput,
                        {
                          color: ink3,
                          borderColor: line,
                          backgroundColor: inputBg,
                        },
                      ]}
                    />
                    <Pressable
                      onPress={addChild}
                      disabled={!childDraft.trim()}
                      style={({ pressed }) => [
                        styles.addChildBtn,
                        {
                          backgroundColor: pine,
                          opacity: !childDraft.trim() ? 0.4 : pressed ? 0.9 : 1,
                        },
                      ]}>
                      <Text style={{ color: onRoad, fontSize: 16, fontWeight: '600' }}>
                        +
                      </Text>
                    </Pressable>
                  </View>
                ) : null}
              </>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalRoot: { flex: 1, justifyContent: 'flex-end' },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(20,32,26,0.42)',
  },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    paddingTop: 8,
    maxHeight: '88%',
  },
  handle: {
    alignSelf: 'center',
    width: 36,
    height: 4,
    borderRadius: 2,
    marginBottom: 8,
  },
  sheetHead: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    paddingHorizontal: 18,
    paddingBottom: 10,
  },
  kicker: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1.2,
  },
  title: {
    marginTop: 4,
    fontSize: 16,
    fontWeight: '700',
    lineHeight: 22,
  },
  scroll: {
    paddingHorizontal: 18,
    paddingBottom: 16,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  matrixBoard: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    padding: 8,
    gap: 6,
  },
  matrixHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 2,
  },
  matrixGridRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 6,
  },
  matrixRowLabelSlot: { width: 36 },
  matrixRowLabel: {
    width: 36,
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
    alignSelf: 'center',
  },
  matrixAxis: {
    flex: 1,
    fontSize: 10,
    fontWeight: '600',
    textAlign: 'center',
  },
  matrixCell: {
    flex: 1,
    minHeight: 64,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
    paddingVertical: 8,
    gap: 2,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    minWidth: 52,
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  childRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 6,
  },
  check: {
    width: 18,
    height: 18,
    borderRadius: 5,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  childInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    lineHeight: 20,
    fontWeight: '500',
    paddingVertical: 2,
  },
  remove: {
    paddingHorizontal: 6,
    paddingVertical: 4,
    borderRadius: 6,
    opacity: 0.7,
  },
  addChildRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 8,
  },
  addChildInput: {
    flex: 1,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    fontSize: 13,
  },
  addChildBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
