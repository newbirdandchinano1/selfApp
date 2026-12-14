/**
 * 桌宠显示 / peek / 位置持久化（本地，不同步）。
 * enabled：设置里「是否显示侧边 agent 宠物」（默认开）。
 * peeked：侧边扒边；历史 visible=false 迁移为 peeked=true（藏边露头，不再整宠消失）。
 */
import AsyncStorage from '@react-native-async-storage/async-storage';

import type { AgentPetPosition } from '@/types/agent-pet';

const ENABLED_KEY = '@selfapp/agent_pet_enabled_v1';
const VISIBLE_KEY = '@selfapp/agent_pet_visible_v1';
const PEEKED_KEY = '@selfapp/agent_pet_peeked_v1';
const POSITION_KEY = '@selfapp/agent_pet_position_v1';

/** 气泡提醒最小间隔，避免频繁打扰 */
export const AGENT_PET_BUBBLE_COOLDOWN_MS = 45_000;

let enabledCache: boolean | null = null;
let peekedCache: boolean | null = null;
let positionCache: AgentPetPosition | null = null;
let lastBubbleAt = 0;
let legacyVisibleMigrated = false;

const enabledListeners = new Set<(enabled: boolean) => void>();
const peekedListeners = new Set<(peeked: boolean) => void>();

function notifyEnabled(enabled: boolean): void {
  for (const fn of enabledListeners) {
    try {
      fn(enabled);
    } catch {
      /* ignore */
    }
  }
}

/** 未 hydrate 前默认显示 */
export function getAgentPetEnabledSync(): boolean {
  return enabledCache ?? true;
}

export async function loadAgentPetEnabled(): Promise<boolean> {
  if (enabledCache != null) return enabledCache;
  let next = true;
  try {
    const raw = await AsyncStorage.getItem(ENABLED_KEY);
    if (raw === '0' || raw === 'false') next = false;
    else if (raw === '1' || raw === 'true') next = true;
  } catch {
    /* ignore */
  }
  enabledCache = next;
  notifyEnabled(next);
  return next;
}

export async function setAgentPetEnabled(enabled: boolean): Promise<void> {
  enabledCache = enabled;
  try {
    await AsyncStorage.setItem(ENABLED_KEY, enabled ? '1' : '0');
  } catch {
    /* ignore */
  }
  notifyEnabled(enabled);
}

export function subscribeAgentPetEnabled(listener: (enabled: boolean) => void): () => void {
  enabledListeners.add(listener);
  return () => {
    enabledListeners.delete(listener);
  };
}

function isValidPosition(raw: unknown): raw is AgentPetPosition {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return false;
  const o = raw as Record<string, unknown>;
  return (
    (o.side === 'left' || o.side === 'right') &&
    typeof o.y === 'number' &&
    Number.isFinite(o.y) &&
    (o.peeked === undefined || typeof o.peeked === 'boolean')
  );
}

async function migrateLegacyVisibleToPeeked(): Promise<void> {
  if (legacyVisibleMigrated) return;
  legacyVisibleMigrated = true;
  try {
    const raw = await AsyncStorage.getItem(VISIBLE_KEY);
    if (raw === '0' || raw === 'false') {
      await AsyncStorage.setItem(PEEKED_KEY, '1');
      await AsyncStorage.setItem(VISIBLE_KEY, '1');
      peekedCache = true;
    }
  } catch {
    /* ignore */
  }
}

export async function loadAgentPetPeeked(): Promise<boolean> {
  if (peekedCache != null) return peekedCache;
  await migrateLegacyVisibleToPeeked();
  try {
    const raw = await AsyncStorage.getItem(PEEKED_KEY);
    if (raw === '0' || raw === 'false') {
      peekedCache = false;
      return false;
    }
    if (raw === '1' || raw === 'true') {
      peekedCache = true;
      return true;
    }
  } catch {
    /* ignore */
  }
  // 未写过偏好：默认侧边扒边
  peekedCache = true;
  return true;
}

export async function setAgentPetPeeked(peeked: boolean): Promise<void> {
  peekedCache = peeked;
  try {
    await AsyncStorage.setItem(PEEKED_KEY, peeked ? '1' : '0');
  } catch {
    /* ignore */
  }
  for (const fn of peekedListeners) {
    try {
      fn(peeked);
    } catch {
      /* ignore */
    }
  }
}

export function subscribeAgentPetPeeked(listener: (peeked: boolean) => void): () => void {
  peekedListeners.add(listener);
  return () => {
    peekedListeners.delete(listener);
  };
}

/** @deprecated 藏边改为 peeked；保留兼容旧调用，false → peeked */
export async function loadAgentPetVisible(): Promise<boolean> {
  const peeked = await loadAgentPetPeeked();
  return !peeked;
}

/** @deprecated 藏边改为 peeked；visible=false → peeked */
export async function setAgentPetVisible(visible: boolean): Promise<void> {
  await setAgentPetPeeked(!visible);
}

/** @deprecated 使用 subscribeAgentPetPeeked */
export function subscribeAgentPetVisible(listener: (visible: boolean) => void): () => void {
  return subscribeAgentPetPeeked(peeked => listener(!peeked));
}

export async function loadAgentPetPosition(): Promise<AgentPetPosition | null> {
  if (positionCache) return positionCache;
  try {
    const raw = await AsyncStorage.getItem(POSITION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as unknown;
    if (isValidPosition(parsed)) {
      positionCache = parsed;
      return parsed;
    }
  } catch {
    /* ignore */
  }
  return null;
}

export async function saveAgentPetPosition(pos: AgentPetPosition): Promise<void> {
  positionCache = pos;
  try {
    await AsyncStorage.setItem(POSITION_KEY, JSON.stringify(pos));
  } catch {
    /* ignore */
  }
}

/** 是否允许弹出气泡（节流） */
export function canShowAgentPetBubble(now = Date.now()): boolean {
  return now - lastBubbleAt >= AGENT_PET_BUBBLE_COOLDOWN_MS;
}

export function markAgentPetBubbleShown(now = Date.now()): void {
  lastBubbleAt = now;
}
