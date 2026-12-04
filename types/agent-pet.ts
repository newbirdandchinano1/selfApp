/**
 * 桌宠类型（Shared）：UI 与 Data 共用，避免 Data 反向 import components。
 */

export type AgentPetVisualState =
  | 'idle'
  | 'thinking'
  | 'working'
  | 'listening'
  | 'success'
  | 'error';

export type AgentPetSide = 'left' | 'right';

/** free = 完整贴边；peek = 半身藏边只露头 */
export type AgentPetDockMode = 'free' | 'peek';

export type AgentPetPosition = {
  side: AgentPetSide;
  /** 相对安全区顶部的 Y（像素） */
  y: number;
  /** 藏边露头；缺省视为 free */
  peeked?: boolean;
};

export type AgentPetTaskProgress = {
  label: string;
  /** 0–1；未知进度可省略 */
  progress?: number;
};

export type AgentPetBubble = {
  id: string;
  text: string;
  createdAt: number;
};

export type AgentPetQuickAction = {
  id: 'chat' | 'tasks' | 'settings' | 'hide' | string;
  label: string;
  icon?: string;
};

/** 渲染引擎：native 液态 / lottie 角色 / rive 预留 */
export type AgentPetRenderEngine = 'native' | 'lottie' | 'rive';

/** 各视觉态对应的 Lottie 源（require JSON 或 { uri }） */
export type AgentPetLottieSources = Partial<
  Record<AgentPetVisualState, object | { uri: string }>
>;

export const AGENT_PET_SIZE = 64;
export const AGENT_PET_HIT_SLOP = 10;

export const AGENT_PET_QUICK_ACTIONS: AgentPetQuickAction[] = [
  { id: 'chat', label: '对话', icon: 'chat-bubble-outline' },
  { id: 'tasks', label: '任务', icon: 'check-circle-outline' },
  { id: 'settings', label: '设置', icon: 'settings' },
  { id: 'hide', label: '隐藏', icon: 'visibility-off' },
];

export const AGENT_PET_STATUS_LABEL: Record<AgentPetVisualState, string> = {
  idle: '待机',
  thinking: '思考中',
  working: '工作中',
  listening: '倾听中',
  success: '完成',
  error: '异常',
};
