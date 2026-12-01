/**
 * memo-list 纯展示（2.G.4）。数据与回调来自 useMemoListScreen。
 */
// @ts-nocheck
import { CrudListScreen, ScreenEmptyState } from '@/components/crud';
import { MemoCenterSheet, useMemoCenterSheetClose } from '@/components/memo/memo-center-sheet';
import { MemoFilterDrawer } from '@/components/memo/memo-filter-drawer';
import { MemoListRow } from '@/components/memo/memo-list-row';
import { memoWallTone } from '@/components/memo/memo-wall';
import { MemoListSkeleton } from '@/components/memo/memo-list-skeleton';
import {
  useMemoListLayout,
  useResetMemoEnteredOnUnmount,
} from '@/components/memo/use-memo-list-motion';
import {
  MemoAiConvertDraftBody,
  MemoAiDraftFromTextBody,
  MemoAiSuggestTagsBody,
} from '@/components/memo/memo-ai-p0-sheets';
import {
  MemoAiDedupeBody,
  MemoAiDraftFromImageBody,
  MemoAiInsightsBody,
} from '@/components/memo/memo-ai-p1-sheets';
import { AppButton, AppIconButton, MotionPressable } from '@/components/ui';
import { Spacing } from '@/constants/design-tokens';
import { MemoRadius, MemoText } from '@/constants/memo-ui';
import { useAppTheme } from '@/hooks/use-app-theme';
import type {
  MemoCollectionInsightsJson,
  MemoConvertDraftJson,
  MemoConvertTodoDraft,
  MemoDedupeHintsJson,
  MemoDraftFromImageJson,
  MemoDraftFromTextJson,
  MemoDraftStyle,
  MemoSuggestTagsJson,
} from '@/lib/assistant/ai-types';
import { makeTimestampEntityId } from '@/lib/entity-id';
import {
  buildMemoAiSummaryItem,
  pickCandidatesForDedupe,
  pickRecentMemosForInsights,
} from '@/hooks/bridges/memo-ai-summary';
import { createProjectFromMemoInInbox } from '@/hooks/bridges/memo-to-project';
import {
  createStandaloneTodoFromMemo,
  seedConvertDraftFromMemo,
  createStandaloneTodosFromMemo,
} from '@/hooks/bridges/memo-to-task';
import {
  deleteMemo,
  listMemos,
  memoContextForAiReview,
  memoListPreviewTitle,
  memoMatchesSearch,
  runMemoAiReviewOnServer,
  setMemoAiReview,
  setMemoPinned,
  sortMemos,
  type MemoAiReviewExtras,
  type MemoItem,
  type MemoSortMode,
} from '@/hooks/bridges/memos';
import {
  addMemoAiPendingAnalysisListener,
  addMemoAiReviewSavedListener,
} from '@/hooks/bridges/memo-ai-background';
import {
  analyzeMemoCollectionInsights,
  analyzeMemoConvertDraft,
  analyzeMemoDedupeHints,
  analyzeMemoDraftFromImage,
  analyzeMemoDraftFromText,
  analyzeMemoReviewFromText,
  analyzeMemoSuggestTags,
} from '@/hooks/bridges/zhipu-image-parse';
import { plainTextFromBody } from '@/hooks/bridges/memo-richdoc/plain-text';
import * as ImagePicker from 'expo-image-picker';
import {
  createMemoTag,
  getMemoTags,
  getTagIdsByEntity,
  getTagsByEntityIds,
  loadProfileMemoList,
  normalizeTagDomain,
  setMemoTagIds,
} from '@/hooks/memo/memo-list-entity-writes';
import type { TagRow } from '@/lib/repositories/tags/tag.types';
import { MaterialIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { usePageApiSync, usePagePullRefresh } from '@/hooks/use-page-api-sync';
import { usePageFocusReload } from '@/hooks/use-page-focus-reload';
import { toast, toUserMessage, Alert } from '@/lib/app-feedback';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  StyleSheet,
  Text,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const MEMO_LIST_PAGE_KEY = 'memo-list';
const TAG_FILTER_ALL = '__all__';
const TAG_FILTER_NONE = '__none__';
const SORT_OPTIONS: { id: MemoSortMode; label: string }[] = [
  { id: 'updated', label: '最近更新' },
  { id: 'created', label: '最近创建' },
  { id: 'title', label: '标题' },
];

type ListRow = { kind: 'board'; key: string; left: MemoItem[]; right: MemoItem[] };

/** 按正文长短估算便利贴高度，短的一列继续接下一张，形成瀑布流。 */
function estimateStickyHeight(item: MemoItem): number {
  const text = plainTextFromBody(item.body).trim();
  const lines = Math.min(6, Math.max(1, Math.ceil(Math.min(text.length, 140) / 16)));
  return 120 + lines * 20;
}

function splitStickyColumns(items: MemoItem[]): { left: MemoItem[]; right: MemoItem[] } {
  const left: MemoItem[] = [];
  const right: MemoItem[] = [];
  let leftHeight = 0;
  let rightHeight = 0;
  for (const item of items) {
    const height = estimateStickyHeight(item);
    if (leftHeight <= rightHeight) {
      left.push(item);
      leftHeight += height;
    } else {
      right.push(item);
      rightHeight += height;
    }
  }
  return { left, right };
}

function dayKey(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'unknown';
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function buildMasonryRows(items: MemoItem[], sortMode: MemoSortMode): ListRow[] {
  const sorted = sortMemos(items, sortMode);
  if (sorted.length === 0) return [];
  const { left, right } = splitStickyColumns(sorted);
  return [{ kind: 'board', key: 'board-all', left, right }];
}

/** 日期写在便利贴上，列表不再按天分组。 */
function timeInside(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const clock = d.toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' });
  const ymd = dayKey(iso);
  if (ymd === 'unknown') return clock;
  const today = dayKey(now.toISOString());
  const yest = new Date(now);
  yest.setDate(yest.getDate() - 1);
  const yesterday = dayKey(yest.toISOString());
  if (ymd === today) return `今天 ${clock}`;
  if (ymd === yesterday) return `昨天 ${clock}`;
  if (d.getFullYear() === now.getFullYear()) return `${d.getMonth() + 1}月${d.getDate()}日 ${clock}`;
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${clock}`;
}
import { memoListScreenStyles as styles } from '@/screens/profile/memo-list-screen.styles';

import type { MemoListScreenModel } from '@/hooks/memo/use-memo-list-screen';


// --- file-level extras moved with hook ---
function RowActionSheet({
  row,
  ink,
  danger,
  onPin,
  onAi,
  onSmartConvert,
  onSuggestTags,
  onDedupe,
  onEdit,
  onTodo,
  onProject,
  onDelete,
}: {
  row: MemoItem;
  ink: string;
  danger: string;
  onPin: () => void;
  onAi: () => void;
  onSmartConvert: () => void;
  onSuggestTags: () => void;
  onDedupe: () => void;
  onEdit: () => void;
  onTodo: () => void;
  onProject: () => void;
  onDelete: () => void;
}) {
  const requestClose = useMemoCenterSheetClose();
  const run = (action: () => void) => {
    // 等 Modal 卸完再 Alert/导航，避免 Android 上 Modal+Alert 卡死
    if (!requestClose(action)) return;
  };
  const options: { key: string; label: string; color?: string; action: () => void }[] = [
    { key: 'pin', label: row.is_pinned ? '取消置顶' : '置顶', action: onPin },
    { key: 'ai', label: 'AI 分析', action: onAi },
    { key: 'smart', label: '智能拆分', action: onSmartConvert },
    { key: 'tags', label: '建议标签', action: onSuggestTags },
    { key: 'dedupe', label: '相似检测', action: onDedupe },
    { key: 'edit', label: '编辑', action: onEdit },
    { key: 'todo', label: '转为待办', action: onTodo },
    { key: 'project', label: '转为项目', action: onProject },
    { key: 'delete', label: '删除', color: danger, action: onDelete },
  ];
  return (
    <>
      <Text style={[styles.sortTitle, { color: ink }]} numberOfLines={2}>
        {memoListPreviewTitle(row)}
      </Text>
      {options.map(opt => (
        <MotionPressable key={opt.key} onPress={() => run(opt.action)} style={styles.sortOption}>
          <Text style={[styles.sortOptionText, { color: opt.color ?? ink }]}>{opt.label}</Text>
        </MotionPressable>
      ))}
      <MotionPressable onPress={() => requestClose()} style={styles.sortOption}>
        <Text style={[styles.sortOptionText, { color: ink }]}>取消</Text>
      </MotionPressable>
    </>
  );
}

function SortSheetBody({
  ink,
  muted,
  primary,
  sortMode,
  onPick,
}: {
  ink: string;
  muted: string;
  primary: string;
  sortMode: MemoSortMode;
  onPick: (mode: MemoSortMode) => void;
}) {
  const requestClose = useMemoCenterSheetClose();
  return (
    <>
      <Text style={[styles.sortTitle, { color: ink }]}>排序</Text>
      <Text style={[styles.sortHint, { color: muted }]}>置顶的备忘始终排在最前</Text>
      {SORT_OPTIONS.map(opt => {
        const active = sortMode === opt.id;
        return (
          <MotionPressable
            key={opt.id}
            onPress={() => {
              if (!requestClose(() => onPick(opt.id))) return;
            }}
            style={styles.sortOption}>
            <Text style={[styles.sortOptionText, { color: active ? primary : ink }]}>{opt.label}</Text>
            {active ? <MaterialIcons name="check" size={20} color={primary} /> : null}
          </MotionPressable>
        );
      })}
    </>
  );
}

function AiSheetBody({
  item,
  extras,
  ink,
  muted,
  secondary,
  primary,
  loading,
  converting,
  onRegenerate,
  onConvertTodo,
  onConvertProject,
  onSmartConvert,
}: {
  item: MemoItem;
  extras: MemoAiReviewExtras | null;
  ink: string;
  muted: string;
  secondary: string;
  primary: string;
  loading: boolean;
  converting: boolean;
  onRegenerate: () => void;
  onConvertTodo: () => void;
  onConvertProject: () => void;
  onSmartConvert: () => void;
}) {
  const requestClose = useMemoCenterSheetClose();
  const evaluation = item.ai_evaluation?.trim() || '';
  const suggestions = item.ai_suggestions?.trim() || '';
  const bullets = extras?.bullets?.filter(Boolean) ?? [];
  const action = extras?.suggested_action;
  const actionLabel =
    action === 'todo'
      ? '转待办'
      : action === 'project'
        ? '转项目'
        : action === 'archive'
          ? '可归档'
          : action === 'keep'
            ? '建议保留'
            : null;
  return (
    <>
      <View style={styles.aiSheetHead}>
        <Text style={[styles.aiSheetTitle, { color: ink }]} numberOfLines={1}>
          AI · {memoListPreviewTitle(item)}
        </Text>
        <MotionPressable
          onPress={() => {
            requestClose();
          }}
          hitSlop={10}
          accessibilityLabel="关闭">
          <MaterialIcons name="close" size={22} color={muted} />
        </MotionPressable>
      </View>
      <Text style={[styles.aiKicker, { color: muted }]}>评价</Text>
      <Text style={[styles.aiBody, { color: ink }]}>{evaluation || '尚未生成'}</Text>
      {bullets.length > 0 ? (
        <View style={{ marginTop: 10, gap: 4 }}>
          {bullets.map((b, i) => (
            <Text key={`${b}-${i}`} style={[styles.aiBody, { color: muted }]}>
              · {b}
            </Text>
          ))}
        </View>
      ) : null}
      <Text style={[styles.aiKicker, { color: muted, marginTop: 14 }]}>建议</Text>
      <Text style={[styles.aiBody, { color: secondary }]}>{suggestions || '尚未生成'}</Text>
      {actionLabel ? (
        <Text style={[styles.aiKicker, { color: primary, marginTop: 12 }]}>建议动作：{actionLabel}</Text>
      ) : null}
      {extras?.draft_title ? (
        <Text style={[styles.aiBody, { color: muted, marginTop: 4 }]}>预填标题：{extras.draft_title}</Text>
      ) : null}
      {action === 'todo' ? (
        <AppButton
          label="按建议转待办"
          loading={converting}
          disabled={loading || converting}
          onPress={onConvertTodo}
          style={styles.regenBtn}
        />
      ) : null}
      {action === 'project' ? (
        <AppButton
          label="按建议转项目"
          loading={converting}
          disabled={loading || converting}
          onPress={onConvertProject}
          style={styles.regenBtn}
        />
      ) : null}
      {action === 'todo' || action === 'project' ? (
        <AppButton
          label="打开智能拆分预览"
          disabled={loading || converting}
          onPress={onSmartConvert}
          style={styles.regenBtn}
        />
      ) : null}
      <AppButton
        label={evaluation ? '重新生成' : '开始分析'}
        loading={loading}
        disabled={loading || converting}
        onPress={onRegenerate}
        style={styles.regenBtn}
      />
    </>
  );
}


export type MemoListScreenViewProps = MemoListScreenModel;

export function MemoListScreenView(m: MemoListScreenViewProps) {
  const {
    actionRow,
    aiModalExtras,
    aiModalId,
    aiModalItem,
    aiModalLoading,
    aiRunLock,
    allTags,
    applySortMode,
    applyTagFilter,
    armHighlight,
    colors,
    confirmSuggestTags,
    convertDraft,
    convertError,
    convertLoading,
    convertRow,
    convertingLockRef,
    convertingMemoId,
    dedupeData,
    dedupeError,
    dedupeLoading,
    dedupeRow,
    draftError,
    draftInput,
    draftLoading,
    draftResult,
    draftSheetOpen,
    draftStyle,
    error,
    expandToken,
    filteredEmpty,
    filteredItems,
    generateDraftFromText,
    highlightId,
    highlightTimerRef,
    imageDraft,
    imageDraftError,
    imageDraftLoading,
    imageDraftOpen,
    imageDraftRaw,
    ink,
    insets,
    insightsData,
    insightsError,
    insightsLoading,
    insightsOpen,
    isDark,
    items,
    line,
    listRef,
    listRows,
    loading,
    muted,
    onDeleteMemo,
    onModalRegenerate,
    onRefresh,
    openAiDraftSheet,
    openAiModal,
    openDedupe,
    openInsights,
    openNewMemo,
    openPhotoMemo,
    openRow,
    openRowActions,
    openSmartConvert,
    openSuggestTags,
    pendingAnalysisIds,
    performConvertToProject,
    performConvertToTodo,
    playedTagFiltersRef,
    prevIdsRef,
    primary,
    refreshing,
    reload,
    resetSync,
    router,
    runAiForMemo,
    runConvertDraft,
    runDedupe,
    runImageDraft,
    runInsights,
    runSuggestTags,
    scrollToNewMemoIfNeeded,
    scrollYRef,
    search,
    searchRef,
    secondary,
    setActionRow,
    setAiModalExtras,
    setAiModalId,
    setAiModalLoading,
    setAllTags,
    setConvertDraft,
    setConvertError,
    setConvertLoading,
    setConvertRow,
    setConvertingMemoId,
    setDedupeData,
    setDedupeError,
    setDedupeLoading,
    setDedupeRow,
    setDraftError,
    setDraftInput,
    setDraftLoading,
    setDraftResult,
    setDraftSheetOpen,
    setDraftStyle,
    setError,
    setExpandToken,
    setHighlightId,
    setImageDraft,
    setImageDraftError,
    setImageDraftLoading,
    setImageDraftOpen,
    setImageDraftRaw,
    setInsightsData,
    setInsightsError,
    setInsightsLoading,
    setInsightsOpen,
    setItems,
    setLoading,
    setPendingAnalysisIds,
    setSearch,
    setSortMenuVisible,
    setSortMode,
    setSuggestData,
    setSuggestError,
    setSuggestLoading,
    setSuggestNewNames,
    setSuggestRow,
    setSuggestSelectedIds,
    setTagFilter,
    setTagsByMemoId,
    sortMenuVisible,
    sortMode,
    sortModeRef,
    suggestData,
    suggestError,
    suggestLoading,
    suggestNewNames,
    suggestRow,
    suggestSelectedIds,
    tagFilter,
    tagFilterRef,
    tagsByMemoId,
    togglePin,
    useDraftIntoEditor,
    usedTags,
    wall,
    withLayout,
    wrapLoad,
  } = m;


  const renderRow = useCallback(
    ({ item: row }: ListRenderItemInfo<ListRow>) => {
      const renderSticky = (item: MemoItem, staggerIndex: number) => {
        const isConverting = convertingMemoId === item.id;
        const tags = tagsByMemoId.get(item.id) ?? [];
        const iso = sortMode === 'created' ? item.created_at : item.updated_at;
        return (
          <MemoListRow
            key={item.id}
            item={item}
            tags={tags}
            timeLabel={timeInside(iso)}
            expandToken={expandToken}
            staggerIndex={staggerIndex}
            highlighted={highlightId === item.id}
            converting={isConverting}
            aiPending={pendingAnalysisIds.has(item.id)}
            onPress={openRow}
            onLongPress={openRowActions}
            onAiPress={openAiModal}
          />
        );
      };

      return (
        <View style={styles.board}>
          <View style={styles.column}>{row.left.map((item, index) => renderSticky(item, index * 2))}</View>
          <View style={styles.column}>{row.right.map((item, index) => renderSticky(item, index * 2 + 1))}</View>
        </View>
      );
    },
    [
      convertingMemoId,
      expandToken,
      highlightId,
      openAiModal,
      openRow,
      openRowActions,
      pendingAnalysisIds,
      sortMode,
      tagsByMemoId,
    ],
  );

return (
    <>
    <CrudListScreen
      title="备忘录"
      onBack={() => router.back()}
      headerRight={
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <AppIconButton
            icon="insights"
            size={22}
            color={primary}
            onPress={openInsights}
            accessibilityLabel="本周备忘小结"
          />
          <AppIconButton
            icon="photo-camera"
            size={22}
            color={primary}
            onPress={openPhotoMemo}
            accessibilityLabel="拍照建备忘"
          />
          <AppIconButton
            icon="auto-awesome"
            size={24}
            color={primary}
            onPress={openAiDraftSheet}
            accessibilityLabel="AI 起草"
          />
          <AppIconButton icon="add" size={26} color={primary} onPress={openNewMemo} accessibilityLabel="新建备忘" />
        </View>
      }
      loading={loading}
      loadingHint="加载备忘…"
      loadingSkeleton={<MemoListSkeleton />}
      error={error}
      onRetryError={() => {
        resetSync();
        void reload(true);
      }}
      immediate
      headerProps={{
        style: [
          styles.wallHeader,
          { backgroundColor: wall.header, borderBottomColor: wall.headerLine },
        ],
      }}
      style={{ backgroundColor: wall.base }}>
      <MemoFilterDrawer
        search={search}
        onSearchChange={setSearch}
        tagFilter={tagFilter}
        filterAll={TAG_FILTER_ALL}
        filterNone={TAG_FILTER_NONE}
        onTagFilter={applyTagFilter}
        usedTags={usedTags}
        onManageTags={() => router.push({ pathname: '/project-tags', params: { domain: 'memo' } })}
        onSort={() => setSortMenuVisible(true)}
        refreshing={refreshing}
        onRefresh={() => {
          void onRefresh();
        }}
        paper={wall.drawerPaper}
        cavity={wall.drawerCavity}
        searchBg={wall.searchBg}
        chipBg={wall.chipBg}
        ink={wall.ink}
        muted={wall.muted}
        line={wall.line}
        primary={primary}
        renderList={({ scrollEnabled, onScroll }) => (
      <FlatList
        ref={listRef}
        data={listRows}
        style={styles.list}
        keyExtractor={r => r.key}
        renderItem={renderRow}
        scrollEnabled={scrollEnabled}
        bounces={false}
        overScrollMode="never"
        // 便利贴有旋转与绝对定位装饰，Android 默认裁剪会把整卡裁没
        removeClippedSubviews={false}
        onScroll={event => {
          const offsetY = event.nativeEvent.contentOffset.y;
          scrollYRef.current = offsetY;
          onScroll(offsetY);
        }}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.listContent,
          { paddingBottom: Math.max(insets.bottom, 16) + 28 },
          listRows.length === 0 ? styles.listEmptyPad : null,
        ]}
        ListEmptyComponent={
          <ScreenEmptyState
            icon="sticky-note-2"
            title={filteredEmpty ? '没有匹配的备忘' : '还没有备忘'}
            subtitle={filteredEmpty ? '试试换个关键词或标签' : '点右上角 + 写第一条笔记'}
            actionLabel={filteredEmpty ? undefined : '写一条'}
            onAction={filteredEmpty ? undefined : openNewMemo}
          />
        }
        showsVerticalScrollIndicator={false}
      />
        )}
      />
    </CrudListScreen>

      <MemoCenterSheet
        visible={!!actionRow}
        onClose={() => setActionRow(null)}
        style={[styles.sortSheet, { backgroundColor: colors.surface, borderColor: line }]}>
        {actionRow ? (
          <RowActionSheet
            row={actionRow}
            ink={ink}
            danger={colors.danger}
            onPin={() => void togglePin(actionRow)}
            onAi={() => openAiModal(actionRow)}
            onSmartConvert={() => openSmartConvert(actionRow)}
            onSuggestTags={() => openSuggestTags(actionRow)}
            onDedupe={() => openDedupe(actionRow)}
            onEdit={() => router.push({ pathname: '/memo-edit/[id]', params: { id: actionRow.id } })}
            onTodo={() => void performConvertToTodo(actionRow)}
            onProject={() => void performConvertToProject(actionRow)}
            onDelete={() => onDeleteMemo(actionRow)}
          />
        ) : null}
      </MemoCenterSheet>

      <MemoCenterSheet
        visible={!!convertRow}
        onClose={() => setConvertRow(null)}
        style={[styles.aiSheet, { backgroundColor: colors.surface, borderColor: line }]}>
        {convertRow ? (
          <MemoAiConvertDraftBody
            colors={{ ink, muted, secondary, primary }}
            loading={convertLoading}
            error={convertError}
            draft={convertDraft}
            onRetry={() => void runConvertDraft(convertRow)}
            onConfirmTodo={(todo: MemoConvertTodoDraft) => {
              const row = convertRow;
              setConvertRow(null);
              void (async () => {
                if (convertingLockRef.current) return;
                convertingLockRef.current = row.id;
                setConvertingMemoId(row.id);
                try {
                  const { taskId, title } = await createStandaloneTodoFromMemo(row, {
                    title: todo.title,
                    note: todo.note,
                    priority: todo.priority,
                  });
                  withLayout(() => setItems(prev => prev.filter(m => m.id !== row.id)));
                  Alert.alert('已转为待办', `「${title}」已加入待办列表，原备忘已删除。`, [
                    { text: '知道了', style: 'cancel' },
                    {
                      text: '查看待办',
                      onPress: () => router.push({ pathname: '/task/[id]', params: { id: taskId } }),
                    },
                  ]);
                } catch (e) {
                  toast.error(toUserMessage(e, '转换失败，请稍后重试'));
                } finally {
                  if (convertingLockRef.current === row.id) convertingLockRef.current = null;
                  setConvertingMemoId(prev => (prev === row.id ? null : prev));
                }
              })();
            }}
            onConfirmProject={project => {
              const row = convertRow;
              setConvertRow(null);
              void (async () => {
                if (convertingLockRef.current) return;
                convertingLockRef.current = row.id;
                setConvertingMemoId(row.id);
                try {
                  const { projectId, name } = await createProjectFromMemoInInbox(row, {
                    name: project.name,
                    note: project.note,
                  });
                  withLayout(() => setItems(prev => prev.filter(m => m.id !== row.id)));
                  Alert.alert('已转为项目', `「${name}」已加入收集箱，原备忘已删除。`, [
                    { text: '知道了', style: 'cancel' },
                    {
                      text: '查看项目',
                      onPress: () => router.push({ pathname: '/edit-project', params: { id: projectId } }),
                    },
                  ]);
                } catch (e) {
                  if (e instanceof Error && e.message === 'duplicate_name') {
                    toast.warn('已有同名项目，请修改名称后再转换。');
                  } else {
                    toast.error(toUserMessage(e, '转换失败，请稍后重试'));
                  }
                } finally {
                  if (convertingLockRef.current === row.id) convertingLockRef.current = null;
                  setConvertingMemoId(prev => (prev === row.id ? null : prev));
                }
              })();
            }}
            onConfirmSplit={todos => {
              const row = convertRow;
              setConvertRow(null);
              void (async () => {
                if (convertingLockRef.current) return;
                convertingLockRef.current = row.id;
                setConvertingMemoId(row.id);
                try {
                  const { titles } = await createStandaloneTodosFromMemo(row, todos);
                  withLayout(() => setItems(prev => prev.filter(m => m.id !== row.id)));
                  Alert.alert('已拆分为待办', `已创建 ${titles.length} 条待办，原备忘已删除。`);
                } catch (e) {
                  toast.error(toUserMessage(e, '拆分失败，请稍后重试'));
                } finally {
                  if (convertingLockRef.current === row.id) convertingLockRef.current = null;
                  setConvertingMemoId(prev => (prev === row.id ? null : prev));
                }
              })();
            }}
          />
        ) : null}
      </MemoCenterSheet>

      <MemoCenterSheet
        visible={!!suggestRow}
        onClose={() => setSuggestRow(null)}
        style={[styles.aiSheet, { backgroundColor: colors.surface, borderColor: line }]}>
        {suggestRow ? (
          <MemoAiSuggestTagsBody
            colors={{ ink, muted, secondary, primary }}
            loading={suggestLoading}
            error={suggestError}
            catalog={allTags.map(t => ({ id: t.id, name: t.name }))}
            suggestion={suggestData}
            selectedIds={suggestSelectedIds}
            selectedNewNames={suggestNewNames}
            onToggleId={id =>
              setSuggestSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]))
            }
            onToggleNewName={name =>
              setSuggestNewNames(prev =>
                prev.includes(name) ? prev.filter(x => x !== name) : [...prev, name],
              )
            }
            onRetry={() => void runSuggestTags(suggestRow)}
            onConfirm={() => void confirmSuggestTags()}
          />
        ) : null}
      </MemoCenterSheet>

      <MemoCenterSheet
        visible={draftSheetOpen}
        onClose={() => setDraftSheetOpen(false)}
        style={[styles.aiSheet, { backgroundColor: colors.surface, borderColor: line }]}>
        <MemoAiDraftFromTextBody
          colors={{ ink, muted, secondary, primary }}
          loading={draftLoading}
          error={draftError}
          draft={draftResult}
          input={draftInput}
          style={draftStyle}
          onChangeInput={setDraftInput}
          onChangeStyle={setDraftStyle}
          onGenerate={() => void generateDraftFromText()}
          onUseDraft={useDraftIntoEditor}
        />
      </MemoCenterSheet>

      <MemoCenterSheet
        visible={imageDraftOpen}
        onClose={() => setImageDraftOpen(false)}
        style={[styles.aiSheet, { backgroundColor: colors.surface, borderColor: line }]}>
        <MemoAiDraftFromImageBody
          colors={{ ink, muted, secondary, primary }}
          loading={imageDraftLoading}
          error={imageDraftError}
          draft={imageDraft}
          onRetry={() => {
            if (imageDraftRaw) void runImageDraft(imageDraftRaw.b64, imageDraftRaw.mime);
            else openPhotoMemo();
          }}
          onUseDraft={d => {
            setImageDraftOpen(false);
            router.push({
              pathname: '/memo-edit/[id]',
              params: { id: 'new', title: d.title, body: d.body_plain },
            });
          }}
        />
      </MemoCenterSheet>

      <MemoCenterSheet
        visible={!!dedupeRow}
        onClose={() => setDedupeRow(null)}
        style={[styles.aiSheet, { backgroundColor: colors.surface, borderColor: line }]}>
        {dedupeRow ? (
          <MemoAiDedupeBody
            colors={{ ink, muted, secondary, primary }}
            loading={dedupeLoading}
            error={dedupeError}
            data={dedupeData}
            titleById={new Map(items.map(m => [m.id, memoListPreviewTitle(m)]))}
            onRetry={() => void runDedupe(dedupeRow)}
            onOpenMemo={id => router.push({ pathname: '/memo-view/[id]', params: { id } })}
          />
        ) : null}
      </MemoCenterSheet>

      <MemoCenterSheet
        visible={insightsOpen}
        onClose={() => setInsightsOpen(false)}
        style={[styles.aiSheet, { backgroundColor: colors.surface, borderColor: line }]}>
        <MemoAiInsightsBody
          colors={{ ink, muted, secondary, primary }}
          loading={insightsLoading}
          error={insightsError}
          data={insightsData}
          titleById={new Map(items.map(m => [m.id, memoListPreviewTitle(m)]))}
          onRetry={() => void runInsights()}
          onOpenMemo={id => router.push({ pathname: '/memo-view/[id]', params: { id } })}
        />
      </MemoCenterSheet>

      <MemoCenterSheet
        visible={sortMenuVisible}
        onClose={() => setSortMenuVisible(false)}
        style={[styles.sortSheet, { backgroundColor: colors.surface, borderColor: line }]}>
        <SortSheetBody
          ink={ink}
          muted={muted}
          primary={primary}
          sortMode={sortMode}
          onPick={applySortMode}
        />
      </MemoCenterSheet>

      <MemoCenterSheet
        visible={!!aiModalItem}
        onClose={() => {
          setAiModalId(null);
          setAiModalExtras(null);
        }}
        style={[styles.aiSheet, { backgroundColor: colors.surface, borderColor: line }]}>
        {aiModalItem ? (
          <AiSheetBody
            item={aiModalItem}
            extras={aiModalExtras}
            ink={ink}
            muted={muted}
            secondary={secondary}
            primary={primary}
            loading={aiModalLoading}
            converting={convertingMemoId === aiModalItem.id}
            onRegenerate={() => void onModalRegenerate()}
            onConvertTodo={() => {
              const row = aiModalItem;
              const title = aiModalExtras?.draft_title?.trim();
              setAiModalId(null);
              setAiModalExtras(null);
              void (async () => {
                if (convertingLockRef.current) return;
                convertingLockRef.current = row.id;
                setConvertingMemoId(row.id);
                try {
                  const { taskId, title: t } = await createStandaloneTodoFromMemo(
                    row,
                    title ? { title } : undefined,
                  );
                  withLayout(() => setItems(prev => prev.filter(m => m.id !== row.id)));
                  Alert.alert('已转为待办', `「${t}」已加入待办列表，原备忘已删除。`, [
                    { text: '知道了', style: 'cancel' },
                    {
                      text: '查看待办',
                      onPress: () => router.push({ pathname: '/task/[id]', params: { id: taskId } }),
                    },
                  ]);
                } catch (e) {
                  toast.error(toUserMessage(e, '转换失败，请稍后重试'));
                } finally {
                  if (convertingLockRef.current === row.id) convertingLockRef.current = null;
                  setConvertingMemoId(prev => (prev === row.id ? null : prev));
                }
              })();
            }}
            onConvertProject={() => {
              const row = aiModalItem;
              const name = aiModalExtras?.draft_title?.trim();
              setAiModalId(null);
              setAiModalExtras(null);
              void (async () => {
                if (convertingLockRef.current) return;
                convertingLockRef.current = row.id;
                setConvertingMemoId(row.id);
                try {
                  const { projectId, name: n } = await createProjectFromMemoInInbox(
                    row,
                    name ? { name } : undefined,
                  );
                  withLayout(() => setItems(prev => prev.filter(m => m.id !== row.id)));
                  Alert.alert('已转为项目', `「${n}」已加入收集箱，原备忘已删除。`, [
                    { text: '知道了', style: 'cancel' },
                    {
                      text: '查看项目',
                      onPress: () => router.push({ pathname: '/edit-project', params: { id: projectId } }),
                    },
                  ]);
                } catch (e) {
                  if (e instanceof Error && e.message === 'duplicate_name') {
                    toast.warn('已有同名项目，请修改名称后再转换。');
                  } else {
                    toast.error(toUserMessage(e, '转换失败，请稍后重试'));
                  }
                } finally {
                  if (convertingLockRef.current === row.id) convertingLockRef.current = null;
                  setConvertingMemoId(prev => (prev === row.id ? null : prev));
                }
              })();
            }}
            onSmartConvert={() => {
              const row = aiModalItem;
              setAiModalId(null);
              setAiModalExtras(null);
              setConvertRow(row);
              void runConvertDraft(row);
            }}
          />
        ) : null}
      </MemoCenterSheet>
    </>
  );
}
