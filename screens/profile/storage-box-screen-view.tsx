/**
 * 收纳箱主列表 View（ATELIER ARCHIVE）。
 */
import { StoredImage } from '@/components/ui/stored-image';
import { MotionPressable } from '@/components/ui/motion-pressable';
import type { StorageBoxScreenModel } from '@/hooks/profile/use-storage-box-screen';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { StorageBoxAiSheet } from './storage-box-ai-sheet';
import { StorageBoxCatMgrPane } from './storage-box-cat-mgr-pane';
import { StorageBoxDetailPane } from './storage-box-detail-pane';
import { StorageBoxFormPane } from './storage-box-form-pane';
import { storageBoxScreenStyles as s } from './storage-box-screen.styles';

export function StorageBoxScreenView(p: StorageBoxScreenModel) {
  const { fold, palette, fonts, insets } = p;

  return (
    <View style={[s.root, { backgroundColor: palette.paper, paddingTop: insets.top }]}>
      <View style={[s.header, { borderBottomColor: palette.line, backgroundColor: palette.paper }]}>
        <View style={s.headerTop}>
          <View style={s.brandRow}>
            <MotionPressable
              onPress={p.onBack}
              style={[s.backBtn, { borderColor: palette.line, backgroundColor: fold.cardSoft }]}
              pressScale={0.95}
              accessibilityLabel="返回">
              <MaterialIcons name="arrow-back" size={18} color={palette.ink} />
            </MotionPressable>
            <View style={[s.brandIcon, { backgroundColor: fold.pineButton }]}>
              <MaterialIcons name="inventory-2" size={18} color={fold.onPineButton} />
            </View>
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text
                style={[s.brandTitle, { color: palette.ink, fontFamily: fonts.serif }]}
                numberOfLines={1}>
                收纳箱
              </Text>
              <Text style={[s.brandSub, { color: fold.sage }]}>Atelier Archive</Text>
            </View>
          </View>
          <View style={s.headerActions}>
            <MotionPressable
              onPress={p.openAi}
              style={[s.aiBtn, { backgroundColor: fold.pineButton }]}
              pressScale={0.96}>
              <MaterialIcons name="auto-awesome" size={14} color={fold.amber} />
              <Text style={[s.aiBtnText, { color: fold.onPineButton }]}>问AI</Text>
            </MotionPressable>
            <View
              style={[
                s.countBadge,
                {
                  backgroundColor: palette.sageSoft,
                  borderColor: 'rgba(110,139,122,0.25)',
                },
              ]}>
              <Text style={[s.countText, { color: fold.pine }]}>共 {p.itemCount} 件</Text>
            </View>
          </View>
        </View>

        <View style={s.searchWrap}>
          <MaterialIcons
            name="search"
            size={16}
            color={fold.sage}
            style={s.searchIcon}
          />
          <TextInput
            value={p.searchQuery}
            onChangeText={p.setSearchQuery}
            placeholder="检索物品名称、存放位置或手记..."
            placeholderTextColor={palette.faint}
            style={[
              s.searchInput,
              { backgroundColor: palette.card, borderColor: palette.line, color: palette.ink },
            ]}
          />
          {p.searchQuery ? (
            <MotionPressable
              onPress={() => p.setSearchQuery('')}
              style={s.clearSearch}
              pressScale={0.9}
              hitSlop={8}>
              <MaterialIcons name="cancel" size={16} color={palette.faint} />
            </MotionPressable>
          ) : null}
        </View>

        <View style={s.tabsRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={s.tabsScroll}
            contentContainerStyle={{ paddingRight: 4 }}>
            {p.categories.map(cat => {
              const active = p.activeCategory === cat.id;
              return (
                <MotionPressable
                  key={cat.id}
                  onPress={() => p.setActiveCategory(cat.id)}
                  style={[
                    s.tab,
                    {
                      backgroundColor: active ? fold.pineButton : palette.card,
                      borderColor: active ? fold.pineButton : palette.line,
                    },
                  ]}
                  pressScale={0.97}>
                  <MaterialIcons
                    name={cat.icon}
                    size={14}
                    color={active ? fold.amber : palette.muted}
                  />
                  <Text
                    style={[s.tabText, { color: active ? fold.onPineButton : palette.muted }]}>
                    {cat.name}
                  </Text>
                </MotionPressable>
              );
            })}
          </ScrollView>
          <MotionPressable
            onPress={p.openCatMgr}
            style={[
              s.manageBtn,
              { backgroundColor: fold.paper2, borderColor: palette.line },
            ]}
            pressScale={0.97}>
            <MaterialIcons name="tune" size={14} color={fold.sage} />
            <Text style={[s.manageText, { color: palette.ink }]}>管理</Text>
          </MotionPressable>
        </View>
      </View>

      {p.loading ? (
        <View style={[s.empty, s.list]}>
          <ActivityIndicator color={fold.pine} />
        </View>
      ) : (
        <FlatList
          style={s.list}
          data={p.filteredItems}
          keyExtractor={item => item.id}
          contentContainerStyle={s.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            <View style={s.empty}>
              <View
                style={[
                  s.emptyIcon,
                  { backgroundColor: fold.paper2, borderColor: palette.line },
                ]}>
                <MaterialIcons name="inventory-2" size={28} color={fold.sage} />
              </View>
              <Text style={[s.emptyTitle, { color: palette.ink, fontFamily: fonts.serif }]}>
                架上暂无相关器物
              </Text>
              <Text style={[s.emptyHint, { color: palette.muted }]}>
                点击右下角“+”号录入新的收纳记录
              </Text>
            </View>
          }
          renderItem={({ item }) => {
            const meta = p.getCategoryMeta(item.category);
            const thumb = item.image_uri?.trim() || '';
            return (
              <MotionPressable
                onPress={() => p.openDetail(item.id)}
                style={[
                  s.card,
                  {
                    backgroundColor: palette.card,
                    borderColor: palette.line,
                    shadowColor: palette.shadow,
                  },
                ]}
                pressScale={0.99}>
                {thumb ? (
                  <StoredImage uri={thumb} style={s.cardThumb} contentFit="cover" />
                ) : (
                  <View style={[s.cardIcon, { backgroundColor: palette.sageSoft }]}>
                    <MaterialIcons name={meta.icon} size={20} color={fold.pine} />
                  </View>
                )}
                <View style={s.cardBody}>
                  <View style={s.cardTop}>
                    <Text style={[s.cardTitle, { color: palette.ink }]} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <View
                      style={[
                        s.catPill,
                        {
                          backgroundColor: palette.sageSoft,
                          borderColor: 'rgba(110,139,122,0.25)',
                        },
                      ]}>
                      <Text style={[s.catPillText, { color: fold.pine }]} numberOfLines={1}>
                        {item.category}
                      </Text>
                    </View>
                  </View>
                  <View style={s.locRow}>
                    <MaterialIcons name="place" size={13} color={fold.amber} />
                    <Text style={[s.locText, { color: fold.amber }]} numberOfLines={1}>
                      {item.location}
                    </Text>
                  </View>
                  {item.notes ? (
                    <Text style={[s.notesPreview, { color: palette.muted }]} numberOfLines={1}>
                      {item.notes}
                    </Text>
                  ) : null}
                </View>
              </MotionPressable>
            );
          }}
        />
      )}

      <MotionPressable
        onPress={p.openForm}
        style={[
          s.fab,
          {
            bottom: Math.max(insets.bottom, 16) + 8,
            backgroundColor: fold.pineButton,
            borderColor: 'rgba(196,125,59,0.4)',
            shadowColor: fold.pine,
          },
        ]}
        pressScale={0.94}
        accessibilityLabel="添加物品">
        <MaterialIcons name="add" size={28} color={fold.onPineButton} />
      </MotionPressable>

      <StorageBoxDetailPane
        visible={p.overlay === 'detail'}
        fold={fold}
        palette={palette}
        fonts={fonts}
        insets={insets}
        isDark={p.isDark}
        detailItem={p.detailItem}
        detailMeta={p.detailMeta}
        closeOverlay={p.closeOverlay}
        openFormFromDetail={p.openFormFromDetail}
        confirmDeleteItem={p.confirmDeleteItem}
        deleteConfirmOpen={p.deleteConfirmOpen}
        deleteBusy={p.deleteBusy}
        cancelDeleteItem={p.cancelDeleteItem}
        executeDeleteItem={p.executeDeleteItem}
      />

      <StorageBoxFormPane
        visible={p.overlay === 'form'}
        fold={fold}
        palette={palette}
        fonts={fonts}
        insets={insets}
        formDraft={p.formDraft}
        formTitle={p.formTitle}
        formSaving={p.formSaving}
        manageableCategories={p.manageableCategories}
        patchForm={p.patchForm}
        pickFormImage={p.pickFormImage}
        clearFormImage={p.clearFormImage}
        closeOverlay={p.closeOverlay}
        saveForm={p.saveForm}
      />

      <StorageBoxCatMgrPane
        visible={p.overlay === 'catMgr'}
        fold={fold}
        palette={palette}
        fonts={fonts}
        insets={insets}
        manageableCategories={p.manageableCategories}
        newCatName={p.newCatName}
        setNewCatName={p.setNewCatName}
        editingCatId={p.editingCatId}
        editCatName={p.editCatName}
        setEditCatName={p.setEditCatName}
        categoryCount={p.categoryCount}
        closeOverlay={p.closeOverlay}
        submitNewCategory={p.submitNewCategory}
        startEditCategory={p.startEditCategory}
        cancelEditCategory={p.cancelEditCategory}
        saveEditCategory={p.saveEditCategory}
        confirmDeleteCategory={p.confirmDeleteCategory}
      />

      <StorageBoxAiSheet
        visible={p.overlay === 'ai'}
        fold={fold}
        palette={palette}
        fonts={fonts}
        insets={insets}
        aiMessages={p.aiMessages}
        aiInput={p.aiInput}
        setAiInput={p.setAiInput}
        aiBusy={p.aiBusy}
        aiQuickPrompts={p.aiQuickPrompts}
        closeOverlay={p.closeOverlay}
        askAi={p.askAi}
      />
    </View>
  );
}
