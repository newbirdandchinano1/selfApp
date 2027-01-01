/**
 * 收纳箱 · 器物详情二级页（全屏 Modal）。
 * 移除确认必须片内居中渲染：全局 AppDialogHost 也是 Modal，叠在本页上会要点返回才看见。
 */
import {
  FeedbackDialogGlyph,
  FeedbackIconSlot,
} from '@/components/feedback/feedback-icons';
import { StoredImage } from '@/components/ui/stored-image';
import { MotionPressable } from '@/components/ui/motion-pressable';
import type { StorageBoxScreenModel } from '@/hooks/profile/use-storage-box-screen';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { storageBoxScreenStyles as s } from './storage-box-screen.styles';

type Props = Pick<
  StorageBoxScreenModel,
  | 'fold'
  | 'palette'
  | 'fonts'
  | 'insets'
  | 'isDark'
  | 'detailItem'
  | 'detailMeta'
  | 'closeOverlay'
  | 'openFormFromDetail'
  | 'confirmDeleteItem'
  | 'deleteConfirmOpen'
  | 'deleteBusy'
  | 'cancelDeleteItem'
  | 'executeDeleteItem'
> & { visible: boolean };

export function StorageBoxDetailPane(p: Props) {
  const { fold, palette, fonts, insets, isDark, detailItem, detailMeta, visible } = p;
  if (!detailItem || !detailMeta) return null;

  const dangerTone = isDark
    ? { bg: 'rgba(224,139,109,0.2)', color: '#EDAE99' }
    : { bg: '#F5DED6', color: '#8F422B' };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      statusBarTranslucent
      onRequestClose={p.deleteConfirmOpen ? p.cancelDeleteItem : p.closeOverlay}>
      <View style={[s.overlayRoot, { backgroundColor: palette.paper }]}>
        <View style={[s.overlayRoot, { paddingTop: insets.top }]}>
          <View style={[s.overlayHeader, { borderBottomColor: palette.line }]}>
            <MotionPressable onPress={p.closeOverlay} style={s.overlayBack} pressScale={0.97}>
              <MaterialIcons name="chevron-left" size={22} color={palette.ink} />
              <Text style={[s.overlayBackText, { color: palette.ink }]}>返回</Text>
            </MotionPressable>
            <Text style={[s.overlayTitle, { color: palette.ink, fontFamily: fonts.serif }]}>
              器物详情
            </Text>
            <View style={s.overlayHeaderRight}>
              <MotionPressable
                onPress={p.openFormFromDetail}
                style={[
                  s.editPill,
                  { backgroundColor: palette.sageSoft, borderColor: 'rgba(110,139,122,0.25)' },
                ]}
                pressScale={0.97}>
                <Text style={[s.editPillText, { color: fold.pine }]}>编辑</Text>
              </MotionPressable>
            </View>
          </View>

          <ScrollView contentContainerStyle={s.overlayBody} showsVerticalScrollIndicator={false}>
            {detailItem.image_uri?.trim() ? (
              <StoredImage uri={detailItem.image_uri.trim()} style={s.detailImage} contentFit="cover" />
            ) : null}

            <View>
              <View
                style={[
                  s.detailCat,
                  { backgroundColor: palette.sageSoft, borderColor: 'rgba(110,139,122,0.25)' },
                ]}>
                <MaterialIcons name={detailMeta.icon} size={14} color={fold.pine} />
                <Text style={[s.catPillText, { color: fold.pine }]}>{detailItem.category}</Text>
              </View>
              <Text style={[s.detailName, { color: palette.ink, fontFamily: fonts.serif }]}>
                {detailItem.name}
              </Text>
            </View>

            <View
              style={[
                s.infoCard,
                {
                  backgroundColor: 'rgba(110,139,122,0.12)',
                  borderColor: 'rgba(110,139,122,0.3)',
                },
              ]}>
              <View style={[s.infoIcon, { backgroundColor: fold.pineButton }]}>
                <MaterialIcons name="place" size={18} color={fold.amber} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.infoLabel, { color: fold.sage }]}>存放方位</Text>
                <Text style={[s.infoValue, { color: palette.ink }]}>{detailItem.location}</Text>
              </View>
            </View>

            <View style={[s.infoCard, { backgroundColor: palette.card, borderColor: palette.line }]}>
              <View
                style={[
                  s.infoIcon,
                  {
                    backgroundColor: fold.cardSoft,
                    borderWidth: StyleSheet.hairlineWidth,
                    borderColor: palette.line,
                  },
                ]}>
                <MaterialIcons name="notes" size={18} color={fold.amber} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[s.infoLabel, { color: palette.muted }]}>器物手记 / 备注</Text>
                <Text style={[s.infoValue, { color: palette.ink, fontWeight: '500' }]}>
                  {detailItem.notes || '暂无备注信息'}
                </Text>
              </View>
            </View>
          </ScrollView>

          <View
            style={[
              s.footerRow,
              { borderTopColor: palette.line, paddingBottom: Math.max(insets.bottom, 12) },
            ]}>
            <MotionPressable
              onPress={p.confirmDeleteItem}
              style={[
                s.footerBtn,
                { backgroundColor: 'rgba(196,125,59,0.12)', borderColor: 'rgba(196,125,59,0.3)' },
              ]}
              pressScale={0.97}>
              <MaterialIcons name="delete-outline" size={18} color="#B06827" />
              <Text style={[s.footerBtnText, { color: '#B06827' }]}>移除记录</Text>
            </MotionPressable>
            <MotionPressable
              onPress={p.openFormFromDetail}
              style={[s.footerBtn, { backgroundColor: fold.pineButton, borderColor: fold.pineButton }]}
              pressScale={0.97}>
              <MaterialIcons name="edit" size={18} color={fold.onPineButton} />
              <Text style={[s.footerBtnText, { color: fold.onPineButton }]}>编辑信息</Text>
            </MotionPressable>
          </View>
        </View>

        {p.deleteConfirmOpen ? (
          <View style={s.confirmScrim}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={p.deleteBusy ? undefined : p.cancelDeleteItem}
              accessibilityRole="button"
              accessibilityLabel="关闭"
            />
            <View
              style={[
                s.confirmCard,
                {
                  backgroundColor: isDark ? '#1B2420' : '#FBF7ED',
                  borderColor: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.65)',
                  shadowColor: 'rgba(20,30,24,1)',
                },
              ]}>
              <FeedbackIconSlot
                size={38}
                radius={13}
                backgroundColor={dangerTone.bg}
                style={s.confirmIcon}>
                <FeedbackDialogGlyph kind="danger" color={dangerTone.color} size={18} />
              </FeedbackIconSlot>
              <Text style={[s.confirmTitle, { color: fold.pine, fontFamily: fonts.serif }]}>
                移除记录
              </Text>
              <Text style={[s.confirmMessage, { color: fold.ink2 }]}>
                确定从收纳箱移除这件器物？
              </Text>
              <View style={s.confirmBtns}>
                <Pressable
                  onPress={p.cancelDeleteItem}
                  disabled={p.deleteBusy}
                  accessibilityRole="button"
                  accessibilityLabel="取消"
                  style={({ pressed }) => [
                    s.confirmBtn,
                    {
                      backgroundColor: isDark ? 'rgba(255,255,255,0.08)' : '#EDE7D9',
                      opacity: p.deleteBusy ? 0.6 : pressed ? 0.88 : 1,
                    },
                  ]}>
                  <Text style={[s.confirmBtnText, { color: isDark ? fold.muted : '#7C887D' }]}>
                    取消
                  </Text>
                </Pressable>
                <Pressable
                  onPress={p.executeDeleteItem}
                  disabled={p.deleteBusy}
                  accessibilityRole="button"
                  accessibilityLabel="移除"
                  style={({ pressed }) => [
                    s.confirmBtn,
                    {
                      backgroundColor: fold.clay,
                      opacity: p.deleteBusy ? 0.6 : pressed ? 0.9 : 1,
                    },
                  ]}>
                  <Text style={[s.confirmBtnText, { color: '#FFFFFF' }]}>
                    {p.deleteBusy ? '移除中…' : '移除'}
                  </Text>
                </Pressable>
              </View>
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
