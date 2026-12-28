import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PAGE_HEADER_TITLE_BLACK } from '@/components/ui/page-date-title';
import { Layout, Spacing, Typography } from '@/constants/design-tokens';
import { useAppTheme } from '@/hooks/use-app-theme';

import { AppIconButton } from './app-icon-button';

export type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  onBack?: () => void;
  right?: React.ReactNode;
  left?: React.ReactNode;
  sticky?: boolean;
  style?: StyleProp<ViewStyle>;
};

export function ScreenHeader({
  title,
  subtitle,
  onBack,
  right,
  left,
  sticky = true,
  style,
}: ScreenHeaderProps) {
  const { colors, isDark } = useAppTheme();
  const insets = useSafeAreaInsets();
  const titleColor = isDark ? colors.text : PAGE_HEADER_TITLE_BLACK;

  const leftSlot =
    left ??
    (onBack ? (
      <AppIconButton
        icon="arrow-back"
        onPress={onBack}
        accessibilityLabel="返回"
      />
    ) : (
      <View style={styles.sideSpacer} />
    ));

  return (
    <View
      style={[
        styles.wrap,
        sticky && styles.sticky,
        {
          paddingTop: insets.top,
          backgroundColor: colors.headerScrim,
          borderBottomColor: colors.outline,
        },
        style,
      ]}>
      <View style={styles.inner}>
        <View style={styles.side}>{leftSlot}</View>
        <View style={styles.center}>
          <Text style={[styles.title, { color: titleColor }]} numberOfLines={1} maxFontSizeMultiplier={1.35}>
            {title}
          </Text>
          {subtitle ? (
            <Text
              style={[styles.subtitle, { color: colors.textSecondary }]}
              numberOfLines={1}
              maxFontSizeMultiplier={1.35}>
              {subtitle}
            </Text>
          ) : null}
        </View>
        <View style={[styles.side, styles.sideRight]}>{right ?? <View style={styles.sideSpacer} />}</View>
      </View>
    </View>
  );
}

/** 仅图标、无背景描边的顶栏操作（财务页 headerIconBtn） */
export function ScreenHeaderIconAction({
  icon,
  onPress,
  accessibilityLabel,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  onPress: () => void;
  accessibilityLabel: string;
}) {
  return <AppIconButton icon={icon} onPress={onPress} accessibilityLabel={accessibilityLabel} />;
}

const styles = StyleSheet.create({
  wrap: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    zIndex: 60,
  },
  sticky: {},
  inner: {
    height: Layout.headerHeight,
    paddingHorizontal: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  side: {
    minWidth: Layout.iconButtonSize,
    alignItems: 'flex-start',
    justifyContent: 'center',
  },
  sideRight: {
    alignItems: 'flex-end',
  },
  sideSpacer: {
    width: Layout.iconButtonSize,
    height: Layout.iconButtonSize,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: Spacing.md,
  },
  title: {
    ...Typography.title,
    fontWeight: '800',
    textAlign: 'center',
  },
  subtitle: {
    marginTop: 2,
    ...Typography.label,
    fontWeight: '700',
    letterSpacing: 0,
    textAlign: 'center',
  },
});
