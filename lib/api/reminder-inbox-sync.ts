/**
 * 服务端 reminder_inbox → 本地 notification_inbox（source=local）。
 * 启动 / 回前台 / 收到推送时拉取；本地已读回写服务端。
 */
import {
  apiFetchReminderInbox,
  apiMarkAllReminderInboxRead,
  apiMarkReminderInboxRead,
  type ReminderInboxItemDto,
} from '@/lib/api/endpoints/reminders';
import { AppSettingKey, getAppSetting, setAppSetting } from '@/lib/app-settings-store';
import {
  getInboxByDedupeKey,
  getInboxClearedAt,
  isInboxDeliveryDismissed,
  markReadByDedupeKey,
  upsertInboxFromNotification,
} from '@/lib/repositories/notifications/notification-inbox';

let syncInFlight: Promise<number> | null = null;

async function getUpdatedSince(): Promise<string | null> {
  try {
    const raw = await getAppSetting<string>(AppSettingKey.reminderInboxUpdatedSince);
    const t = typeof raw === 'string' ? raw.trim() : '';
    return t || null;
  } catch {
    return null;
  }
}

async function setUpdatedSince(iso: string): Promise<void> {
  try {
    await setAppSetting(AppSettingKey.reminderInboxUpdatedSince, iso);
  } catch {
    /* ignore */
  }
}

function payloadRecord(payload: unknown): Record<string, unknown> {
  if (payload && typeof payload === 'object' && !Array.isArray(payload)) {
    return payload as Record<string, unknown>;
  }
  return {};
}

async function applyRemoteItem(item: ReminderInboxItemDto): Promise<void> {
  // 一键清除后：createdAt ≤ 水位的历史项不再回写本地列表（新送达会换新 createdAt）。
  const clearedAt = await getInboxClearedAt();
  if (clearedAt) {
    const createdMs = Date.parse(item.createdAt);
    const clearedMs = Date.parse(clearedAt);
    if (
      Number.isFinite(createdMs) &&
      Number.isFinite(clearedMs) &&
      createdMs <= clearedMs
    ) {
      return;
    }
  }

  // 单条左滑删除：同一次送达不再回写（重新派发会换新 createdAt）。
  if (await isInboxDeliveryDismissed(item.dedupeKey, item.createdAt)) {
    return;
  }

  const data = {
    ...payloadRecord(item.payload),
    type: payloadRecord(item.payload).type ?? item.category,
    category: item.category,
    baseIdentifier: item.dedupeKey,
    serverReminderInboxId: item.id,
  };

  // upsert 会强制 read_at=NULL；先记下本地已读，避免「cursor 边界重复拉取」把已读冲掉。
  // 同一次送达（createdAt 相同）且服务端仍未读 → 保留本地已读并回写愈合。
  // 重新派发会刷新 createdAt + 清服务端已读 → 应重新未读。
  const prev = await getInboxByDedupeKey(item.dedupeKey);
  const localWasRead = !!(prev?.readAt && String(prev.readAt).trim());
  const sameDelivery =
    !!prev?.createdAt &&
    !!item.createdAt &&
    String(prev.createdAt) === String(item.createdAt);

  await upsertInboxFromNotification({
    dedupeKey: item.dedupeKey,
    category: item.category,
    title: item.title,
    body: item.body,
    data,
    createdAt: item.createdAt,
    source: 'local',
  });

  if (item.readAt) {
    await markReadByDedupeKey(item.dedupeKey, { skipServerMirror: true });
    return;
  }

  if (localWasRead && sameDelivery) {
    await markReadByDedupeKey(item.dedupeKey, { skipServerMirror: true });
    void mirrorReminderInboxReadToServer({ dedupeKey: item.dedupeKey });
  }
}

/**
 * 增量拉取服务端提醒收件箱并写入本地。
 * @returns 本次写入条数
 */
export async function syncReminderInboxFromServer(): Promise<number> {
  if (syncInFlight) return syncInFlight;

  syncInFlight = (async () => {
    let written = 0;
    let cursor: string | null = null;
    let maxUpdated: string | null = await getUpdatedSince();
    const updatedSince = maxUpdated;
    let pages = 0;

    try {
      do {
        const page = await apiFetchReminderInbox({
          cursor,
          limit: 100,
          updatedSince,
        });
        for (const item of page.items ?? []) {
          try {
            await applyRemoteItem(item);
            written += 1;
            if (!maxUpdated || item.updatedAt > maxUpdated) {
              maxUpdated = item.updatedAt;
            }
          } catch (e) {
            if (__DEV__) console.warn('[reminder-inbox-sync] apply failed', item.dedupeKey, e);
          }
        }
        cursor = page.nextCursor;
        pages += 1;
      } while (cursor && pages < 20);

      if (maxUpdated) await setUpdatedSince(maxUpdated);
    } catch (e) {
      if (__DEV__) console.warn('[reminder-inbox-sync] pull failed', e);
    } finally {
      syncInFlight = null;
    }
    return written;
  })();

  return syncInFlight;
}

/** 本地标已读后回写服务端。 */
export async function mirrorReminderInboxReadToServer(params: {
  dedupeKey?: string | null;
  serverId?: string | null;
}): Promise<void> {
  const dedupeKey = String(params.dedupeKey ?? '').trim();
  const id = String(params.serverId ?? '').trim();
  if (!dedupeKey && !id) return;
  // 资讯 remote: 键不会出现在 reminder_inbox
  if (dedupeKey.startsWith('remote:')) return;
  try {
    await apiMarkReminderInboxRead({
      dedupeKey: dedupeKey || undefined,
      id: id || undefined,
    });
  } catch (e) {
    // 仅本地存在的提醒 / 已清理行：404「提醒不存在」属预期，勿刷屏
    const status = (e as { httpStatus?: number } | null)?.httpStatus;
    const msg = e instanceof Error ? e.message : String(e);
    if (status === 404 || /不存在/.test(msg)) return;
    if (__DEV__) console.warn('[reminder-inbox-sync] mark read failed', e);
  }
}

export async function mirrorReminderInboxMarkAllReadToServer(): Promise<void> {
  try {
    await apiMarkAllReminderInboxRead();
  } catch (e) {
    if (__DEV__) console.warn('[reminder-inbox-sync] mark all read failed', e);
  }
}
