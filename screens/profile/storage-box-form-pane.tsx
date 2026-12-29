/**
 * 收纳箱 · 添加 / 编辑器物表单（全屏 Modal）。
 */
import { StoredImage } from '@/components/ui/stored-image';
import { MotionPressable } from '@/components/ui/motion-pressable';
import type { StorageBoxScreenModel } from '@/hooks/profile/use-storage-box-screen';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Modal, ScrollView, Text, TextInput, View } from 'react-native';

import { storageBoxScreenStyles as s } from './storage-box-screen.styles';

type Props = Pick<
  StorageBoxScreenModel,
  | 'fold'
  | 'palette'
  | 'fonts'
  | 'insets'
  | 'formDraft'
  | 'formTitle'
  | 'formSaving'
  | 'manageableCategories'
  | 'patchForm'
  | 'pickFormImage'
  | 'clearFormImage'
  | 'closeOverlay'
  | 'saveForm'
> & { visible: boolean };

export function StorageBoxFormPane(p: Props) {
  const { fold, palette, fonts, insets, formDraft, visible, formSaving } = p;
  const imageUri = formDraft.image_uri.trim();

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={p.closeOverlay}>
      <View style={[s.overlayRoot, { backgroundColor: palette.paper, paddingTop: insets.top }]}>
        <View style={[s.overlayHeader, { borderBottomColor: palette.line }]}>
          <MotionPressable
            onPress={p.closeOverlay}
            style={s.overlayBack}
            pressScale={0.97}
            disabled={formSaving}>
            <MaterialIcons name="chevron-left" size={22} color={palette.ink} />
            <Text style={[s.overlayBackText, { color: palette.ink }]}>取消</Text>
          </MotionPressable>
          <Text style={[s.overlayTitle, { color: palette.ink, fontFamily: fonts.serif }]}>
            {p.formTitle}
          </Text>
          <View style={s.overlayHeaderRight}>
            <MotionPressable
              onPress={() => void p.saveForm()}
              style={[s.savePill, { backgroundColor: fold.pineButton, opacity: formSaving ? 0.7 : 1 }]}
              pressScale={0.97}
              disabled={formSaving}>
              {formSaving ? (
                <ActivityIndicator size="small" color={fold.onPineButton} />
              ) : (
                <Text style={[s.savePillText, { color: fold.onPineButton }]}>保存</Text>
              )}
            </MotionPressable>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[s.overlayBody, { paddingBottom: Math.max(insets.bottom, 28) }]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View>
            <Text style={[s.fieldLabel, { color: palette.muted }]}>物品图片</Text>
            {imageUri ? (
              <View style={s.imagePreviewWrap}>
                <StoredImage uri={imageUri} style={s.imagePreview} contentFit="cover" />
                <View style={s.imageActions}>
                  <MotionPressable
                    onPress={() => void p.pickFormImage()}
                    style={[s.imageActionBtn, { backgroundColor: fold.pineButton }]}
                    pressScale={0.97}
                    disabled={formSaving}>
                    <MaterialIcons name="photo-camera" size={16} color={fold.onPineButton} />
                    <Text style={[s.imageActionText, { color: fold.onPineButton }]}>更换</Text>
                  </MotionPressable>
                  <MotionPressable
                    onPress={p.clearFormImage}
                    style={[
                      s.imageActionBtn,
                      {
                        backgroundColor: 'rgba(196,125,59,0.12)',
                        borderColor: 'rgba(196,125,59,0.3)',
                        borderWidth: 1,
                      },
                    ]}
                    pressScale={0.97}
                    disabled={formSaving}>
                    <MaterialIcons name="delete-outline" size={16} color="#B06827" />
                    <Text style={[s.imageActionText, { color: '#B06827' }]}>移除</Text>
                  </MotionPressable>
                </View>
              </View>
            ) : (
              <MotionPressable
                onPress={() => void p.pickFormImage()}
                style={[
                  s.imagePicker,
                  { backgroundColor: palette.card, borderColor: palette.line },
                ]}
                pressScale={0.98}
                disabled={formSaving}>
                <MaterialIcons name="add-a-photo" size={22} color={fold.sage} />
                <Text style={[s.imagePickerText, { color: palette.muted }]}>从相册选择物品图片</Text>
              </MotionPressable>
            )}
          </View>

          <View>
            <Text style={[s.fieldLabel, { color: palette.muted }]}>
              物品名称 <Text style={s.fieldRequired}>*</Text>
            </Text>
            <TextInput
              value={formDraft.name}
              onChangeText={name => p.patchForm({ name })}
              placeholder="例如：Type-C 快充线、备用钥匙..."
              placeholderTextColor={palette.faint}
              style={[
                s.textInput,
                { backgroundColor: palette.card, borderColor: palette.line, color: palette.ink },
              ]}
            />
          </View>

          <View>
            <Text style={[s.fieldLabel, { color: palette.muted }]}>
              存放方位 <Text style={s.fieldRequired}>*</Text>
            </Text>
            <TextInput
              value={formDraft.location}
              onChangeText={location => p.patchForm({ location })}
              placeholder="例如：客厅电视柜第2层 / 白色收纳箱A"
              placeholderTextColor={palette.faint}
              style={[
                s.textInput,
                { backgroundColor: palette.card, borderColor: palette.line, color: palette.ink },
              ]}
            />
          </View>

          <View>
            <Text style={[s.fieldLabel, { color: palette.muted }]}>归档分类</Text>
            <View style={s.chipWrap}>
              {p.manageableCategories.map(cat => {
                const selected = formDraft.category === cat.id;
                return (
                  <MotionPressable
                    key={cat.id}
                    onPress={() => p.patchForm({ category: cat.id })}
                    style={[
                      s.pickChip,
                      {
                        backgroundColor: selected ? fold.pineButton : palette.card,
                        borderColor: selected ? fold.pineButton : palette.line,
                      },
                    ]}
                    pressScale={0.97}>
                    <MaterialIcons
                      name={cat.icon}
                      size={14}
                      color={selected ? fold.amber : palette.muted}
                    />
                    <Text
                      style={[
                        s.pickChipText,
                        { color: selected ? fold.onPineButton : palette.muted },
                      ]}>
                      {cat.name}
                    </Text>
                  </MotionPressable>
                );
              })}
            </View>
          </View>

          <View>
            <Text style={[s.fieldLabel, { color: palette.muted }]}>用途手记</Text>
            <TextInput
              value={formDraft.notes}
              onChangeText={notes => p.patchForm({ notes })}
              placeholder="记录购买时间、适用设备、保质期或注意事项..."
              placeholderTextColor={palette.faint}
              multiline
              style={[
                s.textInput,
                s.textArea,
                { backgroundColor: palette.card, borderColor: palette.line, color: palette.ink },
              ]}
            />
          </View>

          <MotionPressable
            onPress={() => void p.saveForm()}
            style={[s.primaryBlockBtn, { backgroundColor: fold.pineButton, opacity: formSaving ? 0.7 : 1 }]}
            pressScale={0.98}
            disabled={formSaving}>
            {formSaving ? (
              <ActivityIndicator size="small" color={fold.onPineButton} />
            ) : (
              <Text style={[s.primaryBlockBtnText, { color: fold.onPineButton }]}>存入档案</Text>
            )}
          </MotionPressable>
        </ScrollView>
      </View>
    </Modal>
  );
}
