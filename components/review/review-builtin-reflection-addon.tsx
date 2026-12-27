/**
 * 内置事实维度详情底部：AI 观察卡 + 「我的×复盘」编辑区。
 * 对齐设计稿 builtinAddon；观察文案由 Hook 拉 L1，本组件只展示。
 */
import type { ReviewFieldEditorState } from '@/components/review/review-field-editor';
import { ReviewFieldEditor } from '@/components/review/review-field-editor';
import { FoldPillButton, useFoldTheme } from '@/components/review/fold-ui';
import { Radius, Spacing } from '@/constants/design-tokens';
import {
  reviewBuiltinComposeBadge,
  reviewBuiltinComposeTitle,
  type ReviewFactBuiltinKey,
} from '@/hooks/review/review-builtin-observation';
import type { ReviewBuiltinObservationSource } from '@/hooks/review/use-review-builtin-observation';
import type { ReviewFactsScope } from '@/hooks/bridges/review-day-facts';
import {
  emptyReviewFieldModel,
  type ReviewFieldModel,
  type TextSelection,
} from '@/lib/review/review-journal-format';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

type Props = {
  moduleKey: ReviewFactBuiltinKey;
  scope: ReviewFactsScope;
  observation: string;
  tips?: string[];
  observationBusy?: boolean;
  observationSource?: ReviewBuiltinObservationSource;
  onRefreshObservation?: () => void;
  canEdit: boolean;
  saving: boolean;
  savedFlash: boolean;
  fieldModel: ReviewFieldModel;
  editorState: ReviewFieldEditorState;
  controlledSelection?: TextSelection;
  draftBusy?: boolean;
  onChange: (model: ReviewFieldModel) => void;
  onEditorStateChange: (state: ReviewFieldEditorState) => void;
  onClearControlledSelection: () => void;
  onUseAsDraft: (observation: string) => void;
  onSave: () => void;
  onToolbar: (kind: 'font' | 'todo' | 'heading') => void;
  onEditorFocus?: () => void;
  /** 键盘弹起时隐藏上方 AI 观察，把编辑区顶到可视区 */
  compact?: boolean;
};

