/**
 * 衣橱写表单：新建/编辑单品、搭配、分类、场合、衣橱、选项、身材。
 * UI 区块见 `wardrobe-editors/`；本文件为薄壳（Host + 对外 re-export）。
 */
import { IconClose } from '@/components/wardrobe/icons';
import {
  BodyForm,
  DeleteForm,
  NameForm,
  OptionForm,
  OutfitForm,
} from '@/components/wardrobe/wardrobe-editors/other-forms';
import { ItemForm } from '@/components/wardrobe/wardrobe-editors/item-form';
import { createStyles } from '@/components/wardrobe/wardrobe-editors/styles';
import type { WardrobeEditorHostProps } from '@/components/wardrobe/wardrobe-editors/types';
import { useWardrobeTheme } from '@/hooks/use-wardrobe-theme';
import React, { memo, useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type { WardrobeEditor } from '@/components/wardrobe/wardrobe-editors/types';
export { switchDefaultCloset } from '@/hooks/wardrobe/switch-default-closet';

export const WardrobeEditorHost = memo(function WardrobeEditorHost({
  editor,
  onClose,
  onSaved,
}: WardrobeEditorHostProps) {
  const { w } = useWardrobeTheme();
  const styles = useMemo(() => createStyles(w), [w]);
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);

  if (!editor) return null;

  if (editor.type === 'item') {
    return (
      <Modal visible transparent animationType="slide" onRequestClose={onClose}>
        <View style={[styles.itemRoot, { paddingTop: insets.top + 4, paddingBottom: insets.bottom + 8 }]}>
          <ItemForm
            editor={editor}
            busy={busy}
            setBusy={setBusy}
            onClose={onClose}
            onSaved={onSaved}
          />
        </View>
      </Modal>
    );
  }

  // 确认删除：底栏内容高度 Sheet，避免全屏大片空白
  if (editor.type === 'confirm-delete') {
    return (
      <Modal visible transparent animationType="fade" onRequestClose={onClose}>
        <View style={styles.deleteBackdrop}>
          <Pressable style={styles.deleteDismiss} onPress={onClose} accessibilityLabel="关闭确认删除" />
          <View style={[styles.deleteSheet, { paddingBottom: Math.max(insets.bottom, 12) + 8 }]}>
            <View style={styles.deleteHandle} />
            <Text style={styles.deleteKicker}>DELETE</Text>
            <Text style={styles.deleteTitle}>确认删除</Text>
            <DeleteForm
              editor={editor}
              busy={busy}
              setBusy={setBusy}
              onClose={onClose}
              onSaved={onSaved}
            />
          </View>
        </View>
      </Modal>
    );
  }

  const title =
    editor.type === 'outfit'
      ? editor.mode === 'edit'
        ? '编辑搭配'
        : '新建搭配'
      : editor.type === 'category'
        ? editor.mode === 'rename'
          ? '重命名分类'
          : '新建分类'
        : editor.type === 'occasion'
          ? '新建场合'
          : editor.type === 'closet'
            ? '新建衣橱'
            : editor.type === 'option'
              ? `添加${{ color: '颜色', brand: '品牌', season: '季节', fit: '版型' }[editor.kind]}`
              : '身材与尺码';

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.root, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 12 }]}>
        <View style={styles.head}>
          <Text style={styles.title}>{title}</Text>
          <Pressable onPress={onClose} style={styles.closeBtn} accessibilityLabel="关闭">
            <IconClose size={16} color={w.ink2} />
          </Pressable>
        </View>
        <ScrollView
          style={styles.body}
          contentContainerStyle={styles.bodyContent}
          keyboardShouldPersistTaps="handled">
          {editor.type === 'outfit' ? (
            <OutfitForm
              editor={editor}
              busy={busy}
              setBusy={setBusy}
              onClose={onClose}
              onSaved={onSaved}
            />
          ) : null}
          {editor.type === 'category' || editor.type === 'occasion' || editor.type === 'closet' ? (
            <NameForm
              editor={editor}
              busy={busy}
              setBusy={setBusy}
              onClose={onClose}
              onSaved={onSaved}
            />
          ) : null}
          {editor.type === 'option' ? (
            <OptionForm
              editor={editor}
              busy={busy}
              setBusy={setBusy}
              onClose={onClose}
              onSaved={onSaved}
            />
          ) : null}
          {editor.type === 'body' ? (
            <BodyForm
              editor={editor}
              busy={busy}
              setBusy={setBusy}
              onClose={onClose}
              onSaved={onSaved}
            />
          ) : null}
        </ScrollView>
      </View>
    </Modal>
  );
});
