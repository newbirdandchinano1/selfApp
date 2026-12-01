/**
 * 阶段 F：时间线卡片配色（浅底圆角卡 + 左侧粗色条 + 完成退饱和）。
 * 每条指派按 id 稳定伪随机取色，避免同类统一色。
 * 色板纯值在 constants/task-timeline-tones（4.A.2）。
 */
import type { TaskFoldPalette } from '@/constants/task-fold-theme';
import {
  TIMELINE_CARD_PALETTE,
  TIMELINE_DONE_LIGHT,
  type TimelineCardSwatch,
} from '@/constants/task-timeline-tones';

export type TimelineTone = {
  barColor: string;
  cardBg: string;
  cardBorder: string;
  titleColor: string;
  metaColor: string;
  dotColor: string;
};

function hashSeed(seed: string): number {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function pickPalette(seed: string): TimelineCardSwatch {
  const idx = hashSeed(seed) % TIMELINE_CARD_PALETTE.length;
  return TIMELINE_CARD_PALETTE[idx]!;
}

export function resolveTimelineTone(
  seed: string,
  opts: { done: boolean; isDark: boolean; tf: TaskFoldPalette; overdue?: boolean },
): TimelineTone {
  const { done, isDark, tf, overdue } = opts;

  if (done) {
    return {
      barColor: isDark ? tf.line2 : TIMELINE_DONE_LIGHT.bar,
      cardBg: isDark ? 'rgba(255,252,245,0.04)' : TIMELINE_DONE_LIGHT.cardBg,
      cardBorder: isDark ? tf.line : TIMELINE_DONE_LIGHT.cardBorder,
      titleColor: isDark ? tf.faint : TIMELINE_DONE_LIGHT.title,
      metaColor: isDark ? 'rgba(152,161,151,0.7)' : TIMELINE_DONE_LIGHT.meta,
      dotColor: isDark ? tf.faint : TIMELINE_DONE_LIGHT.dot,
    };
  }

  const base = pickPalette(seed);
  const accent = overdue ? tf.rose : null;

  return {
    barColor: accent ?? base.bar,
    cardBg: isDark ? `rgba(${base.light},0.18)` : `rgba(${base.light},0.14)`,
    cardBorder: accent
      ? `${tf.rose}66`
      : isDark
        ? `rgba(${base.light},0.42)`
        : `rgba(${base.light},0.28)`,
    titleColor: isDark ? tf.ink2 : base.title,
    metaColor: isDark ? 'rgba(198,206,199,0.72)' : 'rgba(76,90,80,0.66)',
    dotColor: accent ?? base.bar,
  };
}
