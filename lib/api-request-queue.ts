/**
 * API 请求全局并发闸门：避免反复切页时 in-flight 无限堆积打满后端 / SQLite。
 *
 * 写仍优先于读（脏数据要尽快上云），但为读保留槽位，避免启动推送 / 大量
 * pending_create 把槽占满导致任务页 / 财务页 GET 永远排不上、骨架屏卡死。
 *
 * Phase 3：MAX_IN_FLIGHT=6 + RESERVED_READ_SLOTS=4（有读时写最多占 2）。
 * 依赖后端 Phase 2（habits/heatmap 已瘦）+ userMax≥6；若 429 升高先降回 4。
 * Phase 0：DEV 下排队等待 ≥50ms 时打轻量日志，便于还原「谁排队」。
 */

export type ApiRequestKind = 'read' | 'write';

export type ApiRequestPriority = 'high' | 'normal' | 'low';

export type EnqueueApiRequestOptions = {
  kind?: ApiRequestKind;
  /** 仅对读生效；写一律 normal 排队（写仍整体优先于读） */
  priority?: ApiRequestPriority;
};

export class ApiRequestQueueFullError extends Error {
  readonly code = 'API_REQUEST_QUEUE_FULL';
  constructor(message = 'API 请求排队已满，请稍后重试') {
    super(message);
    this.name = 'ApiRequestQueueFullError';
  }
}

/**
 * Phase 3：提到 6。依赖后端 Phase 2；若 429 升高先降回 4。
 * 后端单用户默认同步到 6（API_USER_CONCURRENCY_MAX）；多端靠桌面错峰让出。
 */
const MAX_IN_FLIGHT = 6;
/**
 * 有读在排队或飞行中时，至少留这么多槽给读（有读时写最多占 2）。
 */
const RESERVED_READ_SLOTS = 4;
/** 排队上限：超出时挤掉最旧的低优读，避免内存与延迟无限增长 */
const MAX_WAITING = 64;
/** DEV 排队等待日志阈值，避免刷屏 */
const DEV_QUEUE_WAIT_LOG_MS = 50;

type QueueEntry = {
  kind: ApiRequestKind;
  priority: ApiRequestPriority;
  start: () => void;
  reject: (err: unknown) => void;
  /** 被挤出队列时用于吞掉 Uncaught (in promise) */
  promise: Promise<unknown>;
  enqueuedAt: number;
};

function isDevPerfLogEnabled(): boolean {
  return typeof __DEV__ !== 'undefined' && __DEV__;
}

let inFlight = 0;
let inFlightReads = 0;
let inFlightWrites = 0;
const waitingReadsHigh: QueueEntry[] = [];
const waitingReadsNormal: QueueEntry[] = [];
const waitingReadsLow: QueueEntry[] = [];
const waitingWrites: QueueEntry[] = [];

function waitingReadsCount(): number {
  return waitingReadsHigh.length + waitingReadsNormal.length + waitingReadsLow.length;
}

function waitingCount(): number {
  return waitingReadsCount() + waitingWrites.length;
}

function beginInFlight(kind: ApiRequestKind): void {
  inFlight += 1;
  if (kind === 'write') inFlightWrites += 1;
  else inFlightReads += 1;
}

function endInFlight(kind: ApiRequestKind): void {
  inFlight = Math.max(0, inFlight - 1);
  if (kind === 'write') inFlightWrites = Math.max(0, inFlightWrites - 1);
  else inFlightReads = Math.max(0, inFlightReads - 1);
}

/** 有读需求时限制写占用，保证读能拿到 RESERVED_READ_SLOTS */
function maxWritesAllowed(): number {
  if (waitingReadsCount() > 0 || inFlightReads > 0) {
    return Math.max(0, MAX_IN_FLIGHT - RESERVED_READ_SLOTS);
  }
  return MAX_IN_FLIGHT;
}

function takeNextRead(): QueueEntry | null {
  return waitingReadsHigh.shift() ?? waitingReadsNormal.shift() ?? waitingReadsLow.shift() ?? null;
}

