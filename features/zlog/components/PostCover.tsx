import React, { useState } from 'react';
import {
  DimensionValue,
  Image,
  StyleSheet,
  View,
  type ViewStyle,
} from 'react-native';
import { imageUrl } from '../api/client';
import { GradientCover } from './GradientCover';

type Props = {
  cover?: string | null;
  seed: number;
  glyph: string;
  height?: number;
  width?: DimensionValue;
  radius?: number;
  fontSize?: number;
  style?: ViewStyle;
};

/** 有接口封面则展示真实图片，否则回退渐变占位 */
export function PostCover({
  cover,
  seed,
  glyph,
  height = 160,
  width = '100%',
  radius = 16,
  fontSize,
  style,
}: Props) {
  const uri = imageUrl(cover);
  const [failed, setFailed] = useState(false);

  if (uri && !failed) {
    return (
      <View
        style={[
          {
            height,
            width,
            borderRadius: radius,
            overflow: 'hidden',
            backgroundColor: '#1a1a1a',
          },
          style,
        ]}
      >
        <Image
          source={{ uri }}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          onError={() => setFailed(true)}
        />
      </View>
    );
  }

  return (
    <GradientCover
      seed={seed}
      glyph={glyph}
      height={height}
      width={width}
      radius={radius}
      fontSize={fontSize}
      style={style}
    />
  );
}
