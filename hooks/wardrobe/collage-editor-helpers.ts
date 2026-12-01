import { Easing } from 'react-native';

export const EASE = Easing.bezier(0.22, 1, 0.36, 1);
export const SPRING = Easing.bezier(0.34, 1.56, 0.64, 1);
export const CE = {
  ink: '#F6F1E5',
  muted: 'rgba(246,241,229,0.5)',
  line: 'rgba(246,241,229,0.11)',
  gold: '#E6BC7A',
} as const;

export function pad2(n: number) {
  return String(n).padStart(2, '0');
}

export function clampScale(n: number, min = 0.35, max = 2.8) {
  return Math.min(max, Math.max(min, n));
}
