/**
 * 收纳箱「问 AI」→ Agent `/api/v1/agent/chat`（经 assistant entity-writes）。
 * 权威台账由 Agent Tool 打 `/api/app/storage-box/*`；brief_context 仅作降级。
 */
import { sendAgentChat } from '@/hooks/assistant/assistant-chat-entity-writes';
import { toUserMessage } from '@/lib/app-feedback';
import type { ChatMessage } from '@/lib/assistant/chat-types';
import { STORAGE_BOX_ALL_ID } from '@/lib/profile/storage-box-defaults';
import { answerStorageBoxQuestion } from '@/lib/profile/storage-box-query';
import type { StorageBoxCategory, StorageBoxItem } from '@/lib/profile/storage-box-types';

export type StorageBoxAiTurnMessage = {
  id: string;
  role: 'user' | 'ai';
  text: string;
};

function trimCategoriesForBrief(categories: StorageBoxCategory[], lim = 40) {
  return categories
    .filter(c => c.id !== STORAGE_BOX_ALL_ID && c.name !== '全部')
    .slice(0, lim)
    .map(c => ({
      id: c.id,
      name: c.name,
      icon: c.icon || 'local-offer',
    }));
}

function trimItemsForBrief(items: StorageBoxItem[], lim = 80) {
  return items.slice(0, lim).map(it => ({
    id: it.id,
    name: it.name,
    category: it.category,
    location: it.location,
    notes: it.notes,
    image_uri: it.image_uri || '',
  }));
}

function historyToChatMessages(history: StorageBoxAiTurnMessage[]): ChatMessage[] {
  const out: ChatMessage[] = [];
  for (const m of history) {
    const text = m.text.trim();
    if (!text) continue;
    // 欢迎气泡不进 history，避免污染多轮
    if (m.id === 'welcome') continue;
    out.push({
      id: m.id,
      role: m.role === 'ai' ? 'assistant' : 'user',
      parts: [{ type: 'text', text }],
      createdAt: 0,
      status: 'done',
    });
  }
  return out;
}

export type AskStorageBoxAgentResult = {
  reply: string;
  sessionId: string | null;
  /** true = Agent；false = 本地关键词降级 */
  fromAgent: boolean;
};

/**
 * 收纳箱司库一轮问答。优先 Agent；失败时降级本地关键词翻阅。
 */
export async function askStorageBoxAgent(opts: {
  question: string;
  categories: StorageBoxCategory[];
  items: StorageBoxItem[];
  /** 不含本轮 user；含欢迎语会被跳过 */
  priorMessages?: StorageBoxAiTurnMessage[];
  sessionId?: string | null;
  signal?: AbortSignal;
}): Promise<AskStorageBoxAgentResult> {
  const question = opts.question.trim();
  if (!question) {
    return { reply: '请先描述你想找的器物或分类。', sessionId: opts.sessionId ?? null, fromAgent: false };
  }

  const briefContext = {
    storage_box: {
      domain: 'storage_box',
      categories: trimCategoriesForBrief(opts.categories),
      items: trimItemsForBrief(opts.items),
    },
  };

  try {
    const result = await sendAgentChat({
      message: question,
      sessionId: opts.sessionId,
      historyMessages: historyToChatMessages(opts.priorMessages ?? []),
      briefContext,
      includeBrief: false,
      metadataExtras: {
        source: 'selfapp.storage_box.ai',
        enabled_domains: ['storage_box'],
        intent_domains: ['storage_box'],
      },
      signal: opts.signal,
    });
    const reply = result.reply.trim();
    if (!reply) {
      throw new Error('助手没有返回内容');
    }
    return {
      reply,
      sessionId: result.session_id,
      fromAgent: true,
    };
  } catch (err) {
    if (opts.signal?.aborted) throw err;
    // 网络 / Agent 不可用：本地关键词兜底，并附一句说明
    const local = answerStorageBoxQuestion(question, opts.items);
    const hint = toUserMessage(err, '助手暂时不可用');
    return {
      reply: `${local}\n\n（离线兜底：${hint}）`,
      sessionId: opts.sessionId ?? null,
      fromAgent: false,
    };
  }
}
