/**
 * memo-list 纯展示（2.G.4）。数据与回调来自 useMemoListScreen。
 */
import { CrudListScreen, ScreenEmptyState } from '@/components/crud';
import { MemoCenterSheet, useMemoCenterSheetClose } from '@/components/memo/memo-center-sheet';
import { MemoFilterDrawer } from '@/components/memo/memo-filter-drawer';
import { MemoListRow } from '@/components/memo/memo-list-row';
import { MemoListSkeleton } from '@/components/memo/memo-list-skeleton';
import { MemoTagNoteSheet } from '@/components/memo/memo-tag-note-sheet';
import { AppIconButton, MotionPressable } from '@/components/ui';
import type { MemoListScreenModel } from '@/hooks/memo/use-memo-list-screen';
import { memoListPreviewTitle, type MemoItem, type MemoSortMode } from '@/hooks/bridges/memos';
import { memoListScreenStyles as styles } from '@/screens/profile/memo-list-screen.styles';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useCallback } from 'react';
import { FlatList, Text, View, type ListRenderItemInfo } from 'react-native';

const SORT_OPTIONS: { id: MemoSortMode; label: string }[] = [
  { id: 'updated', label: '最近更新' },
  { id: 'created', label: '最近创建' },
  { id: 'title', label: '标题' },
];

type ListRow = { kind: 'board'; key: string; left: MemoItem[]; right: MemoItem[] };

function RowActionSheet({
  row,
  ink,
  danger,
  onPin,
  onEdit,
  onTodo,
  onProject,
  onDelete,
}: {
  row: MemoItem;
  ink: string;
  danger: string;
  onPin: () => void;
  onEdit: () => void;
  onTodo: () => void;
  onProject: () => void;
  onDelete: () => void;
}) {
  const requestClose = useMemoCenterSheetClose();
  const run = (action: () => void) => {
    if (!requestClose(action)) return;
  };
  const options: { key: string; label: string; color?: string; action: () => void }[] = [
    { key: 'pin', label: row.is_pinned ? '取消置顶' : '置顶', action: onPin },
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

export type MemoListScreenViewProps = MemoListScreenModel;

export function MemoListScreenView(m: MemoListScreenViewProps) {
  const {
    TAG_FILTER_ALL,
    TAG_FILTER_NONE,
    actionRow,
    applySortMode,
    applyTagFilter,
    colors,
    convertingMemoId,
    error,
    expandToken,
    filteredEmpty,
    highlightId,
    ink,
    insets,
    line,
    listRef,
    listRows,
    loading,
    muted,
    onDeleteMemo,
    openNewMemo,
    openRow,
    openRowActions,
    performConvertToProject,
    performConvertToTodo,
    primary,
    refreshControl,
    reload,
    resetSync,
    router,
    scrollYRef,
    search,
    setActionRow,
    setSearch,
    setSortMenuVisible,
    sortMenuVisible,
    sortMode,
    tagFilter,
    tagNoteTag,
    tagsByMemoId,
    timeInside,
    togglePin,
    openTagNote,
    setTagNoteTag,
    usedTags,
    wall,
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
            onPress={openRow}
            onLongPress={openRowActions}
            onTagPress={openTagNote}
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
      openRow,
      openRowActions,
      openTagNote,
      sortMode,
      tagsByMemoId,
      timeInside,
    ],
  );

  return (
    <>
      <CrudListScreen
        title="备忘录"
        onBack={() => router.back()}
        headerRight={
          <AppIconButton icon="add" size={26} color={primary} onPress={openNewMemo} accessibilityLabel="新建备忘" />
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
          paper={wall.drawerPaper}
          cavity={wall.drawerCavity}
          searchBg={wall.searchBg}
          chipBg={wall.chipBg}
          ink={wall.ink}
          muted={wall.muted}
          line={wall.line}
          primary={primary}
          renderList={() => (
            <FlatList
              ref={listRef}
              data={listRows}
              style={styles.list}
              keyExtractor={r => r.key}
              renderItem={renderRow}
              refreshControl={refreshControl}
              removeClippedSubviews={false}
              onScroll={event => {
                scrollYRef.current = event.nativeEvent.contentOffset.y;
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
            onEdit={() => router.push({ pathname: '/memo-edit/[id]', params: { id: actionRow.id } })}
            onTodo={() => void performConvertToTodo(actionRow)}
            onProject={() => void performConvertToProject(actionRow)}
            onDelete={() => onDeleteMemo(actionRow)}
          />
        ) : null}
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

      <MemoTagNoteSheet
        tag={tagNoteTag}
        onClose={() => setTagNoteTag(null)}
        ink={ink}
        muted={muted}
        surface={colors.surface}
        line={line}
      />
    </>
  );
}
