/**
 * assistantChatScreenStyles（2.G.8）。
 */
/**
 * 全局助手独立聊天页（阶段五 / S9.2）。
 * FAB / 深链 / openGlobalAssistant → 本页；主路径 /api/v1/agent/chat（优先 stream）。
 * preview_* → confirmAssistantCard（Sheet / 路由）；commit_* → ChatCommitExecutor。
 */
import { AgentSpaceBackdrop } from '@/components/assistant/chat/agent-space-backdrop';
import { AgentSuggestionChips } from '@/components/assistant/chat/agent-suggestion-chips';
import { ChatComposer } from '@/components/assistant/chat/chat-composer';
import { ChatMessageList } from '@/components/assistant/chat/chat-message-list';
import { ChatSessionHeader } from '@/components/assistant/chat/chat-session-header';
import { ChatSessionListModal } from '@/components/assistant/chat/chat-session-list-modal';
import { useAppTheme } from '@/hooks/use-app-theme';
import type { ActionCard } from '@/lib/assistant/action-card';
import type { AgentSkillPrompt, AgentSuggestionChip } from '@/lib/assistant/agent-space-prompts';
import { createThinkingState, type AgentThinkingState } from '@/lib/assistant/agent-thinking-status';
import { collectAllowedIdsFromBriefContext } from '@/lib/assistant/brief-context';
import { loadChatBriefContext, sendAgentChat, sendAgentChatStream } from '@/hooks/assistant/assistant-chat-entity-writes';
import { cancelChatCommit, confirmChatCommit, patchChatCommitDraft, resolveCommitAction, trackCommitCardsInMessages } from '@/hooks/bridges/assistant/chat-commit-controller';
import { collectPendingOperations, reconcileIncomingCommitCards } from '@/hooks/bridges/assistant/commit-reconcile';
import { isStreamUnsupportedError } from '@/hooks/bridges/assistant/chat-history';
import { createChatMessage, createChatSession, deleteChatSession, ensureActiveChatSession, getChatSession, listChatSessionSummaries, saveChatSession } from '@/hooks/bridges/assistant/chat-store';
import type { ChatMessage, ChatSession, ChatSessionSummary, ChatToolTrace } from '@/hooks/bridges/assistant/chat-types';
import { metaFromAgentResult, partsFromAgentResult, textFromParts } from '@/hooks/bridges/assistant/chat-types';
import { composeClarifyResubmitText } from '@/lib/assistant/clarify';
import { confirmAssistantCard } from '@/hooks/bridges/assistant/confirm-execute';
import { takeAssistantLaunchPayload } from '@/hooks/bridges/assistant/host-controller';
import { isMostlyToolCallLeak, stripAssistantToolCallLeak } from '@/lib/assistant/strip-tool-call-leak';
import { CHAT_FRIENDLY_LEN, isServerBusyError, toast, toUserMessage } from '@/lib/app-feedback';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import React from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';

const assistantChatScreenStyles = StyleSheet.create({
  root: {
    flex: 1,
    overflow: 'hidden'
  },
  body: {
    flex: 1,
    zIndex: 1
  },
  pane: {
    flex: 1
  }
});

export { assistantChatScreenStyles };
