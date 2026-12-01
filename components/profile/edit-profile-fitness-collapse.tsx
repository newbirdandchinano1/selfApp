/** 编辑资料 · 健身展开区（纯展示）。 */
import { useEffect, useRef } from 'react';
import { Animated } from 'react-native';

import { FOLD_MOTION_EASE } from '@/hooks/fold-motion';

type FitnessCollapseProps = {
  open: boolean;
  children: React.ReactNode;
};

export function FitnessCollapse({ open, children }: FitnessCollapseProps) {
  const progress = useRef(new Animated.Value(open ? 1 : 0)).current;

  useEffect(() => {
    Animated.timing(progress, {
      toValue: open ? 1 : 0,
      duration: 400,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: false,
    }).start();
  }, [open, progress]);

  const maxHeight = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 280],
  });
  const opacity = progress.interpolate({
    inputRange: [0, 0.35, 1],
    outputRange: [0, 0.4, 1],
  });

  // eslint-disable-next-line react/no-unescaped-entities
  return (
    <Animated.View style={{ maxHeight, opacity, overflow: 'hidden' }}>{children}</Animated.View>
  );
}
