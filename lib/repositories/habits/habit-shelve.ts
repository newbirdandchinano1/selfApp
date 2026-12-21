/**
 * 习惯「搁置」：不删除，仅从任务主页打卡列表隐藏；打卡管理仍可恢复。
 * 存于 habits.extra_data.habitShelved。
 */

function parseExtraRecord(extraData: string | null | undefined): Record<string, unknown> {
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

/** 习惯是否已搁置（主页列表应隐藏） */
export function isHabitShelved(extraData: string | null | undefined): boolean {
  return parseExtraRecord(extraData).habitShelved === true;
}

/** 写回搁置标记；false 时移除字段 */
export function mergeHabitShelved(
  extraData: string | null | undefined,
  shelved: boolean,
): string {
  const base = parseExtraRecord(extraData);
  if (shelved) {
    base.habitShelved = true;
  } else {
    delete base.habitShelved;
  }
  return JSON.stringify(base);
}
