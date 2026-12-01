/**
 * MemoEditScreenView 纯展示（2.I.8）。只吃 model props + 回调。
 */
import { CrudEditScreen } from '@/components/crud';
import { MemoCenterSheet } from '@/components/memo/memo-center-sheet';
import { MemoAiRewriteBody } from '@/components/memo/memo-ai-p1-sheets';
import { MemoFormatToolbar } from '@/components/memo/memo-format-toolbar';
import {
  memoInk,
  memoInkSoft,
  memoWash,
  MemoPaperPage,
} from '@/components/memo/memo-paper';
import { MemoRichBodyInput } from '@/components/memo/memo-rich-body-input';
import { ProjectTagPickerField } from '@/components/projects/ProjectTagPickerField';
import { AppIconButton } from '@/components/ui';
import type { MemoEditScreenModel } from '@/hooks/memo/use-memo-edit-screen';
import { memoEditScreenStyles as styles } from '@/screens/profile/memo-edit-screen.styles';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

export function MemoEditScreenView(model: MemoEditScreenModel) {
  const {
    MEMO_BODY_MAX_BYTES,
    MEMO_TITLE_MAX,
    acceptRewrite,
    allTags,
    bodyBytes,
    bodyModel,
    colors,
    editorRef,
    error,
    id,
    isDark,
    isNew,
    keyboardOpen,
    loading,
    measureSheet,
    metaHeightRef,
    missingId,
    onBodyModelChange,
    onFormatAction,
    onNeedSelection,
    onSave,
    overLimit,
    pagePaper,
    pinned,
    recomputeSlots,
    reload,
    rewriteDraft,
    rewriteError,
    rewriteLoading,
    rewriteMode,
    rewriteOpen,
    router,
    runRewrite,
    saving,
    selectedTagIds,
    setPinned,
    setRewriteDraft,
    setRewriteError,
    setRewriteMode,
    setRewriteOpen,
    setSelectedTagIds,
    setTitle,
    setTitleFocused,
    sheetRef,
    slots,
    tagsLoading,
    title,
    titleFocused,
    wall,
  } = model;

  const paperInk = memoInk(isDark);
  const paperInkSoft = memoInkSoft(isDark);
  const paperWash = memoWash(isDark);
  const paperSurface = isDark ? pagePaper : '#FFFEF8';
  const paperBorder = isDark ? 'rgba(230,221,206,0.16)' : 'rgba(30,57,50,0.16)';
  const paperBorderSoft = isDark ? 'rgba(230,221,206,0.22)' : 'rgba(30,57,50,0.2)';
  const toolbarBg = isDark ? 'rgba(242,238,228,0.08)' : 'rgba(255,254,248,0.45)';
  const toolbarPressed = isDark ? 'rgba(169,199,185,0.16)' : 'rgba(30,57,50,0.1)';
  const placeholderDim = isDark ? 'rgba(198,208,201,0.45)' : 'rgba(30,57,50,0.28)';

  if (missingId) {
    return (
      <CrudEditScreen title="编辑备忘" onBack={() => router.back()} missing missingMessage="缺少备忘 ID" />
    );
  }

  return (
    <CrudEditScreen
      title={isNew ? '新建备忘' : '编辑备忘'}
      onBack={saving ? undefined : () => router.back()}
      headerProps={{
        style: [
          styles.wallHeader,
          { backgroundColor: wall.header, borderBottomColor: wall.headerLine },
        ],
      }}
      headerRight={
        <View style={styles.headerActions}>
          <AppIconButton
            icon="auto-awesome"
            onPress={() => {
              setRewriteError(null);
              setRewriteDraft(null);
              setRewriteOpen(true);
            }}
            disabled={saving || loading}
            color={wall.ink}
            accessibilityLabel="AI 改写"
          />
          <AppIconButton
            icon="push-pin"
            onPress={() => setPinned(p => !p)}
            disabled={saving || loading}
            color={pinned ? '#C4453A' : wall.ink}
            accessibilityLabel={pinned ? '取消置顶' : '置顶'}
          />
          <Pressable
            style={styles.saveBtn}
            onPress={() => void onSave()}
            disabled={saving || loading || overLimit}>
            {saving ? (
              <ActivityIndicator size="small" color={wall.ink} />
            ) : (
              <Text style={[styles.saveText, { color: loading || overLimit ? wall.muted : wall.ink }]}>
                保存
              </Text>
            )}
          </Pressable>
        </View>
      }
      keyboardAvoiding={false}
      loading={loading}
      loadingHint="加载备忘…"
      error={error}
      onRetryError={() => void reload()}
      style={{ backgroundColor: wall.base }}>
      <View style={styles.column}>
        <MemoPaperPage
          memoId={id}
          pinned={pinned}
          minHeight={0}
          clip={false}
          stretch
          paddingBottom={keyboardOpen ? 8 : 64}>
          <View ref={sheetRef as never} style={styles.sheet} collapsable={false} onLayout={measureSheet}>
            <ScrollView
              style={slots ? { maxHeight: slots.metaMax, flexGrow: 0 } : styles.metaScroll}
              keyboardShouldPersistTaps="always"
              scrollsChildToFocus={false}
              nestedScrollEnabled
              contentContainerStyle={styles.metaContent}
              onLayout={event => {
                const next = Math.ceil(event.nativeEvent.layout.height);
                if (metaHeightRef.current === next) return;
                metaHeightRef.current = next;
                recomputeSlots();
              }}
              showsVerticalScrollIndicator={false}>
              <Text style={[styles.label, { color: paperInkSoft }]}>标签（可选，可多选）</Text>
              <ProjectTagPickerField
                selectedIds={selectedTagIds}
                allTags={allTags}
                loading={tagsLoading}
                disabled={saving}
                tagDomain="memo"
                onChange={setSelectedTagIds}
                textColor={paperInk}
                outline={paperInkSoft}
                placeholderColor={placeholderDim}
                primary={paperInk}
                surfaceLow={paperWash}
                surfaceLowest={paperSurface}
                isDark={isDark}
              />

              <Text style={[styles.modeCaption, { color: paperInkSoft }]}>
                {isNew ? '新笔记' : '编辑笔记'}
              </Text>
              <TextInput
                value={title}
                onChangeText={x => setTitle(x.length > MEMO_TITLE_MAX ? x.slice(0, MEMO_TITLE_MAX) : x)}
                onFocus={() => setTitleFocused(true)}
                onBlur={() => setTitleFocused(false)}
                placeholder="标题（可选）"
                placeholderTextColor={paperInkSoft}
                style={[
                  styles.titleInput,
                  {
                    color: paperInk,
                    borderBottomColor: titleFocused ? paperInk : paperBorderSoft,
                  },
                ]}
              />

              <MemoFormatToolbar
                onAction={a => void onFormatAction(a)}
                primary={paperInk}
                borderColor={paperBorder}
                backgroundColor={toolbarBg}
                pressedBackgroundColor={toolbarPressed}
              />
              <Text
                style={[
                  styles.formatHint,
                  { color: paperInkSoft },
                  overLimit ? { color: colors.danger } : null,
                ]}>
                {overLimit
                  ? `内容过大（${Math.ceil(bodyBytes / 1024)}KB / ${MEMO_BODY_MAX_BYTES / 1024}KB），请删减`
                  : `选中文字设行内格式；约 ${Math.ceil(bodyBytes / 1024)}KB / ${MEMO_BODY_MAX_BYTES / 1024}KB`}
              </Text>
            </ScrollView>
            <View style={slots ? { height: slots.editor, flexGrow: 0, overflow: 'hidden' } : styles.bodyFill}>
              <MemoRichBodyInput
                ref={editorRef}
                fill
                model={bodyModel}
                onChangeModel={onBodyModelChange}
                onSelectionChange={() => {}}
                onNeedSelection={onNeedSelection}
                placeholder="写下想法…"
                textColor={paperInk}
                placeholderColor={paperInkSoft}
                caretColor={paperInk}
                backgroundColor={pagePaper}
                containerStyle={[
                  styles.bodyInputWrap,
                  styles.bodyFill,
                  { borderColor: overLimit ? colors.danger : 'transparent' },
                ]}
              />
            </View>
          </View>
        </MemoPaperPage>
      </View>

      <MemoCenterSheet
        visible={rewriteOpen}
        onClose={() => setRewriteOpen(false)}
        style={[
          styles.rewriteSheet,
          { backgroundColor: colors.surface, borderColor: colors.outline },
        ]}>
        <MemoAiRewriteBody
          colors={{
            ink: colors.text,
            muted: colors.textSecondary,
            secondary: colors.secondary,
            primary: colors.primary,
          }}
          loading={rewriteLoading}
          error={rewriteError}
          mode={rewriteMode}
          draft={rewriteDraft}
          onPickMode={setRewriteMode}
          onGenerate={() => void runRewrite()}
          onAccept={acceptRewrite}
        />
      </MemoCenterSheet>
    </CrudEditScreen>
  );
}
