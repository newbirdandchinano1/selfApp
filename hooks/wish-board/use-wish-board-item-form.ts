/**
 * 心愿表单：AI 填入/识图/估分与提交校验。WishBoardItemForm 壳只渲染。
 */
import { COST_STEP, TITLE_MAX } from '@/hooks/wish-board/wish-board-item-form-constants';
import { makeStyles } from '@/hooks/wish-board/wish-board-item-form-styles';
import type { Props } from '@/components/wish-board/wish-board-item-form/types';
import {
  aiWishBoardDraftFromImage,
  aiWishBoardDraftFromText,
  aiWishBoardSuggestCost,
} from '@/hooks/bridges/ai-api-client';
import { useWishBoxTheme, useWishStyles } from '@/hooks/use-wish-box-theme';
import {
  emptyWishBoardRedeemConditions,
  getPointsEarnedThisMonth,
  listWishBoardItems,
  listWishRedeemRecords,
  pruneWishBoardRedeemConditionsByExistingIds,
  type WishBoardRedeemConditions,
} from '@/hooks/wish-board/wish-board-entity-writes';
import {
  flattenAcceptanceItems,
  parseAcceptanceCriteria,
} from '@/lib/life-road/life-road-acceptance';
import type { WishBoardDraftFromTextJson } from '@/lib/assistant/ai-types';
import { toast, toUserMessage } from '@/lib/app-feedback';
import {
  DEFAULT_WISH_BOARD_ICON_KEY,
  WISH_BOARD_ICON_OPTIONS,
} from '@/lib/constants/wish-board-icons';
import type { WishBoardWishType } from '@/lib/repositories/wish-board/wish-board.types';
import { assertNonNegativeCostPoints, formatPoints, POINTS_ABS_MAX } from '@/lib/reward-points';
import {
  WISH_LINK_URL_MAX,
  normalizeWishBoardLinkUrl,
} from '@/lib/wish-board/wish-link';
import * as ImagePicker from 'expo-image-picker';
import { useMemo, useState } from 'react';
import { Keyboard } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function useWishBoardItemForm({
  mode,
  initial,
  balance,
  projects,
  tasks,
  habits = [],
  lifeRoadNodes = [],
  currentNetWorth = null,
  conditionsLoading = false,
  saving = false,
  readOnly = false,
  notice,
  wishId,
  onUploadedUri,
  onSubmit,
  onCancel,
}: Props) {
  const insets = useSafeAreaInsets();
  const { c, gradients, shadows } = useWishBoxTheme();
  const styles = useWishStyles(makeStyles);
  const disabled = readOnly || saving;

  const [title, setTitle] = useState(initial?.title ?? '');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [costText, setCostText] = useState(
    initial?.cost_points == null ? '' : formatPoints(initial.cost_points),
  );
  const [iconKey, setIconKey] = useState(initial?.icon_key || DEFAULT_WISH_BOARD_ICON_KEY);
  const [wishType, setWishType] = useState<WishBoardWishType>(initial?.wish_type ?? 'once');
  const [redeemConditions, setRedeemConditions] = useState<WishBoardRedeemConditions>(
    initial?.redeem_conditions ?? emptyWishBoardRedeemConditions(),
  );
  const [linkUrl, setLinkUrl] = useState(initial?.link_url ?? '');

  const [aiModalOpen, setAiModalOpen] = useState(false);
  const [aiSheetMode, setAiSheetMode] = useState<'menu' | 'text'>('menu');
  const [aiInput, setAiInput] = useState('');
  const [aiDraft, setAiDraft] = useState<WishBoardDraftFromTextJson | null>(null);
  const [aiDraftBusy, setAiDraftBusy] = useState(false);
  const [aiDraftError, setAiDraftError] = useState<string | null>(null);
  const [suggestBusy, setSuggestBusy] = useState(false);
  const [suggestHint, setSuggestHint] = useState<string | null>(null);

  const cost = useMemo(() => {
    const parsed = Number(String(costText).trim());
    return Number.isFinite(parsed) ? parsed : 0;
  }, [costText]);

  const stepCost = (delta: number) => {
    const next = Math.min(POINTS_ABS_MAX, Math.max(0, cost + delta));
    setCostText(formatPoints(next));
  };

  const setTitleClamped = (text: string) => {
    setTitle([...text].slice(0, TITLE_MAX).join(''));
  };

  const openAiModal = () => {
    if (disabled || aiDraftBusy) return;
    setAiSheetMode('menu');
    setAiInput(title.trim() || description.trim() || '');
    setAiDraft(null);
    setAiDraftError(null);
    setAiModalOpen(true);
  };

  const closeAiModal = () => {
    if (aiDraftBusy) return;
    setAiModalOpen(false);
    setAiSheetMode('menu');
  };

  const normalizeAiDraft = (data: WishBoardDraftFromTextJson): WishBoardDraftFromTextJson | null => {
    const nextTitle = (data.title || '').trim().slice(0, TITLE_MAX);
    if (!nextTitle) return null;
    const icon = WISH_BOARD_ICON_OPTIONS.some(o => o.key === data.icon_key)
      ? data.icon_key
      : DEFAULT_WISH_BOARD_ICON_KEY;
    const wtype: WishBoardWishType = data.wish_type === 'repeat' ? 'repeat' : 'once';
    const pts = Math.min(
      POINTS_ABS_MAX,
      Math.max(0, Math.round(Number(data.cost_points) || 0)),
    );
    return {
      title: nextTitle,
      description_text: (data.description_text || '').trim().slice(0, 500),
      icon_key: icon,
      wish_type: wtype,
      cost_points: pts,
      cost_reason: (data.cost_reason || '').trim().slice(0, 160),
      confidence: Number.isFinite(data.confidence) ? data.confidence : 0.5,
    };
  };

  const runAiDraft = () => {
    const text = aiInput.trim();
    if (!text || aiDraftBusy) return;
    setAiDraftBusy(true);
    setAiDraftError(null);
    void (async () => {
      try {
        let recentTitles: string[] = [];
        try {
          const items = await listWishBoardItems();
          recentTitles = items
            .filter(i => i.status === 'active')
            .map(i => i.title)
            .filter(Boolean)
            .slice(0, 20);
        } catch {
          // 无近期标题也可起草
        }
        const data = await aiWishBoardDraftFromText({
          text,
          balance,
          icon_keys: WISH_BOARD_ICON_OPTIONS.map(o => o.key),
          recent_titles: recentTitles,
        });
        const normalized = normalizeAiDraft(data);
        if (!normalized) {
          setAiDraftError('未能生成有效心愿草稿');
          return;
        }
        setAiDraft(normalized);
      } catch (e) {
        setAiDraftError(toUserMessage(e, 'AI 起草失败，请稍后重试'));
      } finally {
        setAiDraftBusy(false);
      }
    })();
  };

  const pickAiImage = (source: 'camera' | 'library') => {
    if (aiDraftBusy) return;
    Keyboard.dismiss();
    setAiModalOpen(false);
    setAiSheetMode('menu');
    setTimeout(() => {
      void (async () => {
        try {
          if (source === 'camera') {
            const perm = await ImagePicker.requestCameraPermissionsAsync();
            if (!perm.granted) {
              toast.warn('需要相机权限才能拍照');
              return;
            }
          } else {
            const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
            if (!perm.granted) {
              toast.warn('需要相册权限才能选图');
              return;
            }
          }
          const picked =
            source === 'camera'
              ? await ImagePicker.launchCameraAsync({
                  allowsEditing: false,
                  quality: 0.7,
                  base64: true,
                })
              : await ImagePicker.launchImageLibraryAsync({
                  mediaTypes: ['images'],
                  allowsEditing: false,
                  quality: 0.7,
                  base64: true,
                });
          const asset = picked.assets?.[0];
          if (picked.canceled || !asset?.base64) {
            if (!picked.canceled) toast.error('无法读取图片数据');
            return;
          }
          setAiDraftBusy(true);
          setAiDraftError(null);
          setAiDraft(null);
          setAiModalOpen(true);
          setAiSheetMode('text');
          try {
            const data = await aiWishBoardDraftFromImage({
              image_base64: asset.base64,
              image_mime_type: asset.mimeType?.trim() || 'image/jpeg',
              supplement_text: aiInput.trim() || undefined,
              balance,
              icon_keys: WISH_BOARD_ICON_OPTIONS.map(o => o.key),
            });
            const normalized = normalizeAiDraft(data);
            if (!normalized) {
              setAiDraftError('未能识别为心愿内容');
              return;
            }
            setAiDraft(normalized);
          } catch (e) {
            setAiDraftError(toUserMessage(e, 'AI 识图失败，请稍后重试'));
          } finally {
            setAiDraftBusy(false);
          }
        } catch (e) {
          toast.error(toUserMessage(e, '打开相机/相册失败'));
        }
      })();
    }, 280);
  };

  const applyAiDraft = (draft: WishBoardDraftFromTextJson) => {
    setTitle([...draft.title].slice(0, TITLE_MAX).join(''));
    setDescription(draft.description_text || '');
    setIconKey(draft.icon_key || DEFAULT_WISH_BOARD_ICON_KEY);
    setWishType(draft.wish_type === 'repeat' ? 'repeat' : 'once');
    setCostText(formatPoints(draft.cost_points));
    setSuggestHint(draft.cost_reason || null);
    setAiModalOpen(false);
    toast.success('已填入草稿，确认后保存');
  };

  const runSuggestCost = () => {
    if (disabled || suggestBusy) return;
    const trimmed = title.trim();
    if (!trimmed) {
      toast.warn('请先填写心愿名称，或用 AI 填入');
      return;
    }
    setSuggestBusy(true);
    setSuggestHint(null);
    void (async () => {
      try {
        let monthEarned = 0;
        let existingCosts: number[] = [];
        try {
          const [earned, items] = await Promise.all([
            getPointsEarnedThisMonth(),
            listWishBoardItems(),
          ]);
          monthEarned = earned;
          existingCosts = items
            .filter(i => i.status === 'active')
            .map(i => i.cost_points)
            .filter(n => Number.isFinite(n) && n >= 0)
            .slice(0, 40);
        } catch {
          // 上下文缺失仍可估分
        }
        let recentRedeemCount: number | undefined;
        if (wishType === 'repeat') {
          try {
            const records = await listWishRedeemRecords();
            const key = trimmed.toLowerCase();
            recentRedeemCount = records.filter(r =>
              String(r.title || '')
                .trim()
                .toLowerCase()
                .includes(key.slice(0, 8)),
            ).length;
          } catch {
            recentRedeemCount = undefined;
          }
        }
        const data = await aiWishBoardSuggestCost({
          title: trimmed,
          description_text: description.trim() || undefined,
          wish_type: wishType,
          balance,
          month_earned: monthEarned,
          existing_costs: existingCosts,
          recent_redeem_count: recentRedeemCount,
        });
        const pts = Math.min(
          POINTS_ABS_MAX,
          Math.max(0, Math.round(Number(data.cost_points) || 0)),
        );
        setCostText(formatPoints(pts));
        const range =
          data.range &&
          Number.isFinite(data.range.min) &&
          Number.isFinite(data.range.max)
            ? `建议区间 ${formatPoints(data.range.min)}–${formatPoints(data.range.max)}。`
            : '';
        const cooldown = (data.available_from_hint || '').trim();
        setSuggestHint(
          [(data.reason || '').trim(), range, cooldown].filter(Boolean).join(' ') || null,
        );
        toast.success('已填入建议积分，可再微调');
      } catch (e) {
        toast.error(toUserMessage(e, '估分失败，请稍后重试'));
      } finally {
        setSuggestBusy(false);
      }
    })();
  };

  const handleSubmit = () => {
    if (readOnly || saving) return;
    let nextCost: number;
    try {
      nextCost = assertNonNegativeCostPoints(costText || '0');
    } catch (e) {
      toast.warn(e instanceof Error ? e.message : '所需积分须为非负数字');
      return;
    }
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      toast.warn('请填写心愿名称');
      return;
    }
    // 目录已加载时剪掉已不存在的绑定，避免幽灵条件写回
    let nextConditions = redeemConditions;
    if (!conditionsLoading) {
      const acceptanceIds = new Set<string>();
      for (const node of lifeRoadNodes) {
        for (const item of flattenAcceptanceItems(parseAcceptanceCriteria(node.extra_data))) {
          acceptanceIds.add(item.id);
        }
      }
      nextConditions = pruneWishBoardRedeemConditionsByExistingIds(redeemConditions, {
        projectIds: new Set(projects.map(p => p.id)),
        taskIds: new Set(tasks.map(t => t.id)),
        habitIds: new Set(habits.map(h => h.id)),
        lifeRoadNodeIds: new Set(lifeRoadNodes.map(n => n.id)),
        lifeRoadAcceptanceIds: acceptanceIds,
      });
    }
    let nextLink: string | null = null;
    try {
      nextLink = normalizeWishBoardLinkUrl(linkUrl);
    } catch (e) {
      toast.warn(e instanceof Error ? e.message : '链接格式不正确');
      return;
    }
    onSubmit({
      title: trimmedTitle,
      description: description.trim() || null,
      icon_key: iconKey,
      wish_type: wishType,
      cost_points: nextCost,
      redeem_conditions: nextConditions,
      link_url: nextLink,
    });
  };

  const typeOptions = [
    { key: 'once' as const, label: '一次性', hint: '兑换后即结束' },
    { key: 'repeat' as const, label: '可重复', hint: '可多次兑换' },
  ];

  const aiDraftEmoji =
    aiDraft != null
      ? WISH_BOARD_ICON_OPTIONS.find(o => o.key === aiDraft.icon_key)?.emoji ?? '🎁'
      : '🎁';

  return {
    mode,
    balance,
    projects,
    tasks,
    habits,
    lifeRoadNodes,
    currentNetWorth,
    conditionsLoading,
    saving,
    readOnly,
    notice,
    wishId,
    onUploadedUri,
    onCancel,
    insets,
    c,
    gradients,
    shadows,
    styles,
    disabled,
    title,
    setTitleClamped,
    description,
    setDescription,
    linkUrl,
    setLinkUrl,
    costText,
    setCostText,
    iconKey,
    setIconKey,
    wishType,
    setWishType,
    redeemConditions,
    setRedeemConditions,
    cost,
    stepCost,
    COST_STEP,
    TITLE_MAX,
    WISH_LINK_URL_MAX,
    typeOptions,
    aiModalOpen,
    aiSheetMode,
    setAiSheetMode,
    aiInput,
    setAiInput,
    aiDraft,
    aiDraftBusy,
    aiDraftError,
    aiDraftEmoji,
    suggestBusy,
    suggestHint,
    openAiModal,
    closeAiModal,
    runAiDraft,
    pickAiImage,
    applyAiDraft,
    runSuggestCost,
    handleSubmit,
  };
}
