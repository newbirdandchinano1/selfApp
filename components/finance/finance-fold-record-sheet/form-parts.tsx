import { useFoldMotionGate } from '@/hooks/fold-motion';
import {
  financeFoldFonts,
  type FinanceFoldPalette,
} from '@/constants/finance-fold-theme';
import MaterialIcons from '@expo/vector-icons/MaterialIcons';
import React from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { softField, softSage, softTrack } from './helpers';
import { styles } from './styles';
import type { FinanceFoldCategoryChip } from './types';

/** 设计稿 amount-input：居中大额 + 闪烁光标 */
export function FinanceFoldAmountInput({
  ff,
  fonts = financeFoldFonts,
  amountDisplay,
  tone = 'expense',
  focused = true,
  onPress,
}: {
  ff: FinanceFoldPalette;
  fonts?: typeof financeFoldFonts;
  amountDisplay: string;
  tone?: 'expense' | 'income' | 'transfer';
  focused?: boolean;
  onPress?: () => void;
}) {
  const { animate, motionReduced } = useFoldMotionGate();
  const blink = React.useRef(new Animated.Value(1)).current;
  React.useEffect(() => {
    if (!focused || !animate || motionReduced) {
      blink.setValue(focused ? 1 : 0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(blink, { toValue: 0, duration: 500, useNativeDriver: true }),
        Animated.timing(blink, { toValue: 1, duration: 500, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [animate, blink, focused, motionReduced]);

  const numColor = tone === 'income' ? ff.income : ff.pine;
  return (
    <Pressable onPress={onPress} style={styles.amountInput}>
      <Text style={[styles.amountCur, { color: ff.amberInk, fontFamily: fonts.mono }]}>¥</Text>
      <Text style={[styles.amountNum, { color: numColor, fontFamily: fonts.mono }]}>{amountDisplay}</Text>
      {focused ? (
        <Animated.View style={[styles.amountCursor, { backgroundColor: ff.pine, opacity: blink }]} />
      ) : null}
    </Pressable>
  );
}

/** 设计稿 quick-tags：分类 chip；超出默认 4 个可展开，并保留自定义增删 */
export function FinanceFoldCategoryTags({
  ff,
  categories,
  selectedKey,
  onSelectKey,
  onAddPress,
  onLongPressCustom,
  collapsedCount = 4,
}: {
  ff: FinanceFoldPalette;
  categories: FinanceFoldCategoryChip[];
  selectedKey: string;
  onSelectKey: (key: string) => void;
  onAddPress?: () => void;
  onLongPressCustom?: (item: FinanceFoldCategoryChip) => void;
  collapsedCount?: number;
}) {
  const [expanded, setExpanded] = React.useState(false);
  React.useEffect(() => {
    setExpanded(false);
  }, [categories.length]);

  const needsCollapse = categories.length > collapsedCount;
  const visible = React.useMemo(() => {
    if (!needsCollapse || expanded) return categories;
    const first = categories.slice(0, collapsedCount);
    if (first.some((c) => c.key === selectedKey)) return first;
    const selected = categories.find((c) => c.key === selectedKey);
    if (!selected) return first;
    return [...first.slice(0, collapsedCount - 1), selected];
  }, [categories, collapsedCount, expanded, needsCollapse, selectedKey]);

  return (
    <View style={styles.categoryTags}>
      {visible.map((item) => {
        const on = item.key === selectedKey;
        return (
          <Pressable
            key={item.key}
            onPress={() => onSelectKey(item.key)}
            onLongPress={
              item.isCustom && onLongPressCustom ? () => onLongPressCustom(item) : undefined
            }
            delayLongPress={400}
            style={({ pressed }) => [
              styles.categoryTag,
              on
                ? { backgroundColor: softSage(ff), borderColor: '#A9C2B3' }
                : { backgroundColor: softTrack(ff), borderColor: ff.line },
              pressed && { opacity: 0.85 },
            ]}>
            <Text style={[styles.categoryTagText, { color: on ? ff.pine : ff.muted, fontWeight: on ? '700' : '600' }]}>
              {item.label}
            </Text>
          </Pressable>
        );
      })}
      {needsCollapse ? (
        <Pressable
          onPress={() => setExpanded((v) => !v)}
          style={({ pressed }) => [
            styles.categoryTag,
            { backgroundColor: softTrack(ff), borderColor: ff.line, opacity: pressed ? 0.85 : 1 },
          ]}>
          <Text style={[styles.categoryTagText, { color: ff.pine }]}>{expanded ? '收起' : '更多'}</Text>
        </Pressable>
      ) : null}
      {onAddPress && (!needsCollapse || expanded) ? (
        <Pressable
          onPress={onAddPress}
          style={({ pressed }) => [
            styles.categoryTag,
            {
              backgroundColor: softTrack(ff),
              borderColor: ff.line,
              borderStyle: 'dashed',
              opacity: pressed ? 0.85 : 1,
            },
          ]}>
          <Text style={[styles.categoryTagText, { color: ff.pine }]}>＋ 自定义</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function FinanceFoldFieldCell({
  ff,
  label,
  value,
  wide,
  onPress,
  editable,
  placeholder,
  onChangeText,
}: {
  ff: FinanceFoldPalette;
  label: string;
  value: string;
  wide?: boolean;
  onPress?: () => void;
  editable?: boolean;
  placeholder?: string;
  onChangeText?: (v: string) => void;
}) {
  const body = (
    <>
      <Text style={[styles.fieldLabel, { color: ff.faint }]}>{label}</Text>
      {editable ? (
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={ff.faint}
          style={[styles.fieldValueInput, { color: ff.ink2 }]}
        />
      ) : (
        <Text style={[styles.fieldValue, { color: ff.ink2 }]} numberOfLines={1}>
          {value || placeholder || '—'}
        </Text>
      )}
    </>
  );
  if (onPress && !editable) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.field,
          wide && styles.fieldWide,
          { backgroundColor: softField(ff), borderColor: ff.line, opacity: pressed ? 0.88 : 1 },
        ]}>
        {body}
      </Pressable>
    );
  }
  return (
    <View
      style={[
        styles.field,
        wide && styles.fieldWide,
        { backgroundColor: softField(ff), borderColor: ff.line },
      ]}>
      {body}
    </View>
  );
}

export function FinanceFoldFormSwitchRow({
  ff,
  label,
  value,
  onToggle,
}: {
  ff: FinanceFoldPalette;
  label: string;
  value: boolean;
  onToggle: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      onPress={onToggle}
      style={[styles.formRow, { borderBottomColor: ff.line }]}>
      <Text style={[styles.formLabel, { color: ff.muted }]}>{label}</Text>
      <Switch
        value={value}
        pointerEvents="none"
        trackColor={{ false: ff.line2, true: ff.pine }}
        thumbColor={ff.card}
      />
    </Pressable>
  );
}

export function FinanceFoldFormValueRow({
  ff,
  fonts = financeFoldFonts,
  label,
  value,
  muted,
  onPress,
}: {
  ff: FinanceFoldPalette;
  fonts?: typeof financeFoldFonts;
  label: string;
  value: string;
  muted?: boolean;
  onPress?: () => void;
}) {
  const content = (
    <>
      <Text style={[styles.formLabel, { color: ff.muted }]}>{label}</Text>
      <Text
        style={[
          styles.formValue,
          { color: muted ? ff.faint : ff.ink2, fontFamily: fonts.mono, fontWeight: muted ? '500' : '600' },
        ]}
        numberOfLines={1}>
        {value}
      </Text>
    </>
  );
  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [
          styles.formRow,
          { borderBottomColor: ff.line, opacity: pressed ? 0.85 : 1 },
        ]}>
        {content}
      </Pressable>
    );
  }
  return <View style={[styles.formRow, { borderBottomColor: ff.line }]}>{content}</View>;
}

/** 折页数字键盘（设计稿未画，APP 保留） */
export function FinanceFoldKeypad({
  ff,
  keys,
  canSave,
  onKey,
  onDone,
}: {
  ff: FinanceFoldPalette;
  keys: string[];
  canSave: boolean;
  onKey: (key: string) => void;
  onDone: () => void;
}) {
  return (
    <View style={[styles.foldKeypad, { backgroundColor: softTrack(ff) }]}>
      {keys.map((key, idx) => {
        const isDone = key === 'done';
        const isBackspace = key === 'backspace';
        return (
          <Pressable
            key={`${key}-${idx}`}
            onPress={() => (isDone ? onDone() : onKey(key))}
            style={({ pressed }) => [
              styles.foldKey,
              isDone
                ? { backgroundColor: canSave ? ff.pine : ff.faint }
                : { backgroundColor: ff.card, borderColor: ff.line, borderWidth: StyleSheet.hairlineWidth },
              key === '0' && styles.foldKeyWide,
              pressed && { opacity: 0.86 },
            ]}>
            {isBackspace ? (
              <MaterialIcons name="backspace" size={18} color={ff.muted} />
            ) : (
              <Text
                style={[
                  styles.foldKeyText,
                  isDone ? { color: ff.onPine, fontWeight: '800' } : { color: ff.ink },
                ]}>
                {isDone ? '完成' : key}
              </Text>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
