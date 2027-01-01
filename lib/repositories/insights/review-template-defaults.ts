import type { ReviewTemplateScope } from './review-template.types';

/** 日 / 周 / 月复盘共用的内置模块语义键（层层嵌套：日→周→月） */
export const REVIEW_BUILTIN_MODULE_KEYS = [
  'health',
  'tasks',
  'finance',
  'life_road',
  'my_review',
] as const;

export type ReviewBuiltinModuleKey = (typeof REVIEW_BUILTIN_MODULE_KEYS)[number];

/** 已退役的内置键：保留 ID 便于旧刊字段迁入「我的复盘」，本身改为用户可删自定义维度 */
export const RETIRED_REVIEW_MODULE_KEYS = ['routine', 'defects', 'ideas'] as const;
export type RetiredReviewModuleKey = (typeof RETIRED_REVIEW_MODULE_KEYS)[number];

const MODULE_TITLES: Record<ReviewBuiltinModuleKey, string> = {
  health: '健康',
  tasks: '任务',
  finance: '财务',
  life_road: '我的道路',
  my_review: '我的复盘',
};

const MODULE_COLUMN_TITLES: Record<ReviewTemplateScope, Record<ReviewBuiltinModuleKey, string>> = {
  daily: {
    health: '今日健康',
    tasks: '今日任务',
    finance: '今日财务',
    life_road: '今日道路',
    /** 引导题之后的自由栏；旧刊仍落在此 ID */
    my_review: '其他想写的',
  },
  weekly: {
    health: '本周健康',
    tasks: '本周任务',
    finance: '本周财务',
    life_road: '本周道路',
    my_review: '其他想写的',
  },
  monthly: {
    health: '本月健康',
    tasks: '本月任务',
    finance: '本月财务',
    life_road: '本月道路',
    my_review: '其他想写的',
  },
};

const MODULE_PLACEHOLDERS: Record<ReviewTemplateScope, Record<ReviewBuiltinModuleKey, string>> = {
  daily: {
    health: '可一键写入今日摄入汇总与体重（不含逐条 AI 记录），也可自己补充。',
    tasks: '可一键写入：任务（青蛙）/ 待办 / 小习惯的完成与未完成，也可自己补充。',
    finance: '可一键写入今日汇总与流水，也可自己补充。',
    life_road: '今天道路上推进了什么？可对照「我的道路」本周目标自行填写。',
    my_review: '上面引导题之外，还想留下的一句话、情绪或待办线索…',
  },
  weekly: {
    health: '写下本周健康方面的观察与调整…',
    tasks: '写下本周任务节奏、完成与取舍…',
    finance: '写下本周财务方面的观察…',
    life_road: '写下本周道路上的推进与卡点…',
    my_review: '上面引导题之外，还想补充的整体感受或下周碎片念头…',
  },
  monthly: {
    health: '写下本月健康方面的观察与调整…',
    tasks: '写下本月任务节奏、完成与取舍…',
    finance: '写下本月财务方面的观察…',
    life_road: '写下本月道路上的推进与卡点…',
    my_review: '上面引导题之外，还想补充的月度感受或下月碎片念头…',
  },
};

/** 「我的复盘」引导题：作为整体结论的默认可编辑内置栏（排在自由栏之前） */
export type MyReviewPromptColumnDef = {
  suffix: string;
  title: string;
  placeholder: string;
  sort_order: number;
};

