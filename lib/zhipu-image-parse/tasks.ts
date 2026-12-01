/**
 * 任务 AI（3.D.2）。入口 + 域内提示词/后处理(normalize)；禁止业务层深路径直连。
 */
import * as aiApi from '@/lib/ai-api-client';
import { mapApiError } from './shared';
import type {
  AiFinanceDashboardPayload,
  DailyIntakeTargetsEstimateJson,
  FinanceAnomalyHintItem,
  FinanceAnomalyHintsJson,
  FinanceBudgetSuggestJson,
  FinanceCashFlowEntryKind,
  FinanceCashFlowQuadrant,
  FinanceDailyWrapupJson,
  FinanceDailyWrapupPeriod,
  FinanceMultiItemJson,
  FinanceParseCashFlowEntryJson,
  FinanceParseMultiFromImageJson,
  FinanceParseScheduledExpenseJson,
  FinanceParseTransferJson,
  FinanceSavingsGoalAdjustKind,
  FinanceSavingsGoalAdjustOption,
  FinanceSavingsGoalCoachJson,
  FinanceScheduledRepeatHint,
  FinanceSimulateAdviceJson,
  FinanceSimulateRiskLevel,
  FinanceSuggestCategoryJson,
  FoodAdjustIntakeJson,
  FoodDailyWrapupJson,
  FoodIntakeCommentJson,
  FoodNutritionJson,
  FoodNutritionLabelJson,
  FoodNutritionSplitItem,
  FoodNutritionSplitJson,
  FoodSuggestNextMealDraft,
  FoodSuggestNextMealJson,
  FoodTextIntakeJson,
  FoodWeeklyInsightItem,
  FoodWeeklyInsightsJson,
  FoodWeightCommentJson,
  MemoAiSummaryItem,
  MemoCollectionInsightsJson,
  MemoConvertDraftJson,
  MemoConvertTarget,
  MemoDedupeHintsJson,
  MemoDraftFromImageJson,
  MemoDraftFromTextJson,
  MemoDraftStyle,
  MemoLinkSuggestJson,
  MemoReviewJson,
  MemoRewriteJson,
  MemoRewriteMode,
  MemoSuggestTagsJson,
  MemoSuggestedAction,
} from '@/lib/assistant/ai-types';

// --- 任务 P0：一句话建待办 / 今日优先 / 拆解 ---

export type ParseTaskOneLinerOptions = {
  text: string;
  todayYmd?: string;
  categoryNames?: string[];
  tagNames?: string[];
};

export type ParseTaskOneLinerResult =
  | { ok: true; data: aiApi.TaskParseOneLinerJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeTaskParseOneLinerPayload(raw: unknown): aiApi.TaskParseOneLinerJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const title = typeof o.title === 'string' ? o.title.trim() : String(o.title ?? '').trim();
  if (!title) return null;
  const note =
    typeof o.note === 'string' && o.note.trim()
      ? o.note.trim()
      : null;
  const priorityRaw = typeof o.priority === 'number' ? o.priority : Number(o.priority);
  const priority = Number.isFinite(priorityRaw)
    ? Math.max(0, Math.min(4, Math.trunc(priorityRaw)))
    : 0;
  const due =
    typeof o.due_ymd === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.due_ymd.trim())
      ? o.due_ymd.trim()
      : null;
  let schedule: aiApi.TaskAiScheduleDraft | null = null;
  if (o.schedule && typeof o.schedule === 'object' && !Array.isArray(o.schedule)) {
    const s = o.schedule as Record<string, unknown>;
    const reminder =
      typeof s.reminderOption === 'string' ? s.reminderOption.trim() : '不提前';
    const repeat = typeof s.repeatOption === 'string' ? s.repeatOption.trim() : '不重复';
    schedule = {
      mode: typeof s.mode === 'string' ? s.mode : 'date',
      allDay: typeof s.allDay === 'boolean' ? s.allDay : true,
      hasExactTime: typeof s.hasExactTime === 'boolean' ? s.hasExactTime : false,
      date: typeof s.date === 'string' ? s.date : due ? `${due}T12:00:00` : undefined,
      startTime: typeof s.startTime === 'string' ? s.startTime : undefined,
      endTime: typeof s.endTime === 'string' ? s.endTime : undefined,
      reminderOption: reminder || '不提前',
      repeatOption: repeat || '不重复',
      repeatSummary: typeof s.repeatSummary === 'string' ? s.repeatSummary : repeat || '不重复',
      weeklyDays: [],
      monthlyDays: [],
      yearlyDate: '',
    };
  }
  const tagHints: string[] = [];
  if (Array.isArray(o.tag_hints)) {
    for (const t of o.tag_hints) {
      const s = String(t ?? '').trim();
      if (s && !tagHints.includes(s)) tagHints.push(s.slice(0, 24));
      if (tagHints.length >= 8) break;
    }
  }
  const rewardRaw = o.reward_points;
  let reward_points: number | null = null;
  if (rewardRaw != null && rewardRaw !== '') {
    const n = Number(rewardRaw);
    if (Number.isFinite(n)) reward_points = Math.max(0, Math.min(9999, Math.trunc(n)));
  }
  const confRaw = typeof o.confidence === 'number' ? o.confidence : Number(o.confidence);
  return {
    title: title.slice(0, 50),
    note,
    priority,
    due_ymd: due,
    schedule,
    category_hint:
      typeof o.category_hint === 'string' && o.category_hint.trim()
        ? o.category_hint.trim().slice(0, 40)
        : null,
    tag_hints: tagHints,
    reward_points,
    confidence: Number.isFinite(confRaw) ? Math.max(0, Math.min(1, confRaw)) : 0.5,
  };
}

