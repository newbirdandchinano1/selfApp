/**
 * 拍照建待办：ImagePicker + parseTaskFromImage + 批量 createTask。
 * AiTaskFromImageSheet 壳只渲染。
 */
import type { TaskParseFromImageItemJson } from '@/lib/ai-api-client';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { flushPendingTables } from '@/hooks/bridges/services/page-dirty-push';
import { createTask } from '@/hooks/bridges/repositories/tasks/task';
import type { TaskPriority } from '@/hooks/bridges/repositories/tasks/task.types';
import { getDayBoundarySync, getLogicalLocalYmd } from '@/hooks/bridges/tasks-logical-day';
import { parseTaskFromImage } from '@/hooks/bridges/zhipu-image-parse';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';
import * as ImagePicker from 'expo-image-picker';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type UseAiTaskFromImageSheetParams = {
  visible: boolean;
  onClose: () => void;
  onCreated?: () => void;
};

export function useAiTaskFromImageSheet({
  visible,
  onClose,
  onCreated,
}: UseAiTaskFromImageSheetParams) {
  const insets = useSafeAreaInsets();
  const { tf, fonts } = useTaskFoldTheme();
  const accent = tf.frog;

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [supplement, setSupplement] = useState('');
  const [items, setItems] = useState<TaskParseFromImageItemJson[]>([]);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());

  useEffect(() => {
    if (!visible) {
      setLoading(false);
      setSaving(false);
      setSupplement('');
      setItems([]);
      setSelected(new Set());
    }
  }, [visible]);

  const runParse = useCallback(
    async (source: 'camera' | 'library') => {
      try {
        if (source === 'camera') {
          const perm = await ImagePicker.requestCameraPermissionsAsync();
          if (!perm.granted) {
            toast.info('需要相机权限才能拍照');
            return;
          }
        } else {
          const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
          if (!perm.granted) {
            toast.info('需要相册权限才能选图');
            return;
          }
        }
        const picked =
          source === 'camera'
            ? await ImagePicker.launchCameraAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                quality: 0.75,
                base64: true,
              })
            : await ImagePicker.launchImageLibraryAsync({
                mediaTypes: ImagePicker.MediaTypeOptions.Images,
                quality: 0.75,
                base64: true,
              });
        if (picked.canceled || !picked.assets?.[0]?.base64) {
          if (!picked.canceled) toast.error('无法读取图片数据');
          return;
        }

        setLoading(true);
        const asset = picked.assets[0];
        const mime = asset.mimeType?.trim() || 'image/jpeg';
        const dataUri = `data:${mime};base64,${asset.base64}`;
        const r = await parseTaskFromImage({
          imageDataUri: dataUri,
          supplementText: supplement.trim() || undefined,
          todayYmd: getLogicalLocalYmd(new Date(), getDayBoundarySync()),
        });
        if (!r.ok) {
          toast.error(r.error || '识图失败');
          return;
        }
        setItems(r.data.items);
        setSelected(new Set(r.data.items.map((_, i) => i)));
        toast.success(`识别到 ${r.data.items.length} 条`);
      } catch (e) {
        toast.error(toUserMessage(e, '识图失败'));
      } finally {
        setLoading(false);
      }
    },
    [supplement],
  );

  const toggle = useCallback((i: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }, []);

  const handleConfirm = useCallback(async () => {
    const chosen = items.filter((_, i) => selected.has(i));
    if (!chosen.length) {
      toast.info('请至少勾选一条');
      return;
    }
    setSaving(true);
    try {
      for (const item of chosen) {
        const id = makeTimestampEntityId('tsk_', 8);
        const due = item.due_ymd?.trim() || null;
        await createTask({
          id,
          title: item.title.slice(0, 50),
          note: item.note ?? null,
          status: 'todo',
          priority: (item.priority ?? 0) as TaskPriority,
          due_date: due,
          project_id: null,
          parent_task_id: null,
        });
      }
      await flushPendingTables(['tasks']);
      toast.success(`已创建 ${chosen.length} 条独立待办`);
      onCreated?.();
      onClose();
    } catch (e) {
      toast.error(toUserMessage(e, '创建失败'));
    } finally {
      setSaving(false);
    }
  }, [items, onClose, onCreated, selected]);

  const pickDisabled = loading || saving;
  const confirmDisabled = loading || saving || !items.length;
  const sheetPaddingBottom = useMemo(
    () => Math.max(insets.bottom, 16),
    [insets.bottom],
  );

  return {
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
    selectedCount: selected.size,
    runParse,
    toggle,
    handleConfirm,
  };
}
