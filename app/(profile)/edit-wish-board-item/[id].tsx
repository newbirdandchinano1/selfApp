import { WishBoardItemForm } from '@/components/wish-board/wish-board-item-form';
import type { WishBoxPalette, WishBoxShadowSet } from '@/constants/wish-box-ui';
import { useWishBoxTheme, useWishStyles } from '@/hooks/use-wish-box-theme';
import { toast, toUserMessage } from '@/lib/app-feedback';
import {
  getPointsBalance,
  getWishBoardItemById,
  loadWishBoardCurrentNetWorth,
  loadWishBoardHabits,
  loadWishBoardLifeRoadNodes,
  loadWishBoardProjects,
  loadWishBoardTasks,
  parseWishBoardLinkUrl,
  parseWishBoardRedeemConditions,
  updateWishBoardItem,
  type WishBoardRedeemConditions,
} from '@/hooks/wish-board/wish-board-entity-writes';
import type { HabitRow } from '@/lib/repositories/habits/habit.types';
import type { LifeRoadNodeRow } from '@/lib/repositories/life-road/life-road-node.types';
import type { ProjectRow } from '@/lib/repositories/projects/project.types';
import type { TaskRow } from '@/lib/repositories/tasks/task.types';
import type { WishBoardWishType } from '@/lib/repositories/wish-board/wish-board.types';
import { forgetUnusedWishUploads } from '@/hooks/bridges/wish-images';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

type FormInitial = {
  title: string;
  description: string | null;
  icon_key: string;
  wish_type: WishBoardWishType;
  cost_points: number;
  redeem_conditions: WishBoardRedeemConditions;
  link_url: string | null;
};

/** 编辑 / 查看心愿：与新增同一套表单（设计稿 05「同一表单承载新增与编辑」） */
export default function EditWishBoardItemScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ id: string }>();
  const id = typeof params.id === 'string' ? params.id : '';
  const uploadedUrisRef = useRef<string[]>([]);
  const { c } = useWishBoxTheme();
  const styles = useWishStyles(makeStyles);

  const [ready, setReady] = useState(false);
  const [balance, setBalance] = useState(0);
  const [projects, setProjects] = useState<ProjectRow[]>([]);
  const [tasks, setTasks] = useState<TaskRow[]>([]);
  const [habits, setHabits] = useState<HabitRow[]>([]);
  const [lifeRoadNodes, setLifeRoadNodes] = useState<LifeRoadNodeRow[]>([]);
  const [currentNetWorth, setCurrentNetWorth] = useState<number | null>(null);
  const [initial, setInitial] = useState<FormInitial | null>(null);
  const [originalDescription, setOriginalDescription] = useState<string | null>(null);
  const [redeemed, setRedeemed] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [
          row,
          nextBalance,
          nextProjects,
          nextTasks,
          nextHabits,
          nextLifeRoadNodes,
          nextNetWorth,
        ] = await Promise.all([
          getWishBoardItemById(id),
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
        if (!row) {
          toast.error('未找到心愿');
          router.back();
          return;
        }
        setInitial({
          title: row.title,
          description: row.description,
          icon_key: row.icon_key ?? '',
          wish_type: row.wish_type,
          cost_points: row.cost_points,
          redeem_conditions: parseWishBoardRedeemConditions(row.extra_data),
          link_url: parseWishBoardLinkUrl(row.extra_data),
        });
        setOriginalDescription(row.description);
        setRedeemed(row.wish_type === 'once' && row.status === 'redeemed');
        uploadedUrisRef.current = [];
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [id, router]);

  const onCancel = () => {
    const uris = uploadedUrisRef.current;
    uploadedUrisRef.current = [];
    if (uris.length > 0) void forgetUnusedWishUploads(uris, originalDescription);
    router.back();
  };

  const onSubmit = (values: FormInitial) => {
    if (saving) return;
    if (redeemed) {
      toast.warn('已兑换的心愿不可编辑');
      return;
    }
    setSaving(true);
    void (async () => {
      try {
        await updateWishBoardItem(id, {
          title: values.title,
          cost_points: values.cost_points,
          description: values.description,
          icon_key: values.icon_key,
          wish_type: values.wish_type,
          redeem_conditions: values.redeem_conditions,
          link_url: values.link_url,
        });
        await forgetUnusedWishUploads(uploadedUrisRef.current, values.description);
        uploadedUrisRef.current = [];
        toast.success('已保存');
        router.back();
      } catch (e) {
        toast.error(toUserMessage(e, '保存失败，请稍后重试'));
      } finally {
        setSaving(false);
      }
    })();
  };

  if (!ready || !initial) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="small" color={c.pri} />
        <Text style={styles.loadingText}>加载中…</Text>
      </View>
    );
  }

  return (
    <WishBoardItemForm
      mode="edit"
      initial={initial}
      wishId={id}
      balance={balance}
      projects={projects}
      tasks={tasks}
      habits={habits}
      lifeRoadNodes={lifeRoadNodes}
      currentNetWorth={currentNetWorth}
      saving={saving}
      readOnly={redeemed}
      notice={redeemed ? '该心愿已兑换，仅可查看' : undefined}
      onUploadedUri={uri => {
        uploadedUrisRef.current.push(uri);
      }}
      onSubmit={onSubmit}
      onCancel={onCancel}
    />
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
