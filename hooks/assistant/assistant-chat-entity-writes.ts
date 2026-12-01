/**
 * 助手对话页网络/上下文门面（1.G.9）。
 * chat Screen 经此发对话与拉 brief_context，不再直连 chat-api-client / brief-context-load。
 * chat-store、commit-controller、confirm-execute 等本地业务工具可留在页层。
 */
import { loadAssistantBriefContext } from '@/lib/assistant/brief-context-load';
import { runAgentChat, runAgentChatStream } from '@/lib/assistant/chat-api-client';

export async function loadChatBriefContext(
  ...args: Parameters<typeof loadAssistantBriefContext>
) {
  return loadAssistantBriefContext(...args);
}

export async function sendAgentChat(
  ...args: Parameters<typeof runAgentChat>
) {
  return runAgentChat(...args);
}

export async function sendAgentChatStream(
  ...args: Parameters<typeof runAgentChatStream>
) {
  return runAgentChatStream(...args);
}