export async function parseTaskOneLiner(
  options: ParseTaskOneLinerOptions,
): Promise<ParseTaskOneLinerResult> {
  const text = options.text.trim();
  if (!text) return { ok: false, error: '请输入一句话待办', attempts: 0 };
  try {
    const raw = await aiApi.aiTaskParseOneLiner({
      text,
      today_ymd: options.todayYmd?.trim() || undefined,
      category_names: options.categoryNames,
      tag_names: options.tagNames,
    });
    const data = normalizeTaskParseOneLinerPayload(raw);
    if (!data) return { ok: false, error: '未能解析出有效待办', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type SuggestTaskTodayOptions = {
  todayYmd?: string;
  dayBoundary?: string;
  preference?: string;
  tasks: aiApi.TaskAiTaskSummary[];
  frogCandidates?: aiApi.TaskAiFrogCandidateSummary[];
  habits?: aiApi.TaskAiHabitSummary[];
};

export type SuggestTaskTodayResult =
  | { ok: true; data: aiApi.TaskSuggestTodayJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeTaskSuggestTodayPayload(
  raw: unknown,
  allowedTasks: Set<string>,
  allowedHabits: Set<string>,
  allowedFrogs: Set<string>,
): aiApi.TaskSuggestTodayJson {
  const empty: aiApi.TaskSuggestTodayJson = {
    primary_task_ids: [],
    frog_task_id: null,
    habit_ids: [],
    reason: '',
    tips: [],
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return empty;
  const o = raw as Record<string, unknown>;
  const primary: string[] = [];
  const list = o.primary_task_ids ?? o.primaryTaskIds;
  if (Array.isArray(list)) {
    for (const x of list) {
      const id = String(x ?? '').trim();
      if (!id || !allowedTasks.has(id) || primary.includes(id)) continue;
      primary.push(id);
      if (primary.length >= 3) break;
    }
  }
  let frog = String(o.frog_task_id ?? o.frogTaskId ?? '').trim();
  if (frog && !allowedFrogs.has(frog) && !allowedTasks.has(frog)) frog = '';
  const habitIds: string[] = [];
  const hlist = o.habit_ids ?? o.habitIds;
  if (Array.isArray(hlist)) {
    for (const x of hlist) {
      const id = String(x ?? '').trim();
      if (!id || !allowedHabits.has(id) || habitIds.includes(id)) continue;
      habitIds.push(id);
      if (habitIds.length >= 5) break;
    }
  }
  const tips: string[] = [];
  if (Array.isArray(o.tips)) {
    for (const t of o.tips) {
      const s = String(t ?? '').trim();
      if (s) tips.push(s.slice(0, 60));
      if (tips.length >= 4) break;
    }
  }
  return {
    primary_task_ids: primary,
    frog_task_id: frog || null,
    habit_ids: habitIds,
    reason: typeof o.reason === 'string' ? o.reason.trim().slice(0, 200) : '',
    tips,
  };
}

export async function suggestTaskToday(
  options: SuggestTaskTodayOptions,
): Promise<SuggestTaskTodayResult> {
  if (!options.tasks.length && !(options.frogCandidates?.length)) {
    return { ok: false, error: '暂无任务可推荐', attempts: 0 };
  }
  try {
    const raw = await aiApi.aiTaskSuggestToday({
      today_ymd: options.todayYmd?.trim() || undefined,
      day_boundary: options.dayBoundary?.trim() || undefined,
      preference: options.preference?.trim() || undefined,
      tasks: options.tasks,
      frog_candidates: options.frogCandidates,
      habits: options.habits,
    });
    const allowedTasks = new Set(options.tasks.map(t => t.id));
    const allowedHabits = new Set((options.habits ?? []).map(h => h.id));
    const allowedFrogs = new Set([
      ...allowedTasks,
      ...(options.frogCandidates ?? []).map(f => f.id),
    ]);
    const data = normalizeTaskSuggestTodayPayload(raw, allowedTasks, allowedHabits, allowedFrogs);
    if (!data.primary_task_ids.length && !data.frog_task_id && !data.habit_ids.length) {
      return { ok: false, error: '推荐结果无有效任务', attempts: 1, details: raw };
    }
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type BreakdownTaskOptions = {
  title: string;
  note?: string;
  dueYmd?: string;
  projectName?: string;
  existingSubtaskTitles?: string[];
  mode?: 'subtasks' | 'acceptance' | 'both' | string;
  todayYmd?: string;
};

export type BreakdownTaskResult =
  | { ok: true; data: aiApi.TaskBreakdownJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeTaskBreakdownPayload(raw: unknown): aiApi.TaskBreakdownJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  let mode = String(o.mode ?? 'both').trim().toLowerCase();
  if (mode !== 'subtasks' && mode !== 'acceptance' && mode !== 'both') mode = 'both';
  const subtasks: aiApi.TaskBreakdownSubtaskJson[] = [];
  if (Array.isArray(o.subtasks)) {
    for (const row of o.subtasks) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      const title = String(r.title ?? r.name ?? '').trim().slice(0, 50);
      if (!title) continue;
      const item: aiApi.TaskBreakdownSubtaskJson = { title };
      if (r.priority != null && Number.isFinite(Number(r.priority))) {
        item.priority = Math.max(0, Math.min(4, Math.trunc(Number(r.priority))));
      }
      if (r.due_ymd_offset != null && Number.isFinite(Number(r.due_ymd_offset))) {
        item.due_ymd_offset = Math.trunc(Number(r.due_ymd_offset));
      }
      subtasks.push(item);
      if (subtasks.length >= 12) break;
    }
  }
  const acceptance: { text: string }[] = [];
  const rawAcc = o.acceptance_items ?? o.acceptanceItems;
  if (Array.isArray(rawAcc)) {
    for (const row of rawAcc) {
      let text = '';
      if (row && typeof row === 'object') {
        text = String((row as Record<string, unknown>).text ?? '').trim();
      } else {
        text = String(row ?? '').trim();
      }
      if (!text) continue;
      acceptance.push({ text: text.slice(0, 80) });
      if (acceptance.length >= 12) break;
    }
  }
  if (mode === 'subtasks') acceptance.length = 0;
  if (mode === 'acceptance') subtasks.length = 0;
  if (!subtasks.length && !acceptance.length) return null;
  return {
    mode,
    subtasks,
    acceptance_items: acceptance,
    reason: typeof o.reason === 'string' && o.reason.trim() ? o.reason.trim().slice(0, 200) : null,
  };
}

export async function breakdownTask(
  options: BreakdownTaskOptions,
): Promise<BreakdownTaskResult> {
  const title = options.title.trim();
  if (!title) return { ok: false, error: '任务标题为空', attempts: 0 };
  try {
    const raw = await aiApi.aiTaskBreakdown({
      title,
      note: options.note?.trim() || undefined,
      due_ymd: options.dueYmd?.trim() || undefined,
      project_name: options.projectName?.trim() || undefined,
      existing_subtask_titles: options.existingSubtaskTitles,
      mode: options.mode || 'both',
      today_ymd: options.todayYmd?.trim() || undefined,
    });
    const data = normalizeTaskBreakdownPayload(raw);
    if (!data) return { ok: false, error: '未能生成有效拆解', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

// --- 任务 P1 ---

export type ParseTaskScheduleOptions = {
  text: string;
  todayYmd?: string;
  dueYmd?: string;
  schedule?: aiApi.TaskAiScheduleDraft | Record<string, unknown> | null;
};

export type ParseTaskScheduleResult =
  | { ok: true; data: aiApi.TaskParseScheduleJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeTaskParseSchedulePayload(raw: unknown): aiApi.TaskParseScheduleJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (o.ok === false) return null;
  const due =
    typeof o.due_ymd === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(o.due_ymd.trim())
      ? o.due_ymd.trim()
      : null;
  let schedule: aiApi.TaskAiScheduleDraft | null = null;
  if (o.schedule && typeof o.schedule === 'object' && !Array.isArray(o.schedule)) {
    const s = o.schedule as Record<string, unknown>;
    const mode = String(s.mode ?? 'date').toLowerCase() === 'time' ? 'time' : 'date';
    const reminder = String(s.reminderOption ?? s.reminder_option ?? '不提前').trim() || '不提前';
    const repeat = String(s.repeatOption ?? s.repeat_option ?? '不重复').trim() || '不重复';
    schedule = {
      mode,
      allDay: typeof s.allDay === 'boolean' ? s.allDay : true,
      hasExactTime: typeof s.hasExactTime === 'boolean' ? s.hasExactTime : false,
      date: typeof s.date === 'string' ? s.date : undefined,
      startTime: typeof s.startTime === 'string' ? s.startTime : undefined,
      endTime: typeof s.endTime === 'string' ? s.endTime : undefined,
      reminderOption: reminder,
      repeatOption: repeat,
      repeatSummary: typeof s.repeatSummary === 'string' ? s.repeatSummary : repeat,
      weeklyDays: Array.isArray(s.weeklyDays)
        ? s.weeklyDays.map(n => Number(n)).filter(n => Number.isFinite(n))
        : [],
      monthlyDays: Array.isArray(s.monthlyDays)
        ? s.monthlyDays.map(n => Number(n)).filter(n => Number.isFinite(n))
        : [],
      yearlyDate: typeof s.yearlyDate === 'string' ? s.yearlyDate : undefined,
    };
  }
  if (!schedule && !due) return null;
  const conf = Number(o.confidence);
  return {
    ok: true,
    due_ymd: due,
    schedule,
    confidence: Number.isFinite(conf) ? Math.max(0, Math.min(1, conf)) : 0.5,
  };
}

export async function parseTaskSchedule(
  options: ParseTaskScheduleOptions,
): Promise<ParseTaskScheduleResult> {
  const text = options.text.trim();
  if (!text) return { ok: false, error: '请输入一句话日程', attempts: 0 };
  try {
    const raw = await aiApi.aiTaskParseSchedule({
      text,
      today_ymd: options.todayYmd?.trim() || undefined,
      due_ymd: options.dueYmd?.trim() || undefined,
      schedule: options.schedule ?? undefined,
    });
    const data = normalizeTaskParseSchedulePayload(raw);
    if (!data) return { ok: false, error: '无法解析该日程描述', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type ParseTaskFromImageOptions = {
  imageDataUri: string;
  supplementText?: string;
  todayYmd?: string;
};

export type ParseTaskFromImageResult =
  | { ok: true; data: aiApi.TaskParseFromImageJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeTaskParseFromImagePayload(raw: unknown): aiApi.TaskParseFromImageJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const list = o.items ?? o.tasks;
  if (!Array.isArray(list)) return null;
  const items: aiApi.TaskParseFromImageItemJson[] = [];
  for (const row of list) {
    if (!row || typeof row !== 'object') {
      const title = String(row ?? '').trim().slice(0, 50);
      if (!title) continue;
      items.push({ title, priority: 0, due_ymd: null, note: null });
    } else {
      const r = row as Record<string, unknown>;
      const title = String(r.title ?? r.name ?? '').trim().slice(0, 50);
      if (!title) continue;
      const dueRaw = String(r.due_ymd ?? r.due_date ?? '').trim();
      const due = /^\d{4}-\d{2}-\d{2}$/.test(dueRaw) ? dueRaw : null;
      const pri = Number(r.priority);
      items.push({
        title,
        priority: Number.isFinite(pri) ? Math.max(0, Math.min(4, Math.trunc(pri))) : 0,
        due_ymd: due,
        note:
          typeof r.note === 'string' && r.note.trim()
            ? r.note.trim().slice(0, 400)
            : null,
      });
    }
    if (items.length >= 20) break;
  }
  if (!items.length) return null;
  return { items };
}

export async function parseTaskFromImage(
  options: ParseTaskFromImageOptions,
): Promise<ParseTaskFromImageResult> {
  const uri = options.imageDataUri.trim();
  if (!uri) return { ok: false, error: '图片为空', attempts: 0 };
  const { image_base64, image_mime_type } = aiApi.splitImageBase64AndMime(uri);
  if (!image_base64) return { ok: false, error: '无法解析图片数据', attempts: 0 };
  try {
    const raw = await aiApi.aiTaskParseFromImage({
      image_base64,
      image_mime_type,
      supplement_text: options.supplementText?.trim() || undefined,
      today_ymd: options.todayYmd?.trim() || undefined,
    });
    const data = normalizeTaskParseFromImagePayload(raw);
    if (!data) return { ok: false, error: '未能从图中识别出待办', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type ParseTaskHabitOptions = {
  text: string;
  todayYmd?: string;
};

export type ParseTaskHabitResult =
  | { ok: true; data: aiApi.TaskParseHabitJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeTaskParseHabitPayload(raw: unknown): aiApi.TaskParseHabitJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const name = String(o.name ?? o.title ?? '').trim().slice(0, 24);
  if (!name) return null;
  let kind = String(o.habitKind ?? o.habit_kind ?? 'build').trim().toLowerCase();
  if (kind !== 'build' && kind !== 'break' && kind !== 'task') kind = 'build';
  let dailyGoal: number | null = null;
  if (o.daily_goal != null && o.daily_goal !== '') {
    const g = Number(o.daily_goal);
    if (Number.isFinite(g)) dailyGoal = Math.max(1, Math.min(99, Math.trunc(g)));
  } else if (kind === 'build' || kind === 'break') {
    dailyGoal = 1;
  }
  let reminder: aiApi.TaskParseHabitReminderJson | null = null;
  if (o.reminder && typeof o.reminder === 'object' && !Array.isArray(o.reminder)) {
    const rem = o.reminder as Record<string, unknown>;
    if (rem.enabled === false) {
      reminder = { enabled: false };
    } else if (rem.enabled === true) {
      const hour = Number(rem.hour ?? 8);
      const minute = Number(rem.minute ?? 0);
      reminder = {
        enabled: true,
        hour: Number.isFinite(hour) ? Math.max(0, Math.min(23, Math.trunc(hour))) : 8,
        minute: Number.isFinite(minute) ? Math.max(0, Math.min(59, Math.trunc(minute))) : 0,
      };
    }
  }
  let reward: number | null = null;
  if (o.reward_points != null && o.reward_points !== '') {
    const rp = Number(o.reward_points);
    if (Number.isFinite(rp)) reward = Math.max(-9999, Math.min(9999, Math.trunc(rp)));
  }
  return {
    name,
    habitKind: kind,
    daily_goal: dailyGoal,
    reminder,
    reward_points: reward,
    rationale_zh:
      typeof o.rationale_zh === 'string' && o.rationale_zh.trim()
        ? o.rationale_zh.trim().slice(0, 120)
        : null,
  };
}

export async function parseTaskHabit(
  options: ParseTaskHabitOptions,
): Promise<ParseTaskHabitResult> {
  const text = options.text.trim();
  if (!text) return { ok: false, error: '请输入一句话习惯', attempts: 0 };
  try {
    const raw = await aiApi.aiTaskParseHabit({
      text,
      today_ymd: options.todayYmd?.trim() || undefined,
    });
    const data = normalizeTaskParseHabitPayload(raw);
    if (!data) return { ok: false, error: '未能解析出习惯名称', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type TaskOverviewInsightsOptions = {
  insightCounts?: Record<string, number | string | null>;
  completionCounts7d?: number;
  completionCounts14d?: number;
  openTasks?: aiApi.TaskAiTaskSummary[];
  reopenCount?: number;
  todayYmd?: string;
};

export type TaskOverviewInsightsResult =
  | { ok: true; data: aiApi.TaskOverviewInsightsJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeTaskOverviewInsightsPayload(
  raw: unknown,
  allowedIds: Set<string>,
): aiApi.TaskOverviewInsightsJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const insights: aiApi.TaskOverviewInsightItemJson[] = [];
  if (Array.isArray(o.insights)) {
    for (const row of o.insights) {
      if (!row || typeof row !== 'object') continue;
      const r = row as Record<string, unknown>;
      const title = String(r.title ?? '').trim().slice(0, 40);
      const body = String(r.body ?? r.text ?? '').trim().slice(0, 200);
      if (!title || !body) continue;
      insights.push({ title, body });
      if (insights.length >= 3) break;
    }
  }
  const suggestion = typeof o.suggestion === 'string' ? o.suggestion.trim().slice(0, 120) : '';
  const focus: string[] = [];
  const rawFocus = o.focus_task_ids ?? o.focusTaskIds;
  if (Array.isArray(rawFocus)) {
    for (const x of rawFocus) {
      const id = String(x ?? '').trim();
      if (!id || !allowedIds.has(id) || focus.includes(id)) continue;
      focus.push(id);
      if (focus.length >= 5) break;
    }
  }
  if (!insights.length && !suggestion && !focus.length) return null;
  return { insights, suggestion, focus_task_ids: focus };
}

export async function analyzeTaskOverviewInsights(
  options: TaskOverviewInsightsOptions,
): Promise<TaskOverviewInsightsResult> {
  try {
    const openTasks = options.openTasks ?? [];
    const raw = await aiApi.aiTaskOverviewInsights({
      insight_counts: options.insightCounts,
      completion_counts_7d: options.completionCounts7d,
      completion_counts_14d: options.completionCounts14d,
      open_tasks: openTasks,
      reopen_count: options.reopenCount,
      today_ymd: options.todayYmd?.trim() || undefined,
    });
    const allowed = new Set(openTasks.map(t => t.id));
    const data = normalizeTaskOverviewInsightsPayload(raw, allowed);
    if (!data) return { ok: false, error: '未能生成有效洞察', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type PlanTaskProjectOptions = {
  projectName: string;
  description?: string;
  dueYmd?: string;
  existingTopTitles?: string[];
  todayYmd?: string;
};

export type PlanTaskProjectResult =
  | { ok: true; data: aiApi.TaskPlanProjectJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeTaskPlanProjectPayload(raw: unknown): aiApi.TaskPlanProjectJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const list = o.milestones ?? o.phases;
  if (!Array.isArray(list)) return null;
  const milestones: aiApi.TaskPlanProjectMilestoneJson[] = [];
  for (const row of list) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    const title = String(r.title ?? r.name ?? '').trim().slice(0, 50);
    if (!title) continue;
    const children: string[] = [];
    const rawCh = r.children_titles ?? r.children ?? r.subtasks;
    if (Array.isArray(rawCh)) {
      for (const c of rawCh) {
        let ct = '';
        if (c && typeof c === 'object') {
          ct = String((c as Record<string, unknown>).title ?? '').trim();
        } else {
          ct = String(c ?? '').trim();
        }
        if (ct && !children.includes(ct)) children.push(ct.slice(0, 50));
        if (children.length >= 8) break;
      }
    }
    const item: aiApi.TaskPlanProjectMilestoneJson = { title, children_titles: children };
    if (r.priority != null && Number.isFinite(Number(r.priority))) {
      item.priority = Math.max(0, Math.min(4, Math.trunc(Number(r.priority))));
    }
    milestones.push(item);
    if (milestones.length >= 8) break;
  }
  if (!milestones.length) return null;
  return { milestones };
}

export async function planTaskProject(
  options: PlanTaskProjectOptions,
): Promise<PlanTaskProjectResult> {
  const projectName = options.projectName.trim();
  if (!projectName) return { ok: false, error: '项目名为空', attempts: 0 };
  try {
    const raw = await aiApi.aiTaskPlanProject({
      project_name: projectName,
      description: options.description?.trim() || undefined,
      due_ymd: options.dueYmd?.trim() || undefined,
      existing_top_titles: options.existingTopTitles,
      today_ymd: options.todayYmd?.trim() || undefined,
    });
    const data = normalizeTaskPlanProjectPayload(raw);
    if (!data) return { ok: false, error: '未能生成有效里程碑', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

// --- 任务 P2 ---

export type AnalyzeTaskCommentOptions = {
  title: string;
  note?: string;
  status?: string;
  subtaskDoneRatio?: number;
  overdueDays?: number;
  todayYmd?: string;
};

export type AnalyzeTaskCommentResult =
  | { ok: true; data: aiApi.TaskCommentJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeTaskCommentPayload(raw: unknown): aiApi.TaskCommentJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const comment = String(o.comment ?? o.suggestion ?? o.text ?? '')
    .trim()
    .replace(/^(AI|短评|点评|建议|下一步)[：:\s]*/i, '')
    .slice(0, 160);
  if (!comment) return null;
  return { comment };
}

export async function analyzeTaskComment(
  options: AnalyzeTaskCommentOptions,
): Promise<AnalyzeTaskCommentResult> {
  const title = options.title.trim();
  if (!title) return { ok: false, error: '标题为空', attempts: 0 };
  try {
    const raw = await aiApi.aiTaskComment({
      title,
      note: options.note?.trim() || undefined,
      status: options.status?.trim() || undefined,
      subtask_done_ratio:
        typeof options.subtaskDoneRatio === 'number' && Number.isFinite(options.subtaskDoneRatio)
          ? Math.max(0, Math.min(1, options.subtaskDoneRatio))
          : undefined,
      overdue_days:
        typeof options.overdueDays === 'number' && Number.isFinite(options.overdueDays)
          ? Math.max(0, Math.trunc(options.overdueDays))
          : undefined,
      today_ymd: options.todayYmd?.trim() || undefined,
    });
    const data = normalizeTaskCommentPayload(raw);
    if (!data) return { ok: false, error: '未能生成有效短评', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type AnalyzeTaskHabitNudgeOptions = {
  habits: aiApi.TaskAiHabitSummary[];
  boundTaskIds?: string[];
  todayYmd?: string;
};

export type AnalyzeTaskHabitNudgeResult =
  | { ok: true; data: aiApi.TaskHabitNudgeJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

function normalizeTaskHabitNudgePayload(
  raw: unknown,
  allowed: Set<string>,
): aiApi.TaskHabitNudgeJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  const tips: string[] = [];
  const rawTips = o.tips ?? o.suggestions;
  if (Array.isArray(rawTips)) {
    for (const t of rawTips) {
      const s = String(t ?? '').trim().slice(0, 80);
      if (s && !tips.includes(s)) tips.push(s);
      if (tips.length >= 4) break;
    }
  }
  const habitIds: string[] = [];
  const rawIds = o.habit_ids ?? o.habits;
  if (Array.isArray(rawIds)) {
    for (const x of rawIds) {
      let id = '';
      if (x && typeof x === 'object') id = String((x as Record<string, unknown>).id ?? '').trim();
      else id = String(x ?? '').trim();
      if (id && allowed.has(id) && !habitIds.includes(id)) habitIds.push(id);
      if (habitIds.length >= 5) break;
    }
  }
  if (!tips.length && !habitIds.length) return null;
  return { tips, habit_ids: habitIds };
}

export async function analyzeTaskHabitNudge(
  options: AnalyzeTaskHabitNudgeOptions,
): Promise<AnalyzeTaskHabitNudgeResult> {
  const habits = options.habits.filter(h => h.id?.trim() && h.name?.trim());
  if (!habits.length) return { ok: false, error: '习惯摘要为空', attempts: 0 };
  try {
    const raw = await aiApi.aiTaskHabitNudge({
      today_ymd: options.todayYmd?.trim() || undefined,
      habits,
      bound_task_ids: options.boundTaskIds,
    });
    const allowed = new Set(habits.map(h => h.id));
    const data = normalizeTaskHabitNudgePayload(raw, allowed);
    if (!data) return { ok: false, error: '未能生成补打建议', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

export type ParseTaskFilterOptions = {
  text: string;
  todayYmd?: string;
  tagNames?: string[];
};

export type ParseTaskFilterResult =
  | { ok: true; data: aiApi.TaskParseFilterJson; rawContent: string; attempts: number }
  | { ok: false; error: string; attempts: number; httpStatus?: number; details?: unknown };

const TASK_DATE_PRESETS = new Set(['today', 'tomorrow', 'week', 'month', 'year']);
const TASK_LONG_TERMS = new Set(['all', 'yes', 'no']);
const TASK_ENTITY_SCOPES = new Set(['all', 'project', 'task']);

function normalizeTaskParseFilterPayload(
  raw: unknown,
  allowedTagNames: Set<string>,
): aiApi.TaskParseFilterJson | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (o.ok === false) return null;
  const search = String(o.search ?? o.query ?? '').trim().slice(0, 60);
  const dpRaw = String(o.date_preset ?? o.datePreset ?? '')
    .trim()
    .toLowerCase();
  const date_preset = TASK_DATE_PRESETS.has(dpRaw)
    ? (dpRaw as aiApi.TaskParseFilterJson['date_preset'])
    : null;
  const priorities: number[] = [];
  const rawP = o.priorities ?? o.priority;
  if (Array.isArray(rawP)) {
    for (const x of rawP) {
      const n = Math.trunc(Number(x));
      if (n >= 1 && n <= 4 && !priorities.includes(n)) priorities.push(n);
    }
  } else if (rawP != null && rawP !== '') {
    const n = Math.trunc(Number(rawP));
    if (n >= 1 && n <= 4) priorities.push(n);
  }
  const tag_hints: string[] = [];
  const rawTags = o.tag_hints ?? o.tags;
  if (Array.isArray(rawTags)) {
    for (const t of rawTags) {
      let name = String(t ?? '').trim().slice(0, 24);
      if (!name) continue;
      if (allowedTagNames.size > 0 && !allowedTagNames.has(name)) {
        const hit = [...allowedTagNames].find(a => a.toLowerCase() === name.toLowerCase());
        if (!hit) continue;
        name = hit;
      }
      if (!tag_hints.includes(name)) tag_hints.push(name);
      if (tag_hints.length >= 8) break;
    }
  }
  const ltRaw = String(o.long_term ?? o.longTerm ?? 'all')
    .trim()
    .toLowerCase();
  const long_term = TASK_LONG_TERMS.has(ltRaw) ? ltRaw : 'all';
  const esRaw = String(o.entity_scope ?? o.entityScope ?? 'all')
    .trim()
    .toLowerCase();
  const entity_scope = TASK_ENTITY_SCOPES.has(esRaw) ? esRaw : 'all';
  const conf = Number(o.confidence);
  const confidence = Number.isFinite(conf) ? Math.max(0, Math.min(1, conf)) : 0.5;
  if (
    !search &&
    !date_preset &&
    !priorities.length &&
    !tag_hints.length &&
    long_term === 'all' &&
    entity_scope === 'all'
  ) {
    return null;
  }
  return {
    ok: true,
    search,
    date_preset,
    priorities,
    tag_hints,
    long_term,
    entity_scope,
    confidence,
  };
}

export async function parseTaskFilter(
  options: ParseTaskFilterOptions,
): Promise<ParseTaskFilterResult> {
  const text = options.text.trim();
  if (!text) return { ok: false, error: '请输入筛选描述', attempts: 0 };
  try {
    const tagNames = (options.tagNames ?? []).map(n => n.trim()).filter(Boolean);
    const raw = await aiApi.aiTaskParseFilter({
      text,
      today_ymd: options.todayYmd?.trim() || undefined,
      tag_names: tagNames.length ? tagNames : undefined,
    });
    const data = normalizeTaskParseFilterPayload(raw, new Set(tagNames));
    if (!data) return { ok: false, error: '无法映射到现有筛选，请手选', attempts: 1, details: raw };
    return { ok: true, data, rawContent: JSON.stringify(raw), attempts: 1 };
  } catch (e) {
    const err = mapApiError(e);
    return { ok: false, error: err.error, attempts: 1, httpStatus: err.httpStatus, details: err.details };
  }
}

// --- 我的页 P0 ---
