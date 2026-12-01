/** 编辑资料 · 字段标签（纯展示）。 */
import { Text, View } from 'react-native';
import { useFoldTheme } from '@/hooks/use-fold-theme';

import { editProfileStyles } from './edit-profile-ui';

type FieldLabelProps = {
  label: string;
  hint?: string;
};

export function FieldLabel({ label, hint }: FieldLabelProps) {
  const { fold } = useFoldTheme();
  const styles = editProfileStyles(fold);
  return (
    <View style={styles.fieldLabelRow}>
      <Text style={[styles.fieldLabel, { color: fold.ink2 }]}>{label}</Text>
      {hint ? (
        <Text style={[styles.fieldHint, { color: fold.faint }]}>{hint}</Text>
      ) : null}
    </View>
  );
}
