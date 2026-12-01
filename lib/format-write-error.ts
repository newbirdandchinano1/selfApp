/**
 * 写入失败文案薄包装（挂 app-feedback，非独立公共工具目录）。
 * 实现等同 `toUserMessage`。
 */
import { toUserMessage } from '@/lib/app-feedback/to-user-message';

export function formatWriteError(error: unknown, fallback = '请稍后重试。'): string {
  return toUserMessage(error, fallback);
}

