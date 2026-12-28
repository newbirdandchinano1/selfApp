/**
 * MemoViewScreenView 纯展示（2.I.8）。只吃 model props + 回调。
 */
import { CrudDetailScreen } from '@/components/crud';
import { MemoFormattedBody } from '@/components/memo/memo-formatted-body';
import {
  memoInk,
  memoInkSoft,
  memoWash,
  MemoPaperPage,
} from '@/components/memo/memo-paper';
import { MemoTagNoteSheet } from '@/components/memo/memo-tag-note-sheet';
import { AppIconButton } from '@/components/ui';
import { memoTagStyle } from '@/constants/memo-ui';
import type { MemoViewScreenModel } from '@/hooks/memo/use-memo-view-screen';
import { memoViewScreenStyles as styles } from '@/screens/profile/memo-view-screen.styles';
import React from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

export function MemoViewScreenView(model: MemoViewScreenModel) {
  const {
    displayTitle,
    error,
    id,
    insets,
    isDark,
    loading,
    missingId,
    onTogglePin,
    openTagNote,
    pageMinHeight,
    pinning,
    refreshControl,
    reload,
    router,
    row,
    setLoading,
    setTagNoteTag,
    setViewportHeight,
    tagNoteTag,
    tags,
    wall,
  } = model;

  const paperInk = memoInk(isDark);
  const paperInkSoft = memoInkSoft(isDark);
  const paperWash = memoWash(isDark);

  if (missingId) {
    return (
      <CrudDetailScreen title="备忘" onBack={() => router.back()} missing missingMessage="缺少备忘 ID" />
    );
  }

  return (
    <>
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
                      <Pressable
                        key={t.id}
                        onPress={() => openTagNote(t)}
                        accessibilityRole="button"
                        accessibilityLabel={`查看标签 ${t.name} 的备注`}
                        style={[styles.tagChip, { backgroundColor: paperWash }]}>
                        <View style={[styles.tagDot, { backgroundColor: tagStyle.color }]} />
                        <Text style={[styles.tagText, { color: paperInk }]}>{t.name}</Text>
                      </Pressable>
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
                  已关联待办
                </Text>
              ) : null}
            </MemoPaperPage>
          </ScrollView>
        ) : null}
      </CrudDetailScreen>
      <MemoTagNoteSheet
        tag={tagNoteTag}
        onClose={() => setTagNoteTag(null)}
        ink={wall.ink}
        muted={wall.muted}
        surface={wall.drawerPaper}
        line={wall.line}
      />
    </>
  );
}
