/**
 * notifications 域 UI public 出口（6.B.5 / 6.C.1）。
 * Screen / hooks/notifications / notification-router / repo index 为跨域入口；
 * 本 barrel 暴露频道详情可复用 chrome；pane 内脏勿跨域深挖。
 */

export { MessagesHeaderEntry } from './messages-header-entry';
export type { MessagesHeaderEntryProps } from './messages-header-entry';
export { NotificationRouter } from './notification-router';
export {
  NotificationChannelDetailAppBar,
  NotificationChannelEnableToggle,
  NotificationChannelTimePickerModal,
} from './notification-channel-detail-chrome';
export type {
  NotificationChannelTimePickerKind,
  NotificationChannelTimePickerTarget,
} from './notification-channel-detail-shared';
