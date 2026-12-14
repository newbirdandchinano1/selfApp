/**
 * 全局助手入口：Agent 桌宠（Lottie 眨眼 + 可选扒边 peek 图）。
 * 仅在底部 Tab 一级页显示；可由设置关闭侧边宠物；点击进入完整聊天页；
 * 深链 / 分享带载荷仍走 openGlobalAssistant。顶栏入口见 AgentHeaderEntry。
 */
import { AgentPet } from '@/components/agent-pet';
import {
  PET_IMAGE_FALLBACK,
  PET_LOTTIE_SOURCES,
  PET_PEEK_IMAGE,
} from '@/components/agent-pet/assets/pet-lottie-sources';

export function GlobalAssistantHost() {
  return (
    <AgentPet
      engine="lottie"
      lottieSources={PET_LOTTIE_SOURCES}
      imageSource={PET_IMAGE_FALLBACK}
      peekImageSource={PET_PEEK_IMAGE}
    />
  );
}
