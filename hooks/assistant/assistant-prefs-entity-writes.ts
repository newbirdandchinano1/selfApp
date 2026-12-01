/**
 * Agent 偏好页数据门面（1.G.9）。
 * preferences Screen 经此 CRUD，不再直连 agent-prefs-api。
 */
import {
  AGENT_PREFS_USER_ID,
  createAgentPreference,
  deleteAgentPreference,
  formatPrefsUpdatedAt,
  listAgentPreferences,
  updateAgentPreference,
  type AgentPrefItem,
  type AgentPrefSnapshot,
} from '@/lib/assistant/agent-prefs-api';

export type { AgentPrefItem, AgentPrefSnapshot };

export { AGENT_PREFS_USER_ID, formatPrefsUpdatedAt };

export async function loadAgentPreferences(
  ...args: Parameters<typeof listAgentPreferences>
) {
  return listAgentPreferences(...args);
}

export async function writeAgentPreferenceCreate(
  ...args: Parameters<typeof createAgentPreference>
) {
  return createAgentPreference(...args);
}

export async function writeAgentPreferenceUpdate(
  ...args: Parameters<typeof updateAgentPreference>
) {
  return updateAgentPreference(...args);
}

export async function writeAgentPreferenceDelete(
  ...args: Parameters<typeof deleteAgentPreference>
) {
  return deleteAgentPreference(...args);
}