export const MY_REVIEW_PROMPT_COLUMNS: Record<ReviewTemplateScope, readonly MyReviewPromptColumnDef[]> = {
  daily: [
    {
      suffix: 'q1',
      title: '今天最重要的一件事',
      placeholder: '今天真正推动了什么？写具体事实。',
      sort_order: 10,
    },
    {
      suffix: 'q2',
      title: '今天的状态与阻碍',
      placeholder: '什么让事情变容易？什么打断了节奏？',
      sort_order: 20,
    },
    {
      suffix: 'q3',
      title: '一个值得保留 / 调整的地方',
      placeholder: '明天继续什么？只改哪一个点？',
      sort_order: 30,
    },
  ],
  weekly: [
    {
      suffix: 'q1',
      title: '① 本周最有价值的进展',
      placeholder: '哪个维度出现了真实变化？它对整体生活有什么影响？',
      sort_order: 10,
    },
    {
      suffix: 'q2',
      title: '② 时间与精力流向',
      placeholder: '时间是否花在真正重要的事情上？有没有明显失衡？',
      sort_order: 20,
    },
    {
      suffix: 'q3',
      title: '③ 重复出现的问题',
      placeholder: '多个维度是否出现同一个底层问题，例如计划过满、睡眠不足或频繁中断？',
      sort_order: 30,
    },
    {
      suffix: 'q4',
      title: '④ 下周的取舍',
      placeholder: '保留一个重点，降低一个负担，明确一个行动。',
      sort_order: 40,
    },
  ],
  monthly: [
    {
      suffix: 'q1',
      title: '① 本月的主线是什么？',
      placeholder: '如果只用一句话概括，这个月主要在经历或建设什么？',
      sort_order: 10,
    },
    {
      suffix: 'q2',
      title: '② 目标与现实的差距',
      placeholder: '哪些目标推进了？哪些没有？差距来自判断错误还是执行条件变化？',
      sort_order: 20,
    },
    {
      suffix: 'q3',
      title: '③ 我的模式发生了什么变化？',
      placeholder: '哪些习惯、选择或反应方式正在重复？哪些已经改变？',
      sort_order: 30,
    },
    {
      suffix: 'q4',
      title: '④ 下个月如何重新分配资源？',
      placeholder: '时间、精力、金钱分别要向哪里倾斜？什么事情应该停止？',
      sort_order: 40,
    },
  ],
};

export function builtinMyReviewPromptColumnId(scope: ReviewTemplateScope, suffix: string): string {
  return `rc_${scope}_my_review_${suffix}`;
}

/** 解析引导题栏 ID；非引导题返回 null */
export function parseMyReviewPromptColumnId(
  id: string | null | undefined,
): { scope: ReviewTemplateScope; suffix: string } | null {
  if (!id) return null;
  const m = /^rc_(daily|weekly|monthly)_my_review_(q\d+)$/.exec(id);
  if (!m) return null;
  return { scope: m[1] as ReviewTemplateScope, suffix: m[2] };
}

export function builtinReviewDimensionId(
  scope: ReviewTemplateScope,
  key: ReviewBuiltinModuleKey | RetiredReviewModuleKey,
): string {
  return `rd_${scope}_${key}`;
}

export function builtinReviewColumnId(
  scope: ReviewTemplateScope,
  key: ReviewBuiltinModuleKey | RetiredReviewModuleKey,
): string {
  return `rc_${scope}_${key}`;
}

function buildScopeIdMap(
  scope: ReviewTemplateScope,
  idFn: typeof builtinReviewDimensionId,
): Record<ReviewBuiltinModuleKey, string> {
  return {
    health: idFn(scope, 'health'),
    tasks: idFn(scope, 'tasks'),
    finance: idFn(scope, 'finance'),
    life_road: idFn(scope, 'life_road'),
    my_review: idFn(scope, 'my_review'),
  };
}

/** @deprecated 使用 BUILTIN_REVIEW_DIMENSION_IDS.daily */
export const BUILTIN_DAILY_REVIEW_DIMENSION_IDS = buildScopeIdMap('daily', builtinReviewDimensionId);

/** @deprecated 使用 BUILTIN_REVIEW_COLUMN_IDS.daily */
export const BUILTIN_DAILY_REVIEW_COLUMN_IDS = buildScopeIdMap('daily', builtinReviewColumnId);

export const BUILTIN_REVIEW_DIMENSION_IDS = {
  daily: BUILTIN_DAILY_REVIEW_DIMENSION_IDS,
  weekly: buildScopeIdMap('weekly', builtinReviewDimensionId),
  monthly: buildScopeIdMap('monthly', builtinReviewDimensionId),
} as const;

export const BUILTIN_REVIEW_COLUMN_IDS = {
  daily: BUILTIN_DAILY_REVIEW_COLUMN_IDS,
  weekly: buildScopeIdMap('weekly', builtinReviewColumnId),
  monthly: buildScopeIdMap('monthly', builtinReviewColumnId),
} as const;

/** 自定义维度排序下限（内置占 10～50） */
export const BUILTIN_DAILY_REVIEW_CUSTOM_SORT_START = 100;
export const BUILTIN_REVIEW_CUSTOM_SORT_START = BUILTIN_DAILY_REVIEW_CUSTOM_SORT_START;

