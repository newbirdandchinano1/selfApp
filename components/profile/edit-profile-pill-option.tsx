/** 编辑资料 · 胶囊选项（纯展示）。 */
import { Pressable, Text } from 'react-native';
import { useFoldTheme } from '@/hooks/use-fold-theme';

import { editProfileStyles } from './edit-profile-ui';

type PillOptionProps<T extends string> = {
  label: string;
  active: boolean;
  onPress: () => void;
  flex?: number;
};

export function PillOption<T extends string>({
  label,
  active,
  onPress,
  flex,
}: PillOptionProps<T>) {
  const { fold } = useFoldTheme();
  const styles = editProfileStyles(fold);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.pill2,
        {
          flex: flex ?? 1,
          backgroundColor: active ? fold.pineButton : '#F7F3E9',
          borderColor: active ? fold.pineButton : fold.line,
        },
        pressed && { transform: [{ scale: 0.96 }] },
      ]}>
      <Text
        style={[
          styles.pill2Label,
          { color: active ? fold.onPineButton : fold.muted, fontWeight: active ? '800' : '600' },
        ]}
        numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}
