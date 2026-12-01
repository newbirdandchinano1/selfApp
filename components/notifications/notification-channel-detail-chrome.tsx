/**
 * 提醒设置 · 页面频道详情的通用 UI：顶栏、启用开关卡、时间选择器浮层。
 * 纯展示，不接触仓库。
 */
import { Platform, Pressable, Switch, Text, View } from 'react-native';
import { AppIcon } from '@/components/ui';
import DateTimePicker, { type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import type { FoldPalette } from '@/constants/review-fold-theme';
import { styles } from './notification-channel-detail.styles';

type AppBarProps = {
  fold: FoldPalette;
  title: string;
  hint: string;
  statusText: string;
  statusOn: boolean;
  onBack: () => void;
};

export function NotificationChannelDetailAppBar({
  fold,
  title,
  hint,
  statusText,
  statusOn,
  onBack,
}: AppBarProps) {
  return (
    <View style={[styles.appBar, { borderBottomColor: fold.line }]}>
      <Pressable
        onPress={onBack}
        hitSlop={12}
        style={({ pressed }) => [
          styles.iconBtn,
          { borderColor: fold.line, backgroundColor: fold.card },
          pressed && { opacity: 0.88 },
        ]}>
        <AppIcon name="arrow-back" size={18} color={fold.ink2} />
      </Pressable>
      <View style={styles.appBarTitle}>
        <Text style={[styles.title, { color: fold.ink }]}>{title}</Text>
        <Text style={[styles.sub, { color: fold.muted }]}>{hint}</Text>
      </View>
      <View
        style={[
          styles.statusTag,
          { backgroundColor: statusOn ? fold.sage2 : fold.paper2 },
        ]}>
        <Text
          style={{
            fontSize: 10,
            fontWeight: '700',
            color: statusOn ? fold.pine : fold.muted,
          }}>
          {statusText}
        </Text>
      </View>
    </View>
  );
}

type EnableToggleProps = {
  fold: FoldPalette;
  busy: boolean;
  value: boolean;
  deliveryOn: boolean;
  masterOn: boolean;
  onChange: (v: boolean) => void;
};

export function NotificationChannelEnableToggle({
  fold,
  busy,
  value,
  deliveryOn,
  masterOn,
  onChange,
}: EnableToggleProps) {
  const track = { false: fold.trackOff, true: fold.pineButton } as const;
  return (
    <View style={[styles.card, { backgroundColor: fold.card, borderColor: fold.line, paddingVertical: 8 }]}>
      <View style={styles.toggleRow}>
        <View style={{ flex: 1, paddingRight: 10 }}>
          <Text style={[styles.rowTitle, { color: fold.ink }]}>启用本页提醒</Text>
          <Text style={[styles.rowHint, { color: fold.muted }]}>
            {deliveryOn
              ? '关闭后本页相关本地通知静默'
              : masterOn
                ? '本页已关 · 仍可预配置'
                : '总开关已关 · 仍可预配置'}
          </Text>
        </View>
        <Switch
          value={value}
          disabled={busy}
          onValueChange={onChange}
          trackColor={track}
          thumbColor="#ffffff"
        />
      </View>
    </View>
  );
}

type TimePickerModalProps = {
  fold: FoldPalette;
  open: boolean;
  draftTime: Date;
  onChange: (event: DateTimePickerEvent, date?: Date) => void;
  onCancel: () => void;
  onConfirm: () => void;
};

export function NotificationChannelTimePickerModal({
  fold,
  open,
  draftTime,
  onChange,
  onCancel,
  onConfirm,
}: TimePickerModalProps) {
  if (!open) return null;
  if (Platform.OS === 'ios') {
    return (
      <View style={styles.modalRoot}>
        <Pressable style={styles.modalBackdrop} onPress={onCancel} />
        <View style={[styles.modalCard, { backgroundColor: fold.card, borderColor: fold.line }]}>
          <DateTimePicker value={draftTime} mode="time" display="spinner" onChange={onChange} />
          <View style={styles.modalActions}>
            <Pressable onPress={onCancel} style={styles.modalBtn}>
              <Text style={{ color: fold.muted, fontWeight: '700' }}>取消</Text>
            </Pressable>
            <Pressable
              onPress={onConfirm}
              style={[styles.modalBtn, { backgroundColor: fold.pineButton }]}>
              <Text style={{ color: fold.onPineButton, fontWeight: '700' }}>确定</Text>
            </Pressable>
          </View>
        </View>
      </View>
    );
  }
  if (Platform.OS === 'android') {
    return <DateTimePicker value={draftTime} mode="time" display="default" onChange={onChange} />;
  }
  return null;
}
