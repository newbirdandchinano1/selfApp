/**
 * recipe-plan 纯展示（2.G.6）。
 */
// @ts-nocheck
import { AiWeekPlanSheet } from '@/components/recipe/ai-week-plan-sheet';
import { RecipeMotionPressable } from '@/components/recipe/recipe-motion-pressable';
import { StoredImage } from '@/components/ui/stored-image';
import type { RecipePlanScreenModel } from '@/hooks/health/use-recipe-plan-screen';
import { daySlotMark, mealSlotLabel } from '@/hooks/bridges/recipe-plan';
import { recipeListPreviewTitle } from '@/hooks/bridges/recipes';
import { recipePlanScreenStyles as styles } from '@/screens/health/recipe-plan-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

export function RecipePlanScreenView(model: RecipePlanScreenModel) {
  const {
    aiWeekVisible,
    busyId,
    categoryById,
    categoryNameOf,
    dayEntries,
    grid,
    loading,
    menuTitle,
    monthLabel,
    onDeleteEntry,
    p,
    pickSlotAndAdd,
    planStore,
    plannedSet,
    recommendations,
    recipeStore,
    reload,
    router,
    search,
    searchHits,
    selectedYmd,
    setAiWeekVisible,
    setSearch,
    setSelectedYmd,
    shiftMonth,
    tabBarInset,
    today,
    WEEKDAYS,
  } = model;

  return (
    <View style={[styles.root, { backgroundColor: p.bg }]}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, { paddingBottom: tabBarInset + 16 }]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <View style={styles.pageHead}>
          <View style={styles.pageHeadRow}>
            <View style={{ flex: 1, gap: 4 }}>
              <Text style={[styles.pageTitle, { color: p.text }]}>计划</Text>
              <Text style={[styles.pageSub, { color: p.outlineMuted }]}>提前安排，轻松开饭。</Text>
            </View>
            <Pressable
              onPress={() => setAiWeekVisible(true)}
              style={({ pressed }) => [
                styles.aiWeekBtn,
                {
                  backgroundColor: p.accentSoft,
                  borderColor: p.border,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
              accessibilityLabel="AI 排本周">
              <MaterialIcons name="auto-awesome" size={16} color={p.accent} />
              <Text style={[styles.aiWeekBtnText, { color: p.accent }]}>AI 排本周</Text>
            </Pressable>
          </View>
        </View>

        {/* 日历 */}
        <View style={[styles.calCard, { backgroundColor: p.card, borderColor: p.border }]}>
          <View style={styles.calNav}>
            <Pressable
              onPress={() => shiftMonth(-1)}
              hitSlop={10}
              style={({ pressed }) => [{ opacity: pressed ? 0.5 : 1 }]}
              accessibilityLabel="上个月">
              <MaterialIcons name="chevron-left" size={26} color={p.outlineMuted} />
            </Pressable>
            <Text style={[styles.calMonth, { color: p.text }]}>{monthLabel}</Text>
            <Pressable
              onPress={() => shiftMonth(1)}
              hitSlop={10}
              style={({ pressed }) => [{ opacity: pressed ? 0.5 : 1 }]}
              accessibilityLabel="下个月">
              <MaterialIcons name="chevron-right" size={26} color={p.outlineMuted} />
            </Pressable>
          </View>

          <View style={styles.weekRow}>
            {WEEKDAYS.map(w => (
              <Text key={w} style={[styles.weekLabel, { color: p.outlineMuted }]}>
                {w}
              </Text>
            ))}
          </View>

          <View style={styles.dayGrid}>
            {grid.map(cell => {
              if (cell.day == null || !cell.ymd) {
                return <View key={cell.key} style={styles.dayCell} />;
              }
              const selected = cell.ymd === selectedYmd;
              const mark = daySlotMark(planStore, cell.ymd);
              const hasPlan = plannedSet.has(cell.ymd);
              return (
                <Pressable
                  key={cell.key}
                  onPress={() => setSelectedYmd(cell.ymd!)}
                  style={styles.dayCell}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`${cell.day}日${mark ? `，${mark}` : ''}`}>
                  <View
                    style={[
                      styles.dayInner,
                      selected
                        ? { backgroundColor: p.primarySoft }
                        : hasPlan
                          ? { backgroundColor: p.accentSoft }
                          : null,
                    ]}>
                    <Text
                      style={[
                        styles.dayNum,
                        {
                          color: selected ? p.primary : p.outline,
                          fontWeight: selected || cell.ymd === today ? '800' : '600',
                        },
                      ]}>
                      {cell.day}
                    </Text>
                    {selected && mark ? (
                      <Text style={[styles.dayMark, { color: p.primary }]}>{mark}</Text>
                    ) : hasPlan && !selected ? (
                      <View style={[styles.dayDot, { backgroundColor: p.primary }]} />
                    ) : (
                      <View style={styles.dayMarkSpacer} />
                    )}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* 搜索添加 */}
        <View style={[styles.searchBar, { backgroundColor: p.card, borderColor: p.border }]}>
          <MaterialIcons name="search" size={20} color={p.outlineMuted} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="搜索添加菜谱"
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

        {search.trim().length > 0 ? (
          <View style={[styles.searchPanel, { backgroundColor: p.card, borderColor: p.border }]}>
            {loading ? (
              <ActivityIndicator color={p.primary} style={{ marginVertical: 16 }} />
            ) : searchHits.length === 0 ? (
              <Text style={[styles.searchEmpty, { color: p.outlineMuted }]}>没有匹配的菜谱</Text>
            ) : (
              searchHits.map(r => {
                const title = recipeListPreviewTitle(r);
                return (
                  <Pressable
                    key={r.id}
                    onPress={() => pickSlotAndAdd(r)}
                    disabled={busyId === r.id}
                    style={({ pressed }) => [
                      styles.searchHit,
                      { borderBottomColor: p.border, opacity: pressed ? 0.75 : 1 },
                    ]}>
                    <Text style={[styles.searchHitTitle, { color: p.text }]} numberOfLines={1}>
                      {title}
                    </Text>
                    <MaterialIcons name="add-circle-outline" size={20} color={p.primary} />
                  </Pressable>
                );
              })
            )}
          </View>
        ) : null}

        {/* 当日菜单 */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: p.text }]}>
            {menuTitle}{' '}
            <Text style={[styles.sectionCount, { color: p.outlineMuted }]}>
              {dayEntries.length}项
            </Text>
          </Text>

          {dayEntries.length === 0 ? (
            <View style={[styles.emptyMenu, { backgroundColor: p.card, borderColor: p.border }]}>
              <Text style={[styles.emptyMenuText, { color: p.outlineMuted }]}>
                还没有安排，搜索或从下方推荐添加
              </Text>
            </View>
          ) : (
            dayEntries.map(entry => (
              <View
                key={entry.id}
                style={[styles.menuCard, { backgroundColor: p.card, borderColor: p.border }]}>
                <Pressable
                  style={styles.menuMain}
                  onPress={() =>
                    router.push({ pathname: '/recipe-view/[id]', params: { id: entry.recipeId } })
                  }>
                  <Text style={[styles.menuSlot, { color: p.outlineMuted }]}>
                    {mealSlotLabel(entry.slot)} ›
                  </Text>
                  <Text style={[styles.menuName, { color: p.text }]} numberOfLines={1}>
                    {entry.recipeTitle} ›
                  </Text>
                </Pressable>
                <Pressable
                  onPress={() => onDeleteEntry(entry)}
                  disabled={busyId === entry.id}
                  hitSlop={8}
                  accessibilityLabel={`移除 ${entry.recipeTitle}`}
                  style={({ pressed }) => [{ opacity: pressed ? 0.55 : 1 }]}>
                  <MaterialIcons name="delete-outline" size={22} color={p.primary} />
                </Pressable>
              </View>
            ))
          )}
        </View>

        {/* 推荐 */}
        <View style={styles.section}>
          <View style={styles.recoHead}>
            <View style={[styles.recoBar, { backgroundColor: p.primary }]} />
            <Text style={[styles.sectionTitle, { color: p.text }]}>今日推荐</Text>
          </View>

          {loading && recommendations.length === 0 ? (
            <ActivityIndicator color={p.primary} style={{ marginTop: 20 }} />
          ) : recommendations.length === 0 ? (
            <Text style={[styles.recoEmpty, { color: p.outlineMuted }]}>
              {(recipeStore?.recipes.length ?? 0) === 0
                ? '先去「菜谱」写几道拿手菜吧'
                : '今天的菜都安排上了'}
            </Text>
          ) : (
            recommendations.map((recipe, index) => {
              const title = recipeListPreviewTitle(recipe);
              const cat = categoryById.get(recipe.category_id)?.name ?? categoryNameOf(recipeStore, recipe);
              return (
                <RecipeMotionPressable
                  key={recipe.id}
                  enterDelay={Math.min(index, 6) * 30}
                  onPress={() =>
                    router.push({ pathname: '/recipe-view/[id]', params: { id: recipe.id } })
                  }
                  style={styles.recoRow}>
                  {recipe.finished_image_uri ? (
                    <StoredImage uri={recipe.finished_image_uri} style={styles.recoThumb} />
                  ) : (
                    <View style={[styles.recoThumbPh, { backgroundColor: p.placeholderBg }]}>
                      <MaterialIcons name="restaurant" size={20} color={p.accent} />
                    </View>
                  )}
                  <View style={styles.recoBody}>
                    <Text style={[styles.recoTitle, { color: p.text }]} numberOfLines={1}>
                      {title}
                    </Text>
                    <Text style={[styles.recoCat, { color: p.outlineMuted }]} numberOfLines={1}>
                      {cat}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => pickSlotAndAdd(recipe)}
                    disabled={busyId === recipe.id}
                    hitSlop={8}
                    accessibilityLabel={`添加 ${title} 到计划`}
                    style={({ pressed }) => [
                      styles.recoAdd,
                      {
                        backgroundColor: p.primarySoft,
                        opacity: pressed ? 0.75 : 1,
                      },
                    ]}>
                    <MaterialIcons name="event-available" size={20} color={p.primary} />
                  </Pressable>
                </RecipeMotionPressable>
              );
            })
          )}
        </View>
      </ScrollView>

      <AiWeekPlanSheet
        visible={aiWeekVisible}
        onClose={() => setAiWeekVisible(false)}
        focusYmd={selectedYmd}
        recipeStore={recipeStore}
        planStore={planStore}
        onApplied={() => {
          void reload();
        }}
      />
    </View>
  );
}
