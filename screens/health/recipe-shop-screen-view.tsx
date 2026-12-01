/**
 * recipe-shop 纯展示（2.G.6）。
 */
// @ts-nocheck
import { AiPantrySuggestSheet } from '@/components/recipe/ai-pantry-suggest-sheet';
import type { RecipeShopScreenModel } from '@/hooks/health/use-recipe-shop-screen';
import { formatShopSources, SHOP_STATUS_META, type ShopListItem } from '@/hooks/bridges/recipe-shop';
import { recipeShopScreenStyles as styles } from '@/screens/health/recipe-shop-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export function RecipeShopScreenView(model: RecipeShopScreenModel) {
  const {
    aiPantryVisible,
    allSelected,
    applyBatchStatus,
    batchMode,
    busy,
    byRecipe,
    byStatus,
    collapsed,
    exitBatch,
    hasSources,
    items,
    loading,
    onClear,
    onLongPressItem,
    onToggleItem,
    p,
    recipes,
    reload,
    removeSelected,
    selected,
    setAiPantryVisible,
    setBatchMode,
    setViewMode,
    shopState,
    tabBarInset,
    toggleCollapse,
    toggleSelectAll,
    viewMode,
  } = model;

  const renderItemRow = (item: ShopListItem, isLast: boolean) => {
    const checked = item.status === 'bought';
    const isSelected = selected.has(item.key);
    return (
      <Pressable
        key={item.key}
        onPress={() => void onToggleItem(item)}
        onLongPress={() => onLongPressItem(item)}
        disabled={busy}
        style={({ pressed }) => [
          styles.itemRow,
          !isLast ? { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: p.border } : null,
          { opacity: pressed ? 0.72 : 1 },
        ]}>
        <View style={styles.itemMain}>
          <Text style={[styles.itemName, { color: p.text }, checked && styles.itemStruck]} numberOfLines={1}>
            {item.name}
          </Text>
          {viewMode === 'status' ? (
            <Text style={[styles.itemFrom, { color: p.outlineMuted }]} numberOfLines={1}>
              {formatShopSources(item)}
            </Text>
          ) : null}
        </View>
        <Text style={[styles.itemAmount, { color: p.outlineMuted }]} numberOfLines={1}>
          {item.amount}
        </Text>
        {batchMode ? (
          <View
            style={[
              styles.checkOuter,
              {
                borderColor: isSelected ? p.primary : p.outlineMuted,
                backgroundColor: isSelected ? p.primary : 'transparent',
              },
            ]}>
            {isSelected ? <MaterialIcons name="check" size={14} color="#fff" /> : null}
          </View>
        ) : (
          <View
            style={[
              styles.checkOuter,
              {
                borderColor: checked ? p.primary : p.outlineMuted,
                backgroundColor: checked ? p.primarySoft : 'transparent',
              },
            ]}>
            {checked ? <MaterialIcons name="check" size={14} color={p.primary} /> : null}
          </View>
        )}
      </Pressable>
    );
  };

  const renderSection = (id: string, title: string, sectionItems: ShopListItem[]) => {
    const isCollapsed = collapsed[id] === true;
    return (
      <View key={id} style={styles.section}>
        <Pressable
          onPress={() => toggleCollapse(id)}
          style={styles.sectionHead}
          accessibilityRole="button"
          accessibilityState={{ expanded: !isCollapsed }}>
          <MaterialIcons
            name={isCollapsed ? 'chevron-right' : 'keyboard-arrow-down'}
            size={22}
            color={p.text}
          />
          <Text style={[styles.sectionTitle, { color: p.text }]}>{title}</Text>
          {sectionItems.length > 0 ? (
            <Text style={[styles.sectionCount, { color: p.outlineMuted }]}>{sectionItems.length}</Text>
          ) : null}
        </Pressable>
        {!isCollapsed ? (
          sectionItems.length === 0 ? (
            <Text style={[styles.emptyHint, { color: p.outlineMuted }]}>暂无项目</Text>
          ) : (
            <View style={styles.sectionBody}>{sectionItems.map((it, i) => renderItemRow(it, i === sectionItems.length - 1))}</View>
          )
        ) : null}
      </View>
    );
  };


  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: tabBarInset + (batchMode ? 96 : 16) }]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.pageHead}>
          <View style={styles.headRow}>
            <Text style={[styles.pageTitle, { color: p.text }]}>采购</Text>
            <View style={styles.headActions}>
              <Pressable
                onPress={() => setAiPantryVisible(true)}
                style={({ pressed }) => [
                  styles.btnGhost,
                  {
                    borderColor: p.border,
                    backgroundColor: p.accentSoft,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
                accessibilityLabel="冰箱食材选菜">
                <MaterialIcons name="kitchen" size={16} color={p.accent} />
                <Text style={[styles.btnGhostText, { color: p.accent }]}>AI 选菜</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  if (batchMode) exitBatch();
                  else setBatchMode(true);
                }}
                style={({ pressed }) => [
                  styles.btnPrimary,
                  { backgroundColor: p.primary, opacity: pressed ? 0.85 : 1 },
                ]}>
                <Text style={styles.btnPrimaryText}>{batchMode ? '完成' : '批量操作'}</Text>
              </Pressable>
              <Pressable
                onPress={onClear}
                style={({ pressed }) => [
                  styles.btnGhost,
                  { borderColor: p.border, backgroundColor: p.card, opacity: pressed ? 0.85 : 1 },
                ]}>
                <Text style={[styles.btnGhostText, { color: p.danger }]}>清空</Text>
              </Pressable>
            </View>
          </View>
          <Text style={[styles.pageSub, { color: p.outlineMuted }]}>
            按菜单或菜谱详情「加入采购」生成清单。{'\n'}
            常见调料默认视为已有库存，仅特殊调料会加入采购。
          </Text>
        </View>

        {/* 视图切换 */}
        <View style={[styles.segment, { backgroundColor: p.isDark ? 'rgba(148,163,184,0.12)' : 'rgba(0,0,0,0.05)' }]}>
          <Pressable
            onPress={() => setViewMode('recipe')}
            style={[
              styles.segmentBtn,
              viewMode === 'recipe' ? { backgroundColor: p.card } : null,
            ]}>
            <Text
              style={[
                styles.segmentText,
                { color: viewMode === 'recipe' ? p.text : p.outlineMuted },
              ]}>
              按菜谱
            </Text>
          </Pressable>
          <Pressable
            onPress={() => setViewMode('status')}
            style={[
              styles.segmentBtn,
              viewMode === 'status' ? { backgroundColor: p.card } : null,
            ]}>
            <Text
              style={[
                styles.segmentText,
                { color: viewMode === 'status' ? p.text : p.outlineMuted },
              ]}>
              按采购状态
            </Text>
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color={p.primary} style={{ marginTop: 40 }} />
        ) : !hasSources ? (
          <View style={[styles.emptyCard, { backgroundColor: p.card, borderColor: p.border }]}>
            <MaterialIcons name="shopping-cart" size={36} color={p.outlineMuted} />
            <Text style={[styles.emptyTitle, { color: p.text }]}>采购清单还是空的</Text>
            <Text style={[styles.emptySub, { color: p.outlineMuted }]}>
              在「计划」里安排菜，或到菜谱详情点「加入采购」
            </Text>
          </View>
        ) : items.length === 0 ? (
          <View style={[styles.emptyCard, { backgroundColor: p.card, borderColor: p.border }]}>
            <Text style={[styles.emptyTitle, { color: p.text }]}>
              {shopState.dismissedKeys.length > 0 ? '采购清单已清空' : '还没有可采购的食材'}
            </Text>
            <Text style={[styles.emptySub, { color: p.outlineMuted }]}>
              {shopState.dismissedKeys.length > 0
                ? '计划中的菜还在。再次「加入采购」或安排新菜后，对应食材会重新出现。'
                : '给相关菜谱补上食材后，这里会自动出现采购项'}
            </Text>
          </View>
        ) : viewMode === 'status' ? (
          SHOP_STATUS_META.map(meta =>
            renderSection(meta.key, meta.label, byStatus[meta.key]),
          )
        ) : (
          byRecipe.map(g => renderSection(`recipe-${g.title}`, g.title, g.items))
        )}
      </ScrollView>

      {batchMode ? (
        <View
          style={[
            styles.batchBar,
            {
              backgroundColor: p.card,
              borderColor: p.border,
              bottom: tabBarInset - 4,
            },
          ]}>
          <View style={styles.batchTopRow}>
            <Text style={[styles.batchHint, { color: p.outlineMuted }]}>
              已选 {selected.size}/{items.length} 项
            </Text>
            <View style={styles.batchTopActions}>
              <Pressable onPress={toggleSelectAll} hitSlop={8}>
                <Text style={[styles.batchLink, { color: p.primary }]}>
                  {allSelected ? '取消全选' : '全选'}
                </Text>
              </Pressable>
              <Pressable onPress={removeSelected} hitSlop={8}>
                <Text style={[styles.batchLink, { color: p.danger }]}>移除</Text>
              </Pressable>
            </View>
          </View>
          <View style={styles.batchActions}>
            <Pressable
              onPress={() => applyBatchStatus('todo')}
              style={[styles.batchChip, { borderColor: p.border }]}>
              <Text style={{ color: p.text, fontWeight: '700', fontSize: 13 }}>待采购</Text>
            </Pressable>
            <Pressable
              onPress={() => applyBatchStatus('stock')}
              style={[styles.batchChip, { borderColor: p.border }]}>
              <Text style={{ color: p.text, fontWeight: '700', fontSize: 13 }}>库存</Text>
            </Pressable>
            <Pressable
              onPress={() => applyBatchStatus('bought')}
              style={[styles.batchChip, { backgroundColor: p.primary, borderColor: p.primary }]}>
              <Text style={{ color: '#fff', fontWeight: '700', fontSize: 13 }}>已采购</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      <AiPantrySuggestSheet
        visible={aiPantryVisible}
        onClose={() => setAiPantryVisible(false)}
        recipeStore={recipes}
        onApplied={() => {
          void reload();
        }}
      />
    </View>
  );
}
