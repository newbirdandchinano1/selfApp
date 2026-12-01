/**
 * 首页营养指标纯展示控件：数字滚动 / 圆环进度 / 阈值轨道。
 */
import { HEALTH_MOTION_EASE } from '@/hooks/health/health-motion';
import { Radius, Spacing } from '@/constants/design-tokens';
import { MaterialIcons } from '@expo/vector-icons';
import React from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/** 设计稿数字滚动：三次缓出 620ms，从旧值滚到新值 */
export function AnimatedPercentText({
  value,
  style,
  suffix = '%',
  reduced = false,
}: {
  value: number;
  style?: React.ComponentProps<typeof Text>['style'];
  suffix?: string;
  reduced?: boolean;
}) {
  const target = Math.max(0, Math.min(100, value));
  const anim = React.useRef(new Animated.Value(target)).current;
  const [display, setDisplay] = React.useState(Math.round(target));

  React.useEffect(() => {
    const id = anim.addListener(({ value: v }) => setDisplay(Math.round(v)));
    if (reduced) {
      anim.setValue(target);
      setDisplay(Math.round(target));
    } else {
      Animated.timing(anim, {
        toValue: target,
        duration: 620,
        easing: HEALTH_MOTION_EASE,
        useNativeDriver: false,
      }).start();
    }
    return () => anim.removeListener(id);
  }, [anim, reduced, target]);

  return (
    <Text style={style}>
      {display}
      {suffix}
    </Text>
  );
}

export function CircularProgress({
  percentage,
  icon,
  color,
  trackColor = 'rgba(148, 163, 184, 0.26)',
  size = 64,
  strokeWidth = 6,
  centerMode = 'icon',
  percentColor,
  reducedMotion = false,
}: {
  percentage: number;
  icon: keyof typeof MaterialIcons.glyphMap;
  color: string;
  trackColor?: string;
  size?: number;
  strokeWidth?: number;
  centerMode?: 'icon' | 'percent';
  percentColor?: string;
  reducedMotion?: boolean;
}) {
  const target = Math.max(0, Math.min(100, percentage));
  const animatedPercentage = React.useRef(new Animated.Value(target)).current;
  const [displayPct, setDisplayPct] = React.useState(Math.round(target));

  React.useEffect(() => {
    const id = animatedPercentage.addListener(({ value }) => setDisplayPct(Math.round(value)));
    if (reducedMotion) {
      animatedPercentage.setValue(target);
      setDisplayPct(Math.round(target));
    } else {
      Animated.timing(animatedPercentage, {
        toValue: target,
        duration: 620,
        easing: HEALTH_MOTION_EASE,
        useNativeDriver: false,
      }).start();
    }
    return () => animatedPercentage.removeListener(id);
  }, [animatedPercentage, reducedMotion, target]);

  const radius = (size - strokeWidth) / 2;
  const circumference = radius * 2 * Math.PI;
  const strokeDashoffset = animatedPercentage.interpolate({
    inputRange: [0, 100],
    outputRange: [circumference, 0],
  });

  return (
    <View style={[styles.progressContainer, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={trackColor} strokeWidth={strokeWidth} fill="none" />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
          strokeWidth={strokeWidth}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
        />
      </Svg>
      <View style={styles.iconContainer}>
        {centerMode === 'percent' ? (
          <Text style={[styles.progressPercentText, { color: percentColor ?? color, fontSize: Math.round(size * 0.28) }]}>
            {displayPct}
          </Text>
        ) : (
          <MaterialIcons name={icon} size={Math.round(size * 0.38)} color={color} />
        )}
      </View>
    </View>
  );
}

export function StatusTrackWithThreshold({
  percent,
  color,
  trackBg,
  thresholdPercent,
  thresholdValueLabel,
  showThreshold,
}: {
  percent: number;
  color: string;
  trackBg: string;
  thresholdPercent: number;
  /** 阈值对应的具体数值文案（非百分比） */
  thresholdValueLabel: string;
  showThreshold: boolean;
}) {
  const clamped = Math.min(100, Math.max(0, Math.round(percent)));
  const threshold = Math.min(100, Math.max(0, Math.round(thresholdPercent)));
  return (
    <View style={[styles.statusTrackWrap, showThreshold && styles.statusTrackWrapWithMarker]}>
      {showThreshold ? (
        <View pointerEvents="none" style={[styles.statusThresholdMarker, { left: `${threshold}%` }]}>
          <Text style={[styles.statusThresholdLabel, { color }]} numberOfLines={1}>
            {thresholdValueLabel}
          </Text>
          <View style={[styles.statusThresholdLine, { backgroundColor: color }]} />
        </View>
      ) : null}
      <View style={[styles.statusTrack, { backgroundColor: trackBg }]}>
        <View style={[styles.statusTrackFill, { width: `${clamped}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  progressContainer: {
    position: 'relative',
  },
  iconContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
  },
  progressPercentText: {
    fontWeight: '800',
    letterSpacing: -0.3,
  },
  statusTrack: {
    height: 5,
    borderRadius: Radius.pill,
    overflow: 'hidden',
  },
  statusTrackWrap: {
    marginTop: Spacing.lg,
    position: 'relative',
  },
  statusTrackWrapWithMarker: {
    paddingTop: 14,
  },
  statusThresholdMarker: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: 48,
    marginLeft: -24,
    alignItems: 'center',
    zIndex: 2,
  },
  statusThresholdLabel: {
    fontSize: 9,
    fontWeight: '800',
    lineHeight: 11,
    marginBottom: 1,
    maxWidth: 48,
    textAlign: 'center',
  },
  statusThresholdLine: {
    width: 2,
    flex: 1,
    borderRadius: 1,
    opacity: 0.9,
  },
  statusTrackFill: {
    height: '100%',
    borderRadius: 999,
  },
});
