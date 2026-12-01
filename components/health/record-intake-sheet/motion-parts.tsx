import { resolveStoredImageDisplayUri } from '@/hooks/bridges/stored-images';
import { MaterialIcons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { Animated, StyleSheet, Text, TextInput, View } from 'react-native';
import {
  HEALTH_MOTION_EASE,
  HEALTH_MOTION_SPRING,
  MANUAL_ENTER_MS,
  MANUAL_ENTER_RISE_PX,
  MANUAL_ENTER_STAGGER_MS,
  NUTRIENT_POP_STAGGER_MS,
} from './constants';
import { styles } from './styles';
import type { NutrientTileItem, SparkSpec } from './types';

export function StaggerPop({
  index,
  animate,
  animKey,
  reduceMotion,
  children,
}: {
  index: number;
  animate: boolean;
  animKey: number;
  reduceMotion: boolean;
  children: React.ReactNode;
}) {
  const progress = React.useRef(new Animated.Value(animate && !reduceMotion ? 0 : 1)).current;

  React.useEffect(() => {
    if (!animate || reduceMotion) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 340,
      delay: index * NUTRIENT_POP_STAGGER_MS,
      easing: HEALTH_MOTION_SPRING,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [animate, animKey, index, progress, reduceMotion]);

  const scale = progress.interpolate({
    inputRange: [0, 0.7, 1],
    outputRange: [0.86, 1.04, 1],
  });

  return (
    <Animated.View style={{ opacity: progress, transform: [{ scale }], width: '48%', flexGrow: 1 }}>
      {children}
    </Animated.View>
  );
}

/** 设计稿 riseIn / anim-item：opacity + translateY(12→0)，错峰 45ms */
export function StaggerRiseItem({
  index,
  animKey,
  reduceMotion,
  style,
  children,
}: {
  index: number;
  animKey: number;
  reduceMotion: boolean;
  style?: React.ComponentProps<typeof Animated.View>['style'];
  children: React.ReactNode;
}) {
  const progress = React.useRef(new Animated.Value(reduceMotion ? 1 : 0)).current;

  React.useEffect(() => {
    if (reduceMotion) {
      progress.setValue(1);
      return;
    }
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: MANUAL_ENTER_MS,
      delay: index * MANUAL_ENTER_STAGGER_MS,
      easing: HEALTH_MOTION_EASE,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [animKey, index, progress, reduceMotion]);

  return (
    <Animated.View
      style={[
        style,
        {
          opacity: progress,
          transform: [
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [MANUAL_ENTER_RISE_PX, 0],
              }),
            },
          ],
        },
      ]}
    >
      {children}
    </Animated.View>
  );
}

export function NutrientTiles({
  items,
  editable,
  onChange,
  staggerIn,
  staggerKey = 0,
  reduceMotion = false,
}: {
  items: NutrientTileItem[];
  editable?: boolean;
  onChange?: (key: string, value: string) => void;
  /** 解析成功后四项 45ms 错峰弹入 */
  staggerIn?: boolean;
  staggerKey?: number;
  reduceMotion?: boolean;
}) {
  return (
    <View style={styles.metricGrid}>
      {items.map((item, index) => {
        const tile = (
          <View style={[styles.metricTile, { backgroundColor: item.soft, width: '100%' }]}>
            {editable && onChange ? (
              <TextInput
                value={item.value}
                onChangeText={(v) => onChange(item.key, v)}
                keyboardType="decimal-pad"
                style={[styles.metricValueInput, { color: item.accent }]}
                placeholder="0"
                placeholderTextColor={`${item.accent}88`}
              />
            ) : (
              <Text style={[styles.metricValue, { color: item.accent }]}>{item.value}</Text>
            )}
            <Text style={[styles.metricLabel, { color: item.accent }]}>
              {item.label} {item.unit}
            </Text>
          </View>
        );
        if (!staggerIn) {
          return (
            <View key={item.key} style={{ width: '48%', flexGrow: 1 }}>
              {tile}
            </View>
          );
        }
        return (
          <StaggerPop
            key={`${item.key}-${staggerKey}`}
            index={index}
            animate
            animKey={staggerKey}
            reduceMotion={reduceMotion}
          >
            {tile}
          </StaggerPop>
        );
      })}
    </View>
  );
}

/** 金色粒子外扩（设计稿 N08 / N13） */
export function SparkBurstOverlay({
  sparks,
  origin,
  onDone,
}: {
  sparks: SparkSpec[];
  origin: { x: number; y: number };
  onDone: () => void;
}) {
  React.useEffect(() => {
    if (sparks.length === 0) return;
    const t = setTimeout(onDone, 900);
    return () => clearTimeout(t);
  }, [onDone, sparks]);

  if (sparks.length === 0) return null;

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {sparks.map((spark, i) => (
        <SparkDot key={spark.id} spark={spark} origin={origin} delay={i * 22} />
      ))}
    </View>
  );
}

export function SparkDot({
  spark,
  origin,
  delay,
}: {
  spark: SparkSpec;
  origin: { x: number; y: number };
  delay: number;
}) {
  const progress = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 800,
      delay,
      easing: HEALTH_MOTION_EASE,
      useNativeDriver: true,
    });
    anim.start();
    return () => anim.stop();
  }, [delay, progress]);

  return (
    <Animated.View
      style={[
        styles.sparkDot,
        {
          backgroundColor: spark.color,
          left: origin.x - 2,
          top: origin.y - 2,
          opacity: progress.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 1, 0] }),
          transform: [
            {
              translateX: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, spark.dx],
              }),
            },
            {
              translateY: progress.interpolate({
                inputRange: [0, 1],
                outputRange: [0, spark.dy],
              }),
            },
            {
              scale: progress.interpolate({
                inputRange: [0, 0.25, 1],
                outputRange: [0.4, 1, 1],
              }),
            },
          ],
        },
      ]}
    />
  );
}

export function SuccessRing({ origin, color }: { origin: { x: number; y: number }; color: string }) {
  const progress = React.useRef(new Animated.Value(0)).current;
  React.useEffect(() => {
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: 800,
      easing: HEALTH_MOTION_EASE,
      useNativeDriver: true,
    }).start();
  }, [progress]);

  return (
    <Animated.View
      pointerEvents="none"
      style={[
        styles.successRing,
        {
          borderColor: color,
          left: origin.x - 27,
          top: origin.y - 27,
          opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [0.8, 0] }),
          transform: [
            {
              scale: progress.interpolate({ inputRange: [0, 1], outputRange: [0.4, 2.4] }),
            },
          ],
        },
      ]}
    />
  );
}



export function RecentPhotoThumb({ uri }: { uri: string | null }) {
  const [displayUri, setDisplayUri] = React.useState<string | null>(null);
  React.useEffect(() => {
    let cancelled = false;
    void (async () => {
      const next = await resolveStoredImageDisplayUri(uri);
      if (!cancelled) setDisplayUri(next);
    })();
    return () => {
      cancelled = true;
    };
  }, [uri]);
  if (!displayUri) {
    return (
      <View style={styles.recentPhotoThumbFallback}>
        <MaterialIcons name="restaurant" size={16} color="#7E877F" />
      </View>
    );
  }
  return <Image source={{ uri: displayUri }} style={styles.recentPhotoThumb} contentFit="cover" />;
}
