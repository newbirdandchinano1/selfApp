import { MotionPressable } from '@/components/ui/motion-pressable';
import { Motion } from '@/constants/design-tokens';
import { type FoldSemanticPalette } from '@/constants/review-fold-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { toneColors } from './helpers';
import { styles } from './styles';
import type { IconTone } from './types';

export function IconWell({
  name,
  tone,
  palette,
}: {
  name: React.ComponentProps<typeof MaterialIcons>['name'];
  tone: IconTone;
  palette: FoldSemanticPalette;
}) {
  const c = toneColors(palette, tone);
  return (
    <View style={[styles.iconWell, { backgroundColor: c.bg }]}>
      <MaterialIcons name={name} size={20} color={c.fg} />
    </View>
  );
}

export function SectionTitle({ title, color }: { title: string; color: string }) {
  return <Text style={[styles.sectionTitle, { color }]}>{title}</Text>;
}

export function GroupCard({
  children,
  palette,
  style,
}: {
  children: React.ReactNode;
  palette: FoldSemanticPalette;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <View
      style={[
        styles.groupCard,
        {
          backgroundColor: palette.card,
          borderColor: palette.lineStrong,
          shadowColor: palette.shadow,
        },
        style,
      ]}>
      {children}
    </View>
  );
}

export function NavRow({
  icon,
  tone,
  title,
  hint,
  onPress,
  palette,
  showDivider,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  tone: IconTone;
  title: string;
  hint: string;
  onPress: () => void;
  palette: FoldSemanticPalette;
  showDivider?: boolean;
}) {
  return (
    <MotionPressable
      onPress={onPress}
      pressScale={Motion.pressScaleCard}
      pressOpacity={1}
      style={[styles.navRow, showDivider ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.line } : null]}>
      <IconWell name={icon} tone={tone} palette={palette} />
      <View style={styles.navText}>
        <Text style={[styles.rowTitle, { color: palette.ink }]}>{title}</Text>
        <Text style={[styles.rowHint, { color: palette.muted }]}>{hint}</Text>
      </View>
      <MaterialIcons name="chevron-right" size={22} color={palette.muted} />
    </MotionPressable>
  );
}

export function ActionRow({
  icon,
  tone,
  title,
  hint,
  status,
  busy,
  danger,
  onPress,
  disabled,
  palette,
  progressColor,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  tone: IconTone;
  title: string;
  hint: string;
  status?: string | null;
  busy?: boolean;
  danger?: boolean;
  onPress: () => void;
  disabled?: boolean;
  palette: FoldSemanticPalette;
  progressColor?: string;
}) {
  return (
    <MotionPressable
      onPress={onPress}
      disabled={disabled}
      pressScale={Motion.pressScaleCard}
      pressOpacity={1}
      style={[
        styles.actionRow,
        {
          backgroundColor: palette.card,
          borderColor: danger ? `${palette.clay}59` : palette.lineStrong,
          opacity: disabled ? 0.55 : 1,
          shadowColor: palette.shadow,
        },
      ]}>
      {busy ? (
        <ActivityIndicator size="small" color={progressColor ?? palette.pine} />
      ) : (
        <IconWell name={icon} tone={danger ? 'clay' : tone} palette={palette} />
      )}
      <View style={styles.navText}>
        <Text style={[styles.rowTitle, { color: palette.ink }]}>{title}</Text>
        <Text style={[styles.rowHint, { color: palette.muted }]}>{hint}</Text>
        {status ? (
          <Text style={[styles.rowStatus, { color: busy ? progressColor ?? palette.pine : palette.muted }]}>
            {status}
          </Text>
        ) : null}
      </View>
    </MotionPressable>
  );
}
