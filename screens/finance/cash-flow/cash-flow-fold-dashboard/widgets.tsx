import {
  FoldCountUpText,
  FOLD_MOTION_EASE,
} from '@/hooks/fold-motion';
import React, { useEffect, useMemo, useRef } from 'react';
import {
  ActivityIndicator,
  Animated,
  Easing,
  Text,
  View,
} from 'react-native';
import Svg, { Circle, Path, Text as SvgText } from 'react-native-svg';

import { useCashFlowHealthScore } from '../cash-flow-finance-insights';
import { mono } from './helpers';
import { styles } from './styles';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);
const AnimatedPath = Animated.createAnimatedComponent(Path);

export function FreedomGauge({
  progress01,
  animate,
}: {
  progress01: number;
  animate: boolean;
}) {
  const size = 84;
  const stroke = 6.5;
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const p = Math.max(0, Math.min(1, progress01));
  const sweep = useRef(new Animated.Value(animate ? 0 : 1)).current;

  useEffect(() => {
    if (!animate) {
      sweep.setValue(1);
      return;
    }
    sweep.setValue(0);
    const anim = Animated.timing(sweep, {
      toValue: 1,
      duration: 1000,
      delay: 80,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [animate, p, sweep]);

  const dashOffset = sweep.interpolate({
    inputRange: [0, 1],
    outputRange: [c, c * (1 - p)],
  });

  return (
    <View style={styles.gaugeWrap}>
      <Svg width={size} height={size} style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="rgba(255,255,255,0.1)"
          strokeWidth={stroke}
          fill="none"
        />
        <AnimatedCircle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke="#E7BB7A"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={dashOffset}
        />
      </Svg>
      <View style={styles.gaugeCenter} pointerEvents="none">
        <FoldCountUpText
          value={p * 100}
          animate={animate}
          duration={1000}
          delayMs={80}
          textStyle={[styles.gaugePct, { fontFamily: mono, color: '#F6D7A7' }]}
          formatter={(n) => `${Math.round(n)}%`}
        />
        <Text style={styles.gaugeLabel}>被动覆盖</Text>
      </View>
    </View>
  );
}

/** 覆盖率条自左生长 800ms */
export function CoverageTrack({ ratio, animate }: { ratio: number; animate: boolean }) {
  const w = useRef(new Animated.Value(animate ? 0 : 1)).current;
  const clamped = Math.max(0, Math.min(1, ratio));

  useEffect(() => {
    if (!animate) {
      w.setValue(1);
      return;
    }
    w.setValue(0);
    const anim = Animated.timing(w, {
      toValue: 1,
      duration: 800,
      delay: 220,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [animate, clamped, w]);

  const width = w.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', `${clamped * 100}%`],
  });

  return (
    <View style={styles.covTrack}>
      <Animated.View style={[styles.covFill, { width }]} />
    </View>
  );
}

const SANKEY_PATHS = {
  a: 'M58 28 C100 28,108 52,151 56 C192 60,207 72,252 72',
  b: 'M58 52 C103 52,108 58,151 62 C196 66,212 77,252 78',
  c: 'M58 119 C98 119,111 94,151 88 C193 82,210 80,252 79',
  d: 'M58 119 C97 119,110 128,151 132 C192 136,215 136,252 136',
} as const;

/** Sankey：虚线流动 + 粒子（reduced-motion 时静态） */
export function CashFlowSankey({ animate }: { animate: boolean }) {
  const dash = useRef(new Animated.Value(0)).current;
  const particleT = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!animate) {
      dash.setValue(0);
      particleT.setValue(0);
      return;
    }
    const flow = Animated.loop(
      Animated.timing(dash, {
        toValue: 14,
        duration: 2000,
        easing: Easing.linear,
        useNativeDriver: false,
      }),
    );
    const particles = Animated.loop(
      Animated.timing(particleT, {
        toValue: 1,
        duration: 2400,
        easing: Easing.linear,
        useNativeDriver: false,
      }),
    );
    flow.start();
    particles.start();
    return () => {
      flow.stop();
      particles.stop();
    };
  }, [animate, dash, particleT]);

  const bandProps = (color: string, width: number, opacity: number) => ({
    stroke: color,
    strokeWidth: width,
    strokeOpacity: opacity,
    fill: 'none' as const,
    strokeLinecap: 'round' as const,
    strokeDasharray: animate ? '8 6' : undefined,
    strokeDashoffset: animate ? dash : undefined,
  });

  // 粒子沿路径近似采样（固定关键帧点做透明度循环，避免复杂 path 插值）
  const particleOpacity = (phase: number) =>
    particleT.interpolate({
      inputRange: [0, 0.15, 0.5, 0.85, 1],
      outputRange: [
        phase === 0 ? 0.2 : 0.9,
        phase === 0 ? 1 : 0.35,
        phase === 1 ? 1 : 0.4,
        phase === 2 ? 1 : 0.3,
        phase === 0 ? 0.2 : 0.9,
      ],
    });

  return (
    <View style={styles.sankeyBox}>
      <Svg width="100%" height={147} viewBox="0 0 326 146" preserveAspectRatio="none">
        <AnimatedPath d={SANKEY_PATHS.a} {...bandProps('#7FA18E', 7, 0.42)} />
        <AnimatedPath d={SANKEY_PATHS.b} {...bandProps('#D1A05C', 5, 0.32)} />
        <AnimatedPath d={SANKEY_PATHS.c} {...bandProps('#C97659', 4, 0.2)} />
        <AnimatedPath d={SANKEY_PATHS.d} {...bandProps('#6B8A94', 3, 0.15)} />
        <Circle cx={46} cy={28} r={4} fill="#7FA18E" />
        <Circle cx={46} cy={52} r={3.4} fill="#D1A05C" />
        <Circle cx={46} cy={119} r={3.4} fill="#C97659" />
        <Circle cx={260} cy={76} r={7} fill="#D9B274" />
        <Circle cx={260} cy={136} r={3} fill="#6B8A94" />
        <SvgText x={33} y={22} fill="#9FB7A9" fontSize={6}>
          主动
        </SvgText>
        <SvgText x={33} y={46} fill="#B6A07D" fontSize={6}>
          被动
        </SvgText>
        <SvgText x={30} y={132} fill="#B08B7C" fontSize={6}>
          流出
        </SvgText>
        <SvgText x={270} y={78} fill="#E7C48D" fontSize={6}>
          自由
        </SvgText>
        <SvgText x={270} y={140} fill="#83A2AB" fontSize={6}>
          税/息
        </SvgText>
        {animate ? (
          <>
            <AnimatedCircle cx={100} cy={40} r={2.2} fill="#F2D7A4" opacity={particleOpacity(0)} />
            <AnimatedCircle cx={160} cy={62} r={2} fill="#F2D7A4" opacity={particleOpacity(1)} />
            <AnimatedCircle cx={210} cy={90} r={1.8} fill="#F2D7A4" opacity={particleOpacity(2)} />
          </>
        ) : null}
      </Svg>
    </View>
  );
}

/** 12 个月覆盖预测柱（设计稿 bars） */
export function CoverageForecastBars({
  coverStart,
  animate,
}: {
  coverStart: number;
  animate: boolean;
}) {
  const start = Math.max(0.08, Math.min(0.95, coverStart));
  const end = Math.min(0.95, start + Math.max(0.12, (1 - start) * 0.45));
  const pairs = useMemo(() => {
    return Array.from({ length: 8 }, (_, i) => {
      const t = i / 7;
      const cover = start + (end - start) * t;
      const out = Math.max(0.06, cover * 0.42);
      return { cover, out, delay: i * 35 };
    });
  }, [end, start]);

  const heights = useRef(pairs.map((p) => new Animated.Value(animate ? 0 : 1))).current;

  useEffect(() => {
    if (!animate) {
      heights.forEach((h) => h.setValue(1));
      return;
    }
    heights.forEach((h) => h.setValue(0));
    const anims = pairs.map((p, i) =>
      Animated.timing(heights[i]!, {
        toValue: 1,
        duration: 580,
        delay: 180 + p.delay,
        easing: FOLD_MOTION_EASE,
        useNativeDriver: false,
      }),
    );
    const batch = Animated.parallel(anims);
    batch.start();
    return () => batch.stop();
  }, [animate, heights, pairs]);

  const now = new Date();
  const labels = [
    `${now.getMonth() + 1}月`,
    `${((now.getMonth() + 3) % 12) + 1}月`,
    `${((now.getMonth() + 6) % 12) + 1}月`,
    `${((now.getMonth() + 9) % 12) + 1}月`,
    `明年 ${now.getMonth() + 1} 月`,
  ];

  return (
    <View>
      <View style={styles.barsRow}>
        {pairs.map((p, i) => (
          <View key={i} style={styles.barPair}>
            <Animated.View
              style={[
                styles.barInc,
                {
                  height: heights[i]!.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, Math.max(8, p.cover * 58)],
                  }),
                },
              ]}
            />
            <Animated.View
              style={[
                styles.barOut,
                {
                  height: heights[i]!.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, Math.max(5, p.out * 58)],
                  }),
                },
              ]}
            />
          </View>
        ))}
      </View>
      <View style={styles.barX}>
        {labels.map((l) => (
          <Text key={l} style={styles.barXLabel}>
            {l}
          </Text>
        ))}
      </View>
      <View style={styles.forecastTags}>
        <View style={[styles.tag, styles.tagGreen]}>
          <Text style={styles.tagGreenText}>
            覆盖率 {Math.round(start * 100)}% → {Math.round(end * 100)}%
          </Text>
        </View>
        <View style={[styles.tag, styles.tagAmber]}>
          <Text style={styles.tagAmberText}>自由现金流转正</Text>
        </View>
      </View>
    </View>
  );
}

export function HealthScoreTag() {
  const { displayHealthScore, aiLoading } = useCashFlowHealthScore();
  return (
    <View style={[styles.tag, styles.tagAmber]}>
      {aiLoading ? (
        <ActivityIndicator size="small" color="#E1BE86" />
      ) : (
        <Text style={styles.tagAmberText}>健康分 {displayHealthScore}</Text>
      )}
    </View>
  );
}
