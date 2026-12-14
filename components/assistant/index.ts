/**
 * assistant 域 UI public 出口（6.B.6）。
 * 跨域请从此 barrel / agent-pet/index / hooks/assistant / lib/assistant 导入；
 * chat/* 内脏同域自用，勿跨域深挖。
 */

export { AgentHeaderEntry } from './agent-header-entry';
export { AssistantDeepLinkListener } from './assistant-deeplink-listener';
export { GlobalAssistantHost } from './global-assistant-host';
export { GlobalFoodIntakeSheet } from './global-food-intake-sheet';