export function ReviewBuiltinReflectionAddon({
  moduleKey,
  scope,
  observation,
  tips = [],
  observationBusy = false,
  observationSource = 'fallback',
  onRefreshObservation,
  canEdit,
  saving,
  savedFlash,
  fieldModel,
  editorState,
  controlledSelection,
  draftBusy,
  onChange,
  onEditorStateChange,
  onClearControlledSelection,
  onUseAsDraft,
  onSave,
  onToolbar,
  onEditorFocus,
  compact = false,
}: Props) {
  const { fold } = useFoldTheme();
  const composeTitle = reviewBuiltinComposeTitle(moduleKey);
  const composeBadge = reviewBuiltinComposeBadge(scope);
  const saveLabel = saving ? '保存中' : savedFlash ? '已保存' : '保存记录';
  const chipLabel =
    observationSource === 'ai' ? 'AI · 基于本页数据' : observationBusy ? '生成中…' : '基于本页数据';

  return (
    <View style={styles.root}>
      {!compact ? (
      <View style={[styles.aiPanel, { backgroundColor: fold.sage2, borderColor: fold.heat1 }]}>
        <View style={styles.aiTop}>
          <View style={styles.aiLabelRow}>
            <View style={[styles.aiSpark, { backgroundColor: fold.heat1 }]}>
              {observationBusy ? (
                <ActivityIndicator size="small" color={fold.pine} />
              ) : (
                <MaterialIcons name="auto-awesome" size={14} color={fold.pine} />
              )}
            </View>
            <Text style={[styles.aiTitle, { color: fold.pine }]} maxFontSizeMultiplier={1.25}>
              AI 观察与复盘建议
            </Text>
          </View>
          <View style={styles.aiTopRight}>
            {onRefreshObservation ? (
              <Pressable
                onPress={onRefreshObservation}
                disabled={observationBusy}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="重新生成观察"
                style={({ pressed }) => [{ opacity: observationBusy ? 0.4 : pressed ? 0.7 : 1 }]}>
                <MaterialIcons name="refresh" size={16} color={fold.muted} />
              </Pressable>
            ) : null}
            <View style={[styles.aiChip, { backgroundColor: fold.heat1 }]}>
              <Text style={[styles.aiChipText, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
                {chipLabel}
              </Text>
            </View>
          </View>
        </View>
        <Text style={[styles.aiSubhead, { color: fold.ink2 }]} maxFontSizeMultiplier={1.25}>
          我从这段数据中看到
        </Text>
        <Text style={[styles.aiBody, { color: fold.ink2 }]} maxFontSizeMultiplier={1.3}>
          {observation}
        </Text>
        {tips.length > 0 ? (
          <View style={styles.tipsBlock}>
            <Text style={[styles.tipsTitle, { color: fold.ink2 }]} maxFontSizeMultiplier={1.2}>
              复盘建议
            </Text>
            {tips.map((tip, idx) => (
              <Text
                key={`${idx}-${tip.slice(0, 12)}`}
                style={[styles.tipLine, { color: fold.ink2 }]}
                maxFontSizeMultiplier={1.25}>
                · {tip}
              </Text>
            ))}
          </View>
        ) : null}
        <View style={[styles.aiActions, { borderTopColor: fold.heat1 }]}>
          <Text style={[styles.aiDisclaimer, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
            AI 建议仅供参考，以你的实际情况为准
          </Text>
          <Pressable
            onPress={() => onUseAsDraft(observation)}
            disabled={!canEdit || draftBusy || !observation.trim()}
            accessibilityRole="button"
            accessibilityLabel="作为复盘草稿"
            style={({ pressed }) => [
              styles.draftBtn,
              {
                backgroundColor: fold.pineButton,
                opacity: !canEdit || draftBusy || !observation.trim() ? 0.45 : pressed ? 0.88 : 1,
              },
            ]}>
            {draftBusy ? (
              <ActivityIndicator size="small" color={fold.onPineButton} />
            ) : (
              <Text style={[styles.draftBtnText, { color: fold.onPineButton }]} maxFontSizeMultiplier={1.2}>
                作为复盘草稿
              </Text>
            )}
          </Pressable>
        </View>
      </View>
      ) : null}

      <View style={[styles.compose, { backgroundColor: fold.card, borderColor: fold.line }]}>
        <View style={styles.composeHead}>
          <Text style={[styles.composeTitle, { color: fold.ink }]} maxFontSizeMultiplier={1.25}>
            {composeTitle}
          </Text>
          <Text style={[styles.composeBadge, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
            {composeBadge}
          </Text>
        </View>
        {!compact ? (
        <Text style={[styles.composeHint, { color: fold.muted }]} maxFontSizeMultiplier={1.25}>
          结合上方数据和 AI 提示，写下你自己的判断。
        </Text>
        ) : null}

        <View style={[styles.editorShell, { borderColor: fold.line, backgroundColor: fold.card }]}>
          <View style={[styles.toolbar, { backgroundColor: fold.paper2, borderColor: fold.line }]}>
            <ToolChip label="B 加粗" onPress={() => onToolbar('font')} disabled={!canEdit} />
            <ToolChip label="• 列表" onPress={() => onToolbar('todo')} disabled={!canEdit} />
            <ToolChip label="小标题" onPress={() => onToolbar('heading')} disabled={!canEdit} />
          </View>
          <ReviewFieldEditor
            model={fieldModel ?? emptyReviewFieldModel()}
            onChange={onChange}
            editorState={editorState}
            onEditorStateChange={onEditorStateChange}
            controlledSelection={controlledSelection}
            onClearControlledSelection={onClearControlledSelection}
            placeholder="写下你的判断与下一步…"
            editable={canEdit}
            textColor={fold.ink2}
            placeholderColor={fold.faint}
            caretColor={fold.pine}
            backgroundColor="transparent"
            containerStyle={[styles.editor, compact ? styles.editorCompact : null]}
            compact={compact}
            onFocus={onEditorFocus}
          />
          {!compact ? (
            <View style={[styles.editorFooter, { borderTopColor: fold.line }]}>
              <Text style={[styles.footerHint, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
                {saving ? '保存中…' : savedFlash ? '已自动保存' : '编辑内容会自动保留'}
              </Text>
              <FoldPillButton
                label={saveLabel}
                variant="solid"
                onPress={onSave}
                disabled={!canEdit || saving}
              />
            </View>
          ) : (
            <View style={[styles.editorFooterCompact, { borderTopColor: fold.line }]}>
              <Text style={[styles.footerHint, { color: fold.muted }]} maxFontSizeMultiplier={1.15}>
                {saving ? '保存中…' : savedFlash ? '已自动保存' : '自动保存已开启'}
              </Text>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

function ToolChip({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled: boolean;
}) {
  const { fold } = useFoldTheme();
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.toolChip,
        {
          backgroundColor: fold.paper2,
          opacity: disabled ? 0.4 : pressed ? 0.75 : 1,
        },
      ]}>
      <Text style={[styles.toolChipText, { color: fold.ink2 }]} maxFontSizeMultiplier={1.15}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  root: {
    gap: Spacing.md,
  },
  aiPanel: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.xl,
    padding: 14,
    gap: 6,
  },
  aiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  aiLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    flex: 1,
    minWidth: 0,
  },
  aiTopRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  aiSpark: {
    width: 23,
    height: 23,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  aiTitle: {
    fontSize: 12,
    fontWeight: '700',
  },
  aiChip: {
    borderRadius: 20,
    paddingHorizontal: 7,
    paddingVertical: 4,
  },
  aiChipText: {
    fontSize: 9,
    fontWeight: '600',
  },
  aiSubhead: {
    fontSize: 13,
    fontWeight: '700',
    marginTop: 4,
  },
  aiBody: {
    fontSize: 12,
    lineHeight: 22,
  },
  tipsBlock: {
    gap: 2,
    marginTop: 4,
  },
  tipsTitle: {
    fontSize: 11,
    fontWeight: '700',
    marginBottom: 2,
  },
  tipLine: {
    fontSize: 12,
    lineHeight: 20,
  },
  aiActions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginTop: 8,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  aiDisclaimer: {
    flex: 1,
    fontSize: 9,
    lineHeight: 14,
  },
  draftBtn: {
    borderRadius: 9,
    paddingHorizontal: 11,
    paddingVertical: 8,
    minWidth: 88,
    alignItems: 'center',
    justifyContent: 'center',
  },
  draftBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  compose: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.xl,
    padding: 14,
    gap: 8,
  },
  composeHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  composeTitle: {
    fontSize: 13,
    fontWeight: '700',
  },
  composeBadge: {
    fontSize: 10,
  },
  composeHint: {
    fontSize: 11,
    lineHeight: 18,
  },
  editorShell: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  toolbar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 5,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  toolChip: {
    borderRadius: 7,
    paddingHorizontal: 9,
    paddingVertical: 6,
  },
  toolChipText: {
    fontSize: 11,
    fontWeight: '600',
  },
  editor: {
    minHeight: 160,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  editorCompact: {
    minHeight: 96,
    paddingVertical: 8,
  },
  editorFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  editorFooterCompact: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  footerHint: {
    flex: 1,
    fontSize: 10,
  },
});
