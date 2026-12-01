/**
 * recipe-mine 纯展示（2.G.6）。
 */
// @ts-nocheck
import type { RecipeMineScreenModel } from '@/hooks/health/use-recipe-mine-screen';
import type { RecipePalette } from '@/lib/home/recipe-theme';
import { recipeMineScreenStyles as styles } from '@/screens/health/recipe-mine-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';

function SectionLabel({ title, color }: { title: string; color: string }) {
  return <Text style={[styles.sectionLabel, { color }]}>{title}</Text>;
}

function SettingsRow({
  icon,
  title,
  subtitle,
  p,
  onPress,
  trailing,
  separator,
}: {
  icon: keyof typeof MaterialIcons.glyphMap;
  title: string;
  subtitle: string;
  p: RecipePalette;
  onPress?: () => void;
  trailing?: React.ReactNode;
  separator?: boolean;
}) {
  const body = (
    <View
      style={[
        styles.settingsRow,
        separator
          ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: p.border }
          : null,
      ]}>
      <MaterialIcons name={icon} size={22} color={p.primary} />
      <View style={styles.settingsCopy}>
        <Text style={[styles.rowTitle, { color: p.text }]}>{title}</Text>
        <Text style={[styles.rowSub, { color: p.textSecondary }]}>{subtitle}</Text>
      </View>
      {trailing}
    </View>
  );

  if (!onPress) return body;
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${title}，${subtitle}`}
      style={({ pressed }) => [{ opacity: pressed ? 0.72 : 1 }]}>
      {body}
    </Pressable>
  );
}

export function RecipeMineScreenView(model: RecipeMineScreenModel) {
  const {
    goKitchen,
    goManageCategories,
    hapticOn,
    loading,
    onToggleHaptic,
    p,
    stats,
    store,
    tabBarInset,
  } = model;

  if (loading && store.recipes.length === 0) {
    return (
      <View style={[styles.root, styles.centered, { backgroundColor: p.bg }]}>
        <ActivityIndicator color={p.primary} />
      </View>
    );
  }

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: p.bg }]}
      contentContainerStyle={[styles.content, { paddingBottom: tabBarInset + 16 }]}
      showsVerticalScrollIndicator={false}>
      <Text style={[styles.pageTitle, { color: p.text }]}>我的</Text>

      <SectionLabel title="设置" color={p.text} />
      <View style={[styles.card, { backgroundColor: p.card, borderColor: p.border }]}>
        <SettingsRow
          icon="folder-open"
          title="菜谱分类"
          subtitle="新建、编辑、排序和删除分类"
          p={p}
          separator
          onPress={goManageCategories}
          trailing={<MaterialIcons name="chevron-right" size={22} color={p.outlineMuted} />}
        />
        <SettingsRow
          icon="touch-app"
          title="触觉反馈"
          subtitle="操作时提供轻微震动"
          p={p}
          trailing={
            <Switch
              value={hapticOn}
              onValueChange={v => void onToggleHaptic(v)}
              trackColor={{ false: p.border, true: p.primary }}
              thumbColor="#ffffff"
              ios_backgroundColor={p.border}
            />
          }
        />
      </View>

      <SectionLabel title="我的厨房" color={p.text} />
      <View style={[styles.card, { backgroundColor: p.card, borderColor: p.border }]}>
        <View style={styles.statsRow}>
          <View style={styles.statCell}>
            <Text style={[styles.statValue, { color: p.text }]}>{stats.favoriteCount} 道</Text>
            <Text style={[styles.statLabel, { color: p.textSecondary }]}>收藏菜谱</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: p.border }]} />
          <View style={styles.statCell}>
            <Text style={[styles.statValue, { color: p.text }]}>{stats.organizedCount} 道</Text>
            <Text style={[styles.statLabel, { color: p.textSecondary }]}>已整理</Text>
          </View>
          <View style={[styles.statDivider, { backgroundColor: p.border }]} />
          <View style={styles.statCell}>
            <Text style={[styles.statValue, { color: p.text }]}>{stats.cookedTotal} 次</Text>
            <Text style={[styles.statLabel, { color: p.textSecondary }]}>完成制作</Text>
          </View>
        </View>
        <View style={[styles.kitchenDivider, { backgroundColor: p.border }]} />
        <Pressable
          onPress={goKitchen}
          accessibilityRole="button"
          accessibilityLabel="我的厨房"
          style={({ pressed }) => [styles.kitchenLink, { opacity: pressed ? 0.72 : 1 }]}>
          <MaterialIcons name="home" size={20} color={p.primary} />
          <Text style={[styles.kitchenLinkText, { color: p.text }]}>我的厨房</Text>
          <MaterialIcons name="edit" size={18} color={p.outlineMuted} />
        </Pressable>
      </View>

      <SectionLabel title="本月表现" color={p.text} />
      <View style={[styles.card, { backgroundColor: p.card, borderColor: p.border }]}>
        <View style={styles.monthGrid}>
          <View style={[styles.monthCell, styles.monthCellTL]}>
            <Text style={[styles.monthLabel, { color: p.textSecondary }]}>本月完成制作</Text>
            <Text style={[styles.monthValue, { color: p.text }]}>{stats.monthCooked} 次</Text>
          </View>
          <View style={[styles.monthVLine, { backgroundColor: p.border }]} />
          <View style={styles.monthCell}>
            <Text style={[styles.monthLabel, { color: p.textSecondary }]}>本月新增收藏</Text>
            <Text style={[styles.monthValue, { color: p.text }]}>{stats.monthAdded} 道</Text>
          </View>
        </View>
        <View style={[styles.monthHLine, { backgroundColor: p.border }]} />
        <View style={styles.monthGrid}>
          <View style={[styles.monthCell, styles.monthCellBL]}>
            <Text style={[styles.monthLabel, { color: p.textSecondary }]}>菜单规划天数</Text>
            <Text style={[styles.monthValue, { color: p.text }]}>{stats.planDays} 天</Text>
          </View>
          <View style={[styles.monthVLine, { backgroundColor: p.border }]} />
          <View style={styles.monthCell}>
            <Text style={[styles.monthLabel, { color: p.textSecondary }]}>连续下厨</Text>
            <Text style={[styles.monthValue, { color: p.text }]}>{stats.cookStreak} 天</Text>
          </View>
        </View>
      </View>
    </ScrollView>
  );
}
