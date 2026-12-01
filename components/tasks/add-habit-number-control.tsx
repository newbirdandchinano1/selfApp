import { useAppTheme } from '@/hooks/use-app-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Pressable, Text, View } from 'react-native';

export function NumberControl({
  label,
  value,
  onMinus,
  onPlus,
  displayValue,
  showOptional = false,
  textColor,
  mutedColor,
  onValuePress,
}: {
  label: string;
  value: number | null;
  onMinus: () => void;
  onPlus: () => void;
  onValuePress?: () => void;
  displayValue?: string;
  showOptional?: boolean;
  textColor: string;
  mutedColor: string;
}) {
  const { colors } = useAppTheme();
  return (
    <View style={styles.numberRow}>
      <Text style={[styles.numberLabel, { color: textColor }]}>
        {label}
        {showOptional ? <Text style={[styles.numberLabelHint, { color: mutedColor }]}>（可选）</Text> : null}
      </Text>
      <View style={styles.numberActions}>
        <Pressable
          onPress={onMinus}
          style={({ pressed }) => [styles.numberBtn, { backgroundColor: colors.surfaceMuted }, pressed && { opacity: 0.75 }]}>
          <MaterialIcons name="remove" size={16} color={mutedColor} />
        </Pressable>
        <Pressable onPress={onValuePress} disabled={!onValuePress} hitSlop={6}>
          <Text style={[styles.numberValue, { color: textColor }]}>{displayValue ?? String(value ?? 0)}</Text>
        </Pressable>
        <Pressable
          onPress={onPlus}
          style={({ pressed }) => [styles.numberBtn, { backgroundColor: colors.surfaceMuted }, pressed && { opacity: 0.75 }]}>
          <MaterialIcons name="add" size={16} color={mutedColor} />
        </Pressable>
      </View>
    </View>
  );
}

const styles = {
  numberRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 16 },
  numberLabel: { fontSize: 14 },
  numberLabelHint: { fontSize: 12, fontWeight: '400' as const },
  numberActions: { flexDirection: 'row', alignItems: 'center', gap: 24 },
  numberBtn: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  numberValue: { width: 38, textAlign: 'center', fontSize: 15 },
};
