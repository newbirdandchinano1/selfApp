/**
 * 心愿表单薄壳（2.I.5）：业务在 useWishBoardItemForm。
 */
import { WishBoxGradientFill } from '@/components/wish-board/wish-box-gradient-fill';
import { WishBoardDescriptionField } from '@/components/wish-board/wish-board-description-field';
import { WishFormLabel } from '@/components/wish-board/wish-board-form-ui';
import { WishBoardRedeemConditionsField } from '@/components/wish-board/wish-board-redeem-conditions-field';
import { formatWishBoxPoints } from '@/constants/wish-box-ui';
import { useWishBoardItemForm } from '@/hooks/wish-board/use-wish-board-item-form';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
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

import { IconSelector } from './icon-selector';
import type { Props } from './types';

/** 新增 / 编辑心愿共用的 WishBox 全屏表单（设计稿 05） */
export function WishBoardItemForm(props: Props) {
  const m = useWishBoardItemForm(props);
  const {
    mode,
    balance,
    projects,
    tasks,
    habits,
    lifeRoadNodes,
    currentNetWorth,
    conditionsLoading,
    saving,
    readOnly,
    notice,
    wishId,
    onUploadedUri,
    onCancel,
    insets,
    c,
    gradients,
    shadows,
    styles,
    disabled,
    title,
    setTitleClamped,
    description,
    setDescription,
    linkUrl,
    setLinkUrl,
    costText,
    setCostText,
    iconKey,
    setIconKey,
    wishType,
    setWishType,
    redeemConditions,
    setRedeemConditions,
    cost,
    stepCost,
    COST_STEP,
    TITLE_MAX,
    WISH_LINK_URL_MAX,
    typeOptions,
    aiModalOpen,
    aiSheetMode,
    setAiSheetMode,
    aiInput,
    setAiInput,
    aiDraft,
    aiDraftBusy,
    aiDraftError,
    aiDraftEmoji,
    suggestBusy,
    suggestHint,
    openAiModal,
    closeAiModal,
    runAiDraft,
    pickAiImage,
    applyAiDraft,
    runSuggestCost,
    handleSubmit,
  } = m;

  return (
    <KeyboardAvoidingView
      style={[styles.root, { paddingTop: insets.top, backgroundColor: c.bg }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.appbar}>
        <Pressable
          onPress={onCancel}
          hitSlop={8}
          style={({ pressed }) => [styles.appbarSide, { opacity: pressed ? 0.7 : 1 }]}
          accessibilityRole="button"
          accessibilityLabel="取消">
          <Text style={[styles.appbarCancel, { color: c.muted }]}>取消</Text>
        </Pressable>
        <Text style={[styles.appbarTitle, { color: c.ink }]}>
          {mode === 'create' ? '新增心愿' : '编辑心愿'}
        </Text>
        {readOnly ? (
          <View style={styles.appbarSide} />
        ) : (
          <Pressable
            onPress={handleSubmit}
            disabled={saving}
            hitSlop={8}
            style={({ pressed }) => [
              styles.appbarSide,
              styles.appbarRight,
              { opacity: pressed ? 0.7 : saving ? 0.5 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="保存">
            {saving ? (
              <ActivityIndicator size="small" color={c.pri} />
            ) : (
              <Text style={[styles.appbarSave, { color: c.pri }]}>保存</Text>
            )}
          </Pressable>
        )}
      </View>

      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[
          styles.form,
          { paddingBottom: Math.max(insets.bottom, 16) + (readOnly ? 32 : 96) },
        ]}>
        {notice ? (
          <View style={styles.notice}>
            <Text style={styles.noticeText}>{notice}</Text>
          </View>
        ) : null}

        {readOnly ? null : (
          <Pressable
            onPress={openAiModal}
            disabled={disabled || aiDraftBusy}
            style={({ pressed }) => [
              styles.aiFillBtn,
              { opacity: pressed || disabled ? 0.7 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="AI 填入">
            <MaterialIcons name="auto-awesome" size={16} color={c.pri} />
            <Text style={styles.aiFillBtnText}>AI 填入</Text>
            <Text style={styles.aiFillBtnHint}>文本 / 识图</Text>
          </Pressable>
        )}

        <WishFormLabel label="选个图标" hint="点击切换" />
        <IconSelector value={iconKey} onChange={setIconKey} disabled={disabled} />

        <WishFormLabel label="心愿名称" required hint={`${[...title].length}/${TITLE_MAX}`} />
        <TextInput
          value={title}
          onChangeText={setTitleClamped}
          editable={!disabled}
          placeholder="例如：给自己一场周末露营"
          placeholderTextColor={c.muted}
          maxLength={TITLE_MAX}
          style={[styles.field, styles.fieldText]}
        />

        <WishBoardDescriptionField
          value={description}
          onChange={setDescription}
          onUploadedUri={onUploadedUri}
          wishId={wishId}
          editable={!disabled}
        />

        <WishFormLabel
          label="购买链接"
          hint={linkUrl.trim() ? `${[...linkUrl].length}/${WISH_LINK_URL_MAX}` : '可选'}
        />
        <TextInput
          value={linkUrl}
          onChangeText={text => setLinkUrl([...text].slice(0, WISH_LINK_URL_MAX).join(''))}
          editable={!disabled}
          placeholder="粘贴淘宝 / 京东 / 官网链接"
          placeholderTextColor={c.muted}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="url"
          textContentType="URL"
          style={[styles.field, styles.fieldText]}
        />
        <Text style={styles.linkHint}>兑换后可一键跳转购物 App 或网站</Text>

        <WishFormLabel
          label="所需积分"
          required
          hint={`当前余额 ${formatWishBoxPoints(balance)}`}
        />
        {readOnly ? null : (
          <Pressable
            onPress={runSuggestCost}
            disabled={disabled || suggestBusy}
            style={({ pressed }) => [
              styles.suggestBtn,
              { opacity: pressed || disabled || suggestBusy ? 0.65 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="估个分">
            {suggestBusy ? (
              <ActivityIndicator size="small" color={c.pri} />
            ) : (
              <MaterialIcons name="auto-awesome" size={14} color={c.pri} />
            )}
            <Text style={styles.suggestBtnText}>{suggestBusy ? '估分中' : '估个分'}</Text>
          </Pressable>
        )}
        <View style={[styles.stepper, disabled && styles.dim]}>
          <Pressable
            onPress={() => stepCost(-COST_STEP)}
            disabled={disabled}
            style={({ pressed }) => [styles.stepBtn, { opacity: pressed ? 0.7 : 1 }]}
            accessibilityRole="button"
            accessibilityLabel="减少 100 积分">
            <Text style={styles.stepBtnText}>−</Text>
          </Pressable>
          <View style={styles.stepValueRow}>
            <TextInput
              value={costText}
              onChangeText={setCostText}
              editable={!disabled}
              placeholder="0"
              placeholderTextColor={c.muted}
              keyboardType="decimal-pad"
              style={styles.stepValue}
            />
            <Text style={styles.stepUnit}>分</Text>
          </View>
          <Pressable
            onPress={() => stepCost(COST_STEP)}
            disabled={disabled}
            style={({ pressed }) => [
              styles.stepBtn,
              styles.stepBtnAdd,
              { opacity: pressed ? 0.7 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityLabel="增加 100 积分">
            <Text style={styles.stepBtnAddText}>＋</Text>
          </Pressable>
        </View>
        {suggestHint ? <Text style={styles.suggestHint}>{suggestHint}</Text> : null}

        <WishFormLabel label="心愿类型" required />
        <View style={[styles.typeseg, disabled && styles.dim]}>
          {typeOptions.map(opt => {
            const selected = wishType === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setWishType(opt.key)}
                disabled={disabled}
                style={[styles.typeSeg, selected ? styles.typeSegOn : styles.typeSegOff]}
                accessibilityRole="button"
                accessibilityState={{ selected }}>
                <Text style={[styles.typeLabel, selected && styles.typeLabelOn]}>
                  {opt.label}
                </Text>
                <Text style={[styles.typeHint, selected && styles.typeHintOn]}>{opt.hint}</Text>
              </Pressable>
            );
          })}
        </View>

        <WishBoardRedeemConditionsField
          value={redeemConditions}
          onChange={setRedeemConditions}
          projects={projects}
          tasks={tasks}
          habits={habits}
          lifeRoadNodes={lifeRoadNodes}
          currentNetWorth={currentNetWorth}
          loading={conditionsLoading}
          disabled={disabled}
          draftTitle={title}
          draftDescription={description}
          draftWishType={wishType}
          draftCostPoints={cost}
        />
      </ScrollView>

      {readOnly ? null : (
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 22) }]}>
          <Pressable
            onPress={handleSubmit}
            disabled={saving}
            style={({ pressed }) => [styles.saveBtn, { opacity: pressed ? 0.9 : 1 }]}
            accessibilityRole="button"
            accessibilityLabel={mode === 'create' ? '保存心愿' : '保存修改'}>
            <WishBoxGradientFill colors={gradients.primary} radius={17} />
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.saveBtnText}>
                {mode === 'create' ? '保存心愿' : '保存修改'}
              </Text>
            )}
          </Pressable>
        </View>
      )}

      <Modal
        visible={aiModalOpen}
        transparent
        animationType="fade"
        onRequestClose={closeAiModal}>
        <View style={styles.aiOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeAiModal} accessibilityLabel="关闭" />
          <View style={[styles.aiCard, shadows.sheet]}>
            {aiSheetMode === 'menu' ? (
              <>
                <Text style={styles.aiTitle}>AI 填入心愿</Text>
                <Text style={styles.aiHint}>生成草稿后填入表单；确认再保存。不会自动兑换。</Text>
                <Pressable
                  onPress={() => setAiSheetMode('text')}
                  style={({ pressed }) => [styles.aiMenuBtn, { opacity: pressed ? 0.75 : 1 }]}
                  accessibilityRole="button"
                  accessibilityLabel="粘贴文本">
                  <MaterialIcons name="content-paste" size={18} color={c.pri} />
                  <Text style={styles.aiMenuBtnText}>粘贴文本</Text>
                </Pressable>
                <Pressable
                  onPress={() => pickAiImage('camera')}
                  style={({ pressed }) => [styles.aiMenuBtn, { opacity: pressed ? 0.75 : 1 }]}
                  accessibilityRole="button"
                  accessibilityLabel="拍照识图">
                  <MaterialIcons name="photo-camera" size={18} color={c.pri} />
                  <Text style={styles.aiMenuBtnText}>拍照识图</Text>
                </Pressable>
                <Pressable
                  onPress={() => pickAiImage('library')}
                  style={({ pressed }) => [styles.aiMenuBtn, { opacity: pressed ? 0.75 : 1 }]}
                  accessibilityRole="button"
                  accessibilityLabel="相册识图">
                  <MaterialIcons name="photo-library" size={18} color={c.pri} />
                  <Text style={styles.aiMenuBtnText}>相册识图</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={styles.aiTitle}>AI 填入心愿</Text>
                <Text style={styles.aiHint}>一句话或识图结果预览；确认后再保存。</Text>
                <TextInput
                  value={aiInput}
                  onChangeText={setAiInput}
                  editable={!aiDraftBusy}
                  placeholder="例如：周末想看场电影犒劳自己"
                  placeholderTextColor={c.muted}
                  multiline
                  style={styles.aiInput}
                />
                <Pressable
                  onPress={runAiDraft}
                  disabled={aiDraftBusy || !aiInput.trim()}
                  style={({ pressed }) => [
                    styles.aiGenBtn,
                    { opacity: pressed || aiDraftBusy || !aiInput.trim() ? 0.7 : 1 },
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={aiDraft ? '重新生成' : '生成草稿'}>
                  {aiDraftBusy ? (
                    <ActivityIndicator color="#fff" />
                  ) : (
                    <Text style={styles.aiGenBtnText}>{aiDraft ? '重新生成' : '生成草稿'}</Text>
                  )}
                </Pressable>
                {aiDraftError ? <Text style={styles.aiError}>{aiDraftError}</Text> : null}
                {aiDraftBusy && !aiDraft ? (
                  <View style={styles.aiBusyRow}>
                    <ActivityIndicator size="small" color={c.pri} />
                    <Text style={styles.aiBusyText}>识别中…</Text>
                  </View>
                ) : null}
                {aiDraft ? (
                  <ScrollView style={styles.aiPreview} showsVerticalScrollIndicator={false}>
                    <Text style={styles.aiKicker}>预览</Text>
                    <Text style={styles.aiPreviewTitle}>
                      {aiDraftEmoji} {aiDraft.title}
                    </Text>
                    <Text style={styles.aiPreviewMeta}>
                      {aiDraft.wish_type === 'repeat' ? '可重复' : '一次性'} ·{' '}
                      {formatWishBoxPoints(aiDraft.cost_points)} 分
                    </Text>
                    {aiDraft.description_text ? (
                      <Text style={styles.aiPreviewDesc}>{aiDraft.description_text}</Text>
                    ) : null}
                    {aiDraft.cost_reason ? (
                      <Text style={styles.aiPreviewReason}>{aiDraft.cost_reason}</Text>
                    ) : null}
                    <Pressable
                      onPress={() => applyAiDraft(aiDraft)}
                      style={({ pressed }) => [
                        styles.aiApplyBtn,
                        { opacity: pressed ? 0.88 : 1 },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel="填入表单">
                      <Text style={styles.aiApplyBtnText}>填入表单</Text>
                    </Pressable>
                  </ScrollView>
                ) : null}
              </>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}
