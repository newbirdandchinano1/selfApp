import {
  FOLD_DARK,
  FOLD_LIGHT,
  foldFonts,
  type FoldPalette,
} from '@/constants/review-fold-theme';
import { useWeatherAwareFoldTheme as useFoldTheme } from '@/hooks/use-weather-aware-fold-theme';
import { emptyReviewDayHealth } from '@/hooks/bridges/review-day-facts';
import type { ReviewDayFacts } from '@/lib/review/review-day-facts';
import {
  buildReviewDimensionCardPreview,
  resolveReviewBuiltinModuleKey,
} from '@/hooks/review/review-dimension-card-preview';
import type { ReviewBuiltinModuleKey } from '@/hooks/bridges/repositories/insights/review-template-defaults';
import type { ReviewDimensionTemplate } from '@/lib/repositories/insights/review-template.types';
import type { ReviewFieldValues } from '@/lib/repositories/insights/review-journal-body';
import { FoldRiseIn } from '@/hooks/fold-motion';
import { ReviewFinancePeriodHomeCard } from '@/components/review/review-finance-period-home-card';
import { ReviewHealthPeriodHomeCard } from '@/components/review/review-health-period-home-card';
import { ReviewLifeRoadPeriodHomeCard } from '@/components/review/review-life-road-period-home-card';
import { ReviewMyReviewOverview } from '@/components/review/review-my-review-overview';
import { ReviewTasksPeriodHomeCard } from '@/components/review/review-tasks-period-home-card';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type TextStyle,
  type ViewStyle,
} from 'react-native';

/** 折页 · FOLD 设计令牌；`useFoldTheme` 走氛围感知（夜间墨绿玻璃） */
export { FOLD_LIGHT, FOLD_DARK, foldFonts, type FoldPalette };
export { useWeatherAwareFoldTheme as useFoldTheme } from '@/hooks/use-weather-aware-fold-theme';

export function FoldCard({
  children,
  style,
  padded = true,
  onPress,
  accessibilityLabel,
  tone = 'default',
}: {
  children: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  padded?: boolean;
  onPress?: () => void;
  accessibilityLabel?: string;
  tone?: 'default' | 'muted' | 'quote' | 'pine';
}) {
  const { fold } = useFoldTheme();
  const toneStyle =
    tone === 'muted'
      ? { backgroundColor: fold.paper2, borderColor: fold.line }
      : tone === 'quote'
        ? { backgroundColor: fold.aiBg, borderColor: fold.aiBorder }
        : tone === 'pine'
          ? { backgroundColor: fold.summaryBg, borderColor: fold.summaryLine }
          : { backgroundColor: fold.card, borderColor: fold.line };
  const content = (
    <View style={[styles.card, padded && styles.cardPadded, toneStyle, style]}>
      {children}
    </View>
  );

  if (!onPress) return content;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={({ pressed }) => [{ opacity: pressed ? 0.92 : 1 }]}>
      {content}
    </Pressable>
  );
}

export function FoldIconButton({
  icon,
  onPress,
  accessibilityLabel,
  variant = 'plain',
  size = 34,
  style,
}: {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  onPress: () => void;
  accessibilityLabel: string;
  variant?: 'plain' | 'soft';
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { fold } = useFoldTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      hitSlop={6}
      style={({ pressed }) => [
        styles.iconBtn,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: variant === 'soft' ? fold.paper2 : 'transparent',
          opacity: pressed ? 0.7 : 1,
        },
        style,
      ]}>
      <MaterialIcons name={icon} size={17} color={fold.ink2} />
    </Pressable>
  );
}

export function FoldPillButton({
  label,
  icon,
  onPress,
  accessibilityLabel,
  variant = 'outline',
  tone = 'pine',
  disabled = false,
  style,
  textStyle,
}: {
  label: string;
  icon?: React.ComponentProps<typeof MaterialIcons>['name'];
  onPress: () => void;
  accessibilityLabel?: string;
  variant?: 'outline' | 'solid' | 'soft';
  tone?: 'pine' | 'ink';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  const { fold } = useFoldTheme();
  const solid = variant === 'solid';
  const color = solid ? fold.onPineButton : tone === 'ink' ? fold.ink2 : fold.pine;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      accessibilityLabel={accessibilityLabel ?? label}
      style={({ pressed }) => [
        styles.pillBtn,
        {
          backgroundColor:
            variant === 'solid' ? fold.pineButton : variant === 'soft' ? fold.paper2 : fold.card,
          borderColor: variant === 'outline' ? fold.line : 'transparent',
          opacity: disabled ? 0.4 : pressed ? 0.82 : 1,
        },
        style,
      ]}>
      {icon ? <MaterialIcons name={icon} size={13} color={color} /> : null}
      <Text
        style={[styles.pillText, { color }, textStyle]}
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </Pressable>
  );
}

