/**
 * useProjectCompletionLogDetailScreen（2.G.7）：无 JSX。
 */
import { FoldRiseIn, FOLD_MOTION_SPRING, useFoldMotionGate } from '@/hooks/fold-motion';
import { foldFonts } from '@/constants/review-fold-theme';
import { buildSourceFlow, formatDetailDateLine, formatDetailSubtitleYmd } from '@/lib/tasks/project-completion-archive-ui';
import { toast } from '@/lib/app-feedback';
import { formatPoints } from '@/lib/reward-points';
import { formatCompletionArchiveCode, loadProjectCompletionLogById, parseCompletionLogTagNames, type ProjectCompletionLogRow } from '@/hooks/profile/project-completion-logs-entity-writes';
import * as Clipboard from 'expo-clipboard';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Animated, Easing, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useFoldTheme } from '@/hooks/use-fold-theme';

export type ProjectCompletionLogDetailScreenModel = Record<string, any>;

export function useProjectCompletionLogDetailScreen(): ProjectCompletionLogDetailScreenModel {
const router = useRouter();
const insets = useSafeAreaInsets();
const {
  fold
} = useFoldTheme();
const {
  animate: motionOn
} = useFoldMotionGate();
const params = useLocalSearchParams<{
  id?: string | string[];
}>();
const id = Array.isArray(params.id) ? params.id[0] : params.id;
const [row, setRow] = useState<ProjectCompletionLogRow | null>(null);
const [loading, setLoading] = useState(true);
const [missing, setMissing] = useState(false);
const [commentOpen, setCommentOpen] = useState(false);
const load = useCallback(async () => {
  if (!id?.trim()) {
    setMissing(true);
    setLoading(false);
    return;
  }
  try {
    const found = await loadProjectCompletionLogById(id);
    if (!found) {
      setMissing(true);
      setRow(null);
    } else {
      setRow(found);
      setMissing(false);
    }
  } catch (e) {
    console.warn('加载归档详情失败', e);
    setMissing(true);
  } finally {
    setLoading(false);
  }
}, [id]);
useEffect(() => {
  void load();
}, [load]);
const tags = useMemo(() => row ? parseCompletionLogTagNames(row.tag_names) : [], [row]);
const flow = useMemo(() => row ? buildSourceFlow(row) : null, [row]);
const archiveCode = row ? formatCompletionArchiveCode(row) : '';
const copyCode = async () => {
  if (!archiveCode) return;
  try {
    await Clipboard.setStringAsync(archiveCode);
    toast.success(`已复制归档编号 ${archiveCode}`);
  } catch {
    toast.error('复制失败');
  }
};
const points = row == null ? '' : row.points_delta > 0 ? `+${formatPoints(row.points_delta)}` : row.points_delta < 0 ? formatPoints(row.points_delta) : '±0';

  return {
    archiveCode,
    commentOpen,
    copyCode,
    flow,
    fold,
    id,
    insets,
    load,
    loading,
    missing,
    motionOn,
    params,
    points,
    router,
    row,
    setCommentOpen,
    setLoading,
    setMissing,
    setRow,
    tags,
  };
}