const ALL_BUILTIN_DIMENSION_IDS = new Set<string>(
  (['daily', 'weekly', 'monthly'] as const).flatMap(scope =>
    REVIEW_BUILTIN_MODULE_KEYS.map(key => builtinReviewDimensionId(scope, key)),
  ),
);
const ALL_BUILTIN_COLUMN_IDS = new Set<string>([
  ...(['daily', 'weekly', 'monthly'] as const).flatMap(scope =>
    REVIEW_BUILTIN_MODULE_KEYS.map(key => builtinReviewColumnId(scope, key)),
  ),
  ...(['daily', 'weekly', 'monthly'] as const).flatMap(scope =>
    MY_REVIEW_PROMPT_COLUMNS[scope].map(p => builtinMyReviewPromptColumnId(scope, p.suffix)),
  ),
]);

export function isBuiltinReviewDimensionId(id: string | null | undefined): boolean {
  return !!id && ALL_BUILTIN_DIMENSION_IDS.has(id);
}

export function isBuiltinReviewColumnId(id: string | null | undefined): boolean {
  return !!id && ALL_BUILTIN_COLUMN_IDS.has(id);
}

/** 兼容旧名：日复盘内置判断（现含全部 scope 内置 ID） */
export function isBuiltinDailyReviewDimensionId(id: string | null | undefined): boolean {
  return isBuiltinReviewDimensionId(id);
}

export function isBuiltinDailyReviewColumnId(id: string | null | undefined): boolean {
  return isBuiltinReviewColumnId(id);
}

/** 置顶顺序：健康 → 任务 → 财务 → 我的道路 → 我的复盘 */
export const BUILTIN_DAILY_REVIEW_PIN_ORDER = REVIEW_BUILTIN_MODULE_KEYS.map(key =>
  builtinReviewDimensionId('daily', key),
);

export function builtinReviewPinOrder(scope: ReviewTemplateScope): readonly string[] {
  return REVIEW_BUILTIN_MODULE_KEYS.map(key => builtinReviewDimensionId(scope, key));
}

export function builtinDailyReviewPinIndex(id: string): number {
  return builtinReviewPinIndex('daily', id);
}

export function builtinReviewPinIndex(scope: ReviewTemplateScope, id: string): number {
  return builtinReviewPinOrder(scope).indexOf(id);
}

export function pinDailyReviewDimensions<T extends { id: string }>(
  dims: T[],
  sortKey: (d: T) => number,
): T[] {
  return pinBuiltinReviewDimensions('daily', dims, sortKey);
}

export function pinBuiltinReviewDimensions<T extends { id: string }>(
  scope: ReviewTemplateScope,
  dims: T[],
  sortKey: (d: T) => number,
): T[] {
  return [...dims].sort((a, b) => {
    const ai = builtinReviewPinIndex(scope, a.id);
    const bi = builtinReviewPinIndex(scope, b.id);
    const aPin = ai >= 0;
    const bPin = bi >= 0;
    if (aPin && bPin) return ai - bi;
    if (aPin) return -1;
    if (bPin) return 1;
    return sortKey(a) - sortKey(b);
  });
}

type DefaultDim = {
  id: string;
  title: string;
  sort_order: number;
  columns: readonly { id: string; title: string; placeholder: string; sort_order: number }[];
};

function buildMyReviewColumns(scope: ReviewTemplateScope): DefaultDim['columns'] {
  const prompts = MY_REVIEW_PROMPT_COLUMNS[scope].map(p => ({
    id: builtinMyReviewPromptColumnId(scope, p.suffix),
    title: p.title,
    placeholder: p.placeholder,
    sort_order: p.sort_order,
  }));
  return [
    ...prompts,
    {
      id: builtinReviewColumnId(scope, 'my_review'),
      title: MODULE_COLUMN_TITLES[scope].my_review,
      placeholder: MODULE_PLACEHOLDERS[scope].my_review,
      /** 排在引导题之后，承接用户自由补充；保留旧 ID 兼容已有刊体 */
      sort_order: 100,
    },
  ];
}

