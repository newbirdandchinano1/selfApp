/**
 * 单品表单薄壳（2.I.4）：业务在 useWardrobeItemForm。
 */
import {
  FormRow,
  OptionChipPicker,
  RowInput,
} from '@/components/wardrobe/wardrobe-editors/form-controls';
import { formatYmdDisplay } from '@/components/wardrobe/wardrobe-editors/helpers';
import { PurchaseDateSheet } from '@/components/wardrobe/wardrobe-editors/purchase-date-sheet';
import type { WardrobeEditor } from '@/components/wardrobe/wardrobe-editors/types';
import {
  IconBack,
  IconCamera,
  IconImage,
  IconPlus,
} from '@/components/wardrobe/icons';
import { useWardrobeItemForm } from '@/hooks/wardrobe/use-wardrobe-item-form';
import React from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

export function ItemForm({
  editor,
  busy,
  setBusy,
  onClose,
  onSaved,
}: {
  editor: Extract<WardrobeEditor, { type: 'item' }>;
  busy: boolean;
  setBusy: (v: boolean) => void;
  onClose: () => void;
  onSaved: () => void | Promise<void>;
}) {
  const m = useWardrobeItemForm({ editor, busy, setBusy, onClose, onSaved });
  const {
    aiBusy,
    brand,
    brandValues,
    categoryId,
    categoryName,
    color,
    colorSwatch,
    colorValues,
    cutoutUri,
    datePickerOpen,
    fit,
    fitValues,
    hasCutout,
    heroPreviewUri,
    imageBusy,
    imageUri,
    name,
    note,
    noteImageUri,
    oneLinerOpen,
    oneLinerText,
    pickHero,
    pickNoteImage,
    picker,
    price,
    purchasedOn,
    runAiFillAttrs,
    runAiFillAttrsFromText,
    season,
    seasonValues,
    selectableCategories,
    setBrand,
    setCategoryId,
    setColor,
    setDatePickerOpen,
    setFit,
    setName,
    setNote,
    setNoteImageUri,
    setOneLinerOpen,
    setOneLinerText,
    setPicker,
    setPrice,
    setPurchasedOn,
    setSeason,
    styles,
    submit,
    w,
  } = m;

  return (
    <View style={styles.itemShell}>
      <View style={styles.itemHead}>
        <Pressable onPress={onClose} style={styles.itemHeadBtn} accessibilityLabel="返回">
          <IconBack size={18} color={w.ink2} />
        </Pressable>
        <Text style={styles.itemHeadTitle}>{editor.mode === 'edit' ? '编辑单品' : '创建单品'}</Text>
        <Pressable
          style={[styles.itemSaveBtn, busy && styles.btnDisabled]}
          onPress={() => void submit()}
          disabled={busy}>
          {busy ? (
            <ActivityIndicator color={w.onPine} size="small" />
          ) : (
            <Text style={styles.itemSaveText}>保存</Text>
          )}
        </Pressable>
      </View>

      <ScrollView
        style={styles.body}
        contentContainerStyle={styles.itemBodyContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}>
        <Pressable
          style={[styles.heroCard, hasCutout && styles.heroCardCutout]}
          onPress={pickHero}
          disabled={imageBusy || busy}
          accessibilityLabel="添加或更换单品图片">
          {hasCutout ? (
            <View style={styles.heroChecker} pointerEvents="none">
              {Array.from({ length: 64 }).map((_, i) => (
                <View
                  key={i}
                  style={[
                    styles.heroCheckerCell,
                    {
                      backgroundColor:
                        (Math.floor(i / 8) + (i % 8)) % 2 === 0 ? w.paper2 : w.card,
                    },
                  ]}
                />
              ))}
            </View>
          ) : null}
          {heroPreviewUri ? (
            <Image
              source={{ uri: heroPreviewUri }}
              style={styles.heroImage}
              resizeMode={hasCutout ? 'contain' : 'cover'}
            />
          ) : (
            <View style={styles.heroEmpty}>
              <IconCamera size={28} color={w.muted} />
              <Text style={styles.heroEmptyText}>拍照或从相册导入</Text>
            </View>
          )}
          {imageBusy ? (
            <View style={styles.heroBusyMask}>
              <ActivityIndicator color={w.pine} />
              <Text style={styles.heroBusyText}>处理中…</Text>
            </View>
          ) : null}
          {hasCutout && !imageBusy ? (
            <View style={styles.heroCutoutBadge}>
              <Text style={styles.heroCutoutBadgeText}>已抠图</Text>
            </View>
          ) : null}
          <View style={styles.heroGalleryBtn}>
            <IconImage size={14} color={w.pine} />
          </View>
        </Pressable>

        <View style={styles.aiFillRow}>
          <Pressable
            style={[styles.aiFillBtn, (aiBusy || imageBusy || busy) && styles.btnDisabled]}
            onPress={() => void runAiFillAttrs()}
            disabled={aiBusy || imageBusy || busy}
            accessibilityLabel="AI 填属性">
            {aiBusy && !oneLinerOpen ? (
              <ActivityIndicator color={w.pine} size="small" />
            ) : (
              <Text style={styles.aiFillBtnText}>AI 填属性</Text>
            )}
          </Pressable>
          <Pressable
            style={[styles.aiFillBtn, (aiBusy || imageBusy || busy) && styles.btnDisabled]}
            onPress={() => setOneLinerOpen(true)}
            disabled={aiBusy || imageBusy || busy}
            accessibilityLabel="一句话添加">
            <Text style={styles.aiFillBtnText}>一句话添加</Text>
          </Pressable>
        </View>

        <Modal
          visible={oneLinerOpen}
          transparent
          animationType="fade"
          onRequestClose={() => {
            if (!aiBusy) setOneLinerOpen(false);
          }}>
          <KeyboardAvoidingView
            style={styles.oneLinerBackdrop}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <Pressable
              style={StyleSheet.absoluteFill}
              onPress={() => !aiBusy && setOneLinerOpen(false)}
            />
            <View style={styles.oneLinerCard}>
              <Text style={styles.oneLinerTitle}>一句话添加</Text>
              <Text style={styles.oneLinerSub}>例如：优衣库米色羊毛大衣 秋冬 L</Text>
              <TextInput
                style={styles.oneLinerInput}
                value={oneLinerText}
                onChangeText={setOneLinerText}
                placeholder="描述品牌、颜色、品类…"
                placeholderTextColor={w.muted}
                multiline
                editable={!aiBusy}
                autoFocus
              />
              <View style={styles.oneLinerActions}>
                <Pressable
                  style={styles.oneLinerGhost}
                  disabled={aiBusy}
                  onPress={() => {
                    setOneLinerOpen(false);
                    setOneLinerText('');
                  }}>
                  <Text style={styles.oneLinerGhostText}>取消</Text>
                </Pressable>
                <Pressable
                  style={[styles.oneLinerPrimary, aiBusy && styles.btnDisabled]}
                  disabled={aiBusy}
                  onPress={() => void runAiFillAttrsFromText()}>
                  {aiBusy ? (
                    <ActivityIndicator color={w.onPine} size="small" />
                  ) : (
                    <Text style={styles.oneLinerPrimaryText}>AI 填入</Text>
                  )}
                </Pressable>
              </View>
            </View>
          </KeyboardAvoidingView>
        </Modal>

        <View style={styles.formGroup}>
          <FormRow label="名称">
            <RowInput value={name} onChange={setName} placeholder="单品名称" />
          </FormRow>
          <FormRow
            label="分类"
            onPress={() => setPicker((p) => (p === 'category' ? null : 'category'))}>
            <Text style={[styles.rowValue, !categoryName && styles.rowPlaceholder]}>
              {categoryName || '选择分类'}
            </Text>
          </FormRow>
          {picker === 'category' ? (
            <View style={styles.inlinePicker}>
              {selectableCategories.length ? (
                selectableCategories.map((opt) => {
                  const on = opt.id === categoryId;
                  return (
                    <Pressable
                      key={opt.id}
                      style={[styles.chip, on && styles.chipOn]}
                      onPress={() => {
                        setCategoryId(opt.id);
                        setPicker(null);
                      }}>
                      <Text style={[styles.chipText, on && styles.chipTextOn]}>{opt.name}</Text>
                    </Pressable>
                  );
                })
              ) : (
                <Text style={styles.inlineEmpty}>暂无可用分类，请先在衣橱设置添加</Text>
              )}
            </View>
          ) : null}
          <FormRow
            label="季节"
            onPress={() => setPicker((p) => (p === 'season' ? null : 'season'))}>
            {season ? (
              <View style={styles.seasonPill}>
                <Text style={styles.seasonPillText}>{season}</Text>
              </View>
            ) : (
              <Text style={styles.rowPlaceholder}>选择季节</Text>
            )}
          </FormRow>
          {picker === 'season' ? (
            <OptionChipPicker
              values={seasonValues}
              selected={season}
              emptyHint="暂无季节，请先在衣橱设置添加"
              onSelect={(v) => {
                setSeason(v);
                setPicker(null);
              }}
            />
          ) : null}
          <FormRow
            label="颜色"
            last
            onPress={() => setPicker((p) => (p === 'color' ? null : 'color'))}>
            {color ? (
              <>
                <View style={[styles.colorDot, { backgroundColor: colorSwatch }]} />
                <Text style={styles.rowValue}>{color}</Text>
              </>
            ) : (
              <Text style={styles.rowPlaceholder}>选择颜色</Text>
            )}
          </FormRow>
          {picker === 'color' ? (
            <OptionChipPicker
              values={colorValues}
              selected={color}
              emptyHint="暂无颜色，请先在衣橱设置添加"
              showColorDot
              onSelect={(v) => {
                setColor(v);
                setPicker(null);
              }}
            />
          ) : null}
        </View>

        <View style={styles.formGroup}>
          <FormRow
            label="品牌"
            onPress={() => setPicker((p) => (p === 'brand' ? null : 'brand'))}>
            <Text style={[styles.rowValue, !brand && styles.rowPlaceholder]}>
              {brand || '选择品牌'}
            </Text>
          </FormRow>
          {picker === 'brand' ? (
            <OptionChipPicker
              values={brandValues}
              selected={brand}
              emptyHint="暂无品牌，请先在衣橱设置添加"
              onSelect={(v) => {
                setBrand(v);
                setPicker(null);
              }}
            />
          ) : null}
          <FormRow label="价格">
            <RowInput
              value={price}
              onChange={setPrice}
              placeholder="单品价格"
              keyboardType="decimal-pad"
            />
          </FormRow>
          <FormRow
            label="尺码"
            onPress={() => setPicker((p) => (p === 'fit' ? null : 'fit'))}>
            <Text style={[styles.rowValue, !fit && styles.rowPlaceholder]}>
              {fit || '选择版型'}
            </Text>
          </FormRow>
          {picker === 'fit' ? (
            <OptionChipPicker
              values={fitValues}
              selected={fit}
              emptyHint="暂无版型，请先在衣橱设置添加"
              onSelect={(v) => {
                setFit(v);
                setPicker(null);
              }}
            />
          ) : null}
          <FormRow label="购买日期" last onPress={() => setDatePickerOpen(true)}>
            <Text style={[styles.rowValue, !purchasedOn && styles.rowPlaceholder]}>
              {purchasedOn ? formatYmdDisplay(purchasedOn) : '选择日期'}
            </Text>
          </FormRow>
        </View>

        <View style={styles.formGroup}>
          <Text style={styles.noteHead}>备注</Text>
          <View style={styles.noteBody}>
            <Pressable style={styles.noteAdd} onPress={() => void pickNoteImage()}>
              {noteImageUri ? (
                <Image source={{ uri: noteImageUri }} style={styles.noteAddImg} resizeMode="cover" />
              ) : (
                <IconPlus size={18} color={w.muted} />
              )}
            </Pressable>
            <TextInput
              value={note}
              onChangeText={setNote}
              placeholder="描述这个单品，可用于关键字搜索"
              placeholderTextColor={w.muted2}
              multiline
              style={styles.noteInput}
            />
          </View>
        </View>
      </ScrollView>

      <PurchaseDateSheet
        visible={datePickerOpen}
        value={purchasedOn}
        onClose={() => setDatePickerOpen(false)}
        onConfirm={(ymd) => setPurchasedOn(ymd)}
      />
    </View>
  );
}
