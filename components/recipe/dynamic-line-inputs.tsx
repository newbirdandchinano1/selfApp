/**
 * 菜谱步骤紧凑输入：序号 + 多行文本 + 删除。
 * 行数裁剪纯函数在 `@/lib/home/recipe-form-helpers`（Hook 用）；本文件自持 UI 侧常量以免 UI→Data。
 */
import { MaterialIcons } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

export const RECIPE_LINE_ITEM_MAX = 200;
export const RECIPE_LINE_ITEMS_MAX = 80;

type Props = {
  label?: string;
  hint?: string;
  lines: string[];
  onChange: (lines: string[]) => void;
  placeholder: string;
  textColor: string;
  outlineColor: string;
  borderColor: string;
  inputBg: string;
  primary: string;
  stepPrefix?: (index: number) => string;
  /** 隐藏内置标题（外层 section 已有标题时用） */
  hideChrome?: boolean;
  /** 多行步骤（默认紧凑多行） */
  multiline?: boolean;
};

function clampLine(value: string): string {
  return value.length > RECIPE_LINE_ITEM_MAX ? value.slice(0, RECIPE_LINE_ITEM_MAX) : value;
}

export function ensureMinLines(lines: string[]): string[] {
  return lines.length > 0 ? lines : [''];
}

export function trimRecipeLines(lines: string[]): string[] {
  return lines.map(s => s.trim()).filter(Boolean);
}

export function linesFromLegacyText(text: string): string[] {
  const rows = text
    .split(/\n/)
    .map(s => s.trim())
    .filter(Boolean);
  return rows.length > 0 ? rows : [''];
}

export function DynamicLineInputs({
  label,
  hint,
  lines,
  onChange,
  placeholder,
  textColor,
  outlineColor,
  borderColor,
  inputBg,
  primary,
  stepPrefix,
  hideChrome = false,
  multiline = true,
}: Props) {
  const safeLines = ensureMinLines(lines);

  const setLine = useCallback(
    (index: number, value: string) => {
      const next = [...safeLines];
      next[index] = clampLine(value);
      if (index === next.length - 1 && value.trim() && next.length < RECIPE_LINE_ITEMS_MAX) {
        next.push('');
      }
      onChange(next);
    },
    [onChange, safeLines],
  );

  const removeLine = useCallback(
    (index: number) => {
      if (safeLines.length <= 1) {
        onChange(['']);
        return;
      }
      const next = safeLines.filter((_, i) => i !== index);
      onChange(ensureMinLines(next));
    },
    [onChange, safeLines],
  );

  const addLine = useCallback(() => {
    if (safeLines.length >= RECIPE_LINE_ITEMS_MAX) return;
    const last = safeLines[safeLines.length - 1]?.trim() ?? '';
    if (!last) return;
    onChange([...safeLines, '']);
  }, [onChange, safeLines]);

  return (
    <View style={styles.wrap}>
      {!hideChrome && label ? (
        <Text style={[styles.label, { color: outlineColor }]}>{label}</Text>
      ) : null}
      {!hideChrome && hint ? (
        <Text style={[styles.hint, { color: outlineColor }]}>{hint}</Text>
      ) : null}
      <View style={styles.list}>
        {safeLines.map((line, index) => {
          const prefix = stepPrefix?.(index) ?? String(index + 1).padStart(2, '0');
          const canRemove = safeLines.length > 1 || line.trim().length > 0;
          return (
            <View key={`line-${index}`} style={styles.row}>
              <View style={[styles.stepNum, { backgroundColor: inputBg }]}>
                <Text style={[styles.stepNumText, { color: outlineColor }]}>{prefix}</Text>
              </View>
              <TextInput
                value={line}
                onChangeText={v => setLine(index, v)}
                placeholder={placeholder}
                placeholderTextColor={outlineColor}
                multiline={multiline}
                textAlignVertical={multiline ? 'top' : 'center'}
                style={[
                  styles.input,
                  multiline && styles.inputMulti,
                  Platform.OS === 'android' && styles.inputAndroid,
                  { color: textColor, borderColor, backgroundColor: inputBg, flex: 1 },
                ]}
              />
              {canRemove ? (
                <Pressable
                  onPress={() => removeLine(index)}
                  hitSlop={8}
                  style={({ pressed }) => [
                    styles.removeBtn,
                    multiline && styles.removeBtnMulti,
                    { opacity: pressed ? 0.65 : 1 },
                  ]}
                  accessibilityLabel="删除此项"
                >
                  <Text style={[styles.removeX, { color: outlineColor }]}>×</Text>
                </Pressable>
              ) : (
                <View style={[styles.removePlaceholder, multiline && styles.removeBtnMulti]} />
              )}
            </View>
          );
        })}
      </View>
      {safeLines.length < RECIPE_LINE_ITEMS_MAX ? (
        <Pressable
          onPress={addLine}
          style={({ pressed }) => [
            styles.addBtn,
            { borderColor, backgroundColor: inputBg, opacity: pressed ? 0.85 : 1 },
          ]}
        >
          <MaterialIcons name="add" size={18} color={primary} />
          <Text style={[styles.addBtnText, { color: primary }]}>添加一个步骤</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  label: { fontSize: 12, fontWeight: '700' },
  hint: { fontSize: 11, lineHeight: 16 },
  list: { gap: 9 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  stepNum: {
    width: 23,
    height: 23,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 7,
  },
  stepNumText: { fontSize: 9, fontWeight: '700' },
  input: {
    borderWidth: 1,
    borderRadius: 9,
    paddingHorizontal: 10,
    minHeight: 39,
    fontSize: 12,
    lineHeight: 18,
    ...Platform.select({
      ios: { paddingVertical: 10 },
      default: { paddingVertical: 8 },
    }),
  },
  inputMulti: {
    minHeight: 52,
  },
  inputAndroid: {
    includeFontPadding: false,
  },
  removeBtn: { width: 20, alignItems: 'center', marginTop: 5 },
  removeBtnMulti: { marginTop: 8 },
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
