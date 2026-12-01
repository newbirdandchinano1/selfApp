/**
 * notifications 域公共出口（3.C.6）。
 * 业务层优先 `from '@/lib/repositories/notifications'`；域内禁止经本 index 互引。
 */

export type {
  NotificationModuleTab,
  NotificationInboxSource,
  NotificationInboxRow,
  UpsertInboxFromNotificationInput,
  ListInboxOptions,
  UnreadCountByModuleTab,
} from './notification-inbox.types';

export type { RemoteInboxMirrorItem } from './notification-inbox';
export {
  ensureNotificationInboxTable,
  upsertInboxFromNotification,
  markReadByDedupeKey,
  markReadById,
  markAllRead,
  listInbox,
  countUnreadByModuleTab,
  pruneInbox,
  getInboxByDedupeKey,
  remoteInboxDedupeKey,
  replaceRemoteInboxMirror,
  getUnreadSourceSnapshot,
  acknowledgeInboxSources,
  NOTIFICATION_INBOX_MAX_ROWS,
  NOTIFICATION_INBOX_READ_RETENTION_DAYS,
  pickInboxIdsToPrune,
} from './notification-inbox';
