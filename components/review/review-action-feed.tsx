/**
 * 「我的复盘」反哺执行：快捷新建；新建页经路由 params 旁挂复盘参考正文。
 */
import { FoldCard } from '@/components/review/fold-ui';
import { useFoldTheme } from '@/hooks/use-fold-theme';

import { toast } from '@/lib/app-feedback';
import { formatYmd } from '@/lib/date';
import type { ReviewAiScope } from '@/lib/review/review-ai-analysis';
import { setPendingReviewCreateRef } from '@/hooks/bridges/review-create-ref-bridge';
import {
  BUILTIN_REVIEW_DIMENSION_IDS,
} from '@/hooks/bridges/repositories/insights/review-template-defaults';
import { MaterialIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useMemo } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

/** 路由 params 安全长度，避免超长正文撑爆导航状态 */
const REVIEW_REF_PARAM_MAX = 6000;

function buildReviewFeedTodoDefaultSchedule(): string {
  const today = formatYmd(new Date());
  return JSON.stringify({
    mode: 'date',
    date: today,
    allDay: true,
    reminderOption: '自动临期',
    reminderHour: 9,
    reminderMinute: 0,
  });
}

function buildReviewRefParams(text: string, periodLabel?: string): Record<string, string> {
  const trimmed = text.trim();
  if (!trimmed) return {};
  return {
    reviewRef: trimmed.slice(0, REVIEW_REF_PARAM_MAX),
    reviewRefTitle: '复盘参考',
    ...(periodLabel?.trim() ? { reviewRefSub: periodLabel.trim() } : {}),
  };
}

const ACTION_FEED_DIMENSION_IDS = new Set<string>([
  BUILTIN_REVIEW_DIMENSION_IDS.daily.my_review,
  BUILTIN_REVIEW_DIMENSION_IDS.weekly.my_review,
  BUILTIN_REVIEW_DIMENSION_IDS.monthly.my_review,
]);

export function isReviewActionFeedDimension(dimensionId: string | null | undefined): boolean {
  return !!dimensionId && ACTION_FEED_DIMENSION_IDS.has(dimensionId);
}

type FeedAction = {
  key: string;
  label: string;
  icon: React.ComponentProps<typeof MaterialIcons>['name'];
  onPress: () => void;
};

export function ReviewActionFeedStrip({
  dimensionId,
  hint,
  bodyText,
  scope: _scope = 'daily',
  periodLabel,
  openItems: _openItems,
}: {
  dimensionId: string;
  /** 可选：当前栏正文前几字，仅作文案提示 / 待办预填 */
  hint?: string;
  /** 旁挂参考用的完整栏正文 */
  bodyText?: string;
  scope?: ReviewAiScope;
  periodLabel?: string;
  openItems?: { id: string; title: string }[];
}) {
  const router = useRouter();
  const { palette } = useFoldTheme();

  const refText = (bodyText || hint || '').trim();
  const refParams = useMemo(
    () => buildReviewRefParams(refText, periodLabel),
    [periodLabel, refText],
  );

  const prepareRefAndGo = useCallback(
    (go: () => void) => {
      if (!refText) {
        toast.error('请先写下复盘内容，再落到执行');
        return;
      }
      setPendingReviewCreateRef({
        text: refText,
        title: '复盘参考',
        subtitle: periodLabel?.trim() || undefined,
      });
      go();
    },
    [periodLabel, refText],
  );

  const quickActions = useMemo((): FeedAction[] => {
    return [
      {
        key: 'memo',
        label: '新建备忘',
        icon: 'sticky-note-2',
        onPress: () =>
          prepareRefAndGo(() =>
            router.push({
              pathname: '/memo-edit/[id]',
              params: { id: 'new', ...refParams },
            }),
          ),
      },
      {
        key: 'project',
        label: '新建项目',
        icon: 'folder-open',
        onPress: () =>
          prepareRefAndGo(() =>
            router.push({
              pathname: '/add-project',
              params: { ...refParams },
            }),
          ),
      },
      {
        key: 'habit',
        label: '新建习惯',
        icon: 'replay',
        onPress: () =>
          prepareRefAndGo(() =>
            router.push({
              pathname: '/add-habit',
              params: { ...refParams },
            }),
          ),
      },
      {
        key: 'todo',
        label: '新建待办',
        icon: 'check-box-outline-blank',
        onPress: () =>
          prepareRefAndGo(() =>
            router.push({
              pathname: '/add-task',
              params: {
                standalone: '1',
                ...(hint?.trim() ? { title: hint.trim().slice(0, 80) } : {}),
                defaultSchedule: buildReviewFeedTodoDefaultSchedule(),
                ...refParams,
              },
            }),
          ),
      },
    ];
  }, [hint, prepareRefAndGo, refParams, router]);

  if (!isReviewActionFeedDimension(dimensionId)) return null;

  const title = '把复盘落到执行';
  const sub =
    hint && hint.trim()
      ? '点一项进入新建；页顶可对照你写好的复盘内容。'
      : '复盘不是终点：先写几句，再落到备忘 / 项目 / 习惯 / 待办。';

  return (
    <FoldCard tone="muted" style={styles.card}>
      <Text style={[styles.title, { color: palette.ink }]} maxFontSizeMultiplier={1.3}>
        {title}
      </Text>
      <Text style={[styles.sub, { color: palette.muted }]} maxFontSizeMultiplier={1.3}>
        {sub}
      </Text>
      <View style={styles.row}>
        {quickActions.map(action => (
          <Pressable
            key={action.key}
            onPress={action.onPress}
            accessibilityRole="button"
            accessibilityLabel={action.label}
            style={({ pressed }) => [
              styles.chip,
              {
                borderColor: palette.line,
                backgroundColor: palette.card,
                opacity: pressed ? 0.82 : 1,
              },
            ]}>
            <MaterialIcons name={action.icon} size={15} color={palette.pine} />
            <Text style={[styles.chipText, { color: palette.inkSoft }]} numberOfLines={1} maxFontSizeMultiplier={1.25}>
              {action.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </FoldCard>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 12,
    gap: 8,
  },
  title: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  sub: {
    fontSize: 12,
    lineHeight: 18,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 2,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '600',
  },
});