function pushWaitingRead(entry: QueueEntry): void {
  if (entry.priority === 'high') waitingReadsHigh.push(entry);
  else if (entry.priority === 'low') waitingReadsLow.push(entry);
  else waitingReadsNormal.push(entry);
}

function takeNext(): QueueEntry | null {
  if (inFlight >= MAX_IN_FLIGHT) return null;

  const writeCap = maxWritesAllowed();
  // 写优先，但不得超过写上限（有读等待/飞行时强制留槽，禁止偷吃保留位）
  if (waitingWrites.length > 0 && inFlightWrites < writeCap) {
    return waitingWrites.shift() ?? null;
  }
  return takeNextRead();
}

function pump(): void {
  for (;;) {
    const next = takeNext();
    if (!next) break;
    beginInFlight(next.kind);
    next.start();
  }
}

/** 挤掉时优先丢掉低优读，再 normal，再 high */
function dropOldestWaitingRead(reason: string): boolean {
  const dropped =
    waitingReadsLow.shift() ?? waitingReadsNormal.shift() ?? waitingReadsHigh.shift();
  if (!dropped) return false;
  const err = new ApiRequestQueueFullError(reason);
  dropped.reject(err);
  // 挤掉的过期读常常是 fire-and-forget，避免 Uncaught (in promise) 刷屏
  void dropped.promise.catch(() => undefined);
  return true;
}

export function enqueueApiRequest<T>(
  fn: () => Promise<T>,
  options?: EnqueueApiRequestOptions,
): Promise<T> {
  const kind: ApiRequestKind = options?.kind === 'write' ? 'write' : 'read';
  const priority: ApiRequestPriority =
    kind === 'write' ? 'normal' : (options?.priority ?? 'normal');

  let resolve!: (value: T | PromiseLike<T>) => void;
  let reject!: (err: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });

  const enqueuedAt = Date.now();
  const start = () => {
    const waitMs = Date.now() - enqueuedAt;
    if (isDevPerfLogEnabled() && waitMs >= DEV_QUEUE_WAIT_LOG_MS) {
      console.warn('[api-queue]', 'wait', {
        kind,
        priority,
        waitMs,
        inFlight,
        waiting: waitingCount(),
        inFlightReads,
        inFlightWrites,
      });
    }
    Promise.resolve()
      .then(fn)
      .then(resolve, reject)
      .finally(() => {
        endInFlight(kind);
        pump();
      });
  };

  if (waitingCount() >= MAX_WAITING) {
    // 读/写都优先挤掉最旧的低优读：新读更新、写要保证脏数据仍能推送
    if (!dropOldestWaitingRead('API 请求排队已满，请稍后重试')) {
      reject(new ApiRequestQueueFullError());
      return promise;
    }
  }

  const entry: QueueEntry = { kind, priority, start, reject, promise, enqueuedAt };
  if (kind === 'write') waitingWrites.push(entry);
  else pushWaitingRead(entry);
  pump();
  return promise;
}

/** @internal 仅供自测 */
export function __resetApiRequestQueueForTest(): void {
  inFlight = 0;
  inFlightReads = 0;
  inFlightWrites = 0;
  waitingReadsHigh.length = 0;
  waitingReadsNormal.length = 0;
  waitingReadsLow.length = 0;
  waitingWrites.length = 0;
}

/** @internal 仅供自测 */
export function __getApiRequestQueueStatsForTest(): {
  inFlight: number;
  waiting: number;
  inFlightReads: number;
  inFlightWrites: number;
  waitingReads: number;
  waitingWrites: number;
  maxInFlight: number | null;
  reservedReadSlots: number;
} {
  return {
    inFlight,
    waiting: waitingCount(),
    inFlightReads,
    inFlightWrites,
    waitingReads: waitingReadsCount(),
    waitingWrites: waitingWrites.length,
    maxInFlight: MAX_IN_FLIGHT,
    reservedReadSlots: RESERVED_READ_SLOTS,
  };
}
