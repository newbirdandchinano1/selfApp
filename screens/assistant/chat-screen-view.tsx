/**
 * AssistantChatScreenView 纯展示（2.G.8）。
 */
// @ts-nocheck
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
import { assistantChatScreenStyles as styles } from '@/screens/assistant/chat-screen.styles';
import type { AssistantChatScreenModel } from '@/hooks/assistant/use-assistant-chat-screen';

const DELTA_FLUSH_MS = 48;
function firstParam(raw: string | string[] | undefined): string | undefined {
  if (Array.isArray(raw)) return raw[0];
  return raw;
}

/** 识图建菜：把本轮用户附图写入 commit_recipe 草稿，保存时才能上传成品图 */
/** 识图建菜：把本轮用户附图写入 commit_recipe 草稿，保存时才能上传成品图 */
function attachTurnImageToRecipeCards(cards: ActionCard[], imageDataUri: string | null | undefined): ActionCard[] {
  const img = imageDataUri?.trim();
  if (!img || !cards.length) return cards;
  return cards.map(card => {
    const action = (card.confirm_action || card.commit_action || '').trim();
    if (action !== 'commit_recipe') return card;
    if (card.intent === 'delete' || card.intent === 'update') return card;
    const draft = {
      ...(card.draft ?? {})
    };
    if (draftStringish(draft.finished_image_uri) || draftStringish(draft.image_uri) || draftStringish(draft.recipe_id) || draftStringish(draft.id)) {
      return card;
    }
    // 移动分类草稿不挂图
    if (draftStringish(draft.from_category_name) || draftStringish(draft.from_category_id) || Array.isArray(draft.recipe_ids)) {
      return card;
    }
    return {
      ...card,
      draft: {
        ...draft,
        finished_image_uri: img
      }
    };
  });
}
function draftStringish(v: unknown): string {
  return typeof v === 'string' && v.trim() ? v.trim() : '';
}

export function AssistantChatScreenView(model: AssistantChatScreenModel) {
  const {
    abortRef,
    applyPickedImage,
    autoSentRef,
    bootRef,
    bumpPane,
    busy,
    busyRef,
    clearPendingImage,
    colors,
    confirmingCardId,
    draft,
    historyOpen,
    lastTurnImageDataUriRef,
    listRef,
    onCancelCard,
    onClarifyChoice,
    onConfirmCard,
    onDeleteSession,
    onDraftFieldChange,
    onNewChat,
    onPickImage,
    onSelectSession,
    onSelectSkill,
    onSelectSuggestion,
    paneAnimEnabledRef,
    paneEpoch,
    params,
    pendingImageRef,
    pendingImageUri,
    persist,
    pickChatImage,
    refreshSummaries,
    router,
    sendMessage,
    sendMessageRef,
    session,
    sessionRef,
    setBusy,
    setConfirmingCardId,
    setDraft,
    setHistoryOpen,
    setPaneEpoch,
    setPendingImageUri,
    setSession,
    setStickToBottomToken,
    setStreamingMessageId,
    setSummaries,
    setThinking,
    setThinkingState,
    showSuggestions,
    stickToBottomToken,
    streamingMessageId,
    summaries,
    thinking,
    thinkingRef,
    title,
  } = model;

  return (
<View style={[styles.root, {
  backgroundColor: colors.background
}]}>
      <AgentSpaceBackdrop />
      <ChatSessionHeader title={title} onBack={() => {
    if (router.canGoBack()) router.back();else router.replace('/(tabs)' as never);
  }} onNewChat={() => void onNewChat()} onOpenHistory={() => {
    void refreshSummaries();
    setHistoryOpen(true);
  }} onOpenPrefs={() => router.push('/assistant/preferences' as never)} />

      <KeyboardAvoidingView style={styles.body} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={0}>
        <Animated.View key={paneEpoch} entering={paneAnimEnabledRef.current ? FadeInDown.duration(280) : undefined} style={styles.pane}>
          <ChatMessageList messages={session?.messages ?? []} listRef={listRef} confirmingCardId={confirmingCardId} onConfirmCard={card => void onConfirmCard(card)} onCancelCard={onCancelCard} onDraftFieldChange={onDraftFieldChange} onClarifyChoice={onClarifyChoice} streamingMessageId={streamingMessageId} thinking={thinking} stickToBottomToken={stickToBottomToken} onSelectSkill={onSelectSkill} skillsDisabled={busy} recentSessions={summaries} activeSessionId={session?.id ?? null} onSelectRecentSession={id => void onSelectSession(id)} />
        </Animated.View>
        {showSuggestions ? <AgentSuggestionChips onSelect={onSelectSuggestion} disabled={busy} /> : null}
        <ChatComposer value={draft} onChangeText={setDraft} hasPendingImage={Boolean(pendingImageUri)} pendingImageUri={pendingImageUri} placeholder={pendingImageUri ? '可补充说明，或直接发送识别图片…' : undefined} onPickImage={onPickImage} onClearPendingImage={clearPendingImage} onSend={() => void sendMessage(draft)} onCancel={() => abortRef.current?.abort()} busy={busy} />
      </KeyboardAvoidingView>

      <ChatSessionListModal visible={historyOpen} sessions={summaries} activeSessionId={session?.id ?? null} onClose={() => setHistoryOpen(false)} onSelect={id => void onSelectSession(id)} onDelete={id => void onDeleteSession(id)} onNewChat={() => void onNewChat()} onOpenPrefs={() => router.push('/assistant/preferences' as never)} />
    </View>
  );
}
