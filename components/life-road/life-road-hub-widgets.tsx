/**
 * Hub / 全景共用的轻量展示件（状态点、Hero 渐变、beacon、磁贴图标等）。
 */
import type { LifeRoadPalette } from '@/constants/life-road-theme';
import { LIFE_ROAD_NODE_STATUS_LABELS, type LifeRoadNodeStatus } from '@/lib/life-road/life-road-node-model';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';

export function statusTone(
  status: LifeRoadNodeStatus | undefined,
  lr: LifeRoadPalette,
): { label: string; color: string; bg: string; border: string } | null {
  if (!status) return null;
  const label = LIFE_ROAD_NODE_STATUS_LABELS[status];
  switch (status) {
    case 'on_track':
      return {
        label,
        color: lr.toneOnTrack,
        bg: lr.toneOnTrackBg,
        border: lr.toneOnTrackBorder,
      };
    case 'paused':
      return {
        label,
        color: lr.tonePaused,
        bg: lr.tonePausedBg,
        border: lr.tonePausedBorder,
      };
    case 'arrived':
      return {
        label,
        color: lr.toneArrived,
        bg: lr.toneArrivedBg,
        border: lr.toneArrivedBorder,
      };
    case 'dropped':
      return {
        label,
        color: lr.toneDropped,
        bg: lr.toneDroppedBg,
        border: lr.toneDroppedBorder,
      };
    default:
      return { label, color: lr.muted, bg: lr.sage2, border: lr.line };
  }
}

export function ChevronIcon({ open, color }: { open: boolean; color: string }) {
  return (
    <Svg
      width={10}
      height={10}
      viewBox="0 0 24 24"
      style={{ transform: [{ rotate: open ? '90deg' : '0deg' }] }}>
      <Path
        d="M9 6l6 6-6 6"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ChevronDownIcon({ open, color }: { open: boolean; color: string }) {
  return (
    <Svg
      width={12}
      height={12}
      viewBox="0 0 24 24"
      style={{ transform: [{ rotate: open ? '180deg' : '0deg' }] }}>
      <Path
        d="M6 9l6 6 6-6"
        fill="none"
        stroke={color}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function EditorialStatus({
  status,
  onDark,
  lr,
}: {
  status?: LifeRoadNodeStatus;
  onDark?: boolean;
  lr: LifeRoadPalette;
}) {
  const tone = statusTone(status, lr);
  if (!tone) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
      <View style={{ width: 5, height: 5, borderRadius: 3, backgroundColor: tone.color }} />
      <Text
        style={{
          fontSize: 10,
          fontWeight: '500',
          letterSpacing: 0.4,
          color: onDark ? '#A9C7B9' : lr.sage,
        }}>
        {tone.label}
      </Text>
    </View>
  );
}

/** RN-SVG 百分比宽高常失效；按布局实测像素再画，父级需有实底兜底。 */
export function HeroGradientFill({ from, to }: { from: string; to: string }) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  return (
    <View
      pointerEvents="none"
      style={StyleSheet.absoluteFill}
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize((prev) =>
          prev.w === width && prev.h === height ? prev : { w: width, h: height },
        );
      }}>
      {size.w > 0 && size.h > 0 ? (
        <Svg width={size.w} height={size.h} preserveAspectRatio="none">
          <Defs>
            <LinearGradient id="lrHeroGrad" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={from} />
              <Stop offset="1" stopColor={to} />
            </LinearGradient>
          </Defs>
          <Rect x={0} y={0} width={size.w} height={size.h} fill="url(#lrHeroGrad)" />
        </Svg>
      ) : null}
    </View>
  );
}

export function HorizonBeacon({ pathD = 'M-10 175 Q 130 125, 230 140 T 410 38' }: { pathD?: string }) {
  const anim = useRef(new Animated.Value(0)).current;
  const [size, setSize] = useState({ w: 0, h: 0 });
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(anim, {
          toValue: 1,
          duration: 2100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(anim, {
          toValue: 0,
          duration: 2100,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [anim]);
  const scale = anim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
  const opacity = anim.interpolate({ inputRange: [0, 1], outputRange: [0.85, 1] });
  // 对齐原型 viewBox 400×200 中 beacon (348, 48)
  const beaconLeft = size.w > 0 ? Math.max(0, size.w * (348 / 400) - 8) : 0;
  const beaconTop = size.h > 0 ? Math.max(0, size.h * (48 / 200) - 8) : 0;
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      onLayout={(e) => {
        const { width, height } = e.nativeEvent.layout;
        setSize((prev) =>
          prev.w === width && prev.h === height ? prev : { w: width, h: height },
        );
      }}>
      {size.w > 0 && size.h > 0 ? (
        <Svg
          width={size.w}
          height={size.h}
          viewBox="0 0 400 200"
          preserveAspectRatio="none"
          style={{ opacity: 0.35 }}>
          <Path d={pathD} fill="none" stroke="#A9C7B9" strokeWidth={1.2} />
        </Svg>
      ) : null}
      <Animated.View
        style={{
          position: 'absolute',
          left: beaconLeft,
          top: beaconTop,
          width: 16,
          height: 16,
          alignItems: 'center',
          justifyContent: 'center',
          opacity,
          transform: [{ scale }],
        }}>
        <View
          style={{
            width: 8,
            height: 8,
            borderRadius: 4,
            backgroundColor: '#E0B072',
          }}
        />
      </Animated.View>
    </View>
  );
}

export function ProjectTileGlyph({ index, color }: { index: number; color: string }) {
  const i = index % 4;
  if (i === 0) {
    return (
      <Svg width={16} height={16} viewBox="0 0 20 20" fill="none">
        <Circle cx={10} cy={10} r={7} stroke={color} strokeWidth={1.25} />
        <Circle cx={10} cy={10} r={2} fill="#E0B35A" />
      </Svg>
    );
  }
  if (i === 1) {
    return (
      <Svg width={16} height={16} viewBox="0 0 20 20" fill="none">
        <Path d="M10 3L17 10L10 17L3 10L10 3Z" stroke={color} strokeWidth={1.25} />
        <Circle cx={10} cy={10} r={1.5} fill={color} />
      </Svg>
    );
  }
  if (i === 2) {
    return (
      <Svg width={16} height={16} viewBox="0 0 20 20" fill="none">
        <Path
          d="M3 13C6 7 14 7 17 13"
          stroke={color}
          strokeWidth={1.25}
          strokeLinecap="round"
        />
        <Circle cx={10} cy={7} r={2} fill="#E0B35A" />
      </Svg>
    );
  }
  return (
    <Svg width={16} height={16} viewBox="0 0 20 20" fill="none">
      <Path
        d="M4 6H16M4 10H12M4 14H9"
        stroke={color}
        strokeWidth={1.25}
        strokeLinecap="round"
      />
    </Svg>
  );
}
