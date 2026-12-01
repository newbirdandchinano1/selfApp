/** 编辑资料 · 画像进度环（纯展示）。 */
import { useEffect, useRef, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useFoldTheme } from '@/hooks/use-fold-theme';

import { foldFonts } from '@/constants/review-fold-theme';
import { FOLD_MOTION_EASE } from '@/hooks/fold-motion';
import { editProfileStyles } from './edit-profile-ui';

type CharRingProps = {
  ratio: number;
  animate: boolean;
};

export function CharRing({ ratio, animate }: CharRingProps) {
  const { fold } = useFoldTheme();
  const styles = editProfileStyles(fold);
  const clamped = Math.max(0, Math.min(1, ratio));
  const circumference = 2 * Math.PI * 14;
  const offsetAnim = useRef(new Animated.Value(circumference)).current;

  useEffect(() => {
    const target = circumference * (1 - clamped);
    if (!animate) {
      offsetAnim.setValue(target);
      return;
    }
    Animated.timing(offsetAnim, {
      toValue: target,
      duration: 280,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: false,
    }).start();
  }, [animate, circumference, clamped, offsetAnim]);

  const [dashOffset, setDashOffset] = useState(circumference * (1 - clamped));
  useEffect(() => {
    const id = offsetAnim.addListener(({ value }) => setDashOffset(value));
    return () => offsetAnim.removeListener(id);
  }, [offsetAnim]);

  const pct = Math.round(clamped * 100);

  return (
    <View style={styles.charRing}>
      <Svg width={34} height={34} viewBox="0 0 34 34" style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={17} cy={17} r={14} stroke={fold.line} strokeWidth={3} fill="none" />
        <Circle
          cx={17}
          cy={17}
          r={14}
          stroke={fold.amber}
          strokeWidth={3}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
        />
      </Svg>
      <Text style={[styles.charRingPct, { color: '#8A6222', fontFamily: foldFonts.mono }]}>{pct}%</Text>
    </View>
  );
}
