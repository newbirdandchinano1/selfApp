/**
 * 项目 AI 规划：planTaskProject + 批量 createTask。AiPlanProjectSheet 壳只渲染。
 */
import type { TaskPlanProjectJson } from '@/lib/ai-api-client';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { makeTimestampEntityId } from '@/lib/entity-id';
import { flushPendingTables } from '@/hooks/bridges/services/page-dirty-push';
import { createTask } from '@/hooks/bridges/repositories/tasks/task';
import type { TaskPriority } from '@/hooks/bridges/repositories/tasks/task.types';
import { getDayBoundarySync, getLogicalLocalYmd } from '@/hooks/bridges/tasks-logical-day';
import { planTaskProject } from '@/hooks/bridges/zhipu-image-parse';
import { useTaskFoldTheme } from '@/hooks/use-task-fold-theme';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export type UseAiPlanProjectSheetParams = {
  visible: boolean;
  onClose: () => void;
  projectId: string;
  projectName: string;
  description?: string | null;
  dueYmd?: string | null;
  existingTopTitles?: string[];
  onCreated?: () => void;
};

export function useAiPlanProjectSheet({
  visible,
  onClose,
  projectId,
  projectName,
  description,
  dueYmd,
  existingTopTitles = [],
  onCreated,
}: UseAiPlanProjectSheetParams) {
  const insets = useSafeAreaInsets();
  const { tf, fonts } = useTaskFoldTheme();
  const accent = tf.frog;

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [data, setData] = useState<TaskPlanProjectJson | null>(null);
  const [fetched, setFetched] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(() => new Set());

  useEffect(() => {
    if (!visible) {
      setData(null);
      setFetched(false);
      setLoading(false);
      setSelected(new Set());
    }
  }, [visible]);

  const run = useCallback(async () => {
    if (!projectName.trim()) {
      toast.info('请先填写项目名称');
      return;
    }
    setLoading(true);
    try {
      const r = await planTaskProject({
        projectName,
        description: description ?? undefined,
        dueYmd: dueYmd ?? undefined,
        existingTopTitles,
        todayYmd: getLogicalLocalYmd(new Date(), getDayBoundarySync()),
      });
      if (!r.ok) {
        toast.error(r.error || '规划失败');
        return;
      }
      setData(r.data);
      setSelected(new Set(r.data.milestones.map((_, i) => i)));
      setFetched(true);
    } catch (e) {
      toast.error(toUserMessage(e, '规划失败'));
    } finally {
      setLoading(false);
    }
  }, [description, dueYmd, existingTopTitles, projectName]);

  useEffect(() => {
    if (visible && !fetched && !loading && projectName.trim()) {
      void run();
    }
  }, [visible, fetched, loading, projectName, run]);

  const toggle = useCallback((i: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  }, []);

  const regenerate = useCallback(() => {
    setFetched(false);
    void run();
  }, [run]);

  const handleConfirm = useCallback(async () => {
    if (!data || !projectId.trim()) return;
    const chosen = data.milestones.filter((_, i) => selected.has(i));
    if (!chosen.length) {
      toast.info('请至少勾选一个里程碑');
      return;
    }
    setSaving(true);
    try {
      for (const m of chosen) {
        const parentId = makeTimestampEntityId('tsk_', 8);
        await createTask({
          id: parentId,
          project_id: projectId,
          parent_task_id: null,
          title: m.title.slice(0, 50),
          status: 'todo',
          priority: (m.priority ?? 0) as TaskPriority,
        });
        for (const childTitle of m.children_titles ?? []) {
          const t = childTitle.trim().slice(0, 50);
          if (!t) continue;
          await createTask({
            id: makeTimestampEntityId('tsk_', 8),
            project_id: projectId,
            parent_task_id: parentId,
            title: t,
            status: 'todo',
            priority: 0,
          });
        }
      }
      await flushPendingTables(['tasks']);
      toast.success(`已创建 ${chosen.length} 个里程碑`);
      onCreated?.();
      onClose();
    } catch (e) {
      toast.error(toUserMessage(e, '写入失败'));
    } finally {
      setSaving(false);
    }
  }, [data, onClose, onCreated, projectId, selected]);

  const confirmDisabled = loading || saving || !data;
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
    data,
    selected,
    confirmDisabled,
    toggle,
    regenerate,
    handleConfirm,
  };
}
