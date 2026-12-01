import { useWardrobeStyles } from '@/components/wardrobe/overlays/styles';
import { FOLD_MOTION_EASE } from '@/hooks/fold-motion';
import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, Text, View } from 'react-native';

export function SheetRow({
  title,
  note,
  active,
  onPress,
  trailing,
  leading,
}: {
  title: string;
  note?: string;
  active?: boolean;
  onPress?: () => void;
  trailing?: React.ReactNode;
  leading?: React.ReactNode;
}) {
  const { styles } = useWardrobeStyles();
  return (
    <Pressable onPress={onPress} style={[styles.sheetRow, active && styles.sheetRowActive]}>
      {leading}
      <View style={styles.srCopy}>
        <Text style={[styles.srTitle, active && styles.srTitleActive]}>{title}</Text>
        {note ? <Text style={styles.srNote}>{note}</Text> : null}
      </View>
      {trailing ?? <View style={[styles.radio, active && styles.radioOn]} />}
    </Pressable>
  );
}

export function DetailGrid({ pairs }: { pairs: [string, string][] }) {
  const { styles } = useWardrobeStyles();
  return (
    <View style={styles.detailGrid}>
      {pairs.map(([label, value]) => (
        <View key={label} style={styles.dg}>
          <Text style={styles.dgLabel}>{label}</Text>
          <Text style={styles.dgValue} numberOfLines={1}>
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** 穿搭统计进度条：对齐设计稿 growX（.8s，错峰 60ms） */
export function StatBarFill({ widthPct, index }: { widthPct: number; index: number }) {
  const { styles } = useWardrobeStyles();
  const progress = useRef(new Animated.Value(0)).current;
  const target = Math.max(0, Math.min(100, widthPct));

  useEffect(() => {
    progress.setValue(0);
    const anim = Animated.timing(progress, {
      toValue: 1,
      duration: 800,
      delay: index * 60,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: false,
    });
    anim.start();
    return () => anim.stop();
  }, [index, progress, target]);

  const width = progress.interpolate({
    inputRange: [0, 1],
    outputRange: ['0%', `${target}%`],
  });

  return <Animated.View style={[styles.sbFill, { width }]} />;
}
