import * as SplashScreen from 'expo-splash-screen';
import { Platform } from 'react-native';

let inflight: Promise<boolean> | null = null;
let confirmedHidden = false;

export function isNativeSplashConfirmedHidden(): boolean {
  return confirmedHidden || Platform.OS === 'web';
}

/**
 * iOS 生产包上 hideAsync 偶发首次无效（返回 undefined），多见于真机 RELEASE；
 * iPad 上复现更明显。短间隔重试直到返回 true 或耗尽次数。
 * @returns 是否已确认隐藏
 * @see https://github.com/expo/expo/discussions/28175
 */
export async function hideNativeSplashWithRetry(opts?: {
  attempts?: number;
  intervalMs?: number;
}): Promise<boolean> {
  if (Platform.OS === 'web') {
    confirmedHidden = true;
    return true;
  }
  if (confirmedHidden) return true;
  if (inflight) return inflight;

  const attempts = opts?.attempts ?? 30;
  const intervalMs = opts?.intervalMs ?? 100;

  inflight = (async () => {
    for (let i = 0; i < attempts; i += 1) {
      if (confirmedHidden) return true;
      try {
        const result = await SplashScreen.hideAsync();
        if (result === true) {
          confirmedHidden = true;
          return true;
        }
      } catch {
        /* 继续重试 */
      }
      await new Promise<void>((resolve) => setTimeout(resolve, intervalMs));
    }
    return confirmedHidden;
  })().finally(() => {
    inflight = null;
  });

  return inflight;
}