export function FoldSegment<T extends string>({
  options,
  value,
  onChange,
  style,
}: {
  options: readonly { value: T; label: string; badge?: boolean }[];
  value: T;
  onChange: (next: T) => void;
  style?: StyleProp<ViewStyle>;
}) {
  const { fold } = useFoldTheme();
  const count = Math.max(options.length, 1);
  const activeIndex = Math.max(
    0,
    options.findIndex(option => option.value === value),
  );
  const [trackWidth, setTrackWidth] = useState(0);
  const slide = useRef(new Animated.Value(activeIndex)).current;
  const pad = 3;
  const gap = 3;
  const indicatorWidth =
    trackWidth > 0 ? (trackWidth - pad * 2 - gap * (count - 1)) / count : 0;

  useEffect(() => {
    Animated.timing(slide, {
      toValue: activeIndex,
      duration: 280,
      easing: Easing.bezier(0.22, 1, 0.36, 1),
      useNativeDriver: true,
    }).start();
  }, [activeIndex, slide]);

  const translateX =
    indicatorWidth > 0
      ? slide.interpolate({
          inputRange: options.map((_, i) => i),
          outputRange: options.map((_, i) => pad + i * (indicatorWidth + gap)),
          extrapolate: 'clamp',
        })
      : 0;

  return (
    <View
      onLayout={e => setTrackWidth(e.nativeEvent.layout.width)}
      style={[styles.segmentTrack, { backgroundColor: fold.paper2, borderColor: fold.line }, style]}>
      {indicatorWidth > 0 ? (
        <Animated.View
          pointerEvents="none"
          style={[
            styles.segmentIndicator,
            {
              width: indicatorWidth,
              backgroundColor: fold.card,
              borderColor: fold.line,
              transform: [{ translateX }],
            },
          ]}
        />
      ) : null}
      {options.map((option, index) => {
        const active = index === activeIndex;
        return (
          <Pressable
            key={option.value}
            onPress={() => onChange(option.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={option.badge ? `${option.label}，有未读提醒` : option.label}
            style={({ pressed }) => [styles.segmentItem, { opacity: pressed ? 0.8 : 1 }]}>
            <View style={styles.segmentLabelWrap}>
              <Text
                style={[styles.segmentText, { color: active ? fold.ink : fold.muted }]}
                maxFontSizeMultiplier={1.3}>
                {option.label}
              </Text>
              {option.badge ? <View style={styles.segmentBadgeDot} /> : null}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export function FoldTag({
  children,
  tone = 'gray',
}: {
  children: React.ReactNode;
  tone?: 'green' | 'gray' | 'pine' | 'amber' | 'clay';
}) {
  const { fold } = useFoldTheme();
  const toneStyle =
    tone === 'green'
      ? { backgroundColor: fold.sage2, color: '#36594D' }
      : tone === 'pine'
        ? { backgroundColor: fold.sage2, color: fold.pine }
        : tone === 'amber'
          ? { backgroundColor: fold.amber2, color: '#8B5A1E' }
          : tone === 'clay'
            ? { backgroundColor: fold.clay2, color: '#8F422B' }
            : { backgroundColor: fold.paper2, color: fold.muted };

  return (
    <View style={[styles.tag, { backgroundColor: toneStyle.backgroundColor }]}>
      <Text style={[styles.tagText, { color: toneStyle.color }]} maxFontSizeMultiplier={1.25}>
        {children}
      </Text>
    </View>
  );
}

export function FoldSectionHeader({ title, hint }: { title: string; hint?: string }) {
  const { fold } = useFoldTheme();
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
        {title}
      </Text>
      {hint ? (
        <Text style={[styles.sectionHint, { color: fold.muted }]} numberOfLines={1} maxFontSizeMultiplier={1.25}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

export function FoldSwitch({
  value,
  onValueChange,
  disabled,
  accessibilityLabel,
}: {
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
  accessibilityLabel?: string;
}) {
  const { fold } = useFoldTheme();
  const [progress] = useState(() => new Animated.Value(value ? 1 : 0));

  useEffect(() => {
    Animated.spring(progress, {
      toValue: value ? 1 : 0,
      speed: 20,
      bounciness: 4,
      useNativeDriver: false,
    }).start();
  }, [progress, value]);

  const backgroundColor = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [fold.trackOff, fold.pineButton],
  });
  const translateX = progress.interpolate({ inputRange: [0, 1], outputRange: [2, 22] });

  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      disabled={disabled}
      accessibilityRole="switch"
      accessibilityState={{ checked: value, disabled: !!disabled }}
      accessibilityLabel={accessibilityLabel}
      hitSlop={8}
      style={({ pressed }) => [{ opacity: disabled ? 0.45 : pressed ? 0.86 : 1 }]}>
      <Animated.View style={[styles.switchTrack, { backgroundColor }]}>
        <Animated.View style={[styles.switchThumb, { transform: [{ translateX }] }]} />
      </Animated.View>
    </Pressable>
  );
}

type DimensionMeta = {
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  iconColor: string;
  iconBg: string;
};

function dimensionMeta(
  key: ReviewBuiltinModuleKey,
  fold: FoldPalette,
): DimensionMeta {
  switch (key) {
    case 'health':
      return { icon: 'spa', iconColor: '#3D5E50', iconBg: fold.sage2 };
    case 'tasks':
      // 周/月设计稿：浅蓝底 + 勾选图标
      return { icon: 'check-box', iconColor: '#2F6BFF', iconBg: 'rgba(47,107,255,0.12)' };
    case 'finance':
      return { icon: 'account-balance-wallet', iconColor: '#9B6520', iconBg: fold.amber2 };
    case 'life_road':
      return { icon: 'alt-route', iconColor: fold.pine, iconBg: fold.sage2 };
    case 'my_review':
      return { icon: 'auto-awesome', iconColor: fold.clay, iconBg: fold.clay2 };
    default:
      return { icon: 'dashboard-customize', iconColor: fold.muted, iconBg: fold.paper2 };
  }
}

/** 内置维度图标（设计稿使用 🌿 ◎ ¥ ⇄ ✦ 字符） */
export function foldDimensionGlyph(dimensionId: string): string {
  if (dimensionId.endsWith('_life_road')) return '⇄';
  if (dimensionId.endsWith('_my_review')) return '◷';
  const key = dimensionId.split('_').pop() ?? '';
  switch (key) {
    case 'health':
      return '🌿';
    case 'tasks':
      return '◎';
    case 'finance':
      return '¥';
    default:
      return '✦';
  }
}

export function FoldDimensionGrid({
  scope,
  dimensions,
  fields,
  canEdit,
  onOpenDimension,
  animate = false,
  staggerDelayMs = 180,
  facts = null,
}: {
  scope: 'weekly' | 'monthly';
  dimensions: ReviewDimensionTemplate[];
  fields: ReviewFieldValues;
  canEdit: boolean;
  onOpenDimension: (dimensionId: string) => void;
  /** 设计稿 dim-mini 级联：每卡 riseIn · stagger 55ms */
  animate?: boolean;
  staggerDelayMs?: number;
  /** 周期合并事实；事实卡预览吃结构化字段 */
  facts?: ReviewDayFacts | null;
}) {
  const { fold } = useFoldTheme();

  const cards = useMemo(
    () =>
      dimensions.map(dim => {
        const moduleKey = resolveReviewBuiltinModuleKey(scope, dim.id, dim.title);
        const meta = moduleKey
          ? dimensionMeta(moduleKey, fold)
          : { icon: 'dashboard-customize' as const, iconColor: fold.muted, iconBg: fold.paper2 };
        const preview = buildReviewDimensionCardPreview({
          scope,
          moduleKey,
          fields,
          columnIds: dim.columns.map(c => c.id),
          facts,
          placeholder: dim.columns[0]?.placeholder ?? '写两句观察…',
        });
        return { dim, meta, preview, moduleKey };
      }),
    [dimensions, fields, facts, fold, scope],
  );

  /** 与日 tab 一致：一行一张维度卡；健康维嵌周/月营养完成度折线 */
  return (
    <View style={styles.dimGrid}>
      {cards.map(({ dim, meta, preview, moduleKey }, index) => {
        const tagTone =
          preview.tagTone === 'amber'
            ? 'amber'
            : preview.tagTone === 'clay'
              ? 'clay'
              : preview.tagTone === 'green'
                ? 'green'
                : 'gray';
        const showHealthPeriod = moduleKey === 'health';
        const showTasksPeriod = moduleKey === 'tasks';
        const showFinancePeriod = moduleKey === 'finance';
        const showLifeRoadPeriod = moduleKey === 'life_road';
        const showMyReviewPeriod = moduleKey === 'my_review';
        const showFactPeriod =
          showHealthPeriod ||
          showTasksPeriod ||
          showFinancePeriod ||
          showLifeRoadPeriod ||
          showMyReviewPeriod;
        const health = facts?.health ?? emptyReviewDayHealth();
        // 财务卡对齐设计稿：标题旁不挂英文副标；健康/任务/道路/我的复盘仍保留
        const subtitle = showHealthPeriod
          ? 'BODY & NUTRITION'
          : showTasksPeriod
            ? 'FOCUS & EXECUTION'
            : showLifeRoadPeriod
              ? 'DIRECTION & PROGRESS'
              : showMyReviewPeriod
                ? 'PERSONAL REFLECTION · 总结与反思'
                : null;
        const openDim = () => onOpenDimension(dim.id);
        const a11yLabel = `${dim.title}，${preview.tag}，${
          preview.kind === 'fact' ? '点击查看汇总' : canEdit ? '点击编辑' : '点击查看'
        }`;
        const dimHead = (
          <View style={styles.dimHead}>
            <View style={styles.dimName}>
              <View
                style={[
                  styles.dimIcon,
                  showFactPeriod ? styles.dimIconHealth : null,
                  { backgroundColor: meta.iconBg },
                ]}>
                <MaterialIcons
                  name={meta.icon}
                  size={showFactPeriod ? 14 : 12}
                  color={meta.iconColor}
                />
              </View>
              <View style={showFactPeriod ? styles.dimTitleBlock : undefined}>
                <Text
                  style={[
                    styles.dimTitle,
                    showFactPeriod ? styles.dimTitleHealth : null,
                    { color: fold.ink2 },
                  ]}
                  numberOfLines={1}
                  maxFontSizeMultiplier={1.25}>
                  {dim.title}
                </Text>
                {subtitle ? (
                  <Text
                    style={[styles.dimSubtitle, { color: fold.muted }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.2}>
                    {subtitle}
                  </Text>
                ) : null}
              </View>
            </View>
            <View style={styles.dimTagRow}>
              <FoldTag tone={tagTone}>{preview.tag}</FoldTag>
              {showFinancePeriod ? (
                <MaterialIcons name="chevron-right" size={16} color={fold.faint} />
              ) : null}
            </View>
          </View>
        );
        const dimBody = (
          <>
            {showHealthPeriod ? (
              <ReviewHealthPeriodHomeCard health={health} scope={scope} onOpenDetail={openDim} />
            ) : showTasksPeriod ? (
              <ReviewTasksPeriodHomeCard facts={facts} scope={scope} />
            ) : showFinancePeriod ? (
              <ReviewFinancePeriodHomeCard facts={facts} scope={scope} />
            ) : showLifeRoadPeriod ? (
              <ReviewLifeRoadPeriodHomeCard facts={facts} scope={scope} />
            ) : showMyReviewPeriod ? (
              <ReviewMyReviewOverview
                preview={preview.primary}
                hasContent={preview.hasContent}
                scope={scope}
                showFoot
              />
            ) : (
              <>
                <Text
                  style={[
                    styles.dimPreview,
                    { color: preview.hasContent ? fold.ink2 : fold.muted, fontWeight: '600' },
                  ]}
                  numberOfLines={preview.secondary ? 1 : 2}
                  maxFontSizeMultiplier={1.3}>
                  {preview.primary}
                </Text>
                {preview.secondary ? (
                  <Text
                    style={[styles.dimPreview, { color: fold.muted }]}
                    numberOfLines={1}
                    maxFontSizeMultiplier={1.25}>
                    {preview.secondary}
                  </Text>
                ) : null}
              </>
            )}
            {preview.note ? (
              <View style={[styles.dimNoteBox, { backgroundColor: fold.paper2 }]}>
                <Text
                  style={[styles.dimNote, { color: fold.ink2 }]}
                  numberOfLines={2}
                  maxFontSizeMultiplier={1.25}>
                  {preview.note}
                </Text>
              </View>
            ) : null}
          </>
        );
        const cardStyle = [
          styles.dimCard,
          showFactPeriod ? styles.dimCardHealth : null,
          { backgroundColor: fold.card, borderColor: fold.line },
        ];

        return (
          <FoldRiseIn
            key={dim.id}
            animate={animate}
            index={index}
            delayMs={staggerDelayMs}
            staggerMs={55}
            duration={420}>
            {/* 带周/月图表的卡：仅标题区进详情，避免盖住图表点选单日 */}
            {showHealthPeriod ||
            showTasksPeriod ||
            showFinancePeriod ||
            showLifeRoadPeriod ? (
              <View style={cardStyle}>
                <Pressable
                  onPress={openDim}
                  accessibilityRole="button"
                  accessibilityLabel={a11yLabel}
                  style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }]}>
                  {dimHead}
                </Pressable>
                {dimBody}
              </View>
            ) : (
              <Pressable
                onPress={openDim}
                accessibilityRole="button"
                accessibilityLabel={a11yLabel}
                style={({ pressed }) => [{ opacity: pressed ? 0.9 : 1 }]}>
                <View style={cardStyle}>
                  {dimHead}
                  {dimBody}
                </View>
              </Pressable>
            )}
          </FoldRiseIn>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  cardPadded: {
    padding: 16,
  },
  iconBtn: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillBtn: {
    minHeight: 30,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
  },
  pillText: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
  segmentTrack: {
    flexDirection: 'row',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 3,
    gap: 3,
    position: 'relative',
    overflow: 'hidden',
  },
  segmentItem: {
    flex: 1,
    minHeight: 32,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  segmentIndicator: {
    position: 'absolute',
    top: 3,
    left: 0,
    height: 32,
    borderRadius: 11,
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: '#32362B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 1,
  },
  segmentText: {
    fontSize: 12,
    fontWeight: '800',
    letterSpacing: 1,
  },
  segmentLabelWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },
  segmentBadgeDot: {
    position: 'absolute',
    top: -2,
    right: -4,
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#EF4444',
  },
  tag: {
    height: 19,
    paddingHorizontal: 6,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  tagText: {
    fontSize: 8.5,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    paddingHorizontal: 2,
  },
  sectionTitle: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.2,
    flexShrink: 0,
    textTransform: 'uppercase',
  },
  sectionHint: {
    fontSize: 9.5,
    flexShrink: 1,
    textAlign: 'right',
  },
  switchTrack: {
    width: 46,
    height: 28,
    borderRadius: 14,
    justifyContent: 'center',
  },
  switchThumb: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.18,
    shadowRadius: 2,
    elevation: 2,
  },
  dimGrid: {
    gap: 8,
  },
  dimCard: {
    minHeight: 64,
    borderRadius: 13,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 11,
    paddingVertical: 10,
  },
  dimCardHealth: {
    minHeight: 0,
    borderRadius: 18,
    paddingHorizontal: 15,
    paddingVertical: 14,
  },
  dimHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 4,
  },
  dimTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 0,
  },
  dimName: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flexShrink: 1,
    minWidth: 0,
  },
  dimIcon: {
    width: 19,
    height: 19,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dimIconHealth: {
    width: 28,
    height: 28,
    borderRadius: 9,
  },
  dimTitleBlock: { flexShrink: 1, minWidth: 0 },
  dimTitle: {
    fontSize: 11,
    fontWeight: '800',
    flexShrink: 1,
  },
  dimTitleHealth: {
    fontSize: 13,
    fontWeight: '700',
  },
  dimSubtitle: {
    fontSize: 8,
    letterSpacing: 0.7,
    marginTop: 1,
  },
  dimPreview: {
    marginTop: 4,
    fontSize: 10,
    lineHeight: 14,
    fontWeight: '500',
    height: 28,
  },
  dimNoteBox: {
    borderRadius: 11,
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginTop: 8,
  },
  dimNote: {
    fontSize: 11,
    lineHeight: 17,
    fontWeight: '500',
  },
});
