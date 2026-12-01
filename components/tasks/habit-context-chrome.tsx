/**
 * 习惯情境 · 顶栏 / 列表头尾 / 页脚 / 改名弹层（1.G.5）。纯展示。
 */
import { FoldRiseIn } from '@/hooks/fold-motion';
import type { HabitContextRowData } from '@/components/tasks/habit-context-row';
import { habitContextStyles as styles } from '@/components/tasks/habit-context.styles';
import { TaskFoldMotion } from '@/constants/task-fold-theme';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  Modal,
  Pressable,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { type AnimatedStyle } from 'react-native-reanimated';

type ThemeBits = {
  ink: string;
  ink2: string;
  muted: string;
  faint: string;
  line: string;
  line2: string;
  paper2: string;
  pond: string;
  onPond: string;
  frog: string;
  lily2: string;
  sun: string;
  amber2: string;
  amberInk: string;
  monoFontFamily?: string;
};

export function HabitContextAppBar({
  topPad,
  isDark,
  theme,
  subtitle,
  onBack,
}: {
  topPad: number;
  isDark: boolean;
  theme: ThemeBits;
  subtitle: string;
  onBack: () => void;
}) {
  return (
    <View style={[styles.appbar, { paddingTop: topPad }]}>
      <Pressable
        onPress={onBack}
        hitSlop={8}
        style={({ pressed }) => [styles.iconbtn, pressed && { opacity: 0.75 }]}>
        <MaterialIcons name="arrow-back" size={20} color={theme.ink2} />
      </Pressable>
      <View style={styles.appbarCenter}>
        <Text style={[styles.appbarTitle, { color: theme.ink }]}>习惯情境</Text>
        <Text style={[styles.appbarSub, { color: theme.muted }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      <Pressable
        style={({ pressed }) => [
          styles.pillbtn,
          {
            borderColor: theme.line2,
            backgroundColor: isDark ? 'rgba(255,252,245,0.08)' : 'rgba(255,252,245,0.66)',
            opacity: pressed ? 0.85 : 1,
          },
        ]}>
        <Text style={{ fontSize: 12, fontWeight: '700', color: theme.ink2 }}>＋ 新建</Text>
      </Pressable>
    </View>
  );
}

export function HabitContextListHeader({
  enterAnimate,
  holdEntrance,
  isDark,
  amberInk,
  amber2,
}: {
  enterAnimate: boolean;
  holdEntrance: boolean;
  isDark: boolean;
  amberInk: string;
  amber2: string;
}) {
  return (
    <View style={styles.headerBlock}>
      <FoldRiseIn
        animate={enterAnimate}
        index={0}
        duration={420}
        staggerMs={TaskFoldMotion.rowStagger}
        fromY={6}
        holdHidden={holdEntrance}>
        <View style={[styles.fbox, { backgroundColor: isDark ? amber2 : '#F8ECD7', borderColor: '#E8CDA2' }]}>
          <Text style={[styles.fboxText, { color: amberInk }]}>
            <Text style={{ fontWeight: '800' }}>情境是习惯的容器</Text>
            {' · '}
            主屏小习惯窗格按情境折叠；删除前必须没有习惯占用，或先迁移。
          </Text>
        </View>
      </FoldRiseIn>
    </View>
  );
}

export function HabitContextListFooter({
  enterAnimate,
  holdEntrance,
  footerRiseIndex,
  cardBg,
  isDark,
  theme,
  pendingMigrate,
  totalHabits,
  activeContexts,
  orderPreview,
  inlineName,
  adding,
  addSpringStyle,
  onChangeInlineName,
  onAdd,
  onMigrate,
}: {
  enterAnimate: boolean;
  holdEntrance: boolean;
  footerRiseIndex: number;
  cardBg: string;
  isDark: boolean;
  theme: ThemeBits;
  pendingMigrate: HabitContextRowData[];
  totalHabits: number;
  activeContexts: number;
  orderPreview: string;
  inlineName: string;
  adding: boolean;
  addSpringStyle: StyleProp<AnimatedStyle<ViewStyle>>;
  onChangeInlineName: (value: string) => void;
  onAdd: () => void;
  onMigrate: () => void;
}) {
  return (
    <View style={[styles.footerBlock, { paddingBottom: 8 }]}>
      <FoldRiseIn
        animate={enterAnimate}
        index={footerRiseIndex}
        duration={420}
        staggerMs={TaskFoldMotion.rowStagger}
        fromY={6}
        holdHidden={holdEntrance}>
        {pendingMigrate.length > 0 ? (
          <View style={[styles.card, { backgroundColor: cardBg, borderColor: theme.line2 }]}>
            <View style={styles.cardHead}>
              <Text style={[styles.cardTitle, { color: theme.ink2 }]}>待迁移习惯</Text>
              <Pressable onPress={onMigrate} hitSlop={6}>
                <Text style={{ fontSize: 11, color: '#6F856B', fontWeight: '600' }}>迁移 ›</Text>
              </Pressable>
            </View>
            {pendingMigrate.slice(0, 3).map((row) => (
              <View key={row.id} style={styles.histrow}>
                <Text style={styles.histEmoji}>🗓️</Text>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[styles.histTitle, { color: theme.ink2 }]} numberOfLines={1}>
                    {row.name}
                  </Text>
                  <Text style={[styles.histMeta, { color: theme.faint }]} numberOfLines={1}>
                    仍有 {row.count} 个习惯占用 · 请先迁移
                  </Text>
                </View>
                <View style={[styles.amberTag, { backgroundColor: theme.amber2 }]}>
                  <Text style={{ fontSize: 10, fontWeight: '700', color: theme.amberInk }}>
                    {row.count} 项
                  </Text>
                </View>
              </View>
            ))}
          </View>
        ) : null}

        <View style={[styles.card, { backgroundColor: cardBg, borderColor: theme.line2, marginTop: 6 }]}>
          <View style={styles.cardHead}>
            <Text style={[styles.cardTitle, { color: theme.ink2 }]}>情境统计</Text>
            <Text style={{ fontSize: 11, color: theme.faint }}>本周</Text>
          </View>
          <View style={styles.miniStat3}>
            <View
              style={[
                styles.miniStatCell,
                { backgroundColor: isDark ? theme.paper2 : 'rgba(255,252,245,0.62)' },
              ]}>
              <Text
                style={[
                  styles.miniStatNum,
                  { color: '#4E6552', fontFamily: theme.monoFontFamily },
                ]}>
                {totalHabits}
              </Text>
              <Text style={[styles.miniStatLabel, { color: theme.faint }]}>全部习惯</Text>
            </View>
            <View
              style={[
                styles.miniStatCell,
                { backgroundColor: isDark ? theme.paper2 : 'rgba(255,252,245,0.62)' },
              ]}>
              <Text
                style={[
                  styles.miniStatNum,
                  { color: '#4E6552', fontFamily: theme.monoFontFamily },
                ]}>
                {activeContexts}
              </Text>
              <Text style={[styles.miniStatLabel, { color: theme.faint }]}>活跃情境</Text>
            </View>
            <View
              style={[
                styles.miniStatCell,
                { backgroundColor: isDark ? theme.paper2 : 'rgba(255,252,245,0.62)' },
              ]}>
              <Text
                style={[
                  styles.miniStatNum,
                  { color: '#4E6552', fontFamily: theme.monoFontFamily },
                ]}>
                {pendingMigrate.length}
              </Text>
              <Text style={[styles.miniStatLabel, { color: theme.faint }]}>待迁移</Text>
            </View>
          </View>
        </View>

        <Animated.View style={[styles.ctxadd, addSpringStyle]}>
          <TextInput
            value={inlineName}
            onChangeText={onChangeInlineName}
            placeholder="输入情境名称，如「午休后」…"
            placeholderTextColor={theme.faint}
            style={[
              styles.finput,
              {
                color: theme.ink,
                borderColor: theme.line2,
                backgroundColor: isDark ? 'rgba(255,252,245,0.06)' : 'rgba(255,252,245,0.9)',
              },
            ]}
            onSubmitEditing={onAdd}
            returnKeyType="done"
          />
          <Pressable
            onPress={onAdd}
            disabled={!inlineName.trim() || adding}
            style={({ pressed }) => [
              styles.addBtn,
              {
                backgroundColor: theme.pond,
                opacity: !inlineName.trim() || adding ? 0.45 : pressed ? 0.88 : 1,
              },
            ]}>
            <Text style={{ color: theme.onPond, fontSize: 13, fontWeight: '800' }}>添加</Text>
          </Pressable>
        </Animated.View>

        <View style={styles.hintline}>
          <MaterialIcons name="lightbulb-outline" size={13} color={theme.sun} />
          <Text style={[styles.hintText, { color: theme.muted }]}>
            情境名称在同一账号内不可重复；排序跟随创建顺序，长按拖动可调整。
          </Text>
        </View>

        <View style={[styles.card, { backgroundColor: cardBg, borderColor: theme.line2, marginTop: 4 }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={[styles.frogmark, { backgroundColor: theme.lily2 }]}>
              <MaterialIcons name="spa" size={16} color={theme.frog} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={[styles.cardTitle, { color: '#536155' }]}>主屏展示顺序</Text>
              <Text style={{ fontSize: 11, color: theme.faint }} numberOfLines={1}>
                {orderPreview}
              </Text>
            </View>
            <Text style={{ fontSize: 11, color: '#6F856B', fontWeight: '600' }}>调整 ›</Text>
          </View>
        </View>
      </FoldRiseIn>
    </View>
  );
}

export function HabitContextFooterBar({
  footPad,
  isDark,
  theme,
  onDone,
}: {
  footPad: number;
  isDark: boolean;
  theme: ThemeBits;
  onDone: () => void;
}) {
  return (
    <View
      style={[
        styles.foot,
        {
          paddingBottom: footPad,
          backgroundColor: isDark ? 'rgba(20,28,24,0.94)' : 'rgba(244,240,232,0.94)',
          borderTopColor: theme.line,
        },
      ]}>
      <Pressable
        onPress={onDone}
        style={({ pressed }) => [
          styles.primary,
          { backgroundColor: theme.pond, opacity: pressed ? 0.9 : 1 },
        ]}>
        <Text style={{ color: theme.onPond, fontSize: 15, fontWeight: '800' }}>完成</Text>
      </Pressable>
    </View>
  );
}

export function HabitContextRenameModal({
  visible,
  isDark,
  theme,
  draft,
  onChangeDraft,
  onClose,
  onSave,
}: {
  visible: boolean;
  isDark: boolean;
  theme: ThemeBits;
  draft: string;
  onChangeDraft: (value: string) => void;
  onClose: () => void;
  onSave: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.modalBackdrop} onPress={onClose} />
      <View
        style={[
          styles.modalCard,
          {
            backgroundColor: isDark ? theme.paper2 : '#FFFDF8',
            borderColor: theme.line2,
          },
        ]}>
        <Text style={[styles.modalTitle, { color: theme.ink }]}>内联改名</Text>
        <TextInput
          value={draft}
          onChangeText={onChangeDraft}
          autoFocus
          placeholder="情境名称"
          placeholderTextColor={theme.faint}
          style={[
            styles.input,
            {
              color: theme.ink,
              borderColor: theme.line2,
              backgroundColor: isDark ? 'rgba(255,252,245,0.06)' : '#fff',
            },
          ]}
          onSubmitEditing={onSave}
        />
        <View style={styles.modalActions}>
          <Pressable onPress={onClose} style={styles.modalBtn}>
            <Text style={{ color: theme.muted, fontWeight: '700' }}>取消</Text>
          </Pressable>
          <Pressable
            onPress={onSave}
            disabled={!draft.trim()}
            style={[
              styles.modalBtnPrimary,
              { backgroundColor: theme.pond, opacity: !draft.trim() ? 0.5 : 1 },
            ]}>
            <Text style={{ color: theme.onPond, fontWeight: '800' }}>保存</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}
