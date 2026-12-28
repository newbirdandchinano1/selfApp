/**
 * 菜谱食材紧凑输入：名称 / 用量 / 备注一行三列。
 * 行数裁剪纯函数在 `@/lib/home/recipe-form-helpers`（Hook 用）；本文件自持 UI 侧常量以免 UI→Data。
 */
import { MaterialIcons } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export const RECIPE_INGREDIENT_NAME_MAX = 200;
export const RECIPE_INGREDIENT_AMOUNT_MAX = 200;
export const RECIPE_INGREDIENT_REMARK_MAX = 200;
export const RECIPE_INGREDIENTS_MAX = 80;

export type IngredientRow = {
  name: string;
  amount: string;
  remark?: string;
};

const EMPTY_ROW: IngredientRow = { name: '', amount: '', remark: '' };

type Props = {
  rows: IngredientRow[];
  onChange: (rows: IngredientRow[]) => void;
  textColor: string;
  outlineColor: string;
  borderColor: string;
  inputBg: string;
  primary: string;
  /** 隐藏内置标题（外层 section 已有标题时用） */
  hideChrome?: boolean;
};

function clampName(value: string): string {
  return value.length > RECIPE_INGREDIENT_NAME_MAX
    ? value.slice(0, RECIPE_INGREDIENT_NAME_MAX)
    : value;
}

function clampAmount(value: string): string {
  return value.length > RECIPE_INGREDIENT_AMOUNT_MAX
    ? value.slice(0, RECIPE_INGREDIENT_AMOUNT_MAX)
    : value;
}

function clampRemark(value: string): string {
  return value.length > RECIPE_INGREDIENT_REMARK_MAX
    ? value.slice(0, RECIPE_INGREDIENT_REMARK_MAX)
    : value;
}

export function ensureMinIngredientRows(rows: IngredientRow[]): IngredientRow[] {
  return rows.length > 0 ? rows : [{ ...EMPTY_ROW }];
}

export function trimIngredientRows(rows: IngredientRow[]): IngredientRow[] {
  return rows
    .map(r => {
      const item: IngredientRow = { name: r.name.trim(), amount: r.amount.trim() };
      const remark = (r.remark ?? '').trim();
      if (remark) item.remark = remark;
      return item;
    })
    .filter(r => r.name.length > 0);
}

