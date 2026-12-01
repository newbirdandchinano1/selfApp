import { AppCard } from '@/components/ui/app-card';
import { getMinTouchTarget, Radius, Shadows, Spacing, Typography } from '@/constants/design-tokens';
import { useAppTheme } from '@/hooks/use-app-theme';
import { REVIEW_PAGE_PADDING_X, reviewContentMaxWidth } from '@/lib/review/review-layout';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export function ReviewSectionCard({
  children,
  variant = 'default',
  style,
  padded = true,
  onPress,
}: {
  children: React.ReactNode;
  variant?: 'default' | 'muted' | 'accent';
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  onPress?: () => void;
}) {
  const { shadows } = useAppTheme();
  return (
    <AppCard
      variant={variant}
      padded={padded}
      onPress={onPress}
      style={[shadows.card, styles.sectionCard, style]}>
      {children}
    </AppCard>
  );
}

export function ReviewNoticeBanner({
  icon,
  message,
  tone = 'info',
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  message: string;
  tone?: 'info' | 'muted';
}) {
  const { colors } = useAppTheme();
  const iconColor = tone === 'info' ? colors.primary : colors.textMuted;
  const textColor = tone === 'info' ? colors.text : colors.textMuted;

  return (
    <ReviewSectionCard variant="muted" style={styles.noticeCard}>
      <View style={styles.noticeRow}>
        <MaterialIcons name={icon} size={22} color={iconColor} />
        <Text style={[Typography.body, { color: textColor, flex: 1, lineHeight: 21 }]} maxFontSizeMultiplier={1.35}>
          {message}
        </Text>
      </View>
    </ReviewSectionCard>
  );
}

export function ReviewEmptyState({
  icon = 'dashboard-customize',
  title,
  subtitle,
  actionLabel,
  onAction,
}: {
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  const { colors } = useAppTheme();

  return (
    <ReviewSectionCard variant="muted" style={styles.emptyCard}>
      <View style={[styles.emptyIconWrap, { backgroundColor: colors.primaryMuted }]}>
        <MaterialIcons name={icon} size={28} color={colors.primary} />
      </View>
      <Text style={[Typography.title, { color: colors.text, textAlign: 'center' }]} maxFontSizeMultiplier={1.35}>
        {title}
      </Text>
      {subtitle ? (
        <Text
          style={[Typography.body, { color: colors.textMuted, textAlign: 'center', lineHeight: 21 }]}
          maxFontSizeMultiplier={1.35}>
          {subtitle}
        </Text>
      ) : null}
      {actionLabel && onAction ? (
        <ReviewPrimaryButton label={actionLabel} onPress={onAction} style={styles.emptyAction} />
      ) : null}
    </ReviewSectionCard>
  );
}

export function ReviewPrimaryButton({
  label,
  onPress,
  disabled,
  loading,
  style,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  loading?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useAppTheme();
  const touchMin = useMemo(() => getMinTouchTarget(Platform.OS), []);

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.primaryBtn,
        {
          backgroundColor: colors.primary,
          minHeight: touchMin,
          opacity: disabled || loading ? 0.45 : pressed ? 0.88 : 1,
        },
        style,
      ]}>
      {loading ? (
        <ActivityIndicator color={colors.onPrimary} size="small" />
      ) : (
        <Text style={[Typography.bodyStrong, { color: colors.onPrimary }]} maxFontSizeMultiplier={1.35}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function ReviewPageContent({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { width } = useWindowDimensions();
  const maxWidth = reviewContentMaxWidth(width);
  return <View style={[styles.pageContent, maxWidth != null ? { maxWidth } : null, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  sectionCard: {
    marginHorizontal: REVIEW_PAGE_PADDING_X,
  },
  noticeCard: {
    paddingVertical: Spacing['3xl'],
  },
  noticeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.lg,
  },
  emptyCard: {
    alignItems: 'center',
    gap: Spacing.lg,
    paddingVertical: Spacing['5xl'],
  },
  emptyIconWrap: {
    width: 56,
    height: 56,
    borderRadius: Radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.xs,
  },
  emptyAction: {
    marginTop: Spacing.md,
    alignSelf: 'stretch',
  },
  primaryBtn: {
    borderRadius: Radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    marginHorizontal: REVIEW_PAGE_PADDING_X,
    paddingHorizontal: Spacing['3xl'],
    ...Shadows.card,
  },
  pageContent: {
    width: '100%',
    alignSelf: 'center',
  },
});
