/**
 * 首页「摄入记录」时间线条 + 空态（纯展示，含左滑删除壳）。
 */
import { HealthShimmerOverlay } from '@/hooks/health/health-motion';
import { Radius, Spacing } from '@/constants/design-tokens';
import type { HealthHomePalette } from '@/constants/health-home-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  Animated,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Reanimated, { useAnimatedStyle, type SharedValue } from 'react-native-reanimated';
import Swipeable from 'react-native-gesture-handler/ReanimatedSwipeable';

/** 侧滑操作条随 progress 显隐，避免半透明行底透出删除钮 */
function IntakeSwipeActionsReveal({
  progress,
  style,
  children,
}: {
  progress: SharedValue<number>;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  const animatedStyle = useAnimatedStyle(() => {
    const p = Math.min(1, Math.max(0, progress.value));
    return { opacity: p <= 0.02 ? 0 : Math.min(1, (p - 0.02) / 0.28) };
  });
  return <Reanimated.View style={[style, animatedStyle]}>{children}</Reanimated.View>;
}

export type HomeIntakeListLine = {
  key: string;
  recordId: string;
  /** 列表行对应的单一营养维度（用于详情页高亮） */
  metric: 'hydration' | 'protein' | 'carbohydrate' | 'calories';
  title: string;
  timeLine: string;
  amountRight: string;
  note: string;
  aiComment: string;
  /** 来源角标：AI 文本 / 拍照 / 快捷卡 / 手动 */
  sourceTag: string | null;
  icon: keyof typeof MaterialIcons.glyphMap;
  iconBgLight: string;
  iconBgDark: string;
  iconColor: string;
  /** 智谱解析中占位行，不可点进详情、不可滑动删除 */
  isPlaceholder?: boolean;
};

export type HomeIntakeListPreview = {
  lines: HomeIntakeListLine[];
  total: number;
  hasMore: boolean;
  showEmpty: boolean;
};

/** 右侧量：拆成数值 + 单位，同一行展示；合并行无数字前缀时整段作 value */
export function splitHomeIntakeAmountRight(
  amountRight: string,
): { value: string; unit: string } | null {
  const raw = amountRight.trim();
  if (!raw) return null;
  const m = raw.match(/^([\d.,]+)\s*(.*)$/);
  if (!m) return { value: raw, unit: '' };
  return { value: m[1], unit: (m[2] ?? '').trim() };
}

export type HomeIntakeListPaneProps = {
  hh: HealthHomePalette;
  isDark: boolean;
  sectionPanelStyle: StyleProp<ViewStyle>;
  intakeParseLocked: boolean;
  pageLoadError: boolean | string | null;
  quickAddEmpty: boolean;
  hasIntakeGap: boolean;
  intakeListPreview: HomeIntakeListPreview;
  timelineEnterAnims: Animated.Value[];
  dangerColor: string;
  onPrimaryColor: string;
  onOpenWrapup: () => void;
  onOpenSuggestMeal: () => void;
  onOpenHistory: () => void;
  onOpenRecord: (line: HomeIntakeListLine) => void;
  onDeleteRecord: (recordId: string) => void;
};

export function HomeIntakeListPane({
  hh,
  isDark,
  sectionPanelStyle,
  intakeParseLocked,
  pageLoadError,
  quickAddEmpty,
  hasIntakeGap,
  intakeListPreview,
  timelineEnterAnims,
  dangerColor,
  onPrimaryColor,
  onOpenWrapup,
  onOpenSuggestMeal,
  onOpenHistory,
  onOpenRecord,
  onDeleteRecord,
}: HomeIntakeListPaneProps) {
  const subtitle = intakeParseLocked
    ? '占位行置顶'
    : pageLoadError
      ? '本地缓存可读'
      : quickAddEmpty
        ? '今天仍然可以记录'
        : intakeListPreview.showEmpty
          ? '暂无记录'
          : `${intakeListPreview.total} 条 · 倒序${
              intakeListPreview.hasMore
                ? ` · 还有 ${intakeListPreview.total - intakeListPreview.lines.length} 条`
                : ''
            }`;

  return (
    <View>
      <View style={sectionPanelStyle}>
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[styles.sectionTitle, { color: hh.ink }]}>摄入记录</Text>
            <Text style={[styles.sectionSub, { color: hh.muted }]}>{subtitle}</Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={onOpenWrapup}
            accessibilityRole="button"
            accessibilityLabel="今日小结"
            style={styles.sectionActionRow}>
            <Text style={[styles.editBtn, { color: hh.pine, marginTop: 0 }]}>今日小结</Text>
          </TouchableOpacity>
          {hasIntakeGap ? (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={onOpenSuggestMeal}
              accessibilityRole="button"
              accessibilityLabel="按缺口补一餐"
              style={styles.sectionActionRow}>
              <Text style={[styles.editBtn, { color: hh.pine, marginTop: 0 }]}>补一餐</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={onOpenHistory}
            style={styles.sectionActionRow}>
            <Text style={[styles.editBtn, { color: hh.pine, marginTop: 0 }]}>
              {pageLoadError
                ? `最近 ${Math.min(3, intakeListPreview.lines.length)} 条`
                : '查看全部'}
            </Text>
            {!pageLoadError ? (
              <MaterialIcons name="chevron-right" size={14} color={hh.pine} />
            ) : null}
          </TouchableOpacity>
        </View>

        {intakeListPreview.showEmpty ? (
          <View
            style={[
              styles.intakeEmptyBox,
              { backgroundColor: hh.cardMuted, borderColor: hh.line },
            ]}>
            <Text style={[styles.intakeEmptyText, { color: hh.muted }]}>
              暂无摄入记录。可点上方快捷卡一键加量，或点右下角 + 手动 / AI / 拍照记录
            </Text>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={onOpenSuggestMeal}
              style={[styles.suggestMealEmptyBtn, { backgroundColor: hh.pine }]}
              accessibilityRole="button"
              accessibilityLabel="按今日缺口补一餐">
              <Text style={[styles.suggestMealEmptyBtnText, { color: hh.onPine }]}>按缺口补一餐</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.intakeList}>
            {intakeListPreview.lines.map((line, lineIndex) => {
              const amountParts = splitHomeIntakeAmountRight(line.amountRight);
              const isLastLine = lineIndex === intakeListPreview.lines.length - 1;
              const rowEnterAnim =
                timelineEnterAnims[lineIndex] ??
                timelineEnterAnims[timelineEnterAnims.length - 1];
              const rowOpacity = rowEnterAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 1],
              });
              const rowTranslateY = rowEnterAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [line.isPlaceholder ? -14 : 12, 0],
              });
              const rowInner = (
                <Animated.View
                  style={[
                    styles.intakeTimelineRow,
                    { opacity: rowOpacity, transform: [{ translateY: rowTranslateY }] },
                  ]}>
                  <Text style={[styles.intakeRowTime, { color: hh.muted }]}>{line.timeLine}</Text>
                  <View style={styles.intakeRailCol}>
                    <View
                      style={[
                        styles.intakeRailIcon,
                        {
                          backgroundColor: isDark ? line.iconBgDark : line.iconBgLight,
                          borderColor: hh.paper,
                        },
                      ]}>
                      <MaterialIcons name={line.icon} size={12} color={line.iconColor} />
                    </View>
                    {!isLastLine || intakeListPreview.hasMore ? (
                      <View style={[styles.intakeRailSeg, { backgroundColor: hh.lineStrong }]} />
                    ) : null}
                  </View>
                  <View
                    style={[
                      styles.intakeRow,
                      {
                        // 夜间与分区同底（透明），只留圆角描边；日间仍用 cardMuted 浅底
                        backgroundColor: line.isPlaceholder
                          ? 'rgba(224, 179, 90, 0.14)'
                          : isDark
                            ? 'transparent'
                            : hh.cardMuted,
                        borderColor: line.isPlaceholder ? 'rgba(196, 120, 82, 0.55)' : hh.line,
                        borderStyle: line.isPlaceholder ? 'dashed' : 'solid',
                        borderWidth: line.isPlaceholder ? 1.5 : StyleSheet.hairlineWidth,
                        flex: 1,
                        overflow: 'hidden',
                      },
                    ]}>
                    <View style={styles.intakeRowText}>
                      <View style={styles.intakeRowHeader}>
                        <Text style={[styles.intakeRowTitle, { color: hh.ink }]} numberOfLines={1}>
                          {line.title}
                        </Text>
                        {line.sourceTag ? (
                          <View
                            style={[
                              styles.intakeSourceTag,
                              {
                                backgroundColor: line.isPlaceholder
                                  ? 'rgba(224, 160, 74, 0.22)'
                                  : hh.aiTagBg,
                              },
                            ]}>
                            <Text
                              style={[
                                styles.intakeSourceTagText,
                                { color: line.isPlaceholder ? '#C47852' : hh.aiTagText },
                              ]}>
                              {line.sourceTag}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      {line.note ? (
                        <Text style={[styles.intakeRowMeta, { color: hh.muted }]} numberOfLines={2}>
                          {line.note}
                        </Text>
                      ) : null}
                      {line.aiComment ? (
                        <Text style={[styles.intakeRowMeta, { color: hh.muted }]} numberOfLines={2}>
                          {line.aiComment}
                        </Text>
                      ) : null}
                    </View>
                    {line.isPlaceholder ? <HealthShimmerOverlay active borderRadius={Radius.lg} /> : null}
                  </View>
                  {amountParts || line.isPlaceholder ? (
                    <View style={styles.intakeAmtCol}>
                      <Text
                        style={[
                          styles.intakeRowAmount,
                          { color: line.isPlaceholder ? '#B3A58C' : hh.ink },
                        ]}
                        numberOfLines={1}>
                        {amountParts?.value ?? '···'}
                      </Text>
                      {amountParts?.unit ? (
                        <Text style={[styles.intakeRowAmountUnit, { color: hh.muted }]} numberOfLines={1}>
                          {amountParts.unit}
                        </Text>
                      ) : null}
                    </View>
                  ) : null}
                </Animated.View>
              );

              if (line.isPlaceholder) {
                return <View key={line.key}>{rowInner}</View>;
              }

              return (
                <Swipeable
                  key={line.key}
                  overshootRight={false}
                  rightThreshold={44}
                  // 禁止给整行铺不透明直角底；否则夜间会盖住卡片圆角，看起来像色块硬贴
                  childrenContainerStyle={styles.swipeChildTransparent}
                  renderRightActions={(progress) => (
                    <IntakeSwipeActionsReveal progress={progress} style={styles.swipeDeleteReveal}>
                      <Pressable
                        onPress={() => onDeleteRecord(line.recordId)}
                        style={[styles.swipeDeleteAction, { backgroundColor: dangerColor }]}
                        accessibilityRole="button"
                        accessibilityLabel="删除这条摄入记录">
                        <MaterialIcons name="delete" size={22} color={onPrimaryColor} />
                        <Text style={[styles.swipeDeleteText, { color: onPrimaryColor }]}>删除</Text>
                      </Pressable>
                    </IntakeSwipeActionsReveal>
                  )}>
                  <Pressable
                    onPress={() => onOpenRecord(line)}
                    onLongPress={() => onDeleteRecord(line.recordId)}
                    delayLongPress={280}
                    style={({ pressed }) => [{ opacity: pressed ? 0.88 : 1 }]}>
                    {rowInner}
                  </Pressable>
                </Swipeable>
              );
            })}
            {intakeListPreview.hasMore ? (
              <TouchableOpacity
                activeOpacity={0.8}
                onPress={onOpenHistory}
                style={[
                  styles.intakeMoreBtn,
                  { backgroundColor: hh.cardMuted, borderColor: hh.line },
                ]}>
                <Text style={[styles.intakeMoreHint, { color: hh.pine }]}>
                  还有 {intakeListPreview.total - intakeListPreview.lines.length} 条 · 查看全部 ›
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.xl,
    gap: 10,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  sectionSub: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 3,
    lineHeight: 15,
  },
  editBtn: {
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.2,
    marginTop: 2,
  },
  sectionActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 0,
    marginTop: 2,
  },
  intakeEmptyBox: {
    borderRadius: Radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 22,
    paddingHorizontal: 16,
    alignItems: 'center',
    marginBottom: 0,
  },
  intakeEmptyText: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 20,
  },
  suggestMealEmptyBtn: {
    marginTop: 14,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  suggestMealEmptyBtnText: {
    fontSize: 13,
    fontWeight: '800',
  },
  intakeList: {
    gap: 0,
    marginBottom: 0,
  },
  intakeTimelineRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
    paddingVertical: 4,
  },
  intakeRailCol: {
    width: 22,
    alignItems: 'center',
    paddingTop: 2,
  },
  intakeRailIcon: {
    width: 22,
    height: 22,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
  },
  /** 轨只画在 icon 下方，避免与 icon 穿模 */
  intakeRailSeg: {
    width: 1.5,
    flex: 1,
    marginTop: 4,
    minHeight: 12,
    borderRadius: 1,
  },
  intakeRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: Radius.lg,
    borderCurve: 'continuous',
    paddingVertical: 7,
    paddingHorizontal: 9,
    borderWidth: StyleSheet.hairlineWidth,
    minWidth: 0,
  },
  /** 侧滑前景必须透明，圆角卡片才不会被直角底托住 */
  swipeChildTransparent: {
    backgroundColor: 'transparent',
  },
  swipeDeleteReveal: {
    alignSelf: 'stretch',
  },
  intakeRowText: {
    flex: 1,
    minWidth: 0,
  },
  intakeRowHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    flexWrap: 'wrap',
  },
  intakeRowTitle: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: -0.1,
    flexShrink: 1,
    minWidth: 0,
  },
  intakeSourceTag: {
    borderRadius: 6,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  intakeSourceTagText: {
    fontSize: 9,
    fontWeight: '700',
  },
  intakeRowTime: {
    width: 36,
    textAlign: 'right',
    fontSize: 11,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    flexShrink: 0,
    paddingTop: 6,
  },
  intakeRowMeta: {
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
    lineHeight: 14,
  },
  intakeAmtCol: {
    flexGrow: 0,
    flexShrink: 0,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'flex-end',
    gap: 3,
    paddingTop: 5,
    maxWidth: 84,
  },
  intakeRowAmount: {
    fontSize: 13,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
  intakeRowAmountUnit: {
    fontSize: 10,
    fontWeight: '500',
    textAlign: 'right',
  },
  intakeMoreBtn: {
    alignSelf: 'center',
    marginTop: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  intakeMoreHint: {
    fontSize: 12,
    fontWeight: '700',
    textAlign: 'center',
  },
  swipeDeleteAction: {
    width: 76,
    alignSelf: 'stretch',
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.lg,
    marginVertical: 4,
    gap: 4,
  },
  swipeDeleteText: {
    fontSize: 12,
    fontWeight: '800',
  },
});
