/**
 * recipe-edit 纯展示：分区 tabs + 紧凑成品图 / AI / 完善度底栏。
 */
import { CrudEditScreen } from '@/components/crud';
import { DynamicLineInputs } from '@/components/recipe/dynamic-line-inputs';
import { IngredientInputs } from '@/components/recipe/ingredient-inputs';
import { StoredImage } from '@/components/ui/stored-image';
import type { RecipeEditScreenModel, RecipeEditViewTab } from '@/hooks/health/use-recipe-edit-screen';
import { recipeEditScreenStyles as styles } from '@/screens/health/recipe-edit-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

const TABS: { key: RecipeEditViewTab; label: string }[] = [
  { key: 'basic', label: '基本信息' },
  { key: 'ingredients', label: '食材' },
  { key: 'steps', label: '步骤' },
];

export function RecipeEditScreenView(model: RecipeEditScreenModel) {
  const {
    p,
    insets,
    isNew,
    missingId,
    loading,
    saving,
    error,
    categories,
    selectedCategoryId,
    selectedCategoryName,
    categoryModalVisible,
    title,
    ingredientRows,
    stepLines,
    notes,
    finishedImageUri,
    activeTab,
    completionPct,
    ingredientCount,
    stepCount,
    aiModalVisible,
    aiSheetMode,
    aiText,
    aiParsing,
    aiKeyboardInset,
    formKeyboardInset,
    refreshControl,
    scrollRef,
    notesSectionRef,
    onBack,
    reload,
    setActiveTab,
    setTitle,
    setNotes,
    setIngredientRows,
    setStepLines,
    openCategoryModal,
    closeCategoryModal,
    selectCategory,
    pickFinishedImage,
    clearFinishedImage,
    openAiEntry,
    closeAiModal,
    setAiSheetMode,
    setAiText,
    runAiParseFromText,
    pickAiImage,
    onSave,
    onNotesFocus,
    onNotesBlur,
    onScrollY,
    titleMax,
    notesMax,
    aiTextMax,
    aiAlbumImageMax,
    ingredientMax,
    stepMax,
  } = model;

  const draftTone = p.isDark ? '#c9a882' : '#96714f';
  const draftBg = p.isDark ? 'rgba(201,168,130,0.18)' : '#f4eadc';
  const tabTrack = p.isDark ? p.placeholderBg : '#eceedf';
  const barTrack = p.isDark ? p.placeholderBg : '#eceee7';
  const barFill = p.isDark ? p.accent : '#829777';
  const bottomBg = p.isDark ? 'rgba(28,32,26,0.94)' : 'rgba(255,254,250,0.93)';
  const busy = saving || loading || aiParsing;

  const header = (
    <View style={[styles.topBarWrap, { paddingTop: insets.top, backgroundColor: p.bg }]}>
      <View style={styles.topBar}>
        <Pressable
          onPress={onBack}
          disabled={saving}
          style={({ pressed }) => [styles.backBtn, { opacity: pressed || saving ? 0.55 : 1 }]}
          accessibilityLabel="返回"
        >
          <Text style={[styles.backText, { color: p.textSecondary }]}>‹</Text>
        </Pressable>
        <View style={styles.topTitleWrap}>
          <Text style={[styles.topTitle, { color: p.text }]}>{isNew ? '新建菜谱' : '编辑菜谱'}</Text>
          <Text style={[styles.topSub, { color: p.textSecondary }]}>RECIPE NOTES</Text>
        </View>
        <Pressable
          onPress={() => void onSave()}
          disabled={busy}
          style={({ pressed }) => [
            styles.saveTop,
            { backgroundColor: p.primary, opacity: pressed || busy ? 0.65 : 1 },
          ]}
        >
          {saving ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Text style={styles.saveTopText}>保存</Text>
          )}
        </Pressable>
      </View>
    </View>
  );

  if (missingId) {
    return (
      <CrudEditScreen
        header={header}
        missing
        missingMessage="缺少菜谱 ID"
        style={{ backgroundColor: p.bg }}
        keyboardAvoiding={false}
      />
    );
  }

  return (
    <>
      <CrudEditScreen
        header={header}
        loading={loading}
        loadingHint="加载菜谱…"
        error={error}
        onRetryError={() => void reload()}
        style={{ backgroundColor: p.bg }}
        keyboardAvoiding={false}
      >
        <View style={{ flex: 1 }}>
          <ScrollView
            ref={scrollRef}
            refreshControl={refreshControl}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            onScroll={e => onScrollY(e.nativeEvent.contentOffset.y)}
            scrollEventThrottle={16}
            contentContainerStyle={[
              styles.scrollInner,
              {
                paddingBottom:
                  Math.max(insets.bottom, 12) +
                  88 +
                  (formKeyboardInset > 0
                    ? Platform.OS === 'ios'
                      ? formKeyboardInset
                      : 56
                    : 0),
              },
            ]}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.intro}>
              <View style={styles.introCopy}>
                <Text style={[styles.introTitle, { color: p.text }]}>
                  {isNew ? '记录一道好菜' : '改一改这道菜'}
                </Text>
                <Text style={[styles.introSub, { color: p.textSecondary }]}>
                  分区填写，不必在长页面里反复滑动。
                </Text>
              </View>
              <View style={[styles.draftBadge, { backgroundColor: draftBg }]}>
                <Text style={[styles.draftBadgeText, { color: draftTone }]}>
                  {isNew ? '新建草稿' : '编辑中'}
                </Text>
              </View>
            </View>

            <View style={[styles.photoCard, { backgroundColor: p.card }]}>
              <View style={[styles.photo, { backgroundColor: p.placeholderBg }]}>
                {finishedImageUri ? (
                  <StoredImage uri={finishedImageUri} style={styles.photoImg} />
                ) : (
                  <View style={styles.photoEmpty}>
                    <Text style={[styles.photoEmptyPlus, { color: p.outline }]}>＋</Text>
                    <Text style={[styles.photoEmptyHint, { color: p.outline }]}>添加成品图</Text>
                  </View>
                )}
              </View>
              <View style={styles.photoInfo}>
                <Text style={[styles.photoInfoTitle, { color: p.text }]}>这道菜的成品照片</Text>
                <Text style={[styles.photoInfoDesc, { color: p.textSecondary }]}>
                  上传完成后的照片，建议使用清晰的正方形图片。
                </Text>
                <View style={styles.miniActions}>
                  <Pressable
                    onPress={() => void pickFinishedImage()}
                    disabled={busy}
                    style={({ pressed }) => [
                      styles.miniBtn,
                      {
                        backgroundColor: p.accentSoft,
                        borderColor: p.accentSoft,
                        opacity: pressed || busy ? 0.7 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.miniBtnText, { color: p.primary }]}>选择照片</Text>
                  </Pressable>
                  {finishedImageUri ? (
                    <Pressable
                      onPress={clearFinishedImage}
                      disabled={busy}
                      style={({ pressed }) => [
                        styles.miniBtn,
                        {
                          backgroundColor: p.card,
                          borderColor: p.border,
                          opacity: pressed || busy ? 0.7 : 1,
                        },
                      ]}
                    >
                      <Text style={[styles.miniBtnText, { color: p.danger }]}>移除</Text>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>

            <View
              style={[
                styles.aiCard,
                { backgroundColor: p.accentSoft, borderColor: p.border },
              ]}
            >
              <View style={styles.aiHead}>
                <View style={[styles.spark, { backgroundColor: p.isDark ? p.card : '#dce7d5' }]}>
                  {aiParsing ? (
                    <ActivityIndicator size="small" color={p.primary} />
                  ) : (
                    <MaterialIcons name="auto-awesome" size={14} color={p.primary} />
                  )}
                </View>
                <Text style={[styles.aiHeadTitle, { color: p.text }]}>
                  {aiParsing ? 'AI 解析中…' : 'AI 帮你整理菜谱'}
                </Text>
                <Text style={[styles.aiHeadHint, { color: p.textSecondary }]}>先填入草稿，再手动确认</Text>
              </View>
              <Text style={[styles.aiDesc, { color: p.textSecondary }]}>
                从已有文字或图片中提取菜名、食材与步骤。
              </Text>
              <View style={styles.aiButtons}>
                <Pressable
                  onPress={() => openAiEntry('text')}
                  disabled={busy}
                  style={({ pressed }) => [
                    styles.aiBtn,
                    {
                      backgroundColor: p.card,
                      borderColor: p.border,
                      opacity: pressed || busy ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.aiBtnText, { color: p.primary }]}>▤ 文本解析</Text>
                </Pressable>
                <Pressable
                  onPress={() => pickAiImage('camera')}
                  disabled={busy}
                  style={({ pressed }) => [
                    styles.aiBtn,
                    {
                      backgroundColor: p.card,
                      borderColor: p.border,
                      opacity: pressed || busy ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.aiBtnText, { color: p.primary }]}>◎ 拍照识图</Text>
                </Pressable>
                <Pressable
                  onPress={() => pickAiImage('library')}
                  disabled={busy}
                  style={({ pressed }) => [
                    styles.aiBtn,
                    {
                      backgroundColor: p.card,
                      borderColor: p.border,
                      opacity: pressed || busy ? 0.7 : 1,
                    },
                  ]}
                >
                  <Text style={[styles.aiBtnText, { color: p.primary }]}>▧ 相册识图</Text>
                </Pressable>
              </View>
            </View>

            <View style={[styles.viewTabs, { backgroundColor: tabTrack }]}>
              {TABS.map(tab => {
                const active = activeTab === tab.key;
                const count =
                  tab.key === 'ingredients'
                    ? ingredientCount
                    : tab.key === 'steps'
                      ? stepCount
                      : null;
                return (
                  <Pressable
                    key={tab.key}
                    onPress={() => setActiveTab(tab.key)}
                    style={[
                      styles.viewTab,
                      active ? { backgroundColor: p.card } : null,
                    ]}
                  >
                    <Text
                      style={[
                        styles.viewTabText,
                        { color: active ? p.primary : p.textSecondary },
                      ]}
                    >
                      {tab.label}
                    </Text>
                    {count != null ? (
                      <Text
                        style={[
                          styles.viewTabCount,
                          {
                            color: active ? p.primary : p.textSecondary,
                            backgroundColor: active ? p.accentSoft : p.placeholderBg,
                          },
                        ]}
                      >
                        {count}
                      </Text>
                    ) : null}
                  </Pressable>
                );
              })}
            </View>

            {activeTab === 'basic' ? (
              <>
                <View style={[styles.section, { backgroundColor: p.card }]}>
                  <View style={styles.sectionHead}>
                    <View style={styles.sectionTitleRow}>
                      <View style={[styles.indexBadge, { backgroundColor: p.accentSoft }]}>
                        <Text style={[styles.indexBadgeText, { color: p.primary }]}>01</Text>
                      </View>
                      <Text style={[styles.sectionTitle, { color: p.text }]}>基本信息</Text>
                    </View>
                    <Text style={[styles.sectionHint, { color: p.textSecondary }]}>必填</Text>
                  </View>
                  <View style={styles.basicGrid}>
                    <View style={styles.basicCat}>
                      <Text style={[styles.fieldLabel, { color: p.outline }]}>分类</Text>
                      <Pressable
                        onPress={openCategoryModal}
                        disabled={busy || categories.length === 0}
                        style={({ pressed }) => [
                          styles.selectBtn,
                          {
                            borderColor: p.border,
                            backgroundColor: p.inputBg,
                            opacity: pressed || busy || categories.length === 0 ? 0.75 : 1,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.selectText,
                            { color: selectedCategoryName ? p.text : p.outlineMuted },
                          ]}
                          numberOfLines={1}
                        >
                          {selectedCategoryName || '请选择'}
                        </Text>
                        <Text style={{ color: p.outline, fontSize: 12 }}>⌄</Text>
                      </Pressable>
                    </View>
                    <View style={styles.basicName}>
                      <Text style={[styles.fieldLabel, { color: p.outline }]}>菜名</Text>
                      <TextInput
                        value={title}
                        onChangeText={setTitle}
                        placeholder="给这道菜起个名字"
                        placeholderTextColor={p.outlineMuted}
                        style={[
                          styles.input,
                          Platform.OS === 'android' && styles.inputAndroid,
                          { color: p.text, borderColor: p.border, backgroundColor: p.inputBg },
                        ]}
                      />
                    </View>
                  </View>
                  <Text style={[styles.charCount, { color: p.textSecondary }]}>
                    {title.length} / {titleMax}
                  </Text>
                </View>

                <View
                  ref={notesSectionRef}
                  collapsable={false}
                  style={[styles.section, { backgroundColor: p.card }]}
                >
                  <View style={styles.sectionHead}>
                    <View style={styles.sectionTitleRow}>
                      <View style={[styles.indexBadge, { backgroundColor: p.accentSoft }]}>
                        <Text style={[styles.indexBadgeText, { color: p.primary }]}>04</Text>
                      </View>
                      <Text style={[styles.sectionTitle, { color: p.text }]}>备注与小贴士</Text>
                    </View>
                    <Text style={[styles.sectionHint, { color: p.textSecondary }]}>选填</Text>
                  </View>
                  <TextInput
                    value={notes}
                    onChangeText={setNotes}
                    placeholder="记录火候、替代食材、容易失败的地方……"
                    placeholderTextColor={p.outlineMuted}
                    multiline
                    textAlignVertical="top"
                    onFocus={onNotesFocus}
                    onBlur={onNotesBlur}
                    style={[
                      styles.notesInput,
                      { color: p.text, borderColor: p.border, backgroundColor: p.inputBg },
                    ]}
                  />
                  <Text style={[styles.charCount, { color: p.textSecondary }]}>
                    {notes.length} / {notesMax}
                  </Text>
                </View>
              </>
            ) : null}

            {activeTab === 'ingredients' ? (
              <View style={[styles.section, { backgroundColor: p.card }]}>
                <View style={styles.sectionHead}>
                  <View style={styles.sectionTitleRow}>
                    <View style={[styles.indexBadge, { backgroundColor: p.accentSoft }]}>
                      <Text style={[styles.indexBadgeText, { color: p.primary }]}>02</Text>
                    </View>
                    <Text style={[styles.sectionTitle, { color: p.text }]}>准备食材</Text>
                  </View>
                  <Text style={[styles.sectionHint, { color: p.textSecondary }]}>
                    {ingredientCount} / {ingredientMax} 项
                  </Text>
                </View>
                <IngredientInputs
                  rows={ingredientRows}
                  onChange={setIngredientRows}
                  textColor={p.text}
                  outlineColor={p.outline}
                  borderColor={p.border}
                  inputBg={p.inputBg}
                  primary={p.primary}
                  hideChrome
                />
              </View>
            ) : null}

            {activeTab === 'steps' ? (
              <View style={[styles.section, { backgroundColor: p.card }]}>
                <View style={styles.sectionHead}>
                  <View style={styles.sectionTitleRow}>
                    <View style={[styles.indexBadge, { backgroundColor: p.accentSoft }]}>
                      <Text style={[styles.indexBadgeText, { color: p.primary }]}>03</Text>
                    </View>
                    <Text style={[styles.sectionTitle, { color: p.text }]}>烹饪步骤</Text>
                  </View>
                  <Text style={[styles.sectionHint, { color: p.textSecondary }]}>
                    {stepCount} / {stepMax} 步
                  </Text>
                </View>
                <DynamicLineInputs
                  lines={stepLines}
                  onChange={setStepLines}
                  placeholder="写下这一步的操作……"
                  textColor={p.text}
                  outlineColor={p.outline}
                  borderColor={p.border}
                  inputBg={p.inputBg}
                  primary={p.primary}
                  hideChrome
                  multiline
                />
              </View>
            ) : null}
          </ScrollView>

          <View
            style={[
              styles.bottomBar,
              {
                paddingBottom: Math.max(insets.bottom, 12),
                backgroundColor: bottomBg,
                borderTopColor: p.border,
              },
            ]}
          >
            <View style={styles.bottomRow}>
              <View style={styles.completion}>
                <View style={styles.completionTop}>
                  <Text style={[styles.completionLabel, { color: p.textSecondary }]}>菜谱完善度</Text>
                  <Text style={[styles.completionLabel, { color: p.textSecondary }]}>
                    {completionPct}%
                  </Text>
                </View>
                <View style={[styles.barTrack, { backgroundColor: barTrack }]}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${completionPct}%`, backgroundColor: barFill },
                    ]}
                  />
                </View>
              </View>
              <Pressable
                onPress={() => void onSave()}
                disabled={busy}
                style={({ pressed }) => [
                  styles.saveBottom,
                  { backgroundColor: p.primary, opacity: pressed || busy ? 0.65 : 1 },
                ]}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text style={styles.saveBottomText}>保存菜谱　↗</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </CrudEditScreen>

      <Modal transparent visible={aiModalVisible} animationType="fade" onRequestClose={closeAiModal}>
        <View style={[styles.modalOverlay, { backgroundColor: p.overlay }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeAiModal} accessibilityLabel="关闭" />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: p.card,
                paddingBottom:
                  aiKeyboardInset > 0
                    ? aiKeyboardInset + 8
                    : Math.max(insets.bottom, 12) + 8,
              },
            ]}
          >
            {aiSheetMode === 'menu' ? (
              <>
                <View style={styles.sheetHead}>
                  <Text style={[styles.sheetTitle, { color: p.text }]}>AI 智能填入</Text>
                  <Pressable
                    onPress={closeAiModal}
                    style={[styles.sheetClose, { backgroundColor: p.placeholderBg }]}
                  >
                    <Text style={[styles.sheetCloseText, { color: p.outline }]}>×</Text>
                  </Pressable>
                </View>
                <Text style={[styles.aiModalHint, { color: p.textSecondary }]}>
                  解析后写入表单草稿，确认后再保存；相册可多选（最多 {aiAlbumImageMax} 张）合并识别
                </Text>
                <Pressable
                  onPress={() => setAiSheetMode('text')}
                  style={({ pressed }) => [
                    styles.aiMenuBtn,
                    {
                      backgroundColor: p.accentSoft,
                      borderColor: p.border,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  <MaterialIcons name="content-paste" size={18} color={p.accent} />
                  <Text style={[styles.aiMenuBtnText, { color: p.text }]}>粘贴文本</Text>
                </Pressable>
                <Pressable
                  onPress={() => pickAiImage('camera')}
                  style={({ pressed }) => [
                    styles.aiMenuBtn,
                    {
                      backgroundColor: p.inputBg,
                      borderColor: p.border,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  <MaterialIcons name="photo-camera" size={18} color={p.primary} />
                  <Text style={[styles.aiMenuBtnText, { color: p.text }]}>拍照识图</Text>
                </Pressable>
                <Pressable
                  onPress={() => pickAiImage('library')}
                  style={({ pressed }) => [
                    styles.aiMenuBtn,
                    {
                      backgroundColor: p.inputBg,
                      borderColor: p.border,
                      opacity: pressed ? 0.75 : 1,
                    },
                  ]}
                >
                  <MaterialIcons name="photo-library" size={18} color={p.primary} />
                  <Text style={[styles.aiMenuBtnText, { color: p.text }]}>相册识图（可多选）</Text>
                </Pressable>
              </>
            ) : (
              <>
                <View style={styles.sheetHead}>
                  <Text style={[styles.sheetTitle, { color: p.text }]}>粘贴菜谱文本</Text>
                  <Pressable
                    onPress={closeAiModal}
                    style={[styles.sheetClose, { backgroundColor: p.placeholderBg }]}
                  >
                    <Text style={[styles.sheetCloseText, { color: p.outline }]}>×</Text>
                  </Pressable>
                </View>
                <Text style={[styles.aiModalHint, { color: p.textSecondary }]}>
                  一句话、配料表或完整步骤均可；解析后预填，确认再保存
                </Text>
                <TextInput
                  value={aiText}
                  onChangeText={setAiText}
                  placeholder="粘贴菜谱内容，AI 将尝试识别菜名、食材和步骤……"
                  placeholderTextColor={p.outlineMuted}
                  multiline
                  textAlignVertical="top"
                  style={[
                    styles.aiTextInput,
                    { color: p.text, borderColor: p.border, backgroundColor: p.inputBg },
                  ]}
                />
                <Text style={[styles.charCount, { color: p.textSecondary }]}>
                  {aiText.length} / {aiTextMax} 字
                </Text>
                <View style={styles.sheetFoot}>
                  <Pressable
                    onPress={() => {
                      Keyboard.dismiss();
                      setAiSheetMode('menu');
                    }}
                    style={({ pressed }) => [
                      styles.sheetFootBtn,
                      { backgroundColor: p.placeholderBg, opacity: pressed ? 0.75 : 1 },
                    ]}
                  >
                    <Text style={[styles.sheetFootBtnText, { color: p.textSecondary }]}>返回</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => void runAiParseFromText()}
                    disabled={!aiText.trim()}
                    style={({ pressed }) => [
                      styles.sheetFootBtn,
                      {
                        backgroundColor: p.primary,
                        opacity: pressed || !aiText.trim() ? 0.65 : 1,
                      },
                    ]}
                  >
                    <Text style={[styles.sheetFootBtnText, { color: '#fff' }]}>填入草稿</Text>
                  </Pressable>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>

      <Modal
        transparent
        visible={categoryModalVisible}
        animationType="fade"
        onRequestClose={closeCategoryModal}
      >
        <View style={[styles.modalOverlay, { backgroundColor: p.overlay }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={closeCategoryModal}
            accessibilityLabel="关闭"
          />
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: p.card,
                paddingBottom: Math.max(insets.bottom, 12) + 8,
              },
            ]}
          >
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, { color: p.text }]}>选择分类</Text>
              <Pressable
                onPress={closeCategoryModal}
                style={[styles.sheetClose, { backgroundColor: p.placeholderBg }]}
              >
                <Text style={[styles.sheetCloseText, { color: p.outline }]}>×</Text>
              </Pressable>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <View style={styles.cats}>
                {categories.map(cat => {
                  const active = selectedCategoryId === cat.id;
                  return (
                    <Pressable
                      key={cat.id}
                      onPress={() => selectCategory(cat.id)}
                      style={({ pressed }) => [
                        styles.cat,
                        {
                          backgroundColor: active ? p.accentSoft : p.card,
                          borderColor: active ? p.accent : p.border,
                          opacity: pressed ? 0.85 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.catText,
                          { color: active ? p.primary : p.text, fontWeight: active ? '700' : '600' },
                        ]}
                      >
                        {cat.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}
