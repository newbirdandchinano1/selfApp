import { IconArrow } from '@/components/wardrobe/icons';
import { guessColorSwatch } from '@/components/wardrobe/wardrobe-editors/helpers';
import { createStyles } from '@/components/wardrobe/wardrobe-editors/styles';
import { useWardrobeTheme } from '@/hooks/use-wardrobe-theme';
import React, { useMemo } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';

export function Field({
  label,
  value,
  onChange,
  placeholder,
  keyboardType,
  multiline,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad';
  multiline?: boolean;
}) {
  const { w } = useWardrobeTheme();
  const styles = useMemo(() => createStyles(w), [w]);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={w.muted2}
        keyboardType={keyboardType}
        multiline={multiline}
        style={[styles.input, multiline && styles.inputMulti]}
      />
    </View>
  );
}

export function ChipSelect({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: { id: string; name: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  const { w } = useWardrobeTheme();
  const styles = useMemo(() => createStyles(w), [w]);
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
        {options.map((opt) => {
          const active = opt.id === value;
          return (
            <Pressable
              key={opt.id}
              onPress={() => onChange(opt.id)}
              style={[styles.chip, active && styles.chipOn]}>
              <Text style={[styles.chipText, active && styles.chipTextOn]}>{opt.name}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export function FormRow({
  label,
  children,
  last,
  onPress,
}: {
  label: string;
  children?: React.ReactNode;
  last?: boolean;
  onPress?: () => void;
}) {
  const { w } = useWardrobeTheme();
  const styles = useMemo(() => createStyles(w), [w]);
  const body = (
    <>
      <Text style={styles.rowLabel}>{label}</Text>
      <View style={styles.rowTrailing}>{children}</View>
      <IconArrow size={14} color={w.muted2} />
    </>
  );
  if (onPress) {
    return (
      <Pressable style={[styles.formRow, last && styles.formRowLast]} onPress={onPress}>
        {body}
      </Pressable>
    );
  }
  return <View style={[styles.formRow, last && styles.formRowLast]}>{body}</View>;
}

export function RowInput({
  value,
  onChange,
  placeholder,
  keyboardType,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  keyboardType?: 'default' | 'numeric' | 'decimal-pad' | 'url';
}) {
  const { w } = useWardrobeTheme();
  const styles = useMemo(() => createStyles(w), [w]);
  return (
    <TextInput
      value={value}
      onChangeText={onChange}
      placeholder={placeholder}
      placeholderTextColor={w.muted2}
      keyboardType={keyboardType}
      style={styles.rowInput}
    />
  );
}

export function OptionChipPicker({
  values,
  selected,
  emptyHint,
  onSelect,
  showColorDot,
}: {
  values: string[];
  selected: string;
  emptyHint: string;
  onSelect: (v: string) => void;
  showColorDot?: boolean;
}) {
  const { w } = useWardrobeTheme();
  const styles = useMemo(() => createStyles(w), [w]);
  if (!values.length) {
    return (
      <View style={styles.inlinePicker}>
        <Text style={styles.inlineEmpty}>{emptyHint}</Text>
      </View>
    );
  }
  return (
    <View style={styles.inlinePicker}>
      {values.map((opt) => {
        const on = opt === selected;
        return (
          <Pressable
            key={opt}
            style={[styles.chip, on && styles.chipOn]}
            onPress={() => onSelect(opt)}>
            {showColorDot ? (
              <View style={[styles.chipColorDot, { backgroundColor: guessColorSwatch(opt, w.sage) }]} />
            ) : null}
            <Text style={[styles.chipText, on && styles.chipTextOn]}>{opt}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

