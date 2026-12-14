/**
 * Agent 桌宠主组件：手势 + Lottie/原生渲染 + 快捷菜单 + 边缘 peek。
 * free 点按进入完整聊天页；peek 点按先探出。
 */
import { PetBubble } from '@/components/agent-pet/components/PetBubble';
import { PetGesture } from '@/components/agent-pet/components/PetGesture';
import { PetQuickMenu } from '@/components/agent-pet/components/PetQuickMenu';
import { PetRenderer } from '@/components/agent-pet/components/PetRenderer';
import { useAgentPet } from '@/components/agent-pet/hooks/useAgentPet';
import { useAgentPetAnimation } from '@/components/agent-pet/hooks/useAgentPetAnimation';
import { useAgentPetPosition } from '@/components/agent-pet/hooks/useAgentPetPosition';
import type {
  AgentPetLottieSources,
  AgentPetQuickAction,
  AgentPetRenderEngine,
} from '@/components/agent-pet/types/agentPet.types';
import { glassTabBarContentInset } from '@/components/recipe/recipe-glass-tab-bar';
import { useAgentPetEnabledSetting } from '@/hooks/assistant/use-agent-pet-enabled';
import { subscribeAgentPetEvents } from '@/hooks/bridges/assistant/agent-pet-events';
import { subscribeGlobalAssistant } from '@/hooks/bridges/assistant/host-controller';
import { createThinkingState } from '@/lib/assistant/agent-thinking-status';
import { usePathname, useRouter, useSegments } from 'expo-router';
import React from 'react';
import { type ImageSourcePropType, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Props = {
  engine?: AgentPetRenderEngine;
  /**
   * 自定义桌宠图：Lottie 缺源时兜底。
   * 例：require('../assets/my-pet.png')
   */
  imageSource?: ImageSourcePropType;
  /** 各态 Lottie JSON（engine=lottie） */
  lottieSources?: AgentPetLottieSources;
  /**
   * 藏边专用姿势：半个脑袋 + 爪子扶着屏幕边。
   * 没有此图时只能裁切坐姿，做不出「扒边」感。
   */
  peekImageSource?: ImageSourcePropType;
};

/** 底部五个主 Tab 的叶子路由名，与 app/(tabs) 对齐 */
const TAB_PRIMARY_LEAVES = new Set(['index', 'tasks', 'finance', 'review', 'profile']);

function isAssistantRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  return pathname === '/assistant' || pathname.startsWith('/assistant/');
}

/** 仅 Tab 一级页显示桌宠；二级页 / 助手页等一律隐藏 */
function isTabPrimaryRoute(segments: readonly string[]): boolean {
  if (segments[0] !== '(tabs)') return false;
  if (segments.length === 1) return true;
  if (segments.length !== 2) return false;
  return TAB_PRIMARY_LEAVES.has(segments[1]!);
}

export function AgentPet({
  engine = 'native',
  imageSource,
  lottieSources,
  peekImageSource,
}: Props) {
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const segments = useSegments();
  const router = useRouter();
  const { enabled: petEnabled } = useAgentPetEnabledSetting();
  const pet = useAgentPet();
  const { hidePet, showPet, peeked } = pet;
  const anim = useAgentPetAnimation(pet.visualState);
  const bottomReserve = glassTabBarContentInset(insets.bottom) + 24;
  const onPeekChange = React.useCallback(
    (next: boolean) => {
      if (next) hidePet();
      else showPet();
    },
    [hidePet, showPet],
  );
  const position = useAgentPetPosition({
    enabled: petEnabled && !pet.menuOpen,
    bottomReserve,
    peeked,
    onPeekChange,
    hasPeekArt: !!peekImageSource,
  });
  const [menuAnchorY, setMenuAnchorY] = React.useState(120);
  const onTabPrimary = isTabPrimaryRoute(segments);
  const navigatingRef = React.useRef(false);

  const pushChat = React.useCallback(() => {
    if (isAssistantRoute(pathname)) return;
    if (navigatingRef.current) return;
    navigatingRef.current = true;
    try {
      router.push('/assistant/chat' as never);
    } finally {
      setTimeout(() => {
        navigatingRef.current = false;
      }, 500);
    }
  }, [pathname, router]);

  const handleQuickAction = React.useCallback(
    (action: AgentPetQuickAction) => {
      switch (action.id) {
        case 'chat':
        case 'settings':
          pet.showPet();
          pushChat();
          break;
        case 'tasks':
          pet.showPet();
          router.push('/(tabs)/tasks' as never);
          break;
        case 'hide':
          pet.hidePet();
          break;
        default:
          break;
      }
    },
    [pet, pushChat, router],
  );

  const petRef = React.useRef(pet);
  petRef.current = pet;

  // 外部 openGlobalAssistant：launchPayload 已写入，这里只负责跳转完整聊天页
  React.useEffect(() => {
    return subscribeGlobalAssistant(() => {
      if (isAssistantRoute(pathname)) return;
      const p = petRef.current;
      if (p.peeked) p.showPet();
      pushChat();
    });
  }, [pathname, pushChat]);

  React.useEffect(() => {
    return subscribeAgentPetEvents(event => {
      const p = petRef.current;
      switch (event.type) {
        case 'bubble':
          p.showBubble(event.text, event.force);
          break;
        case 'visual':
          if (event.state == null) {
            p.setThinking(null);
          } else if (event.state === 'thinking' || event.state === 'working') {
            p.setThinking(
              createThinkingState(event.state === 'working' ? 'tool' : 'thinking'),
            );
          } else if (event.state === 'error') {
            p.flashError();
          } else if (event.state === 'success') {
            p.flashSuccess();
          }
          break;
        case 'task':
          p.setTaskProgress(event.progress);
          break;
        case 'success':
          p.flashSuccess();
          break;
        case 'error':
          p.flashError();
          if (event.label) p.showBubble(event.label, true);
          break;
        default:
          break;
      }
    });
  }, []);

  if (!petEnabled || !onTabPrimary) return null;

  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, styles.host]}>
      <PetGesture
        position={position}
        dragEnabled={!pet.menuOpen}
        onPress={() => {
          pet.dismissBubble();
          if (peeked) {
            showPet();
            return;
          }
          pushChat();
        }}
        onLongPress={() => {
          if (peeked) {
            showPet();
          }
          setMenuAnchorY(position.y.value);
          pet.openMenu();
        }}>
        <View style={styles.petStack}>
          {!peeked ? (
            <PetBubble
              bubble={pet.bubble}
              side={position.side}
              onPress={() => {
                pet.dismissBubble();
                pushChat();
              }}
              onDismiss={pet.dismissBubble}
            />
          ) : null}
          <PetRenderer
            state={pet.visualState}
            anim={anim}
            engine={engine}
            imageSource={imageSource}
            lottieSources={lottieSources}
            peekImageSource={peekImageSource}
            peeked={peeked}
            dragging={position.isDragging}
            side={position.side}
          />
        </View>
      </PetGesture>

      <PetQuickMenu
        open={pet.menuOpen}
        side={position.side}
        anchorY={menuAnchorY}
        onClose={pet.closeMenu}
        onAction={handleQuickAction}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  host: {
    // 允许 peek 时角色半身画在屏外，由系统裁切形成「藏边」
    overflow: 'visible',
    zIndex: 50,
  },
  petStack: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
