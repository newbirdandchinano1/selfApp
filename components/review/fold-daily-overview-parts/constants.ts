import type { FoldSemanticPalette } from '@/constants/review-fold-theme';

export const MOOD_LABEL: Record<string, string> = {
  '😀': '愉快',
  '🙂': '平静',
  '😎': '从容',
  '😐': '一般',
  '😔': '低落',
  '😤': '烦躁',
  '🥳': '兴奋',
  '😴': '疲惫',
};

export const MOTTOS = [
  '宜慢慢收束',
  '宜留一点空白',
  '宜把难事放前面',
  '宜早些睡',
  '宜只做三件事',
  '宜出门走走',
  '宜把话说清楚',
];


export const DIM_GLYPH: Array<{ match: string; glyph: string; tint: keyof FoldSemanticPalette }> = [
  { match: '健康', glyph: '🌿', tint: 'sageSoft' },
  { match: '任务', glyph: '◎', tint: 'paperAlt' },
  { match: '财务', glyph: '¥', tint: 'amberSoft' },
  { match: '日常', glyph: '☼', tint: 'paperAlt' },
  { match: '缺陷', glyph: '◐', tint: 'claySoft' },
  { match: '新想法', glyph: '✦', tint: 'paperAlt' },
];