function buildScopeDefaults(scope: ReviewTemplateScope): DefaultDim[] {
  return REVIEW_BUILTIN_MODULE_KEYS.map((key, index) => ({
    id: builtinReviewDimensionId(scope, key),
    title: MODULE_TITLES[key],
    sort_order: (index + 1) * 10,
    columns:
      key === 'my_review'
        ? buildMyReviewColumns(scope)
        : [
            {
              id: builtinReviewColumnId(scope, key),
              title: MODULE_COLUMN_TITLES[scope][key],
              placeholder: MODULE_PLACEHOLDERS[scope][key],
              sort_order: 10,
            },
          ],
  }));
}

/** 内置维度/栏目稳定 ID，便于从旧版固定字段迁移 */
export const REVIEW_TEMPLATE_DEFAULTS = {
  daily: buildScopeDefaults('daily'),
  weekly: buildScopeDefaults('weekly'),
  monthly: buildScopeDefaults('monthly'),
} as const satisfies Record<ReviewTemplateScope, readonly DefaultDim[]>;

/** 旧版周复盘默认维度（迁移时软删除） */
export const LEGACY_WEEKLY_DEFAULT_DIMENSION_IDS = [
  'rd_weekly_summary',
  'rd_weekly_plans',
  'rd_weekly_reflect',
  'rd_weekly_learnings',
  'rd_weekly_next',
] as const;

/** 旧版月复盘默认维度（迁移时软删除） */
export const LEGACY_MONTHLY_DEFAULT_DIMENSION_IDS = [
  'rd_monthly_summary',
  'rd_monthly_reflect',
  'rd_monthly_next',
] as const;

/** 周复盘旧表字段 → 栏目 ID（读旧数据 / 写回 legacy 列） */
export const LEGACY_WEEKLY_COLUMN_IDS = {
  section_summary: 'rc_weekly_summary',
  section_plans: 'rc_weekly_plans',
  section_reflect: 'rc_weekly_reflect',
  section_learnings: 'rc_weekly_learnings',
  section_next_week: 'rc_weekly_next',
} as const;

/** 旧周栏目 → 新内置栏目（仅在新栏为空时迁入） */
export const LEGACY_WEEKLY_COLUMN_TO_BUILTIN: Record<string, string> = {
  [LEGACY_WEEKLY_COLUMN_IDS.section_summary]: builtinReviewColumnId('weekly', 'my_review'),
  [LEGACY_WEEKLY_COLUMN_IDS.section_plans]: builtinReviewColumnId('weekly', 'tasks'),
  [LEGACY_WEEKLY_COLUMN_IDS.section_reflect]: builtinReviewColumnId('weekly', 'my_review'),
  [LEGACY_WEEKLY_COLUMN_IDS.section_learnings]: builtinReviewColumnId('weekly', 'my_review'),
  [LEGACY_WEEKLY_COLUMN_IDS.section_next_week]: builtinReviewColumnId('weekly', 'my_review'),
};

/** 旧月栏目 → 新内置栏目 */
export const LEGACY_MONTHLY_COLUMN_TO_BUILTIN: Record<string, string> = {
  rc_monthly_summary: builtinReviewColumnId('monthly', 'my_review'),
  rc_monthly_reflect: builtinReviewColumnId('monthly', 'my_review'),
  rc_monthly_next: builtinReviewColumnId('monthly', 'my_review'),
};

/** 退役内置栏目 → 「我的复盘」（旧刊 JSON 字段迁入） */
export const RETIRED_REVIEW_COLUMN_TO_BUILTIN: Record<string, string> = (
  ['daily', 'weekly', 'monthly'] as const
).reduce<Record<string, string>>((acc, scope) => {
  for (const key of RETIRED_REVIEW_MODULE_KEYS) {
    acc[builtinReviewColumnId(scope, key)] = builtinReviewColumnId(scope, 'my_review');
  }
  return acc;
}, {});

/** 子 scope 栏目 → 父 scope 同名语义栏目 */
export function childToParentBuiltinColumnId(
  childScope: 'daily' | 'weekly',
  parentScope: 'weekly' | 'monthly',
  childColumnId: string,
): string | null {
  for (const key of REVIEW_BUILTIN_MODULE_KEYS) {
    if (childColumnId === builtinReviewColumnId(childScope, key)) {
      return builtinReviewColumnId(parentScope, key);
    }
  }
  return null;
}
