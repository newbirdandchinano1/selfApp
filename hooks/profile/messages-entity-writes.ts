/**
 * 消息页数据门面（2.I.8）。
 * inbox / feed Hook 经此读写本地收件箱与远程资讯，不再直连 repository / remote-inbox API。
 */
import {
  clearAllNotifications,
  deleteNotificationById,
  loadInboxByDedupeKey,
  loadNotificationInbox,
  markAllNotificationsRead,
  markNotificationReadByDedupeKey,
  markNotificationReadById,
  subscribeNotificationInboxChanged,
  type NotificationInboxRow,
} from '@/hooks/notifications/notification-center-entity-writes';
import {
  fetchRemoteInboxPage,
  markAllRemoteInboxRead,
  markRemoteInboxRead,
  type RemoteInboxItem,
  type RemoteInboxPage,
} from '@/hooks/bridges/api/remote-inbox';

export type { NotificationInboxRow, RemoteInboxItem, RemoteInboxPage };

export {
  clearAllNotifications,
  deleteNotificationById,
  loadInboxByDedupeKey,
  loadNotificationInbox,
  markAllNotificationsRead,
  markNotificationReadByDedupeKey,
  markNotificationReadById,
  subscribeNotificationInboxChanged,
};

export async function loadRemoteInboxPage(
  ...args: Parameters<typeof fetchRemoteInboxPage>
): Promise<RemoteInboxPage> {
  return fetchRemoteInboxPage(...args);
}

export async function markRemoteFeedItemRead(
  ...args: Parameters<typeof markRemoteInboxRead>
): Promise<Awaited<ReturnType<typeof markRemoteInboxRead>>> {
  return markRemoteInboxRead(...args);
}

export async function markAllRemoteFeedRead(
  ...args: Parameters<typeof markAllRemoteInboxRead>
): Promise<Awaited<ReturnType<typeof markAllRemoteInboxRead>>> {
  return markAllRemoteInboxRead(...args);
}
