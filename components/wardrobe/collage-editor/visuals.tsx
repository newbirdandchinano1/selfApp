import type { CollageStickerType, CollageTool } from '@/components/wardrobe/collage-model';
import { wardrobeFonts } from '@/constants/wardrobe-theme';
import React from 'react';
import { Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  LinearGradient,
  Path,
  Rect,
  Stop,
  Text as SvgText,
} from 'react-native-svg';

export function PhotoSvg({ kind, w, h }: { kind: 'portrait' | 'detail'; w: number; h: number }) {
  if (kind === 'detail') {
    return (
      <Svg width={w} height={h} viewBox="0 0 180 225">
        <Defs>
          <LinearGradient id="fab" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor="#EBE1CF" />
            <Stop offset="0.52" stopColor="#C5AD8C" />
            <Stop offset="1" stopColor="#8E7659" />
          </LinearGradient>
        </Defs>
        <Rect width={180} height={225} fill="url(#fab)" />
        <Path
          d="M-18 24c35 18 42 56 82 60s52-29 91-13"
          fill="none"
          stroke="#F6EFE2"
          strokeWidth={11}
          opacity={0.32}
        />
        <SvgText x={14} y={209} fill="#FFF8E8" opacity={0.68} fontSize={5} fontFamily="monospace">
          FABRIC STUDY / 02
        </SvgText>
      </Svg>
    );
  }
  return (
    <Svg width={w} height={h} viewBox="0 0 180 225">
      <Defs>
        <LinearGradient id="room" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor="#EFE5D5" />
          <Stop offset="0.55" stopColor="#D9CBB8" />
          <Stop offset="1" stopColor="#BFAD94" />
        </LinearGradient>
        <LinearGradient id="shirt" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor="#345C4C" />
          <Stop offset="1" stopColor="#1F3B31" />
        </LinearGradient>
      </Defs>
      <Rect width={180} height={225} fill="url(#room)" />
      <Circle cx={36} cy={41} r={31} fill="#F5E4C7" opacity={0.55} />
      <Path d="M0 168 180 145v80H0Z" fill="#CDBEA5" />
      <Path d="M44 225c0-54 19-78 46-78s46 24 46 78Z" fill="url(#shirt)" />
      <Path d="M77 126h26v23c0 11-26 11-26 0Z" fill="#D8A98B" />
      <Ellipse cx={90} cy={101} rx={29} ry={35} fill="#E6BCA0" />
      <Path
        d="M60 96c-2-35 16-53 31-53 22 0 37 20 31 55-6-13-16-20-31-20-13 0-24 6-31 18Z"
        fill="#2C2725"
      />
      <SvgText x={13} y={209} fill="#FFF8E8" opacity={0.72} fontSize={5} fontFamily="monospace">
        OOTD · NOV 02
      </SvgText>
    </Svg>
  );
}

