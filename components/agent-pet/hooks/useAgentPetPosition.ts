/**
 * 桌宠拖动位置 + 左右边缘弹性吸附 + peek 藏边露头。
 */
import {
  AGENT_PET_SIZE,
  type AgentPetDockMode,
  type AgentPetPosition,
  type AgentPetSide,
} from '@/components/agent-pet/types/agentPet.types';
import {
  loadAgentPetPosition,
  saveAgentPetPosition,
} from '@/hooks/bridges/assistant/agent-pet-prefs';
import React from 'react';
import { Dimensions, type LayoutRectangle } from 'react-native';
import {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const EDGE_PAD = 10;
/**
 * 无专用扒边图时：裁切坐姿图露出的宽度比例（兜底，观感不如专用 peek 图）。
 */
const PEEK_CROP_VISIBLE_RATIO = 0.68;
/** 有专用扒边图时：略探出屏外的比例，制造「爪子扒边」厚度感 */
const PEEK_ART_OVERHANG_RATIO = 0.1;
/** 向内拖超过该距离则探出 */
export const PEEK_EXIT_DRAG_PX = 28;
/** free 态再往外拖过贴边位置这么多像素 → 进入 peek */
const PEEK_ENTER_OVERSHOOT_PX = 18;
const SPRING = { damping: 28, stiffness: 140, mass: 1 };

function clamp(n: number, min: number, max: number) {
  'worklet';
  return Math.min(max, Math.max(min, n));
}

function freeXForSide(side: AgentPetSide, winW: number) {
  'worklet';
  return side === 'left' ? EDGE_PAD : winW - AGENT_PET_SIZE - EDGE_PAD;
}

function peekXForSide(side: AgentPetSide, winW: number, hasPeekArt: boolean) {
  'worklet';
  if (hasPeekArt) {
    // 专用「半个脑袋+爪子扒边」图：几乎整张贴在屏幕边
    const overhang = AGENT_PET_SIZE * PEEK_ART_OVERHANG_RATIO;
    return side === 'left' ? -overhang : winW - AGENT_PET_SIZE + overhang;
  }
  const hidden = AGENT_PET_SIZE * (1 - PEEK_CROP_VISIBLE_RATIO);
  return side === 'left' ? -hidden : winW - AGENT_PET_SIZE + hidden;
}

export function useAgentPetPosition(opts: {
  enabled: boolean;
  /** 底部避让（Tab 栏等） */
  bottomReserve: number;
  /** 业务层 peek 状态 */
  peeked: boolean;
  onPeekChange: (peeked: boolean) => void;
  /**
   * 是否有专用扒边姿势素材。
   * true：贴边展示整张 peek 图；false：裁切坐姿图（观感差，仅兜底）。
   */
  hasPeekArt?: boolean;
}) {
  const insets = useSafeAreaInsets();
  const { width: winW, height: winH } = Dimensions.get('window');

  const hasPeekArt = !!opts.hasPeekArt;
  // 默认右侧扒边，水合后再按偏好/存档校正
  const x = useSharedValue(peekXForSide('right', winW, hasPeekArt));
  const y = useSharedValue(Math.max(insets.top + 120, winH * 0.42));
  const dragging = useSharedValue(0);
  const ready = useSharedValue(0);
  const modeSv = useSharedValue<0 | 1>(opts.peeked ? 1 : 0); // 0 free / 1 peek
  const [side, setSide] = React.useState<AgentPetSide>('right');
  const [hydrated, setHydrated] = React.useState(false);
  const [isDragging, setIsDragging] = React.useState(false);
  const [mode, setMode] = React.useState<AgentPetDockMode>(
    opts.peeked ? 'peek' : 'free',
  );

  const minY = insets.top + 56;
  const maxY = winH - opts.bottomReserve - AGENT_PET_SIZE - 8;

  const persist = React.useCallback((pos: AgentPetPosition) => {
    void saveAgentPetPosition(pos);
  }, []);

  const applyModeX = React.useCallback(
    (nextMode: AgentPetDockMode, nextSide: AgentPetSide, animated: boolean) => {
      const nextX =
        nextMode === 'peek'
          ? peekXForSide(nextSide, winW, hasPeekArt)
          : freeXForSide(nextSide, winW);
      if (animated) {
        x.value = withSpring(nextX, SPRING);
      } else {
        x.value = nextX;
      }
      modeSv.value = nextMode === 'peek' ? 1 : 0;
      setMode(nextMode);
    },
    [hasPeekArt, modeSv, winW, x],
  );

  React.useEffect(() => {
    let cancelled = false;
    void loadAgentPetPosition().then(saved => {
      if (cancelled) return;
      const nextSide = saved?.side === 'left' ? 'left' : 'right';
      const nextY = clamp(saved?.y ?? winH * 0.42, minY, maxY);
      y.value = nextY;
      setSide(nextSide);
      // 有存档用存档；无存档跟业务默认（现为侧边扒边）
      const initialPeek =
        typeof saved?.peeked === 'boolean' ? saved.peeked : opts.peeked;
      const initialMode: AgentPetDockMode = initialPeek ? 'peek' : 'free';
      applyModeX(initialMode, nextSide, false);
      ready.value = 1;
      setHydrated(true);
    });
    return () => {
      cancelled = true;
    };
    // 仅挂载水合；peek 同步走下方 effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 业务 peeked 变化 → 弹簧切 X
  React.useEffect(() => {
    if (!hydrated) return;
    applyModeX(opts.peeked ? 'peek' : 'free', side, true);
    persist({ side, y: y.value, peeked: opts.peeked });
  }, [applyModeX, hydrated, opts.peeked, persist, side, y]);

  const snapToEdge = React.useCallback(
    (absX: number, absY: number, forcePeek?: boolean) => {
      const mid = winW / 2;
      const nextSide: AgentPetSide =
        absX + AGENT_PET_SIZE / 2 < mid ? 'left' : 'right';
      const nextY = clamp(absY, minY, maxY);
      const nextPeek = forcePeek ?? opts.peeked;
      y.value = withSpring(nextY, SPRING);
      setSide(nextSide);
      applyModeX(nextPeek ? 'peek' : 'free', nextSide, true);
      persist({ side: nextSide, y: nextY, peeked: nextPeek });
      if (forcePeek != null && forcePeek !== opts.peeked) {
        opts.onPeekChange(forcePeek);
      }
    },
    [applyModeX, maxY, minY, opts, persist, winW, y],
  );

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: ready.value,
    transform: [{ translateX: x.value }, { translateY: y.value }],
  }));

  const getLayout = React.useCallback((): LayoutRectangle => {
    return {
      x: x.value,
      y: y.value,
      width: AGENT_PET_SIZE,
      height: AGENT_PET_SIZE,
    };
  }, [x, y]);

  const onDragStart = React.useCallback(() => {
    'worklet';
    dragging.value = 1;
    // 拖动中立刻切回坐姿图，避免边拖边还显示扒边图
    runOnJS(setIsDragging)(true);
  }, [dragging]);

  const onDragUpdate = React.useCallback(
    (tx: number, ty: number, startX: number, startY: number) => {
      'worklet';
      x.value = startX + tx;
      y.value = clamp(startY + ty, minY - 20, maxY + 20);
    },
    [maxY, minY, x, y],
  );

  const onDragEnd = React.useCallback(
    (tx: number, ty: number, startX: number, startY: number) => {
      'worklet';
      dragging.value = 0;
      runOnJS(setIsDragging)(false);
      const absX = startX + tx;
      const absY = clamp(startY + ty, minY, maxY);
      const wasPeek = modeSv.value === 1;
      if (wasPeek) {
        const onRight = startX + AGENT_PET_SIZE / 2 >= winW / 2;
        const towardCenter = onRight ? -tx : tx;
        if (towardCenter >= PEEK_EXIT_DRAG_PX) {
          runOnJS(snapToEdge)(absX, absY, false);
          return;
        }
        runOnJS(snapToEdge)(absX, absY, true);
        return;
      }
      // free：相对贴边位置再往外拖一点就进 peek（不必拖出半个身位）
      const freeLeft = EDGE_PAD;
      const freeRight = winW - AGENT_PET_SIZE - EDGE_PAD;
      const pastLeft = absX < freeLeft - PEEK_ENTER_OVERSHOOT_PX;
      const pastRight = absX > freeRight + PEEK_ENTER_OVERSHOOT_PX;
      if (pastLeft || pastRight) {
        runOnJS(snapToEdge)(absX, absY, true);
        return;
      }
      runOnJS(snapToEdge)(absX, absY, false);
    },
    [dragging, maxY, minY, modeSv, snapToEdge, winW],
  );

  return {
    x,
    y,
    side,
    mode,
    hydrated,
    dragging,
    /** React 态：拖动中强制用坐姿，不显示扒边图 */
    isDragging,
    enabled: opts.enabled,
    animatedStyle,
    getLayout,
    onDragStart,
    onDragUpdate,
    onDragEnd,
    edgePad: EDGE_PAD,
    winW,
    winH,
    minY,
    maxY,
  };
}

export type AgentPetPositionApi = ReturnType<typeof useAgentPetPosition>;
