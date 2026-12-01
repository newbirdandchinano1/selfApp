/**
 * WeatherLocationScreenView 纯展示（7.C.3）。
 */
import { AppIcon } from '@/components/ui/app-icon';
import { AppInput } from '@/components/ui/app-input';
import type { WeatherLocationScreenModel } from '@/hooks/profile/use-weather-location-screen';
import { weatherLocationScreenStyles as styles } from '@/screens/profile/weather-location-screen.styles';
import React from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

export function WeatherLocationScreenView(model: WeatherLocationScreenModel) {
  const {
    applyPreset,
    fold,
    label,
    latText,
    lngText,
    loading,
    mode,
    onSave,
    presets,
    router,
    saving,
    setLabel,
    setLatText,
    setLngText,
    setMode,
  } = model;

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: fold.paper }]} edges={['top', 'bottom']}>
      <View style={styles.topBar}>
        <Pressable
          onPress={() => router.back()}
          hitSlop={10}
          style={({ pressed }) => [
            styles.navBtn,
            { borderColor: fold.line, backgroundColor: fold.card, opacity: pressed ? 0.85 : 1 },
          ]}>
          <AppIcon name="arrow-back" size={18} color={fold.ink2} />
        </Pressable>
        <Text style={[styles.title, { color: fold.ink }]}>天气位置</Text>
        <Pressable
          onPress={() => void onSave()}
          disabled={saving || loading}
          style={({ pressed }) => [
            styles.saveBtn,
            {
              backgroundColor: fold.pineButton,
              opacity: saving || loading ? 0.55 : pressed ? 0.9 : 1,
            },
          ]}>
          {saving ? (
            <ActivityIndicator size="small" color={fold.onPineButton} />
          ) : (
            <Text style={[styles.saveText, { color: fold.onPineButton }]}>保存</Text>
          )}
        </Pressable>
      </View>

      {loading ? (
        <View style={styles.loading}>
          <ActivityIndicator color={fold.pine} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <Text style={[styles.hint, { color: fold.muted }]}>
            自动定位需授权位置权限；失败时回落成都。手动模式用经纬度查天气，城市名仅作展示。
          </Text>

          <View style={[styles.modeRow, { backgroundColor: fold.card, borderColor: fold.line }]}>
            {(
              [
                { id: 'auto' as const, label: '自动定位' },
                { id: 'manual' as const, label: '手动填写' },
              ]
            ).map((opt) => {
              const active = mode === opt.id;
              return (
                <Pressable
                  key={opt.id}
                  onPress={() => setMode(opt.id)}
                  style={[
                    styles.modeChip,
                    {
                      backgroundColor: active ? fold.sage2 : fold.paper2,
                      borderColor: active ? fold.pine : fold.line,
                    },
                  ]}>
                  <Text style={{ color: active ? fold.pine : fold.ink2, fontWeight: '700', fontSize: 13 }}>
                    {opt.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <Text style={[styles.section, { color: fold.ink2 }]}>常用城市</Text>
          <View style={styles.presetRow}>
            {presets.map((p) => (
              <Pressable
                key={p.label}
                onPress={() => applyPreset(p)}
                style={({ pressed }) => [
                  styles.preset,
                  {
                    backgroundColor: fold.paper2,
                    borderColor: fold.line,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}>
                <Text style={{ color: fold.ink2, fontSize: 12, fontWeight: '600' }}>{p.label}</Text>
              </Pressable>
            ))}
          </View>

          <Text style={[styles.section, { color: fold.ink2 }]}>城市名（可选）</Text>
          <AppInput
            value={label}
            onChangeText={setLabel}
            placeholder="如：成都"
            editable={!saving}
          />

          <Text style={[styles.section, { color: fold.ink2 }]}>纬度</Text>
          <AppInput
            value={latText}
            onChangeText={setLatText}
            placeholder="如：30.57"
            keyboardType="decimal-pad"
            editable={!saving && mode === 'manual'}
          />

          <Text style={[styles.section, { color: fold.ink2 }]}>经度</Text>
          <AppInput
            value={lngText}
            onChangeText={setLngText}
            placeholder="如：104.07"
            keyboardType="decimal-pad"
            editable={!saving && mode === 'manual'}
          />

          {mode === 'auto' ? (
            <Text style={[styles.hint, { color: fold.faint }]}>
              当前为自动定位：保存后将忽略上方经纬度，改用手机 GPS。
            </Text>
          ) : (
            <Text style={[styles.hint, { color: fold.faint }]}>
              当前为手动模式：请确保纬度、经度均已填写。
            </Text>
          )}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
