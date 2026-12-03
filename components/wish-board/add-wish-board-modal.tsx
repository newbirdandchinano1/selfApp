import {
  WishBoardItemForm,
  type WishBoardItemFormInitial,
  type WishBoardItemFormValues,
} from '@/components/wish-board/wish-board-item-form';
import type { WishBoxPalette, WishBoxShadowSet } from '@/constants/wish-box-ui';
import { useWishBoxTheme, useWishStyles } from '@/hooks/use-wish-box-theme';
import { toast, toUserMessage } from '@/lib/app-feedback';
import {
  createWishBoardItem,
  getPointsBalance,
  loadWishBoardCurrentNetWorth,
  loadWishBoardHabits,
  loadWishBoardLifeRoadNodes,
  loadWishBoardProjects,
  loadWishBoardTasks,
} from '@/hooks/wish-board/wish-board-entity-writes';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import { forgetUnusedWishUploads } from '@/hooks/bridges/wish-images';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, View } from 'react-native';

type Props = {
  visible: boolean;
  onClose: () => void;
  onCreated?: () => void;
  /** 「下一颗心愿」等入口预填 */
  initial?: WishBoardItemFormInitial | null;
};

/** 添加心愿：加载上下文后渲染标准全屏表单（设计稿 05） */
export function AddWishBoardModal({ visible, onClose, onCreated, initial = null }: Props) {
  const styles = useWishStyles(makeStyles);
  const { c } = useWishBoxTheme();
  const [balance, setBalance] = useState(0);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [habits, setHabits] = useState<HabitRow[]>([]);
  const [lifeRoadNodes, setLifeRoadNodes] = useState<LifeRoadNodeRow[]>([]);
  const [currentNetWorth, setCurrentNetWorth] = useState<number | null>(null);
  const [openToken, setOpenToken] = useState(0);
  const [lastVisible, setLastVisible] = useState(visible);
  const [ready, setReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const uploadedUrisRef = useRef<string[]>([]);
  const initialRef = useRef(initial);
  initialRef.current = initial;

  // 打开时重置本次会话（渲染期同步，避免 effect 内同步 setState）
  if (visible !== lastVisible) {
    setLastVisible(visible);
    if (visible) {
      setOpenToken(t => t + 1);
      setReady(false);
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!visible) return;
    uploadedUrisRef.current = [];
    let cancelled = false;
    void (async () => {
      try {
        const [
          nextBalance,
          nextProjects,
          nextTasks,
          nextHabits,
          nextLifeRoadNodes,
          nextNetWorth,
        ] = await Promise.all([
          getPointsBalance(),
          loadWishBoardProjects(),
          loadWishBoardTasks(),
          loadWishBoardHabits(),
          loadWishBoardLifeRoadNodes({ cacheOnly: true }),
          loadWishBoardCurrentNetWorth(),
        ]);
        if (cancelled) return;
        setBalance(nextBalance);
        setProjects(nextProjects);
        setTasks(nextTasks);
        setHabits(nextHabits);
        setLifeRoadNodes(nextLifeRoadNodes);
        setCurrentNetWorth(nextNetWorth);
      } catch {
        // 上下文缺失时仍允许创建：条件选择暂不可用
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [visible, openToken]);

  const handleClose = () => {
    const uris = uploadedUrisRef.current;
    uploadedUrisRef.current = [];
    if (uris.length > 0) void forgetUnusedWishUploads(uris, null);
    onClose();
  };

  const onSubmit = (values: WishBoardItemFormValues) => {
    if (saving) return;
    setSaving(true);
    void (async () => {
      try {
        await createWishBoardItem(values);
        await forgetUnusedWishUploads(uploadedUrisRef.current, values.description);
        uploadedUrisRef.current = [];
        onCreated?.();
        onClose();
        toast.success('已添加心愿');
      } catch (e) {
        toast.error(toUserMessage(e, '添加失败，请稍后重试'));
      } finally {
        setSaving(false);
      }
    })();
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={handleClose}>
      {ready ? (
        <WishBoardItemForm
          key={openToken}
          mode="create"
          initial={initialRef.current ?? undefined}
          balance={balance}
          projects={projects}
          tasks={tasks}
          habits={habits}
          lifeRoadNodes={lifeRoadNodes}
          currentNetWorth={currentNetWorth}
          saving={saving}
          onUploadedUri={uri => {
            uploadedUrisRef.current.push(uri);
          }}
          onSubmit={onSubmit}
          onCancel={handleClose}
        />
      ) : (
        <View style={styles.loading}>
          <ActivityIndicator size="small" color={c.pri} />
          <Text style={styles.loadingText}>加载中…</Text>
        </View>
      )}
    </Modal>
  );
}

function makeStyles(c: WishBoxPalette, _shadows: WishBoxShadowSet) {
  return StyleSheet.create({
    loading: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 8,
      backgroundColor: c.bg,
    },
    loadingText: {
      fontSize: 12.5,
      fontWeight: '600',
      color: c.muted,
    },
  });
}
