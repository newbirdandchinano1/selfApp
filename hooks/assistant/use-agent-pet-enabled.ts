/**
 * 订阅侧边 agent 宠物总开关（设置面板 + GlobalAssistantHost）。
 */
import {
  getAgentPetEnabledSync,
  loadAgentPetEnabled,
  setAgentPetEnabled,
  subscribeAgentPetEnabled,
} from '@/hooks/bridges/assistant/agent-pet-prefs';
import { useCallback, useEffect, useSyncExternalStore } from 'react';

function subscribe(listener: () => void): () => void {
  return subscribeAgentPetEnabled(() => listener());
}

export function useAgentPetEnabledSetting(): {
  enabled: boolean;
  setEnabled: (next: boolean) => Promise<void>;
} {
  useEffect(() => {
    void loadAgentPetEnabled();
  }, []);

  const enabled = useSyncExternalStore(
    subscribe,
    getAgentPetEnabledSync,
    getAgentPetEnabledSync,
  );

  const setEnabled = useCallback(async (next: boolean) => {
    await setAgentPetEnabled(next);
  }, []);

  return { enabled, setEnabled };
}
