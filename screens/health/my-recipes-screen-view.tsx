/**
 * my-recipes 纯展示（2.G.6）。
 */
// @ts-nocheck
import { CrudListScreen, ScreenEmptyState } from '@/components/crud';
import { RecipeBasketFab } from '@/components/recipe/recipe-basket-fab';
import { RecipeMotionPressable } from '@/components/recipe/recipe-motion-pressable';
import { StoredImage } from '@/components/ui/stored-image';
import type { MyRecipesScreenModel } from '@/hooks/health/use-my-recipes-screen';
import { formatRecipeRelativeTime } from '@/lib/home/recipe-theme';
import { resolveRecipeCategoryIcon } from '@/lib/home/recipe-category-icons';
import { iconKeyForCategory } from '@/hooks/bridges/recipe-category-meta';
import {
  recipeListPreviewSubtitle,
  recipeListPreviewTitle,
  type RecipeCategory,
  type RecipeItem,
} from '@/hooks/bridges/recipes';
import { myRecipesScreenStyles as styles } from '@/screens/health/my-recipes-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

export function MyRecipesScreenView(model: MyRecipesScreenModel) {
  const {
    ALL_CATEGORY,
    SIDEBAR_W,
    basketBusyId,
    basketCount,
    basketIds,
    categories,
    categoryMeta,
    categoryModal,
    categoryNameDraft,
    categorySaving,
    closeCategoryModal,
    editMode,
    filterActive,
    filterKey,
    filteredRecipes,
    goBasket,
    goView,
    hasCategories,
    loading,
    onAddToBasket,
    onCategoryMenu,
    onDeleteRecipe,
    onPressFilter,
    onPressNew,
    onPressSort,
    openCreateCategory,
    p,
    pageBg,
    recipeCount,
    refreshControl,
    saveCategoryModal,
    search,
    selectedCategoryId,
    setCategoryNameDraft,
    setEditMode,
    setSearch,
    setSelectedCategoryId,
    showEmpty,
    sortKey,
    sortLabel,
    tabBarInset,
  } = model;

    const recipeHeader = !showEmpty ? (
    <View style={[styles.toolsWrap, { backgroundColor: pageBg }]}>
      <View style={[styles.searchBar, { backgroundColor: p.card, borderColor: p.border }]}>
        <MaterialIcons name="search" size={20} color={p.outlineMuted} />
        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="搜索菜名、食材、步骤"
          placeholderTextColor={p.outlineMuted}
          style={[styles.searchInput, { color: p.text }]}
          returnKeyType="search"
          clearButtonMode="while-editing"
        />
        {search.length > 0 ? (
          <Pressable onPress={() => setSearch('')} hitSlop={8} accessibilityLabel="清除搜索">
            <MaterialIcons name="close" size={18} color={p.outlineMuted} />
          </Pressable>
        ) : null}
      </View>

      <View style={styles.toolbar}>
        <Pressable
          onPress={onPressSort}
          style={({ pressed }) => [
            styles.toolBtn,
            { backgroundColor: p.card, borderColor: p.border, opacity: pressed ? 0.85 : 1 },
          ]}>
          <MaterialIcons name="swap-vert" size={16} color={p.text} />
          <Text style={[styles.toolBtnText, { color: p.text }]}>排序</Text>
        </Pressable>
        <Pressable
          onPress={onPressFilter}
          style={({ pressed }) => [
            styles.toolBtn,
            {
              backgroundColor: filterActive ? p.primarySoft : p.card,
              borderColor: filterActive ? p.primary : p.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}>
          <MaterialIcons name="tune" size={16} color={filterActive ? p.primary : p.text} />
          <Text style={[styles.toolBtnText, { color: filterActive ? p.primary : p.text }]}>筛选</Text>
        </Pressable>
        <Pressable
          onPress={() => setEditMode(v => !v)}
          style={({ pressed }) => [
            styles.toolBtn,
            {
              backgroundColor: editMode ? p.primarySoft : p.card,
              borderColor: editMode ? p.primary : p.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}>
          <MaterialIcons name="edit-note" size={16} color={editMode ? p.primary : p.text} />
          <Text style={[styles.toolBtnText, { color: editMode ? p.primary : p.text }]}>
            {editMode ? '完成' : '编辑'}
          </Text>
        </Pressable>
        <Pressable
          onPress={onPressNew}
          style={({ pressed }) => [
            styles.toolBtnPrimary,
            { backgroundColor: p.primary, opacity: pressed ? 0.88 : 1 },
          ]}
          accessibilityLabel="新建菜谱">
          <MaterialIcons name="add" size={18} color="#fff" />
          <Text style={styles.toolBtnPrimaryText}>新建</Text>
        </Pressable>
      </View>

      {editMode ? (
        <View style={styles.editRow}>
          <Pressable
            style={({ pressed }) => [
              styles.editCatBtn,
              { backgroundColor: p.primarySoft, borderColor: p.border, opacity: pressed ? 0.8 : 1 },
            ]}
            onPress={openCreateCategory}
            accessibilityLabel="新建分类">
            <MaterialIcons name="create-new-folder" size={18} color={p.primary} />
            <Text style={[styles.editCatBtnText, { color: p.primary }]}>新建分类</Text>
          </Pressable>
          {hasCategories && !loading ? (
            <Text style={[styles.editHint, { color: p.textSecondary }]}>{recipeCount} 道拿手菜</Text>
          ) : null}
        </View>
      ) : null}
    </View>
  ) : null;

  const renderCategoryTab = (cat: RecipeCategory | null, index: number) => {
    const isAll = cat == null;
    const id = isAll ? ALL_CATEGORY : cat.id;
    const active = selectedCategoryId === id;
    const label = isAll ? '全部' : cat.name;
    const iconOpt = isAll
      ? null
      : resolveRecipeCategoryIcon(iconKeyForCategory(cat.id, cat.name, categoryMeta), cat.name, index);

    return (
      <Pressable
        key={id}
        onPress={() => setSelectedCategoryId(id)}
        onLongPress={isAll || !editMode ? undefined : () => onCategoryMenu(cat)}
        style={({ pressed }) => [
          styles.catTab,
          {
            backgroundColor: active ? p.primary : p.card,
            borderColor: active ? p.primary : p.border,
            opacity: pressed ? 0.9 : 1,
          },
        ]}
        accessibilityRole="tab"
        accessibilityState={{ selected: active }}
        accessibilityLabel={label}>
        {isAll ? (
          <MaterialIcons name="apps" size={22} color={active ? '#fff' : p.accent} />
        ) : (
          <Text style={{ fontSize: 22, lineHeight: 28 }}>{iconOpt!.emoji}</Text>
        )}
        <Text
          style={[styles.catTabText, { color: active ? '#fff' : p.outline }]}
          numberOfLines={2}>
          {label}
        </Text>
      </Pressable>
    );
  };

  const renderRecipeRow = useCallback(
    ({ item, index }: { item: RecipeItem; index: number }) => {
      const title = recipeListPreviewTitle(item);
      const subtitle = recipeListPreviewSubtitle(item) || formatRecipeRelativeTime(item.updated_at);
      const inBasket = basketIds.has(item.id);

      return (
        <RecipeMotionPressable
          enterDelay={Math.min(index, 8) * 35}
          onPress={() => goView(item.id)}
          onLongPress={() => onDeleteRecipe(item)}
          accessibilityLabel={title}
          style={[styles.recipeCard, { backgroundColor: p.card, borderColor: p.border }]}>
          {item.finished_image_uri ? (
            <StoredImage uri={item.finished_image_uri} style={styles.recipeThumb} />
          ) : (
            <View style={[styles.recipeThumbPlaceholder, { backgroundColor: p.placeholderBg }]}>
              <MaterialIcons name="restaurant" size={22} color={p.accent} />
            </View>
          )}
          <View style={styles.recipeBody}>
            <Text style={[styles.recipeTitle, { color: p.text }]} numberOfLines={1}>
              {title}
            </Text>
            <Text style={[styles.recipeMeta, { color: p.outlineMuted }]} numberOfLines={1}>
              {subtitle}
            </Text>
          </View>
          {editMode ? (
            <Pressable
              onPress={() => onDeleteRecipe(item)}
              hitSlop={6}
              style={[styles.recipeActionBtn, { backgroundColor: p.placeholderBg, borderColor: p.border }]}
              accessibilityLabel={`删除 ${title}`}>
              <MaterialIcons name="delete-outline" size={18} color={p.danger} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => onAddToBasket(item)}
              hitSlop={6}
              disabled={basketBusyId === item.id}
              style={[
                styles.recipeActionBtn,
                {
                  backgroundColor: inBasket ? p.primarySoft : p.placeholderBg,
                  borderColor: inBasket ? p.primary : p.border,
                  opacity: basketBusyId === item.id ? 0.55 : 1,
                },
              ]}
              accessibilityLabel={inBasket ? `${title} 已在菜单篮` : `加入菜单篮 ${title}`}>
              <MaterialIcons
                name={inBasket ? 'check' : 'add'}
                size={20}
                color={inBasket ? p.primary : p.outline}
              />
            </Pressable>
          )}
        </RecipeMotionPressable>
      );
    },
    [basketBusyId, basketIds, editMode, goView, onAddToBasket, onDeleteRecipe, p],
  );

  const listEmpty = !loading && hasCategories && filteredRecipes.length === 0;

  return (
    <View style={styles.screenRoot}>
      <CrudListScreen
        header={recipeHeader}
        loading={loading}
        loadingHint="加载菜谱…"
        style={{ backgroundColor: pageBg }}>
        {showEmpty ? (
          <View style={[styles.emptyWrap, { paddingBottom: tabBarInset }]}>
            <ScreenEmptyState
              icon="menu-book"
              title="打开你的菜谱本"
              subtitle="先建一章分类（家常菜、烘焙…），再把拿手菜写进去"
              actionLabel="新建分类"
              onAction={openCreateCategory}
            />
          </View>
        ) : (
          <View style={styles.bodyRow}>
            <ScrollView
              style={[styles.sidebar, { width: SIDEBAR_W }]}
              contentContainerStyle={[
                styles.sidebarContent,
                { paddingBottom: tabBarInset },
              ]}
              showsVerticalScrollIndicator={false}>
              {renderCategoryTab(null, -1)}
              {categories.map((cat, i) => renderCategoryTab(cat, i))}
              {editMode ? (
                <Pressable
                  onPress={openCreateCategory}
                  style={({ pressed }) => [
                    styles.catTab,
                    styles.catTabAdd,
                    {
                      borderColor: p.border,
                      backgroundColor: p.card,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                  accessibilityLabel="新建分类">
                  <MaterialIcons name="add" size={22} color={p.primary} />
                  <Text style={[styles.catTabText, { color: p.primary }]}>分类</Text>
                </Pressable>
              ) : null}
            </ScrollView>

            <FlatList
              data={filteredRecipes}
              keyExtractor={item => item.id}
              renderItem={renderRecipeRow}
              style={styles.list}
              refreshControl={refreshControl}
              contentContainerStyle={[
                styles.listContent,
                { paddingBottom: tabBarInset },
                listEmpty ? styles.listEmptyPad : null,
              ]}
              showsVerticalScrollIndicator={false}
              ListHeaderComponent={
                search || filterActive || sortKey !== 'edited' ? (
                  <Text style={[styles.listHint, { color: p.outlineMuted }]}>
                    {[
                      search ? `「${search.trim()}」` : null,
                      filterActive
                        ? filterKey === 'photo'
                          ? '有成品图'
                          : filterKey === 'steps'
                            ? '有步骤'
                            : '有食材'
                        : null,
                      sortLabel,
                      `${filteredRecipes.length} 道`,
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </Text>
                ) : null
              }
              ListEmptyComponent={
                listEmpty ? (
                  <View style={styles.listEmptyInner}>
                    <MaterialIcons name="search-off" size={36} color={p.outlineMuted} />
                    <Text style={[styles.listEmptyTitle, { color: p.text }]}>没有匹配的菜谱</Text>
                    <Text style={[styles.listEmptySub, { color: p.outlineMuted }]}>
                      {search || filterActive
                        ? '试试换个关键词或筛选条件'
                        : '点上方「新建」写进第一道菜'}
                    </Text>
                    {!search && !filterActive ? (
                      <Pressable
                        onPress={onPressNew}
                        style={[styles.emptyNewBtn, { backgroundColor: p.primary }]}>
                        <MaterialIcons name="add" size={18} color="#fff" />
                        <Text style={styles.emptyNewBtnText}>新建菜谱</Text>
                      </Pressable>
                    ) : null}
                  </View>
                ) : null
              }
            />
          </View>
        )}
      </CrudListScreen>

      {!showEmpty ? (
        <RecipeBasketFab count={basketCount} bottomInset={tabBarInset} onPress={goBasket} />
      ) : null}

      <Modal visible={categoryModal != null} transparent animationType="fade" onRequestClose={closeCategoryModal}>
        <View style={styles.modalRoot}>
          <Pressable style={[styles.modalBackdrop, { backgroundColor: p.overlay }]} onPress={closeCategoryModal} />
          <View style={[styles.modalCard, { backgroundColor: p.card, borderColor: p.border }]}>
            <View style={[styles.modalIconWrap, { backgroundColor: p.accentSoft }]}>
              <MaterialIcons
                name={categoryModal === 'create' ? 'create-new-folder' : 'drive-file-rename-outline'}
                size={24}
                color={p.accent}
              />
            </View>
            <Text style={[styles.modalTitle, { color: p.text }]}>
              {categoryModal === 'create' ? '新建分类' : '重命名分类'}
            </Text>
            <TextInput
              value={categoryNameDraft}
              onChangeText={setCategoryNameDraft}
              placeholder="例如：家常菜、烘焙"
              placeholderTextColor={p.outlineMuted}
              autoFocus
              style={[
                styles.modalInput,
                { color: p.text, borderColor: p.border, backgroundColor: p.inputBg },
              ]}
            />
            <View style={styles.modalActions}>
              <Pressable
                onPress={closeCategoryModal}
                disabled={categorySaving}
                style={[styles.modalBtnSecondary, { borderColor: p.border }]}>
                <Text style={{ color: p.outline, fontWeight: '700' }}>取消</Text>
              </Pressable>
              <Pressable
                onPress={() => void saveCategoryModal()}
                disabled={categorySaving}
                style={[styles.modalBtnPrimary, { backgroundColor: p.primary }]}>
                {categorySaving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.modalBtnPrimaryText}>保存</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
