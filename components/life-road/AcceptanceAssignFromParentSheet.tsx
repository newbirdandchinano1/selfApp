/**
 * 从上层达标清单指派：先选上层任意一层 → 再为本层起名并创建。
 */
import {
  LIFE_ROAD_ACCEPTANCE_LIST_PRIORITIES,
  LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS,
  LIFE_ROAD_ACCEPTANCE_PRIORITY_QUADRANT,
  LIFE_ROAD_ACCEPTANCE_TEXT_MAX,
  acceptanceAncestorLabels,
  findAcceptanceById,
  flattenAcceptanceForPicker,
  groupAcceptanceByPriority,
  parentLinkSectionTitle,
  resolvePriorityFromParentChain,
  type LifeRoadAcceptanceItem,
  type LifeRoadAcceptanceParentLinkMode,
  type LifeRoadAcceptancePriority,
  type LifeRoadItemNoun,
} from '@/lib/life-road/life-road-acceptance';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type AcceptanceAssignFromParentSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** 选完上层并确认本层名字后回调 */
  onConfirm: (input: { linkItemId: string; text: string }) => void;
  parentLinkMode: Exclude<LifeRoadAcceptanceParentLinkMode, null>;
  parentItems: LifeRoadAcceptanceItem[];
  itemNoun: LifeRoadItemNoun;
  /** 文案上限；默认达标清单字数 */
  textMax?: number;
  /** 「本层 / 创建」用的称呼；默认 itemNoun。周目标可传「周目标」 */
  resultLabel?: string;
  namePlaceholder?: string;
  confirmLabel?: string;
  /**
   * 已被其它条目占用的上层 id（不可再选）。
   * 重新指派时请勿把「当前这条」放进此列表。
   */
  takenParentIds?: readonly string[];
  /** 打开时预选上层（重新指派） */
  initialParentId?: string | null;
  /** 打开时预填本层名称（重新指派） */
  initialName?: string | null;
  /**
   * 溯源层：`[0]`=所选条目的直接上层树，`[1]`=再上一层。
   * 例：周目标选月达标时传 `[季清单, 年清单]`。
   */
  lineageLayers?: LifeRoadAcceptanceItem[][];
  /**
   * 仅展示「生效优先级」等于该值的上层条目（跟随年）。
   * 象限编辑器用：P1 象限只能指派最终为 P1 的上层项。
   */
  requiredPriority?: LifeRoadAcceptancePriority | null;
  ink: string;
  ink3: string;
  muted: string;
  muted2: string;
  faint: string;
  line: string;
  pine: string;
  onRoad: string;
  card: string;
  chipIdle: string;
  chipOn: string;
  inputBg: string;
};

