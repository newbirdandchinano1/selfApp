/**
 * MemoEditScreenView 纯展示（2.I.8）。只吃 model props + 回调。
 * 一张纸：标题 → 标签 → 工具栏 → 正文。
 * 键盘用 paddingBottom 整页上移；纸面 overflow 裁切，正文不得漏到纸外。
 */
import { CrudEditScreen } from '@/components/crud';
import { MemoFormatToolbar } from '@/components/memo/memo-format-toolbar';
import {
  memoInk,
  memoInkSoft,
  memoWash,
  MemoPaperPage,
} from '@/components/memo/memo-paper';
import { MemoRichBodyInput } from '@/components/memo/memo-rich-body-input';
import { ProjectTagPickerField } from '@/components/projects/ProjectTagPickerField';
import { ReviewCreateRefHost } from '@/components/review';
import { AppIconButton } from '@/components/ui';
import type { MemoEditScreenModel } from '@/hooks/memo/use-memo-edit-screen';
import { memoEditScreenStyles as styles } from '@/screens/profile/memo-edit-screen.styles';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

export function MemoEditScreenView(model: MemoEditScreenModel) {
  const {
    MEMO_BODY_MAX_BYTES,
    MEMO_TITLE_MAX,
    allTags,
    bodyBytes,
    bodyDoc,
    docEpoch,
    colors,
    editorRef,
    error,
    id,
    isDark,
    isNew,
    keyboardBottomPad,
    loading,
    missingId,
    onBodyDocChange,
    onFormatAction,
    onSave,
    overLimit,
    pinned,
    reload,
    router,
    saving,
    selectedTagIds,
    setPinned,
    setSelectedTagIds,
    setTitle,
    setTitleFocused,
    tagsLoading,
    title,
    titleFocused,
    wall,
  } = model;

  const paperInk = memoInk(isDark);
  const paperInkSoft = memoInkSoft(isDark);
  const paperWash = memoWash(isDark);
  const paperSurface = isDark ? wall.drawerPaper : '#FFFEF8';
  const paperBorderSoft = isDark ? 'rgba(230,221,206,0.22)' : 'rgba(30,57,50,0.2)';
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
      style={{ backgroundColor: wall.base }}
      bodyStyle={styles.bodyShell}>
      <View style={[styles.column, { paddingBottom: keyboardBottomPad }]}>
        <MemoPaperPage
          memoId={id}
          pinned={pinned}
          minHeight={0}
          clip
          stretch
          showRules={false}
          paddingBottom={16}>
          <View style={styles.sheet}>
            <ScrollView
              style={styles.metaScroll}
              contentContainerStyle={styles.metaContent}
              keyboardShouldPersistTaps="always"
              bounces={false}
              showsVerticalScrollIndicator={false}>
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
            </ScrollView>

            <View style={styles.toolbarBlock}>
              <MemoFormatToolbar
                onAction={a => void onFormatAction(a)}
                primary={paperInk}
                borderColor="transparent"
                backgroundColor="transparent"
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
                  : `点工具栏设格式（行内请先选中文字）；约 ${Math.ceil(bodyBytes / 1024)}KB / ${MEMO_BODY_MAX_BYTES / 1024}KB`}
              </Text>
            </View>

            <View
              style={[
                styles.editorFill,
                overLimit
                  ? { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.danger }
                  : null,
              ]}>
              <MemoRichBodyInput
                ref={editorRef}
                fill
                doc={bodyDoc}
                docEpoch={docEpoch}
                onChangeDoc={onBodyDocChange}
                placeholder="写下想法…"
                textColor={paperInk}
                placeholderColor={paperInkSoft}
                caretColor={paperInk}
                backgroundColor="transparent"
                containerStyle={styles.editorFill}
              />
            </View>
          </View>
        </MemoPaperPage>
      </View>
      <ReviewCreateRefHost />
    </CrudEditScreen>
  );
}
