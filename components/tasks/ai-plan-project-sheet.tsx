/**
 * 项目「AI 拆项目」薄壳（2.I.9）：编排在 useAiPlanProjectSheet。
 */
import type { TaskPlanProjectMilestoneJson } from '@/lib/ai-api-client';
import {
  useAiPlanProjectSheet,
  type UseAiPlanProjectSheetParams,
} from '@/hooks/tasks/use-ai-plan-project-sheet';
import React, { useMemo } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';

export type AiPlanProjectSheetProps = UseAiPlanProjectSheetParams;

export function AiPlanProjectSheet(props: AiPlanProjectSheetProps) {
  const {
    visible,
    onClose,
    accent,
    fonts,
    sheetPaddingBottom,
    loading,
    saving,
    data,
    selected,
    confirmDisabled,
    toggle,
    regenerate,
    handleConfirm,
  } = useAiPlanProjectSheet(props);
  const styles = useMemo(() => createStyles(accent), [accent]);

  const renderMilestone = (m: TaskPlanProjectMilestoneJson, i: number) => {
    const on = selected.has(i);
    return (
      <Pressable
        key={`${i}-${m.title}`}
        style={[styles.row, on && styles.rowOn]}
        onPress={() => toggle(i)}>
        <Text style={styles.check}>{on ? '✓' : '○'}</Text>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={styles.rowText} numberOfLines={2}>
            {m.title}
          </Text>
          {(m.children_titles?.length ?? 0) > 0 ? (
            <Text style={styles.rowMeta} numberOfLines={3}>
              {m.children_titles.map((c) => `· ${c}`).join('\n')}
            </Text>
          ) : null}
        </View>
      </Pressable>
    );
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: sheetPaddingBottom }]}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <Text style={[styles.title, { fontFamily: fonts.serif }]}>AI 拆项目</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={styles.close}>关闭</Text>
            </Pressable>
          </View>
          <Text style={styles.sub}>勾选子任务后批量创建 · 不改项目状态</Text>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}>
            {loading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator color={accent} />
                <Text style={styles.loadingText}>正在拆项目…</Text>
              </View>
            ) : null}
            {!loading && data?.milestones.map(renderMilestone)}
          </ScrollView>

          <View style={styles.footer}>
            <Pressable style={styles.ghostBtn} disabled={loading} onPress={regenerate}>
              <Text style={styles.ghostText}>重新生成</Text>
            </Pressable>
            <Pressable
              style={[styles.primaryBtn, confirmDisabled && styles.btnDisabled]}
              disabled={confirmDisabled}
              onPress={() => void handleConfirm()}>
              <Text style={styles.primaryText}>{saving ? '写入中…' : '确认创建'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

function createStyles(accent: string) {
  return StyleSheet.create({
    backdrop: {
      flex: 1,
      justifyContent: 'flex-end',
      backgroundColor: 'rgba(20,28,22,0.38)',
    },
    sheet: {
      maxHeight: '88%',
      backgroundColor: '#FFFCF5',
      borderTopLeftRadius: 18,
      borderTopRightRadius: 18,
      paddingHorizontal: 16,
      paddingTop: 8,
    },
    handle: {
      alignSelf: 'center',
      width: 36,
      height: 4,
      borderRadius: 2,
      backgroundColor: '#D8CDBB',
      marginBottom: 10,
    },
    head: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 4,
    },
    title: { fontSize: 20, fontWeight: '800', color: '#2F3B32' },
    close: { fontSize: 14, color: '#7C897E', fontWeight: '600' },
    sub: { fontSize: 12, color: '#8A968C', marginBottom: 10 },
    body: { flexGrow: 0 },
    bodyContent: { paddingBottom: 12, gap: 8 },
    loadingBox: { alignItems: 'center', paddingVertical: 28, gap: 10 },
    loadingText: { fontSize: 13, color: '#8A968C' },
    row: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 10,
      borderRadius: 10,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: '#E0D6C4',
      backgroundColor: '#FFF',
    },
    rowOn: { borderColor: accent, backgroundColor: '#F4F8F2' },
    check: { width: 18, textAlign: 'center', color: accent, fontWeight: '800', marginTop: 1 },
    rowText: { fontSize: 14, color: '#2F3B32', fontWeight: '700' },
    rowMeta: { fontSize: 12, color: '#6F856B', marginTop: 4, lineHeight: 18 },
    footer: { flexDirection: 'row', gap: 10, paddingTop: 8 },
    ghostBtn: {
      flex: 1,
      paddingVertical: 12,
      borderRadius: 10,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: '#C9D0C6',
      alignItems: 'center',
    },
    ghostText: { fontSize: 14, fontWeight: '700', color: '#536155' },
    primaryBtn: {
      flex: 1.2,
      paddingVertical: 12,
      borderRadius: 10,
      backgroundColor: accent,
      alignItems: 'center',
    },
    primaryText: { fontSize: 14, fontWeight: '700', color: '#FFF' },
    btnDisabled: { opacity: 0.55 },
  });
}
