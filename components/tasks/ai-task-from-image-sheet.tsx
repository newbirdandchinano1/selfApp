/**
 * 拍照建待办薄壳（2.I.9）：编排在 useAiTaskFromImageSheet。
 */
import {
  useAiTaskFromImageSheet,
  type UseAiTaskFromImageSheetParams,
} from '@/hooks/tasks/use-ai-task-from-image-sheet';
import React, { useMemo } from 'react';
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

export type AiTaskFromImageSheetProps = UseAiTaskFromImageSheetParams;

export function AiTaskFromImageSheet(props: AiTaskFromImageSheetProps) {
  const {
    visible,
    onClose,
    accent,
    fonts,
    sheetPaddingBottom,
    loading,
    saving,
    supplement,
    setSupplement,
    items,
    selected,
    pickDisabled,
    confirmDisabled,
    selectedCount,
    runParse,
    toggle,
    handleConfirm,
  } = useAiTaskFromImageSheet(props);
  const styles = useMemo(() => createStyles(accent), [accent]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <View style={[styles.sheet, { paddingBottom: sheetPaddingBottom }]}>
          <View style={styles.handle} />
          <View style={styles.head}>
            <Text style={[styles.title, { fontFamily: fonts.serif }]}>拍照建待办</Text>
            <Pressable onPress={onClose} hitSlop={10}>
              <Text style={styles.close}>关闭</Text>
            </Pressable>
          </View>
          <Text style={styles.sub}>白板 / 便签 / 截图 → 勾选后批量建独立待办</Text>

          <TextInput
            value={supplement}
            onChangeText={setSupplement}
            placeholder="补充说明（可选）"
            placeholderTextColor="#A8B0A6"
            style={styles.input}
            editable={!loading && !saving}
          />

          <View style={styles.pickRow}>
            <Pressable
              style={[styles.pickBtn, loading && styles.btnDisabled]}
              disabled={pickDisabled}
              onPress={() => void runParse('camera')}>
              <Text style={styles.pickText}>拍照</Text>
            </Pressable>
            <Pressable
              style={[styles.pickBtn, loading && styles.btnDisabled]}
              disabled={pickDisabled}
              onPress={() => void runParse('library')}>
              <Text style={styles.pickText}>相册</Text>
            </Pressable>
          </View>

          <ScrollView
            style={styles.body}
            contentContainerStyle={styles.bodyContent}
            showsVerticalScrollIndicator={false}>
            {loading ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator color={accent} />
                <Text style={styles.loadingText}>正在识别…</Text>
              </View>
            ) : null}
            {!loading &&
              items.map((item, i) => {
                const on = selected.has(i);
                return (
                  <Pressable
                    key={`${i}-${item.title}`}
                    style={[styles.row, on && styles.rowOn]}
                    onPress={() => toggle(i)}>
                    <Text style={styles.check}>{on ? '✓' : '○'}</Text>
                    <View style={{ flex: 1, minWidth: 0 }}>
                      <Text style={styles.rowText} numberOfLines={2}>
                        {item.title}
                      </Text>
                      {item.due_ymd || item.note ? (
                        <Text style={styles.rowMeta} numberOfLines={1}>
                          {[item.due_ymd, item.note].filter(Boolean).join(' · ')}
                        </Text>
                      ) : null}
                    </View>
                  </Pressable>
                );
              })}
          </ScrollView>

          <Pressable
            style={[styles.primaryBtn, confirmDisabled && styles.btnDisabled]}
            disabled={confirmDisabled}
            onPress={() => void handleConfirm()}>
            <Text style={styles.primaryText}>
              {saving ? '创建中…' : `确认创建（${selectedCount}）`}
            </Text>
          </Pressable>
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
    input: {
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: '#E0D6C4',
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 14,
      color: '#2F3B32',
      backgroundColor: '#FFF',
      marginBottom: 10,
    },
    pickRow: { flexDirection: 'row', gap: 10, marginBottom: 10 },
    pickBtn: {
      flex: 1,
      paddingVertical: 11,
      borderRadius: 10,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: accent,
      alignItems: 'center',
      backgroundColor: '#F4F8F2',
    },
    pickText: { fontSize: 14, fontWeight: '700', color: accent },
    body: { flexGrow: 0, maxHeight: 320 },
    bodyContent: { paddingBottom: 12, gap: 8 },
    loadingBox: { alignItems: 'center', paddingVertical: 28, gap: 10 },
    loadingText: { fontSize: 13, color: '#8A968C' },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      paddingVertical: 10,
      paddingHorizontal: 10,
      borderRadius: 10,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: '#E0D6C4',
      backgroundColor: '#FFF',
    },
    rowOn: { borderColor: accent, backgroundColor: '#F4F8F2' },
    check: { width: 18, textAlign: 'center', color: accent, fontWeight: '800' },
    rowText: { fontSize: 14, color: '#2F3B32', fontWeight: '600' },
    rowMeta: { fontSize: 11, color: '#8A968C', marginTop: 2 },
    primaryBtn: {
      marginTop: 8,
      paddingVertical: 13,
      borderRadius: 10,
      backgroundColor: accent,
      alignItems: 'center',
    },
    primaryText: { fontSize: 14, fontWeight: '700', color: '#FFF' },
    btnDisabled: { opacity: 0.55 },
  });
}