export function AcceptanceAssignFromParentSheet({
  visible,
  onClose,
  onConfirm,
  parentLinkMode,
  parentItems,
  itemNoun,
  textMax = LIFE_ROAD_ACCEPTANCE_TEXT_MAX,
  resultLabel,
  namePlaceholder,
  confirmLabel,
  takenParentIds,
  initialParentId = null,
  initialName = null,
  lineageLayers = [],
  requiredPriority = null,
  ink,
  ink3,
  muted,
  muted2,
  faint,
  line,
  pine,
  onRoad,
  card,
  chipIdle: _chipIdle,
  chipOn,
  inputBg,
}: AcceptanceAssignFromParentSheetProps) {
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<ScrollView>(null);
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [nameDraft, setNameDraft] = useState('');
  const [keyboardInset, setKeyboardInset] = useState(0);
  const label = resultLabel?.trim() || itemNoun;
  const maxChars = Math.max(1, textMax);
  const takenSet = useMemo(() => {
    const set = new Set<string>();
    for (const id of takenParentIds ?? []) {
      const t = id?.trim();
      if (t) set.add(t);
    }
    return set;
  }, [takenParentIds]);
  const keepParentId = initialParentId?.trim() || null;

  useEffect(() => {
    if (!visible) {
      setPickedId(null);
      setNameDraft('');
      setKeyboardInset(0);
      return;
    }
    const keepId = initialParentId?.trim() || null;
    if (keepId) {
      setPickedId(keepId);
      const seed =
        (initialName ?? '').trim() ||
        findAcceptanceById(parentItems, keepId)?.text?.trim() ||
        '';
      setNameDraft([...seed].slice(0, maxChars).join(''));
    } else {
      setPickedId(null);
      setNameDraft('');
    }
  }, [visible, initialParentId, initialName, maxChars, parentItems]);

  // 与 FoldBottomSheet 同口径：垫高 sheet，避免输入法盖住命名框/确认按钮
  useEffect(() => {
    if (!visible) return;
    const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const onShow = Keyboard.addListener(showEvent, (e) => {
      setKeyboardInset(Math.max(0, e.endCoordinates.height));
    });
    const onHide = Keyboard.addListener(hideEvent, () => setKeyboardInset(0));
    return () => {
      onShow.remove();
      onHide.remove();
    };
  }, [visible]);

  /** 按 P0→P3（及旧 P4）分层；层内保留子树缩进。requiredPriority 时只留最终年优先级匹配的根项 */
  const prioritySections = useMemo(() => {
    const grandparentItems = lineageLayers[0] ?? [];
    const roots = requiredPriority
      ? parentItems.filter(
          (item) =>
            resolvePriorityFromParentChain(
              item.id,
              parentItems,
              grandparentItems,
              item.priority,
            ) === requiredPriority,
        )
      : parentItems;

    if (requiredPriority) {
      if (roots.length === 0) return [];
      return [
        {
          priority: requiredPriority,
          rows: flattenAcceptanceForPicker(roots),
        },
      ];
    }

    const grouped = groupAcceptanceByPriority(roots);
    const order: LifeRoadAcceptancePriority[] = [
      ...LIFE_ROAD_ACCEPTANCE_LIST_PRIORITIES,
      'p4',
    ];
    const sections: {
      priority: LifeRoadAcceptancePriority;
      rows: { item: LifeRoadAcceptanceItem; depth: number }[];
    }[] = [];
    for (const priority of order) {
      const layer = grouped[priority] ?? [];
      if (layer.length === 0) continue;
      sections.push({
        priority,
        rows: flattenAcceptanceForPicker(layer),
      });
    }
    return sections;
  }, [lineageLayers, parentItems, requiredPriority]);
  const hasAnyParent = prioritySections.length > 0;
  const picked = pickedId ? findAcceptanceById(parentItems, pickedId) : null;
  const section = parentLinkSectionTitle(parentLinkMode) ?? '指派自上层';
  const canCreate = Boolean(pickedId && nameDraft.trim());
  const bottomPad =
    keyboardInset > 0 ? keyboardInset : Math.max(insets.bottom, 14);

  const isTaken = (parentId: string) => takenSet.has(parentId);
  /** 已完成不可新指派；重新指派时允许保留当前这条 */
  const isDoneBlocked = (parent: LifeRoadAcceptanceItem) =>
    Boolean(parent.done) && parent.id !== keepParentId;
  const isBlocked = (parent: LifeRoadAcceptanceItem) =>
    isTaken(parent.id) || isDoneBlocked(parent);
  const blockLabel = (parent: LifeRoadAcceptanceItem) => {
    if (isDoneBlocked(parent)) return '已完成';
    if (isTaken(parent.id)) return '已指派';
    return null;
  };

  const pickParent = (parent: LifeRoadAcceptanceItem) => {
    if (isBlocked(parent)) return;
    setPickedId(parent.id);
    setNameDraft([...parent.text.trim()].slice(0, maxChars).join(''));
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    });
  };

  const submit = () => {
    const text = nameDraft.trim();
    if (!pickedId || !text) return;
    const pickedParent = findAcceptanceById(parentItems, pickedId);
    if (!pickedParent || isBlocked(pickedParent)) return;
    onConfirm({
      linkItemId: pickedId,
      text: [...text].slice(0, maxChars).join(''),
    });
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.modalRoot}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { backgroundColor: card, paddingBottom: bottomPad },
          ]}>
          <View style={[styles.handle, { backgroundColor: line }]} />
          <View style={styles.sheetHead}>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.kicker, { color: muted2 }]}>ASSIGN · 先绑定再命名</Text>
              <Text style={[styles.title, { color: ink }]}>{section}</Text>
            </View>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={{ fontSize: 13, color: muted }}>取消</Text>
            </Pressable>
          </View>

          <ScrollView
            ref={scrollRef}
            style={{ maxHeight: keyboardInset > 0 ? 280 : 480 }}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            contentContainerStyle={styles.scroll}>
            <Text style={[styles.sectionLabel, { color: muted2 }]}>
              1 · 选上层任意一条
            </Text>
            {!hasAnyParent ? (
              <Text style={{ fontSize: 12, color: faint, fontStyle: 'italic' }}>
                {requiredPriority && parentItems.length > 0
                  ? `上层没有 ${LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS[requiredPriority]} 条目可指派`
                  : '上层暂无达标清单，先去编辑上层节点'}
              </Text>
            ) : (
              <View style={styles.priorityStack}>
                {prioritySections.map(({ priority, rows }) => (
                  <View
                    key={priority}
                    style={[
                      styles.priorityBlock,
                      { borderColor: line, backgroundColor: inputBg },
                    ]}>
                    <View style={[styles.priorityHead, { borderBottomColor: line }]}>
                      <Text style={[styles.priorityCode, { color: pine }]}>
                        {LIFE_ROAD_ACCEPTANCE_PRIORITY_LABELS[priority]}
                      </Text>
                      <Text
                        style={[styles.priorityTitle, { color: ink3 }]}
                        numberOfLines={1}>
                        {LIFE_ROAD_ACCEPTANCE_PRIORITY_QUADRANT[priority]}
                      </Text>
                      <Text style={{ fontSize: 10, color: muted2 }}>
                        {rows.length}
                      </Text>
                    </View>
                    {rows.map(({ item: parent, depth }) => {
                      const on = pickedId === parent.id;
                      const blocked = isBlocked(parent);
                      const blockedLabel = blockLabel(parent);
                      const ancestors = acceptanceAncestorLabels(
                        parent,
                        lineageLayers,
                      );
                      const ancestorLine =
                        ancestors.length > 0
                          ? ancestors.map((t) => `→ ${t}`).join(' ')
                          : null;
                      return (
                        <Pressable
                          key={parent.id}
                          onPress={() => pickParent(parent)}
                          disabled={blocked}
                          accessibilityRole="button"
                          accessibilityState={{ selected: on, disabled: blocked }}
                          style={[
                            styles.parentRow,
                            {
                              paddingLeft: 10 + depth * 14,
                              borderColor: on ? pine : 'transparent',
                              backgroundColor: on ? chipOn : 'transparent',
                              opacity: blocked ? 0.45 : 1,
                            },
                          ]}>
                          <View style={{ flex: 1, minWidth: 0 }}>
                            <Text
                              style={{
                                fontSize: 13,
                                fontWeight: on ? '700' : '500',
                                color: blocked ? muted : on ? pine : ink3,
                              }}
                              numberOfLines={2}>
                              {parent.text.trim() || '未命名'}
                            </Text>
                            {ancestorLine ? (
                              <Text
                                style={{
                                  fontSize: 10,
                                  color: muted2,
                                  marginTop: 2,
                                  lineHeight: 14,
                                }}
                                numberOfLines={2}>
                                {ancestorLine}
                              </Text>
                            ) : null}
                          </View>
                          {blockedLabel ? (
                            <Text
                              style={{
                                fontSize: 11,
                                color: muted2,
                                fontWeight: '600',
                              }}>
                              {blockedLabel}
                            </Text>
                          ) : on ? (
                            <Text
                              style={{
                                fontSize: 11,
                                color: pine,
                                fontWeight: '700',
                              }}>
                              已选
                            </Text>
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>
                ))}
              </View>
            )}

            <Text style={[styles.sectionLabel, { color: muted2, marginTop: 16 }]}>
              2 · 本层{label}名称（可改）
            </Text>
            {!picked ? (
              <Text style={{ fontSize: 12, color: faint, fontStyle: 'italic' }}>
                先选上层条目，再起本层名字
              </Text>
            ) : (
              <>
                <Text style={{ fontSize: 11, color: muted2, marginBottom: 6 }} numberOfLines={2}>
                  指派自 · {picked.text.trim() || '未命名'}
                </Text>
                <TextInput
                  value={nameDraft}
                  onChangeText={(t) =>
                    setNameDraft([...t].slice(0, maxChars).join(''))
                  }
                  maxLength={maxChars}
                  placeholder={namePlaceholder ?? `${label}名称`}
                  placeholderTextColor={faint}
                  autoFocus
                  onFocus={() => {
                    requestAnimationFrame(() => {
                      scrollRef.current?.scrollToEnd({ animated: true });
                    });
                  }}
                  style={[
                    styles.nameInput,
                    { color: ink3, borderColor: line, backgroundColor: inputBg },
                  ]}
                />
              </>
            )}
          </ScrollView>

          <Pressable
            onPress={submit}
            disabled={!canCreate}
            style={({ pressed }) => [
              styles.submit,
              {
                backgroundColor: pine,
                opacity: !canCreate ? 0.4 : pressed ? 0.9 : 1,
              },
            ]}>
            <Text style={{ color: onRoad, fontSize: 14, fontWeight: '700' }}>
              {confirmLabel ?? `创建本层${label}`}
            </Text>
          </Pressable>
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
    maxHeight: '90%',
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
    paddingBottom: 12,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.6,
    marginBottom: 8,
  },
  priorityStack: { gap: 10 },
  priorityBlock: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 12,
    overflow: 'hidden',
  },
  priorityHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  priorityCode: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 0.4,
  },
  priorityTitle: {
    flex: 1,
    fontSize: 12,
    fontWeight: '600',
  },
  parentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 10,
    paddingRight: 12,
    borderLeftWidth: 2,
  },
  nameInput: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 11,
    fontSize: 14,
  },
  submit: {
    marginHorizontal: 18,
    marginTop: 4,
    marginBottom: 4,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 13,
  },
});