export function IngredientInputs({
  rows,
  onChange,
  textColor,
  outlineColor,
  borderColor,
  inputBg,
  primary,
  hideChrome = false,
}: Props) {
  const safeRows = ensureMinIngredientRows(rows);

  const setField = useCallback(
    (index: number, field: keyof IngredientRow, value: string) => {
      const next = safeRows.map((row, i) => {
        if (i !== index) return row;
        if (field === 'name') return { ...row, name: clampName(value) };
        if (field === 'amount') return { ...row, amount: clampAmount(value) };
        return { ...row, remark: clampRemark(value) };
      });
      const row = next[index];
      const isLast = index === next.length - 1;
      const hasContent = row.name.trim() || row.amount.trim() || (row.remark ?? '').trim();
      if (isLast && hasContent && next.length < RECIPE_INGREDIENTS_MAX) {
        next.push({ ...EMPTY_ROW });
      }
      onChange(next);
    },
    [onChange, safeRows],
  );

  const removeRow = useCallback(
    (index: number) => {
      if (safeRows.length <= 1) {
        onChange([{ ...EMPTY_ROW }]);
        return;
      }
      const next = safeRows.filter((_, i) => i !== index);
      onChange(ensureMinIngredientRows(next));
    },
    [onChange, safeRows],
  );

  const addRow = useCallback(() => {
    if (safeRows.length >= RECIPE_INGREDIENTS_MAX) return;
    const last = safeRows[safeRows.length - 1];
    if (!last?.name.trim() && !last?.amount.trim() && !(last?.remark ?? '').trim()) return;
    onChange([...safeRows, { ...EMPTY_ROW }]);
  }, [onChange, safeRows]);

  return (
    <View style={styles.wrap}>
      {!hideChrome ? (
        <>
          <Text style={[styles.label, { color: outlineColor }]}>食材</Text>
          <Text style={[styles.hint, { color: outlineColor }]}>
            名称、用量、备注并排填写；填满末行后自动出现下一项
          </Text>
        </>
      ) : null}
      <View style={styles.head}>
        <Text style={[styles.headCell, styles.headName, { color: outlineColor }]}>名称</Text>
        <Text style={[styles.headCell, styles.headAmount, { color: outlineColor }]}>用量</Text>
        <Text style={[styles.headCell, styles.headRemark, { color: outlineColor }]}>备注</Text>
        <View style={styles.headAction} />
      </View>
      <View style={styles.list}>
        {safeRows.map((row, index) => {
          const canRemove =
            safeRows.length > 1 ||
            row.name.trim().length > 0 ||
            row.amount.trim().length > 0 ||
            (row.remark ?? '').trim().length > 0;
          return (
            <View key={`ing-${index}`} style={styles.row}>
              <TextInput
                value={row.name}
                onChangeText={v => setField(index, 'name', v)}
                placeholder="番茄"
                placeholderTextColor={outlineColor}
                textAlignVertical="center"
                style={[
                  styles.input,
                  styles.nameInput,
                  Platform.OS === 'android' && styles.inputAndroid,
                  { color: textColor, borderColor, backgroundColor: inputBg },
                ]}
              />
              <TextInput
                value={row.amount}
                onChangeText={v => setField(index, 'amount', v)}
                placeholder="2 个"
                placeholderTextColor={outlineColor}
                textAlignVertical="center"
                style={[
                  styles.input,
                  styles.amountInput,
                  Platform.OS === 'android' && styles.inputAndroid,
                  { color: textColor, borderColor, backgroundColor: inputBg },
                ]}
              />
              <TextInput
                value={row.remark ?? ''}
                onChangeText={v => setField(index, 'remark', v)}
                placeholder="选填"
                placeholderTextColor={outlineColor}
                textAlignVertical="center"
                style={[
                  styles.input,
                  styles.remarkInput,
                  Platform.OS === 'android' && styles.inputAndroid,
                  { color: textColor, borderColor, backgroundColor: inputBg },
                ]}
              />
              {canRemove ? (
                <Pressable
                  onPress={() => removeRow(index)}
                  hitSlop={8}
                  style={({ pressed }) => [styles.removeBtn, { opacity: pressed ? 0.65 : 1 }]}
                  accessibilityLabel="删除此项"
                >
                  <Text style={[styles.removeX, { color: outlineColor }]}>×</Text>
                </Pressable>
              ) : (
                <View style={styles.removePlaceholder} />
              )}
            </View>
          );
        })}
      </View>
      {safeRows.length < RECIPE_INGREDIENTS_MAX ? (
        <Pressable
          onPress={addRow}
          style={({ pressed }) => [
            styles.addBtn,
            { borderColor, backgroundColor: inputBg, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <MaterialIcons name="add" size={18} color={primary} />
          <Text style={[styles.addBtnText, { color: primary }]}>添加一项食材</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontSize: 12, fontWeight: '700' },
  hint: { fontSize: 11, lineHeight: 16 },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 2,
    paddingBottom: 2,
  },
  headCell: { fontSize: 9, fontWeight: '600' },
  headName: { flex: 1.2 },
  headAmount: { flex: 0.8 },
  headRemark: { flex: 1 },
  headAction: { width: 20 },
  list: { gap: 8 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 7,
    minHeight: 37,
    fontSize: 12,
    lineHeight: 16,
    ...Platform.select({
      ios: { paddingVertical: 8 },
      default: { paddingVertical: 0 },
    }),
  },
  nameInput: { flex: 1.2, minWidth: 0 },
  amountInput: { flex: 0.8, minWidth: 0 },
  remarkInput: { flex: 1, minWidth: 0 },
  inputAndroid: {
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  removeBtn: { width: 20, alignItems: 'center', justifyContent: 'center' },
  removePlaceholder: { width: 20 },
  removeX: { fontSize: 18, fontWeight: '400', lineHeight: 20 },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    height: 38,
    borderRadius: 9,
    borderWidth: 1,
    borderStyle: 'dashed',
    marginTop: 2,
  },
  addBtnText: { fontSize: 12, fontWeight: '700' },
});
