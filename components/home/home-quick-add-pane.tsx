/**
 * 首页「快速添加」区：空态起步卡 / 横滑快捷卡（纯展示壳）。
 */
import { HEALTH_MOTION_EASE } from '@/hooks/health/health-motion';
import { Spacing, Radius } from '@/constants/design-tokens';
import type { HealthHomePalette } from '@/constants/health-home-theme';
import {
  formatQuickAddAmount,
  QUICK_ADD_STARTER_SUGGESTIONS,
  type QuickAddCardItem,
} from '@/hooks/bridges/quick-add-cards';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

export type HomeQuickAddPaneProps = {
  hh: HealthHomePalette;
  sectionPanelStyle: StyleProp<ViewStyle>;
  cardWidth: number;
  intakeParseLocked: boolean;
  quickAddEmpty: boolean;
  quickAddItems: QuickAddCardItem[];
  addingStarterKey: string | null;
  quickAddSuccessKey: string | null;
  quickAddCardAnims: Animated.Value[];
  motionReduced: boolean;
  ensurePressAnim: (index: number) => { press: Animated.Value; iconLift: Animated.Value };
  registerCardNode: (key: string, node: View | null) => void;
  onManageQuickAdd: () => void;
  onCreateQuickAdd: () => void;
  onEnableStarter: (starterKey: string) => void;
  onPressCard: (item: QuickAddCardItem, index: number) => void;
  onLockedPress: () => void;
};

