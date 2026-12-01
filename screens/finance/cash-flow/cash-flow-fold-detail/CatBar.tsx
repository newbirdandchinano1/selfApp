import { FOLD_MOTION_EASE } from '@/hooks/fold-motion';
import React, { useEffect, useRef } from 'react';
import { Animated, Text, View } from 'react-native';

import { formatMoney } from './helpers';
import { styles } from './styles';

export function CatBar({
  name,
  amount,
  total,
  color,
  index,
  animate,
  mono,
  muted,
  ink,
}: {
  name: string;
  amount: number;
  total: number;
  color: string;
  index: number;
  animate: boolean;
  mono: string;
  muted: string;
  ink: string;
}) {
  const pct = total > 0 ? amount / total : 0;
  const width = useRef(new Animated.Value(animate ? 0 : pct)).current;

  useEffect(() => {
    if (!animate) {
      width.setValue(pct);
      return;
    }
    width.setValue(0);
    const anim = Animated.timing(width, {
      toValue: pct,
      duration: 700,
      delay: 160 + index * 55,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [animate, index, pct, width]);

  return (
    <View style={styles.catBar}>
      <Text style={[styles.catName, { color: ink }]} numberOfLines={1}>
        {name}
      </Text>
      <View style={styles.catTrack}>
        <Animated.View
          style={[
            styles.catFill,
            {
              backgroundColor: color,
              width: width.interpolate({
                inputRange: [0, 1],
                outputRange: ['0%', '100%'],
              }),
            },
          ]}
        />
      </View>
      <Text style={[styles.catNum, { color: muted, fontFamily: mono }]}>{formatMoney(amount)}</Text>
      <Text style={[styles.catPct, { color: muted, fontFamily: mono }]}>{Math.round(pct * 100)}%</Text>
    </View>
  );
}
