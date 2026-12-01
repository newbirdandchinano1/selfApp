/**
 * 青蛙指派 · extra_data 纯解析/合并（4.B.4 公共层）。
 * API/SQLite 写入见 `@/lib/frog-assignment-persist`。
 */

const YMD_RE = /^\d{4}-\d{2}-\d{2}$/;

function parseTaskExtraObject(extraData: string | null): Record<string, unknown> {
  if (!extraData) return {};
  try {
    const parsed = JSON.parse(extraData) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return {};
  } catch {
    return {};
  }
}

function normalizeYmd(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return YMD_RE.test(trimmed) ? trimmed : null;
}

/**
 * 读取全部青蛙指派日。
 * 兼容旧数据（仅 frogAssignedOn）与多日数据（frogAssignedDates + frogAssignedOn）。
 */
export function getFrogAssignedDates(extraData: string | null): string[] {
  const parsed = parseTaskExtraObject(extraData);
  const dates = new Set<string>();
  if (Array.isArray(parsed.frogAssignedDates)) {
    for (const item of parsed.frogAssignedDates) {
      const ymd = normalizeYmd(item);
      if (ymd) dates.add(ymd);
    }
  }
  const single = normalizeYmd(parsed.frogAssignedOn);
  if (single) dates.add(single);
  return [...dates].sort();
}

export function isFrogAssignedOn(extraData: string | null, ymd: string): boolean {
  const target = normalizeYmd(ymd);
  if (!target) return false;
  return getFrogAssignedDates(extraData).includes(target);
}

/**
 * 今日及以后的青蛙指派日。
 * 列表徽章 / 叶子标记只用此集合，避免「以前指派未完成」在列表里残留。
 * 历史指派日仍保留在 extra_data（供日程过期滞留等），不在此清除。
 */
export function getActiveFrogAssignedDates(extraData: string | null, todayYmd: string): string[] {
  const today = normalizeYmd(todayYmd);
  if (!today) return [];
  return getFrogAssignedDates(extraData).filter(d => d >= today);
}

/** 是否仍有「生效中」的青蛙指派（今日或未来） */
export function hasActiveFrogAssignment(extraData: string | null, todayYmd: string): boolean {
  return getActiveFrogAssignedDates(extraData, todayYmd).length > 0;
}

/** 是否已有任意青蛙指派日（今日/明日/更远均算「已指派」） */
export function hasFrogAssignment(extraData: string | null | undefined): boolean {
  return getFrogAssignedDates(extraData ?? null).length > 0;
}

/** 已指派的项目/任务不可再挂子任务时的提示文案 */
export function frogAssignedBlocksChildMessage(kind: 'project' | 'task'): string {
  return kind === 'project'
    ? '项目已指派到日程，不能再新增任务。请先取消指派。'
    : '任务已指派到日程，不能再新增子任务。请先取消指派。';
}

function writeFrogAssignedDates(extraData: string | null, dates: string[]): string | null {
  const current = parseTaskExtraObject(extraData);
  const { frogAssignedOn: _a, frogAssignedDates: _b, ...rest } = current;
  const sorted = [...new Set(dates.map(d => d.trim()).filter(d => YMD_RE.test(d)))].sort();
  if (sorted.length === 0) {
    return Object.keys(rest).length === 0 ? null : JSON.stringify(rest);
  }
  // frogAssignedOn 保留为「最近一日」供旧接口区间筛选；完整列表在 frogAssignedDates
  const payload: Record<string, unknown> = {
    ...rest,
    frogAssignedOn: sorted[sorted.length - 1],
  };
  if (sorted.length > 1) {
    payload.frogAssignedDates = sorted;
  }
  return JSON.stringify(payload);
}

/** 合并指派日到 extra_data（累加，不覆盖已有指派日） */
export function mergeFrogAssignedOn(extraData: string | null, frogAssignedOn: string): string {
  const ymd = normalizeYmd(frogAssignedOn);
  if (!ymd) {
    const current = parseTaskExtraObject(extraData);
    return JSON.stringify({ ...current, frogAssignedOn });
  }
  const dates = getFrogAssignedDates(extraData);
  if (!dates.includes(ymd)) dates.push(ymd);
  return writeFrogAssignedDates(extraData, dates) ?? JSON.stringify({ frogAssignedOn: ymd });
}

/** @deprecated 显式单日替换；常规指派请用 mergeFrogAssignedOn（可同时保留今天与明天） */
export function replaceFrogAssignedOn(extraData: string | null, frogAssignedOn: string): string {
  const ymd = normalizeYmd(frogAssignedOn);
  if (!ymd) {
    const current = parseTaskExtraObject(extraData);
    return JSON.stringify({ ...current, frogAssignedOn });
  }
  return writeFrogAssignedDates(extraData, [ymd]) ?? JSON.stringify({ frogAssignedOn: ymd });
}

/** 移除某一指派日；无剩余则清除全部青蛙指派字段 */
export function removeFrogAssignedOn(extraData: string | null, ymd: string): string | null {
  const target = normalizeYmd(ymd);
  if (!target) return clearFrogAssignedOn(extraData);
  const next = getFrogAssignedDates(extraData).filter(d => d !== target);
  return writeFrogAssignedDates(extraData, next);
}

/** 从任务/项目 extra_data 中移除全部青蛙指派标记 */
export function clearFrogAssignedOn(extraData: string | null): string | null {
  if (!extraData) return null;
  try {
    const parsed = JSON.parse(extraData) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return extraData;
    if (!('frogAssignedOn' in parsed) && !('frogAssignedDates' in parsed)) return extraData;
    const { frogAssignedOn: _removed, frogAssignedDates: _dates, ...rest } = parsed;
    return Object.keys(rest).length === 0 ? null : JSON.stringify(rest);
  } catch {
    return extraData;
  }
}

/**
 * 清除项目青蛙指派与当日会话标记。
 * 已指派项目应禁止新增任务；此函数仅作「项目已有任务」时的落库保洁。
 */
export function clearProjectFrogFields(extraData: string | null): string | null {
  if (!extraData) return null;
  try {
    const parsed = JSON.parse(extraData) as Record<string, unknown>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return extraData;
    if (
      !('frogAssignedOn' in parsed) &&
      !('frogAssignedDates' in parsed) &&
      !('frogSessionCompletedOn' in parsed)
    ) {
      return extraData;
    }
    const {
      frogAssignedOn: _a,
      frogAssignedDates: _dates,
      frogSessionCompletedOn: _b,
      ...rest
    } = parsed;
    return Object.keys(rest).length === 0 ? null : JSON.stringify(rest);
  } catch {
    return extraData;
  }
}

/** @deprecated 优先用 isFrogAssignedOn / getFrogAssignedDates；返回最近指派日（兼容旧调用） */
export function getFrogAssignedOn(extraData: string | null): string {
  const dates = getFrogAssignedDates(extraData);
  return dates.length > 0 ? dates[dates.length - 1]! : '';
}
