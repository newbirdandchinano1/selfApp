/**
 * MemoViewScreenView 纯展示（2.I.8）。只吃 model props + 回调。
 */
import { CrudDetailScreen } from '@/components/crud';
import { MemoCenterSheet } from '@/components/memo/memo-center-sheet';
import {
  MemoAiConvertDraftBody,
  MemoAiSuggestTagsBody,
} from '@/components/memo/memo-ai-p0-sheets';
import { MemoAiLinkSuggestBody } from '@/components/memo/memo-ai-p2-sheets';
import { MemoFormattedBody } from '@/components/memo/memo-formatted-body';
import {
  memoInk,
  memoInkSoft,
  memoWash,
  MemoPaperPage,
} from '@/components/memo/memo-paper';
import { AppIconButton } from '@/components/ui';
import { memoTagStyle } from '@/constants/memo-ui';
import type { MemoViewScreenModel } from '@/hooks/memo/use-memo-view-screen';
import { memoViewScreenStyles as styles } from '@/screens/profile/memo-view-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Animated, ScrollView, Text, View } from 'react-native';

export function MemoViewScreenView(model: MemoViewScreenModel) {
  const {
    aiOpacity,
    allMemoTags,
    colors,
    confirmSuggestTags,
    convertDraft,
    convertError,
    convertLoading,
    convertOpen,
    displayTitle,
    error,
    id,
    ink,
    insets,
    isDark,
    line,
    linkData,
    linkError,
    linkLoading,
    linkOpen,
    linkProjects,
    linkSelectedProjectId,
    linkSelectedTaskId,
    linkTodos,
    loading,
    missingId,
    muted,
    onConfirmConvertProject,
    onConfirmConvertSplit,
    onConfirmConvertTodo,
    onConfirmLinkTask,
    onCreateLinkedTodoDraft,
    onOpenLinkedProject,
    onTogglePin,
    openLinkSuggest,
    openSmartConvert,
    openSuggestTags,
    pageMinHeight,
    pinning,
    primary,
    refreshControl,
    reload,
    router,
    row,
    runConvertDraft,
    runLinkSuggest,
    runSuggestTags,
    secondary,
    setConvertOpen,
    setLinkOpen,
    setLinkSelectedProjectId,
    setLinkSelectedTaskId,
    setLoading,
    setSuggestNewNames,
    setSuggestOpen,
    setSuggestSelectedIds,
    setViewportHeight,
    showAi,
    suggestData,
    suggestError,
    suggestLoading,
    suggestNewNames,
    suggestOpen,
    suggestSelectedIds,
    tags,
    wall,
  } = model;

  const paperInk = memoInk(isDark);
  const paperInkSoft = memoInkSoft(isDark);
  const paperWash = memoWash(isDark);
  const aiDivider = isDark ? 'rgba(230,221,206,0.16)' : 'rgba(58,42,26,0.2)';

  if (missingId) {
    return (
      <CrudDetailScreen title="备忘" onBack={() => router.back()} missing missingMessage="缺少备忘 ID" />
    );
  }

  return (
    <CrudDetailScreen
      title="备忘"
      onBack={() => router.back()}
      headerProps={{
        style: [
          styles.wallHeader,
          { backgroundColor: wall.header, borderBottomColor: wall.headerLine },
        ],
      }}
      headerRight={
        <View style={styles.headerActions}>
          <AppIconButton
            icon="label-outline"
            onPress={openSuggestTags}
            disabled={!row}
            color={wall.ink}
            accessibilityLabel="建议标签"
          />
          <AppIconButton
            icon="link"
            onPress={openLinkSuggest}
            disabled={!row}
            color={wall.ink}
            accessibilityLabel="关联到"
          />
          <AppIconButton
            icon="alt-route"
            onPress={openSmartConvert}
            disabled={!row}
            color={wall.ink}
            accessibilityLabel="智能拆分"
          />
          <AppIconButton
            icon="push-pin"
            onPress={() => void onTogglePin()}
            disabled={!row || pinning}
            color={row?.is_pinned ? '#C4453A' : wall.ink}
            accessibilityLabel={row?.is_pinned ? '取消置顶' : '置顶'}
          />
          <AppIconButton
            icon="edit"
            onPress={() => router.push({ pathname: '/memo-edit/[id]', params: { id } })}
            disabled={!row}
            color={wall.ink}
            accessibilityLabel="编辑"
          />
        </View>
      }
      loading={loading}
      loadingHint="加载备忘…"
      error={error}
      onRetryError={() => {
        setLoading(true);
        void reload(true);
      }}
      missing={!loading && !error && !row}
      missingMessage="未找到该备忘"
      style={{ backgroundColor: wall.base }}>
      {row ? (
        <ScrollView
          refreshControl={refreshControl}
          onLayout={event => {
            const next = Math.ceil(event.nativeEvent.layout.height);
            setViewportHeight(prev => (prev === next ? prev : next));
          }}
          contentContainerStyle={[
            styles.scrollInner,
            { paddingBottom: Math.max(insets.bottom, 16) + 28 },
          ]}
          showsVerticalScrollIndicator={false}>
          <MemoPaperPage memoId={row.id} pinned={Boolean(row.is_pinned)} minHeight={pageMinHeight}>
            <Text style={[styles.title, { color: paperInk }]}>{displayTitle}</Text>
            <Text style={[styles.meta, { color: paperInkSoft }]}>
              更新于 {new Date(row.updated_at).toLocaleString('zh-CN')}
            </Text>
            {row.created_at !== row.updated_at || row.is_pinned ? (
              <Text style={[styles.metaSecond, { color: paperInkSoft }]}>
                {[
                  row.created_at !== row.updated_at
                    ? `创建于 ${new Date(row.created_at).toLocaleString('zh-CN', {
                        month: 'numeric',
                        day: 'numeric',
                      })}`
                    : '',
                  row.is_pinned ? '已置顶' : '',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </Text>
            ) : null}

            {tags.length > 0 ? (
              <View style={styles.tagRow}>
                {tags.map(t => {
                  const tagStyle = memoTagStyle(t.color, isDark);
                  return (
                    <View key={t.id} style={[styles.tagChip, { backgroundColor: paperWash }]}>
                      <View style={[styles.tagDot, { backgroundColor: tagStyle.color }]} />
                      <Text style={[styles.tagText, { color: paperInk }]}>{t.name}</Text>
                    </View>
                  );
                })}
              </View>
            ) : null}

            <View style={styles.bodyBlock}>
              <MemoFormattedBody
                body={row.body}
                color={paperInk}
                mutedColor={paperInkSoft}
                quoteBg={paperWash}
              />
            </View>

            {row.linked_task_id ? (
              <Text style={[styles.metaSecond, { marginTop: 10, color: paperInkSoft }]}>
                已关联待办 · 点顶栏链接图标可重新匹配
              </Text>
            ) : null}

            {showAi ? (
              <Animated.View style={[styles.aiBlock, { opacity: aiOpacity, borderTopColor: aiDivider }]}>
                <View style={styles.aiHeader}>
                  <MaterialIcons name="auto-awesome" size={18} color={paperInkSoft} />
                  <Text style={[styles.aiTitle, { color: paperInk }]}>AI 评价与建议</Text>
                </View>
                <Text style={[styles.aiKicker, { color: paperInkSoft }]}>评价</Text>
                <Text style={[styles.aiText, { color: paperInk }]}>
                  {row.ai_evaluation?.trim() || '（暂无评价内容）'}
                </Text>
                <Text style={[styles.aiKicker, styles.aiSection, { color: paperInkSoft }]}>建议</Text>
                <Text style={[styles.aiSuggest, { color: paperInkSoft }]}>
                  {row.ai_suggestions?.trim() || '（暂无建议内容）'}
                </Text>
                {row.ai_review_at ? (
                  <Text style={[styles.aiTime, { color: paperInkSoft }]}>
                    生成于 {new Date(row.ai_review_at).toLocaleString('zh-CN')}
                  </Text>
                ) : null}
              </Animated.View>
            ) : null}
          </MemoPaperPage>
        </ScrollView>
      ) : null}

      <MemoCenterSheet
        visible={convertOpen}
        onClose={() => setConvertOpen(false)}
        style={[styles.sheet, { backgroundColor: colors.surface, borderColor: line }]}>
        {row ? (
          <MemoAiConvertDraftBody
            colors={{ ink, muted, secondary, primary }}
            loading={convertLoading}
            error={convertError}
            draft={convertDraft}
            onRetry={() => void runConvertDraft(row)}
            onConfirmTodo={onConfirmConvertTodo}
            onConfirmProject={onConfirmConvertProject}
            onConfirmSplit={onConfirmConvertSplit}
          />
        ) : null}
      </MemoCenterSheet>

      <MemoCenterSheet
        visible={suggestOpen}
        onClose={() => setSuggestOpen(false)}
        style={[styles.sheet, { backgroundColor: colors.surface, borderColor: line }]}>
        {row ? (
          <MemoAiSuggestTagsBody
            colors={{ ink, muted, secondary, primary }}
            loading={suggestLoading}
            error={suggestError}
            catalog={allMemoTags.map(t => ({ id: t.id, name: t.name }))}
            suggestion={suggestData}
            selectedIds={suggestSelectedIds}
            selectedNewNames={suggestNewNames}
            onToggleId={tid =>
              setSuggestSelectedIds(prev =>
                prev.includes(tid) ? prev.filter(x => x !== tid) : [...prev, tid],
              )
            }
            onToggleNewName={name =>
              setSuggestNewNames(prev =>
                prev.includes(name) ? prev.filter(x => x !== name) : [...prev, name],
              )
            }
            onRetry={() => void runSuggestTags(row)}
            onConfirm={() => void confirmSuggestTags()}
          />
        ) : null}
      </MemoCenterSheet>

      <MemoCenterSheet
        visible={linkOpen}
        onClose={() => setLinkOpen(false)}
        style={[styles.sheet, { backgroundColor: colors.surface, borderColor: line }]}>
        {row ? (
          <MemoAiLinkSuggestBody
            colors={{ ink, muted, secondary, primary }}
            loading={linkLoading}
            error={linkError}
            suggestion={linkData}
            projects={linkProjects}
            todos={linkTodos}
            selectedProjectId={linkSelectedProjectId}
            selectedTaskId={linkSelectedTaskId}
            onSelectProject={setLinkSelectedProjectId}
            onSelectTask={setLinkSelectedTaskId}
            onRetry={() => void runLinkSuggest(row)}
            onConfirmLinkTask={onConfirmLinkTask}
            onOpenProject={onOpenLinkedProject}
            onCreateTodoDraft={onCreateLinkedTodoDraft}
          />
        ) : null}
      </MemoCenterSheet>
    </CrudDetailScreen>
  );
}
