/** 与 composer 艾森豪威尔矩阵同形；类型留在数据层，避免 repository → components */
export type SavingsPlanPriorityKey =
  | 'urgent-important'
  | 'urgent-not-important'
  | 'not-urgent-important'
  | 'not-urgent-not-important';

export type SavingsPlanExtraPayload = {
  priority?: SavingsPlanPriorityKey;
  /** 历史关联字段：心愿单已下线，仅兼容旧 extra_data */
  wish_item_id?: string;
};

const VALID_PRIORITIES: SavingsPlanPriorityKey[] = [
  'urgent-important',
  'urgent-not-important',
  'not-urgent-important',
  'not-urgent-not-important',
];

export function parseSavingsPlanExtra(raw: string | null | undefined): SavingsPlanExtraPayload | null {
  if (!raw?.trim()) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
    const o = parsed as Record<string, unknown>;
    const extra: SavingsPlanExtraPayload = {};
    const priority = o.priority;
    if (typeof priority === 'string' && VALID_PRIORITIES.includes(priority as SavingsPlanPriorityKey)) {
      extra.priority = priority as SavingsPlanPriorityKey;
    }
    const wish_item_id =
      typeof o.wish_item_id === 'string' && o.wish_item_id.trim() ? o.wish_item_id.trim() : undefined;
    if (wish_item_id) extra.wish_item_id = wish_item_id;
    return Object.keys(extra).length > 0 ? extra : {};
  } catch {
    return null;
  }
}

export function serializeSavingsPlanExtra(extra: SavingsPlanExtraPayload | null | undefined): string | null {
  if (!extra) return null;
  const payload: Record<string, string> = {};
  if (extra.priority) payload.priority = extra.priority;
  if (extra.wish_item_id?.trim()) payload.wish_item_id = extra.wish_item_id.trim();
  return Object.keys(payload).length > 0 ? JSON.stringify(payload) : null;
}

export function mergeSavingsPlanExtra(
  raw: string | null | undefined,
  patch: Partial<SavingsPlanExtraPayload> & { wish_item_id?: string | '' },
): string | null {
  const base = parseSavingsPlanExtra(raw) ?? {};
  const next: SavingsPlanExtraPayload = { ...base };
  if ('priority' in patch) {
    if (patch.priority) next.priority = patch.priority;
    else delete next.priority;
  }
  if ('wish_item_id' in patch) {
    const id = patch.wish_item_id?.trim();
    if (id) next.wish_item_id = id;
    else delete next.wish_item_id;
  }
  return serializeSavingsPlanExtra(next);
}

export function getSavingsWishItemIdFromExtra(raw: string | null | undefined): string | null {
  return parseSavingsPlanExtra(raw)?.wish_item_id ?? null;
}

export function setSavingsWishItemIdInExtra(raw: string | null | undefined, wishId: string | null): string | null {
  return mergeSavingsPlanExtra(raw, { wish_item_id: wishId ?? '' });
}

export function priorityLabel(key: SavingsPlanPriorityKey): string {
  switch (key) {
    case 'urgent-important':
      return '紧急重要';
    case 'urgent-not-important':
      return '紧急不重要';
    case 'not-urgent-important':
      return '不紧急重要';
    default:
      return '不紧急不重要';
  }
}
