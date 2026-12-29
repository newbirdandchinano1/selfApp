/**
 * 收纳箱 · 分类管理二级页（全屏 Modal）。
 */
import { MotionPressable } from '@/components/ui/motion-pressable';
import type { StorageBoxScreenModel } from '@/hooks/profile/use-storage-box-screen';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Modal, ScrollView, Text, TextInput, View } from 'react-native';

import { storageBoxScreenStyles as s } from './storage-box-screen.styles';

type Props = Pick<
  StorageBoxScreenModel,
  | 'fold'
  | 'palette'
  | 'fonts'
  | 'insets'
  | 'manageableCategories'
  | 'newCatName'
  | 'setNewCatName'
  | 'editingCatId'
  | 'editCatName'
  | 'setEditCatName'
  | 'categoryCount'
  | 'closeOverlay'
  | 'submitNewCategory'
  | 'startEditCategory'
  | 'cancelEditCategory'
  | 'saveEditCategory'
  | 'confirmDeleteCategory'
> & { visible: boolean };

export function StorageBoxCatMgrPane(p: Props) {
  const { fold, palette, fonts, insets, visible } = p;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={p.closeOverlay}>
      <View style={[s.overlayRoot, { backgroundColor: palette.paper, paddingTop: insets.top }]}>
        <View style={[s.overlayHeader, { borderBottomColor: palette.line }]}>
          <MotionPressable onPress={p.closeOverlay} style={s.overlayBack} pressScale={0.97}>
            <MaterialIcons name="chevron-left" size={22} color={palette.ink} />
            <Text style={[s.overlayBackText, { color: palette.ink }]}>返回</Text>
          </MotionPressable>
          <Text style={[s.overlayTitle, { color: palette.ink, fontFamily: fonts.serif }]}>
            分类管理
          </Text>
          <View style={s.overlayHeaderRight} />
        </View>

        <ScrollView
          contentContainerStyle={[s.overlayBody, { paddingBottom: Math.max(insets.bottom, 28) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={s.catAddRow}>
            <TextInput
              value={p.newCatName}
              onChangeText={p.setNewCatName}
              placeholder="输入新分类名称（如：露营装备）"
              placeholderTextColor={palette.faint}
              style={[
                s.textInput,
                {
                  flex: 1,
                  backgroundColor: palette.card,
                  borderColor: palette.line,
                  color: palette.ink,
                },
              ]}
            />
            <MotionPressable
              onPress={() => void p.submitNewCategory()}
              style={[s.catAddBtn, { backgroundColor: fold.pineButton }]}
              pressScale={0.97}>
              <Text style={[s.catAddBtnText, { color: fold.onPineButton }]}>+ 添加</Text>
            </MotionPressable>
          </View>

          <View>
            <Text style={[s.catSectionLabel, { color: palette.muted }]}>
              现有分类（点击可编辑名称或删除）
            </Text>
            {p.manageableCategories.map(cat => {
              if (p.editingCatId === cat.id) {
                return (
                  <View
                    key={cat.id}
                    style={[
                      s.catEditRow,
                      { backgroundColor: palette.card, borderColor: fold.sage },
                    ]}>
                    <TextInput
                      value={p.editCatName}
                      onChangeText={p.setEditCatName}
                      autoFocus
                      style={[
                        s.textInput,
                        {
                          flex: 1,
                          paddingVertical: 8,
                          backgroundColor: palette.paper,
                          borderColor: palette.line,
                          color: palette.ink,
                        },
                      ]}
                    />
                    <MotionPressable
                      onPress={() => void p.saveEditCategory()}
                      style={[s.catAddBtn, { backgroundColor: fold.pineButton, paddingVertical: 10 }]}
                      pressScale={0.97}>
                      <Text style={[s.catAddBtnText, { color: fold.onPineButton }]}>保存</Text>
                    </MotionPressable>
                    <MotionPressable
                      onPress={p.cancelEditCategory}
                      style={[
                        s.catAddBtn,
                        { backgroundColor: fold.cardSoft, paddingVertical: 10 },
                      ]}
                      pressScale={0.97}>
                      <Text style={[s.catAddBtnText, { color: palette.muted }]}>取消</Text>
                    </MotionPressable>
                  </View>
                );
              }

              return (
                <View
                  key={cat.id}
                  style={[s.catRow, { backgroundColor: palette.card, borderColor: palette.line }]}>
                  <View style={s.catRowLeft}>
                    <View style={[s.cardIcon, { backgroundColor: palette.sageSoft }]}>
                      <MaterialIcons name={cat.icon} size={18} color={fold.pine} />
                    </View>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={[s.cardTitle, { color: palette.ink }]} numberOfLines={1}>
                        {cat.name}
                      </Text>
                      <Text style={[s.notesPreview, { color: palette.muted }]}>
                        {p.categoryCount(cat.id)} 件物品
                      </Text>
                    </View>
                  </View>
                  <View style={s.catRowActions}>
                    <MotionPressable
                      onPress={() => p.startEditCategory(cat)}
                      style={[s.iconBtn, { backgroundColor: fold.cardSoft }]}
                      pressScale={0.95}>
                      <MaterialIcons name="edit" size={16} color={palette.ink} />
                    </MotionPressable>
                    <MotionPressable
                      onPress={() => p.confirmDeleteCategory(cat.id)}
                      style={[s.iconBtn, { backgroundColor: 'rgba(196,125,59,0.12)' }]}
                      pressScale={0.95}>
                      <MaterialIcons name="delete-outline" size={16} color="#B06827" />
                    </MotionPressable>
                  </View>
                </View>
              );
            })}
          </View>
        </ScrollView>
      </View>
    </Modal>
  );
}
