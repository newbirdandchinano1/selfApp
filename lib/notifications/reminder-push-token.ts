/**
 * 远程 Expo Push 已停用：系统栏一律本机 DATE，后端只写 reminder_inbox。
 * 保留空实现，避免旧 bridge / 调用方 import 炸掉。
 */

/** @deprecated 远程推送已移除，恒为 false */
export async function isReminderPushDeliveryReady(): Promise<boolean> {
  return false;
}

/** @deprecated 远程推送已移除，恒为 false */
export async function registerReminderPushToken(): Promise<boolean> {
  return false;
}