export function StickerVisual({ type, preview }: { type: CollageStickerType; preview?: boolean }) {
  const scale = preview ? 0.72 : 1;
  if (type === 'tape') {
    return (
      <View
        style={{
          width: 58 * scale,
          height: 18 * scale,
          backgroundColor: 'rgba(255,245,215,0.66)',
          borderLeftWidth: 1,
          borderRightWidth: 1,
          borderColor: 'rgba(118,96,62,0.24)',
          borderStyle: 'dashed',
        }}
      />
    );
  }
  if (type === 'stamp') {
    return (
      <View
        style={{
          width: 52 * scale,
          height: 52 * scale,
          borderRadius: 26 * scale,
          borderWidth: 1,
          borderColor: 'rgba(35,58,47,0.38)',
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: 'rgba(255,250,239,0.24)',
        }}>
        <Text
          style={{
            fontFamily: wardrobeFonts.mono,
            fontSize: 5 * scale,
            letterSpacing: 0.6,
            color: '#2D4A3E',
            textAlign: 'center',
            lineHeight: 7.5 * scale,
          }}>
          {'ATELIER\nLOOK 01'}
        </Text>
      </View>
    );
  }
  if (type === 'label') {
    return (
      <View
        style={{
          paddingHorizontal: 7 * scale,
          paddingVertical: 4 * scale,
          backgroundColor: '#F1E2C5',
          borderWidth: 1,
          borderColor: 'rgba(112,92,62,0.16)',
        }}>
        <Text
          style={{
            fontFamily: wardrobeFonts.mono,
            fontSize: 5 * scale,
            letterSpacing: 0.5,
            color: '#4E493B',
          }}>
          NOV · 02
        </Text>
      </View>
    );
  }
  if (type === 'heart') {
    return (
      <Svg width={27 * scale} height={27 * scale} viewBox="0 0 24 24">
        <Path
          d="M20.5 8.8c0 4.2-8.5 10-8.5 10s-8.5-5.8-8.5-10A4.3 4.3 0 0 1 12 6.5a4.3 4.3 0 0 1 8.5 2.3Z"
          fill="#B96664"
        />
      </Svg>
    );
  }
  if (type === 'asterisk') {
    return (
      <Svg width={30 * scale} height={30 * scale} viewBox="0 0 24 24" fill="none">
        <Path
          d="M12 3v18M4.2 7.5l15.6 9M4.2 16.5l15.6-9M8.5 4.5l7 15M8.5 19.5l7-15"
          stroke="#C88B43"
          strokeWidth={1.25}
          strokeLinecap="round"
        />
      </Svg>
    );
  }
  return (
    <Svg width={30 * scale} height={30 * scale} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 3.5 13.7 8l4.6 1.8-4.6 1.8-1.7 4.7-1.8-4.7-4.7-1.8L10.2 8 12 3.5Z"
        stroke="#C88B43"
        strokeWidth={1.3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <Path
        d="m18.5 16.5.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z"
        stroke="#C88B43"
        strokeWidth={1.3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

export function ToolIcon({ name, color }: { name: CollageTool; color: string }) {
  if (name === 'background') {
    return (
      <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
        <Rect x={4} y={4} width={16} height={16} rx={2} stroke={color} strokeWidth={1.4} />
        <Path d="M4 12h16M12 4v16" stroke={color} strokeWidth={1.4} />
        <Path d="M7 7h2v2H7zM15 7h2v2h-2zM7 15h2v2H7zM15 15h2v2h-2z" fill={color} stroke="none" />
      </Svg>
    );
  }
  if (name === 'items') {
    return (
      <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
        <Path
          d="M8.7 5.2 6 6.6l-2 4.8 2.5 1 1.4-2.8V19h8.2V9.6l1.4 2.8 2.5-1-2-4.8-2.7-1.4L12 8.2l-3.3-3Z"
          stroke={color}
          strokeWidth={1.4}
          strokeLinejoin="round"
        />
      </Svg>
    );
  }
  if (name === 'photo') {
    return (
      <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
        <Rect x={3.5} y={4.5} width={17} height={15} rx={2} stroke={color} strokeWidth={1.4} />
        <Circle cx={8.5} cy={9.5} r={1.5} stroke={color} strokeWidth={1.4} />
        <Path d="m5 17 4.5-4.5 3 3 2.5-2.5L20 18" stroke={color} strokeWidth={1.4} strokeLinejoin="round" />
      </Svg>
    );
  }
  if (name === 'text') {
    return (
      <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
        <Path d="M5 19 12 5l7 14M8.4 13.2h7.2" stroke={color} strokeWidth={1.4} strokeLinecap="round" />
      </Svg>
    );
  }
  return (
    <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
      <Path
        d="m12 3.8 2.1 5.3 5.7.5-4.4 3.8 1.4 5.6-4.8-3.1-4.8 3.1L8.6 13.4 4.2 9.6l5.7-.5L12 3.8Z"
        stroke={color}
        strokeWidth={1.4}
        strokeLinejoin="round"
      />
    </Svg>
  );
}
