/**
 * 本地通知收件箱变更广播（角标 / 消息列表刷新）。
 * emit 做短 throttle，避免强提醒连发刷 UI。
 */
import { throttleLeading } from '@/lib/timing';

type Listener = () => void;

const listeners = new Set<Listener>();
const EMIT_THROTTLE_MS = 100;

function flushEmit(): void {
  for (const listener of listeners) {
    try {
      listener();
    } catch (e) {
      console.warn('[notification-inbox] listener failed', e);
    }
  }
}

const emitThrottled = throttleLeading(flushEmit, EMIT_THROTTLE_MS);

export function subscribeNotificationInboxChanged(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** 写库成功后调用；100ms 内多次合并为一次 */
export function emitNotificationInboxChanged(): void {
  emitThrottled();
}

/** 测试用：立刻广播并清空 throttle */
export function emitNotificationInboxChangedNow(): void {
  emitThrottled.cancel();
  flushEmit();
}