export function HomeQuickAddPane({
  hh,
  sectionPanelStyle,
  cardWidth,
  intakeParseLocked,
  quickAddEmpty,
  quickAddItems,
  addingStarterKey,
  quickAddSuccessKey,
  quickAddCardAnims,
  motionReduced,
  ensurePressAnim,
  registerCardNode,
  onManageQuickAdd,
  onCreateQuickAdd,
  onEnableStarter,
  onPressCard,
  onLockedPress,
}: HomeQuickAddPaneProps) {
  return (
    <View>
      <View style={[sectionPanelStyle, { opacity: intakeParseLocked ? 0.72 : 1 }]}>
        <View style={styles.sectionHeader}>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={styles.quickAddTitleRow}>
              <Text style={[styles.sectionTitle, { color: hh.ink }]}>快速添加</Text>
              {quickAddEmpty ? (
                <View style={[styles.quickAddEmptyBadge, { backgroundColor: hh.cardMuted }]}>
                  <Text style={[styles.quickAddEmptyBadgeText, { color: hh.faint }]}>空态</Text>
                </View>
              ) : null}
            </View>
            <Text style={[styles.sectionSub, { color: intakeParseLocked ? '#C47852' : hh.muted }]}>
              {intakeParseLocked
                ? '解析完成前不可用'
                : quickAddEmpty
                  ? '添加后点一下就能记录'
                  : '点一下，立即写入'}
            </Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.75}
            disabled={intakeParseLocked}
            onPress={() => {
              if (intakeParseLocked) return;
              onManageQuickAdd();
            }}
            style={styles.quickAddManageBtn}
            accessibilityRole="button"
            accessibilityLabel="快捷卡管理">
            <MaterialIcons name="tune" size={14} color={intakeParseLocked ? hh.faint : hh.pine} />
            <Text
              style={[styles.editBtn, { color: intakeParseLocked ? hh.faint : hh.pine, marginTop: 0 }]}>
              快捷卡管理
            </Text>
          </TouchableOpacity>
        </View>

        {quickAddEmpty ? (
          <View style={styles.quickAddEmptyStack}>
            <Pressable
              onPress={() => {
                if (intakeParseLocked) return;
                onCreateQuickAdd();
              }}
              disabled={intakeParseLocked}
              style={({ pressed }) => [
                styles.quickAddEmptyBox,
                {
                  backgroundColor: hh.cardMuted,
                  borderColor: hh.lineStrong,
                  opacity: intakeParseLocked ? 0.55 : pressed ? 0.88 : 1,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="新建快捷卡">
              <View style={[styles.quickAddEmptyPlus, { backgroundColor: hh.sageSoft }]}>
                <MaterialIcons name="add" size={20} color={hh.pine} />
              </View>
              <Text style={[styles.quickAddEmptyText, { color: hh.muted }]}>
                还没有快捷卡，添加后点一下就能记录
              </Text>
            </Pressable>

            <View
              style={[styles.quickAddStarterCard, { backgroundColor: hh.cardMuted, borderColor: hh.line }]}>
              <View style={styles.quickAddStarterHeader}>
                <Text style={[styles.quickAddStarterTitle, { color: hh.ink }]}>从这三张开始</Text>
                <Text style={[styles.quickAddStarterSide, { color: hh.faint }]}>常喝 / 常吃</Text>
              </View>
              {QUICK_ADD_STARTER_SUGGESTIONS.map((starter, index) => {
                const busy = addingStarterKey === starter.starterKey;
                const locked = intakeParseLocked || Boolean(addingStarterKey);
                return (
                  <View
                    key={starter.starterKey}
                    style={[
                      styles.quickAddStarterRow,
                      index < QUICK_ADD_STARTER_SUGGESTIONS.length - 1
                        ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: hh.line }
                        : null,
                    ]}>
                    <View style={[styles.quickAddStarterIcon, { backgroundColor: hh.card }]}>
                      <MaterialIcons
                        name={starter.icon as keyof typeof MaterialIcons.glyphMap}
                        size={18}
                        color={hh.pine}
                      />
                    </View>
                    <View style={styles.quickAddStarterText}>
                      <Text style={[styles.quickAddStarterLabel, { color: hh.ink }]} numberOfLines={1}>
                        {starter.label}
                      </Text>
                      <Text style={[styles.quickAddStarterAmount, { color: hh.muted }]}>
                        {starter.amountLabel}
                      </Text>
                    </View>
                    <Pressable
                      onPress={() => onEnableStarter(starter.starterKey)}
                      disabled={locked}
                      style={({ pressed }) => [
                        styles.quickAddStarterAddBtn,
                        {
                          backgroundColor: hh.card,
                          borderColor: hh.lineStrong,
                          opacity: locked ? 0.55 : pressed ? 0.82 : 1,
                        },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={`添加${starter.label}`}>
                      {busy ? (
                        <ActivityIndicator size="small" color={hh.pine} />
                      ) : (
                        <Text style={[styles.quickAddStarterAddText, { color: hh.pine }]}>添加</Text>
                      )}
                    </Pressable>
                  </View>
                );
              })}
            </View>

            <Pressable
              onPress={() => {
                if (intakeParseLocked) return;
                onCreateQuickAdd();
              }}
              disabled={intakeParseLocked}
              style={({ pressed }) => [
                styles.quickAddCreateBtn,
                {
                  backgroundColor: hh.pine,
                  opacity: intakeParseLocked ? 0.5 : pressed ? 0.9 : 1,
                },
              ]}
              accessibilityRole="button"
              accessibilityLabel="新建快捷卡">
              <MaterialIcons name="add" size={18} color={hh.onPine} />
              <Text style={[styles.quickAddCreateBtnText, { color: hh.onPine }]}>新建快捷卡</Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            nestedScrollEnabled
            directionalLockEnabled
            contentContainerStyle={styles.quickAddScrollContent}
            style={styles.quickAddScroll}>
            {quickAddItems.map((item, index) => {
              const cardAnim =
                quickAddCardAnims[index] ?? quickAddCardAnims[quickAddCardAnims.length - 1];
              const { press: pressAnim, iconLift } = ensurePressAnim(index);
              const itemOpacity = cardAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [0, 1],
              });
              const itemTranslateY = cardAnim.interpolate({
                inputRange: [0, 1],
                outputRange: [12, 0],
              });
              const iconTranslateY = iconLift.interpolate({
                inputRange: [0, 1],
                outputRange: [0, -4],
              });
              const showCheck = quickAddSuccessKey === item.key;

              return (
                <View
                  key={item.key}
                  ref={(node) => registerCardNode(item.key, node)}
                  collapsable={false}>
                  <Animated.View
                    style={{
                      opacity: itemOpacity,
                      transform: [{ translateY: itemTranslateY }, { scale: pressAnim }],
                    }}>
                    <Pressable
                      style={[
                        styles.quickAddCard,
                        {
                          backgroundColor: hh.card,
                          borderColor: hh.line,
                          width: cardWidth,
                          opacity: intakeParseLocked ? 0.45 : 1,
                        },
                      ]}
                      disabled={intakeParseLocked}
                      onPressIn={() => {
                        if (motionReduced) return;
                        Animated.timing(pressAnim, {
                          toValue: 0.96,
                          duration: 100,
                          easing: HEALTH_MOTION_EASE,
                          useNativeDriver: true,
                        }).start();
                      }}
                      onPressOut={() => {
                        Animated.spring(pressAnim, {
                          toValue: 1,
                          speed: 28,
                          bounciness: 8,
                          useNativeDriver: true,
                        }).start();
                      }}
                      onPress={() => {
                        if (intakeParseLocked) {
                          onLockedPress();
                          return;
                        }
                        onPressCard(item, index);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`快速添加${item.label}`}>
                      <View style={styles.quickAddPlus}>
                        {showCheck ? (
                          <MaterialIcons name="check" size={14} color={hh.pine} />
                        ) : (
                          <Text style={[styles.quickAddPlusText, { color: hh.faint }]}>＋</Text>
                        )}
                      </View>
                      <Animated.View
                        style={[
                          styles.quickAddIconWrap,
                          { backgroundColor: hh.cardMuted, transform: [{ translateY: iconTranslateY }] },
                        ]}>
                        <MaterialIcons
                          name={item.icon as keyof typeof MaterialIcons.glyphMap}
                          size={18}
                          color={hh.inkSoft}
                        />
                      </Animated.View>
                      <Text style={[styles.quickAddLabel, { color: hh.inkSoft }]} numberOfLines={1}>
                        {item.label}
                      </Text>
                      <Text style={[styles.quickAddValue, { color: hh.muted }]}>
                        {formatQuickAddAmount(item)}
                      </Text>
                    </Pressable>
                  </Animated.View>
                </View>
              );
            })}
          </ScrollView>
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
  quickAddTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flexWrap: 'wrap',
  },
  quickAddEmptyBadge: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  quickAddEmptyBadgeText: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  quickAddManageBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  quickAddEmptyStack: {
    gap: Spacing.lg,
  },
  quickAddEmptyBox: {
    borderRadius: Radius.lg,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    paddingVertical: 28,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 10,
  },
  quickAddEmptyPlus: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddEmptyText: {
    fontSize: 13,
    fontWeight: '500',
    textAlign: 'center',
    lineHeight: 19,
  },
  quickAddStarterCard: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingTop: 14,
    paddingBottom: 4,
  },
  quickAddStarterHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: 6,
    gap: 8,
  },
  quickAddStarterTitle: {
    fontSize: 14,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  quickAddStarterSide: {
    fontSize: 11,
    fontWeight: '600',
  },
  quickAddStarterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
  },
  quickAddStarterIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickAddStarterText: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  quickAddStarterLabel: {
    fontSize: 14,
    fontWeight: '700',
  },
  quickAddStarterAmount: {
    fontSize: 12,
    fontWeight: '500',
  },
  quickAddStarterAddBtn: {
    minWidth: 56,
    height: 32,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  quickAddStarterAddText: {
    fontSize: 13,
    fontWeight: '700',
  },
  quickAddCreateBtn: {
    height: 48,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  quickAddCreateBtnText: {
    fontSize: 15,
    fontWeight: '800',
    letterSpacing: -0.2,
  },
  quickAddScroll: {
    marginBottom: 0,
    marginHorizontal: -Spacing.md,
  },
  quickAddScrollContent: {
    flexDirection: 'row',
    gap: Spacing.md,
    paddingHorizontal: Spacing.md,
  },
  quickAddCard: {
    borderRadius: 14,
    paddingTop: 10,
    paddingBottom: 8,
    paddingHorizontal: 8,
    alignItems: 'flex-start',
    justifyContent: 'flex-start',
    borderWidth: StyleSheet.hairlineWidth,
    position: 'relative',
    minHeight: 90,
  },
  quickAddPlus: {
    position: 'absolute',
    top: 6,
    right: 6,
    width: 16,
    height: 16,
    alignItems: 'center',
    justifyContent: 'center',
    zIndex: 1,
  },
  quickAddPlusText: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 14,
  },
  quickAddIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  quickAddLabel: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 2,
    maxWidth: '100%',
  },
  quickAddValue: {
    fontSize: 11,
    fontWeight: '600',
  },
});
