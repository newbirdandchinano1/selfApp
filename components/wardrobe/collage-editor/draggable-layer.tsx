import { clampPct } from '@/components/wardrobe/collage-model';
import React, { useMemo, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Svg, { Path } from 'react-native-svg';
import { CE, clampScale } from './helpers';
import { styles } from './styles';
import type { DragLayerProps } from './types';

export function DraggableLayer({
  dragKey,
  x,
  y,
  rot,
  scale = 1,
  selected,
  boardW,
  boardH,
  onSelect,
  onMove,
  onScale,
  onRemove,
  style,
  children,
  zIndex = 3,
  pure = false,
}: DragLayerProps) {
  const start = useRef({ x: 0, y: 0, scale: 1 });
  const sizeRef = useRef({ w: 80, h: 100 });
  const [size, setSize] = useState({ w: 80, h: 100 });
  // 拖动 / 缩放中每帧都会变；用 ref 固定手势，避免重建打断双指。
  const posRef = useRef({ x, y });
  posRef.current = { x, y };
  const scaleRef = useRef(scale);
  scaleRef.current = scale;
  const boardRef = useRef({ w: boardW, h: boardH });
  boardRef.current = { w: boardW, h: boardH };
  const onMoveRef = useRef(onMove);
  onMoveRef.current = onMove;
  const onScaleRef = useRef(onScale);
  onScaleRef.current = onScale;
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  const gesture = useMemo(() => {
    const pan = Gesture.Pan()
      .runOnJS(true)
      .minPointers(1)
      .maxPointers(1)
      .onBegin(() => {
        onSelectRef.current(dragKey);
        start.current = { x: posRef.current.x, y: posRef.current.y, scale: scaleRef.current };
      })
      .onUpdate((e) => {
        const { w, h } = boardRef.current;
        if (!w || !h) return;
        onMoveRef.current(
          dragKey,
          clampPct(start.current.x + (e.translationX / w) * 100),
          clampPct(start.current.y + (e.translationY / h) * 100),
        );
      });

    const pinch = Gesture.Pinch()
      .runOnJS(true)
      .onBegin(() => {
        onSelectRef.current(dragKey);
        start.current.scale = scaleRef.current;
      })
      .onUpdate((e) => {
        if (!onScaleRef.current) return;
        onScaleRef.current(dragKey, clampScale(start.current.scale * e.scale));
      });

    return Gesture.Simultaneous(pan, pinch);
  }, [dragKey]);

  const cx = (x / 100) * boardW;
  const cy = (y / 100) * boardH;

  return (
    <GestureDetector gesture={gesture}>
      <View
        onLayout={(e) => {
          const { width, height } = e.nativeEvent.layout;
          if (width > 0 && height > 0) {
            sizeRef.current = { w: width, h: height };
            setSize({ w: width, h: height });
          }
        }}
        style={[
          {
            position: 'absolute',
            left: cx - size.w / 2,
            top: cy - size.h / 2,
            transform: [{ rotate: `${rot}deg` }, { scale }],
            zIndex: selected ? 15 : zIndex,
            shadowColor: pure ? 'transparent' : '#000',
            shadowOpacity: pure ? 0 : selected ? 0.31 : 0.22,
            shadowRadius: pure ? 0 : selected ? 16 : 11,
            shadowOffset: { width: 0, height: pure ? 0 : selected ? 15 : 10 },
            elevation: pure ? 0 : selected ? 12 : 6,
          },
          selected
            ? {
                borderWidth: pure ? 1 : 1.5,
                borderColor: CE.gold,
                borderStyle: pure ? 'dashed' : 'solid',
                shadowColor: pure ? 'transparent' : CE.gold,
              }
            : null,
          style,
        ]}>
        {selected ? (
          <Pressable
            onPress={() => onRemove(dragKey)}
            hitSlop={8}
            style={styles.deleteBtn}
            accessibilityLabel="移除">
            <Svg width={8} height={8} viewBox="0 0 24 24">
              <Path d="M6 6l12 12M18 6L6 18" stroke="#FFF7E8" strokeWidth={1.8} strokeLinecap="round" />
            </Svg>
          </Pressable>
        ) : null}
        {children}
      </View>
    </GestureDetector>
  );
}
