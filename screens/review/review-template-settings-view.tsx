import React from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

import { FoldRiseIn, useFoldMotionGate } from '@/hooks/fold-motion';
import { useFoldTheme } from '@/components/review/fold-ui';
import { ReviewTemplateCopySheet } from '@/components/review/review-ai-p2-sheets';
import { Spacing } from '@/constants/design-tokens';
import type {
  DraftDimension,
  ReviewTemplateSettingsModel,
} from '@/hooks/review/use-review-template-settings';
import { styles } from './review-template-settings.styles';

export function ReviewTemplateSettingsView({ model }: { model: ReviewTemplateSettingsModel }) {
  const insets = useSafeAreaInsets();
  const { fold, palette } = useFoldTheme();
  const { animate: motionOn } = useFoldMotionGate();

  const builtinDims = model.builtinDims;
  const customDims = model.customDims;
  const editor = model.editor;

  const renderExpandCard = (dim: DraftDimension) => {
    const cols = dim.columns.filter(c => !c.removed);
    const builtinCount = cols.filter(c => c.builtin).length;
    return (
      <View style={[styles.expandCard, { backgroundColor: fold.card, borderColor: fold.line2 }]}>
        <View style={[styles.expandHead, { backgroundColor: fold.paper2, borderBottomColor: fold.line }]}>
          <View style={[styles.expandIcon, { backgroundColor: dim.builtin ? fold.sage2 : fold.paper2 }]}>
            <MaterialIcons
              name={model.dimensionIcon(dim.builtinKey, !dim.builtin)}
              size={12}
              color={dim.builtin ? palette.pine : fold.ink2}
            />
          </View>
          <Text style={[styles.expandTitle, { color: fold.ink }]} numberOfLines={1}>
            {dim.title} · 栏目
          </Text>
          <Text style={[styles.expandMeta, { color: fold.faint }]} numberOfLines={1}>
            {dim.builtin ? `内置栏目不可删 · ${builtinCount} / ${cols.length}` : `${cols.length} 栏`}
          </Text>
          <MaterialIcons name="keyboard-arrow-up" size={16} color={fold.muted} />
        </View>
        {cols.length === 0 ? (
          <Text style={[styles.expandEmpty, { color: fold.faint }]}>还没有栏目，先加一个</Text>
        ) : (
          cols.map(col => (
            <View key={col.key} style={[styles.columnRow, { borderTopColor: fold.line }]}>
              <MaterialIcons name="drag-handle" size={14} color={fold.faint} />
              <View style={styles.columnBody}>
                <Text style={[styles.columnTitle, { color: fold.ink2 }]} numberOfLines={1}>
                  {col.title}
                </Text>
                {col.placeholder ? (
                  <Text style={[styles.columnPlaceholder, { color: fold.faint }]} numberOfLines={1}>
                    {col.placeholder}
                  </Text>
                ) : null}
              </View>
              {col.builtin ? (
                <MaterialIcons name="lock" size={13} color={fold.faint} />
              ) : (
                <View style={styles.moduleActions}>
                  <Pressable
                    onPress={() => model.onOpenEditColumn(dim.key, col)}
                    hitSlop={8}
                    accessibilityLabel={`编辑栏目 ${col.title}`}
                    style={({ pressed }) => [
                      styles.rowAction,
                      { backgroundColor: fold.paper2, opacity: pressed ? 0.7 : 1 },
                    ]}>
                    <MaterialIcons name="edit" size={13} color={fold.muted} />
                  </Pressable>
                  <Pressable
                    onPress={() => model.onDeleteColumn(dim.key, col)}
                    hitSlop={8}
                    accessibilityLabel={`删除栏目 ${col.title}`}
                    style={({ pressed }) => [
                      styles.rowAction,
                      { backgroundColor: fold.clay2, opacity: pressed ? 0.7 : 1 },
                    ]}>
                    <MaterialIcons name="delete-outline" size={13} color={palette.clayInk} />
                  </Pressable>
                </View>
              )}
            </View>
          ))
        )}
        <Pressable
          onPress={() => model.onOpenAddColumn(dim.key)}
          accessibilityRole="button"
          accessibilityLabel="新增栏目"
          style={({ pressed }) => [
            styles.addColumnRow,
            { borderTopColor: fold.line, opacity: pressed ? 0.7 : 1 },
          ]}>
          <MaterialIcons name="add" size={14} color={palette.sage} />
          <Text style={[styles.addColumnText, { color: fold.muted }]}>新增栏目</Text>
        </Pressable>
      </View>
    );
  };

  const renderDimensionRow = (dim: DraftDimension, isLast: boolean) => {
    const open = model.expandedKey === dim.key;
    const cols = dim.columns.filter(c => !c.removed);
    const meta = cols.map(c => c.title).join(' / ');
    return (
      <View>
        <Pressable
          onPress={() => model.onToggleExpand(dim.key)}
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          accessibilityLabel={`${dim.title}，${cols.length} 栏`}
          style={({ pressed }) => [
            styles.moduleRow,
            {
              borderBottomColor: fold.line,
              borderBottomWidth: isLast && !open ? 0 : StyleSheet.hairlineWidth,
              opacity: pressed ? 0.9 : 1,
            },
          ]}>
          <View style={[styles.moduleIcon, { backgroundColor: dim.builtin ? fold.paper2 : fold.sage2 }]}>
            <MaterialIcons
              name={model.dimensionIcon(dim.builtinKey, !dim.builtin)}
              size={14}
              color={dim.builtin ? fold.ink2 : palette.pine}
            />
          </View>
          <View style={styles.moduleNameWrap}>
            <Text style={[styles.moduleName, { color: fold.ink2 }]} numberOfLines={1}>
              {dim.title}
            </Text>
            <View style={[styles.countTag, { backgroundColor: dim.builtin ? fold.sage2 : fold.paper2 }]}>
              <Text style={[styles.countTagText, { color: dim.builtin ? palette.sageInk : fold.muted }]}>
                {cols.length} 栏
              </Text>
            </View>
          </View>
          {meta ? (
            <Text style={[styles.moduleMeta, { color: fold.faint }]} numberOfLines={1}>
              {meta}
            </Text>
          ) : null}
          {dim.builtin ? (
            <MaterialIcons name="lock" size={13} color={fold.faint} />
          ) : (
            <View style={styles.moduleActions}>
              <Pressable
                onPress={e => {
                  e?.stopPropagation?.();
                  model.onOpenEditDimension(dim);
                }}
                hitSlop={8}
                accessibilityLabel={`编辑维度 ${dim.title}`}
                style={({ pressed }) => [
                  styles.rowAction,
                  { backgroundColor: fold.paper2, opacity: pressed ? 0.7 : 1 },
                ]}>
                <MaterialIcons name="edit" size={13} color={fold.muted} />
              </Pressable>
              <Pressable
                onPress={e => {
                  e?.stopPropagation?.();
                  model.onDeleteDimension(dim);
                }}
                hitSlop={8}
                accessibilityLabel={`删除维度 ${dim.title}`}
                disabled={model.saving}
                style={({ pressed }) => [
                  styles.rowAction,
                  { backgroundColor: fold.clay2, opacity: model.saving ? 0.45 : pressed ? 0.7 : 1 },
                ]}>
                <MaterialIcons name="delete-outline" size={13} color={palette.clayInk} />
              </Pressable>
            </View>
          )}
        </Pressable>
        {open ? renderExpandCard(dim) : null}
      </View>
    );
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: fold.paper }]} edges={['left', 'right', 'bottom']}>
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <View style={styles.headerRow}>
          <Pressable
            onPress={model.onBack}
            accessibilityRole="button"
            accessibilityLabel="返回"
            style={({ pressed }) => [
              styles.backBtn,
              { backgroundColor: fold.paper2, opacity: pressed ? 0.75 : 1 },
            ]}>
            <MaterialIcons name="arrow-back" size={17} color={fold.ink2} />
          </Pressable>
          <View style={styles.headerCenter}>
            <Text style={[styles.headerTitle, { color: fold.ink }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
              复盘模板
            </Text>
            <Text style={[styles.headerSub, { color: fold.muted }]} numberOfLines={1} maxFontSizeMultiplier={1.3}>
              TEMPLATE · 日周月统一
            </Text>
          </View>
          <Pressable
            onPress={model.onSave}
            disabled={!model.dirty || model.saving}
            accessibilityRole="button"
            accessibilityLabel="保存模板"
            accessibilityState={{ disabled: !model.dirty || model.saving }}
            style={({ pressed }) => [
              styles.saveBtn,
              {
                borderColor: fold.line2,
                backgroundColor: fold.card,
                opacity: !model.dirty ? 0.5 : pressed ? 0.8 : 1,
              },
            ]}>
            {model.saving ? (
              <ActivityIndicator size="small" color={fold.pine} />
            ) : (
              <Text style={[styles.saveText, { color: model.dirty ? fold.pine : fold.faint }]}>保存</Text>
            )}
          </Pressable>
        </View>
      </View>

      {model.loading ? (
        <View style={styles.centered}>
          <ActivityIndicator size="large" color={fold.pine} />
        </View>
      ) : (
        <ScrollView
          refreshControl={model.refreshControl}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.scroll, { paddingBottom: Spacing['6xl'] + insets.bottom }]}>
          <FoldRiseIn animate={motionOn} index={0} duration={420} fromY={12}>
            <View style={[styles.note, { backgroundColor: fold.paper2 }]}>
              <MaterialIcons name="auto-awesome" size={12} color={palette.sage} />
              <Text style={[styles.noteText, { color: fold.muted }]}>
                日 / 周 / 月共用同一套模板。内置维度不可删除 / 改名，必须排在自定义模块之前；内置栏目不可删除。改动保存后同步到三种复盘。
              </Text>
            </View>
            <Pressable
              onPress={model.onOpenCopy}
              accessibilityRole="button"
              accessibilityLabel="AI 建议栏目说明"
              style={({ pressed }) => [
                styles.aiCopyBtn,
                { borderColor: fold.line2, backgroundColor: fold.card, opacity: pressed ? 0.82 : 1 },
              ]}>
              <MaterialIcons name="auto-awesome" size={14} color={fold.pine} />
              <Text style={[styles.aiCopyBtnText, { color: fold.pine }]}>AI 建议栏目说明</Text>
            </Pressable>
          </FoldRiseIn>

          <FoldRiseIn animate={motionOn} index={1} staggerMs={55} duration={400}>
            <View style={styles.groupRow}>
              <Text style={[styles.groupTitle, { color: fold.muted }]}>内置维度 · BUILT-IN</Text>
              <Text style={[styles.groupHint, { color: fold.faint }]}>{builtinDims.length} 个 · 固定置顶</Text>
            </View>
          </FoldRiseIn>
          <View style={[styles.moduleList, { borderColor: fold.line, backgroundColor: fold.cardSoft }]}>
            {builtinDims.length === 0 ? (
              <Text style={[styles.listEmpty, { color: fold.faint }]}>内置维度会自动补齐</Text>
            ) : (
              builtinDims.map((dim, idx) => (
                <FoldRiseIn
                  key={dim.key}
                  animate={motionOn}
                  index={idx}
                  delayMs={120}
                  staggerMs={55}
                  duration={420}>
                  {renderDimensionRow(dim, idx === builtinDims.length - 1)}
                </FoldRiseIn>
              ))
            )}
          </View>

          <FoldRiseIn animate={motionOn} index={2} delayMs={160} staggerMs={0} duration={400}>
            <View style={styles.groupRow}>
              <Text style={[styles.groupTitle, { color: fold.muted }]}>自定义维度 · CUSTOM</Text>
              <Text style={[styles.groupHint, { color: fold.faint }]}>移动端暂不支持排序</Text>
            </View>
          </FoldRiseIn>
          <View style={[styles.moduleList, { borderColor: fold.line, backgroundColor: fold.cardSoft }]}>
            {customDims.length === 0 ? (
              <Text style={[styles.listEmpty, { color: fold.faint }]}>还没有自定义维度</Text>
            ) : (
              customDims.map((dim, idx) => (
                <FoldRiseIn
                  key={dim.key}
                  animate={motionOn}
                  index={idx}
                  delayMs={180 + builtinDims.length * 40}
                  staggerMs={55}
                  duration={420}>
                  {renderDimensionRow(dim, idx === customDims.length - 1)}
                </FoldRiseIn>
              ))
            )}
          </View>

          <FoldRiseIn
            animate={motionOn}
            index={0}
            delayMs={220 + (builtinDims.length + customDims.length) * 40}
            staggerMs={0}
            duration={400}>
            <Pressable
              onPress={model.onOpenAddDimension}
              accessibilityRole="button"
              accessibilityLabel="新增维度"
              style={({ pressed }) => [
                styles.addBtn,
                { borderColor: fold.line2, backgroundColor: fold.cardSoft, opacity: pressed ? 0.8 : 1 },
              ]}>
              <MaterialIcons name="add" size={15} color={palette.sage} />
              <Text style={[styles.addBtnText, { color: fold.muted }]}>新增维度</Text>
            </Pressable>

            <Text style={[styles.footerHint, { color: fold.faint }]}>
              日复盘是落笔最小单位；周 / 月与日共用内置模块结构，空栏保持空白（可选手动补入）。进入页面时自动补齐内置模块，自定义改动会对齐到日 / 周 / 月三份存储。
            </Text>
          </FoldRiseIn>
        </ScrollView>
      )}

      <Modal visible={editor != null} transparent animationType="fade" onRequestClose={model.onCloseEditor}>
        <View style={[styles.modalRoot, { backgroundColor: 'rgba(27,36,31,0.28)' }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={model.onCloseEditor} />
          <View
            style={[
              styles.modalSheet,
              {
                backgroundColor: fold.card,
                borderColor: fold.line,
                paddingBottom: insets.bottom + 16,
              },
            ]}>
            <View style={[styles.sheetHandle, { backgroundColor: fold.line2 }]} />
            <Text style={[styles.modalTitle, { color: fold.ink }]}>
              {editor?.mode === 'dimension'
                ? editor.dimensionKey
                  ? '编辑维度'
                  : '新增维度'
                : editor?.columnKey
                  ? '编辑栏目'
                  : '新增栏目'}
            </Text>
            <Text style={[styles.fieldLabel, { color: fold.muted }]}>名称</Text>
            <TextInput
              value={editor?.title ?? ''}
              onChangeText={model.onChangeEditorTitle}
              placeholder={editor?.mode === 'dimension' ? '例如：今日总结' : '例如：完成任务'}
              placeholderTextColor={fold.faint}
              style={[styles.input, { backgroundColor: fold.paper2, borderColor: fold.line, color: fold.ink }]}
            />
            {editor?.mode === 'column' ? (
              <>
                <Text style={[styles.fieldLabel, { color: fold.muted }]}>填写提示（可选）</Text>
                <TextInput
                  value={editor.placeholder}
                  onChangeText={model.onChangeEditorPlaceholder}
                  placeholder="输入框占位说明"
                  placeholderTextColor={fold.faint}
                  multiline
                  style={[
                    styles.input,
                    styles.inputMulti,
                    { backgroundColor: fold.paper2, borderColor: fold.line, color: fold.ink },
                  ]}
                />
              </>
            ) : null}
            <View style={styles.modalBtns}>
              <Pressable
                onPress={model.onCloseEditor}
                style={({ pressed }) => [
                  styles.modalBtn,
                  { borderColor: fold.line, opacity: pressed ? 0.8 : 1 },
                ]}>
                <Text style={[styles.modalBtnText, { color: fold.muted }]}>取消</Text>
              </Pressable>
              <Pressable
                onPress={model.onCommitEditor}
                style={({ pressed }) => [
                  styles.modalBtn,
                  { backgroundColor: fold.pine, borderColor: fold.pine, opacity: pressed ? 0.85 : 1 },
                ]}>
                <Text style={[styles.modalBtnText, { color: fold.onPineButton }]}>确定</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ReviewTemplateCopySheet
        visible={model.copyOpen}
        loading={model.copyBusy}
        error={model.copyError}
        goal={model.copyGoal}
        onChangeGoal={model.onChangeCopyGoal}
        data={model.copyData}
        onClose={model.onCloseCopy}
        onGenerate={model.onRunSuggestCopy}
        onApplyColumn={model.onApplyCopyColumn}
        onApplyAll={model.onApplyAllCopy}
      />
    </SafeAreaView>
  );
}
