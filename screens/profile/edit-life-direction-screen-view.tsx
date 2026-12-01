/**
 * EditLifeDirectionScreenView 纯展示（7.C.3）。
 */
import {
  FoldRiseIn,
  FOLD_MOTION_EASE,
} from '@/hooks/fold-motion';
import { AppIcon } from '@/components/ui/app-icon';
import { lifeRoadType } from '@/constants/life-road-theme';
import {
  EDIT_LIFE_DIRECTION_BODY_MAX,
  EDIT_LIFE_DIRECTION_KEYWORD_MAX,
  EDIT_LIFE_DIRECTION_KEYWORD_POOL,
  EDIT_LIFE_DIRECTION_SAMPLE_BODIES,
  type EditLifeDirectionScreenModel,
} from '@/hooks/profile/use-edit-life-direction-screen';
import {
  AMBER,
  CREAM,
  INK_DARK,
  SAGE,
  editLifeDirectionScreenStyles as styles,
} from '@/screens/profile/edit-life-direction-screen.styles';
import { Stack } from 'expo-router';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Circle, Defs, Line, LinearGradient, Rect, Stop } from 'react-native-svg';

function HeroGradientFill({ from, to }: { from: string; to: string }) {
  return (
    <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
      <Defs>
        <LinearGradient id="dirHeroGrad" x1="0" y1="0" x2="1" y2="1">
          <Stop offset="0" stopColor={from} />
          <Stop offset="1" stopColor={to} />
        </LinearGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill="url(#dirHeroGrad)" />
    </Svg>
  );
}

function CharRing({
  len,
  max,
  animate,
}: {
  len: number;
  max: number;
  animate: boolean;
}) {
  const ratio = Math.max(0, Math.min(1, len / max));
  const circumference = 2 * Math.PI * 11;
  const offsetAnim = useRef(new Animated.Value(circumference * (1 - ratio))).current;

  useEffect(() => {
    const target = circumference * (1 - ratio);
    if (!animate) {
      offsetAnim.setValue(target);
      return;
    }
    Animated.timing(offsetAnim, {
      toValue: target,
      duration: 280,
      easing: FOLD_MOTION_EASE,
      useNativeDriver: false,
    }).start();
  }, [animate, circumference, ratio, offsetAnim]);

  const [dashOffset, setDashOffset] = useState(circumference * (1 - ratio));
  useEffect(() => {
    const id = offsetAnim.addListener(({ value }) => setDashOffset(value));
    return () => offsetAnim.removeListener(id);
  }, [offsetAnim]);

  const stroke = ratio >= 1 ? '#E08B6D' : AMBER;

  return (
    <View style={styles.charRing}>
      <Svg width={28} height={28} viewBox="0 0 28 28" style={{ transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={14} cy={14} r={11} stroke="rgba(255,255,255,0.12)" strokeWidth={2} fill="none" />
        <Circle
          cx={14}
          cy={14}
          r={11}
          stroke={stroke}
          strokeWidth={2}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={dashOffset}
        />
      </Svg>
    </View>
  );
}

function KeywordOrbit({ keywords }: { keywords: string[] }) {
  const points = keywords.slice(0, EDIT_LIFE_DIRECTION_KEYWORD_MAX).map((_, i) => {
    const ang = (i * 120 * Math.PI) / 180;
    return { x: 50 + 34 * Math.cos(ang), y: 50 + 34 * Math.sin(ang) };
  });

  return (
    <Svg
      width={80}
      height={80}
      viewBox="0 0 100 100"
      style={styles.orbitSvg}
      pointerEvents="none">
      <Circle
        cx={50}
        cy={50}
        r={34}
        stroke={SAGE}
        strokeOpacity={0.25}
        strokeDasharray="2 4"
        fill="none"
      />
      <Circle cx={50} cy={50} r={4} fill={AMBER} />
      {points.map((p, i) => (
        <React.Fragment key={i}>
          <Line
            x1={50}
            y1={50}
            x2={p.x}
            y2={p.y}
            stroke={AMBER}
            strokeOpacity={0.4}
            strokeWidth={1}
          />
          <Circle cx={p.x} cy={p.y} r={3} fill={SAGE} />
        </React.Fragment>
      ))}
    </Svg>
  );
}

export function EditLifeDirectionScreenView(model: EditLifeDirectionScreenModel) {
  const {
    body,
    bodyLen,
    canSave,
    fillSample,
    keywords,
    loading,
    lr,
    motionOn,
    onBodyChange,
    onSave,
    onThemeChange,
    router,
    saving,
    theme,
    toggleKeyword,
    insets,
  } = model;

  return (
    <View style={[styles.safe, { backgroundColor: lr.roadDeep }]}>
      <HeroGradientFill from={lr.roadDeep} to={lr.roadDeepMid} />
      <SafeAreaView style={styles.safeInner} edges={['left', 'right']}>
        <Stack.Screen options={{ headerShown: false }} />

        <View style={[styles.appBar, { paddingTop: insets.top + 6 }]}>
          <Pressable
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="返回"
            hitSlop={10}
            style={({ pressed }) => [{ opacity: pressed ? 0.7 : 1, flexDirection: 'row', alignItems: 'center', gap: 2 }]}>
            <AppIcon name="chevron-left" size={18} color={SAGE} />
            <Text style={{ fontSize: 12, fontWeight: '500', color: SAGE }}>返回</Text>
          </Pressable>
          <Text style={[lifeRoadType.kickerTiny, { color: AMBER }]}>总方向</Text>
          <Pressable
            onPress={() => void onSave()}
            disabled={!canSave}
            accessibilityRole="button"
            accessibilityLabel="保存"
            style={({ pressed }) => [
              styles.saveTop,
              canSave
                ? { backgroundColor: AMBER, opacity: pressed ? 0.9 : 1 }
                : { backgroundColor: 'rgba(255,255,255,0.08)' },
            ]}>
            <Text
              style={{
                fontSize: 12,
                fontWeight: '600',
                color: canSave ? INK_DARK : 'rgba(255,255,255,0.3)',
              }}>
              {saving ? '保存中' : '保存'}
            </Text>
          </Pressable>
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={AMBER} />
          </View>
        ) : (
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={[
                styles.scroll,
                { paddingBottom: Math.max(insets.bottom, 16) + 32 },
              ]}
              showsVerticalScrollIndicator={false}>
              <FoldRiseIn animate={motionOn} index={0} fromY={10}>
                <View style={styles.previewCard}>
                  <KeywordOrbit keywords={keywords} />
                  <Text style={[lifeRoadType.kickerTiny, { color: SAGE }]}>实时预览</Text>
                  <Text
                    style={[
                      lifeRoadType.serifNorth,
                      { color: CREAM, marginTop: 8, fontSize: 16, lineHeight: 26 },
                    ]}>
                    {body.trim() || '你的总方向会在这里出现。'}
                  </Text>
                </View>
              </FoldRiseIn>

              <FoldRiseIn animate={motionOn} index={1} fromY={10}>
                <View style={[styles.section, styles.sectionBorder]}>
                  <View style={styles.fieldHead}>
                    <Text style={styles.fieldLabel}>长文正文 *</Text>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                      <CharRing len={bodyLen} max={EDIT_LIFE_DIRECTION_BODY_MAX} animate={motionOn} />
                      <Text style={[lifeRoadType.monoTiny, { color: SAGE }]}>
                        {bodyLen}/{EDIT_LIFE_DIRECTION_BODY_MAX}
                      </Text>
                    </View>
                  </View>
                  <TextInput
                    value={body}
                    onChangeText={onBodyChange}
                    multiline
                    placeholder="写下一句指引长期方向的话…"
                    placeholderTextColor="rgba(255,255,255,0.25)"
                    style={[
                      styles.mainText,
                      lifeRoadType.serifNorth,
                      { color: bodyLen >= EDIT_LIFE_DIRECTION_BODY_MAX ? '#E08B6D' : CREAM },
                    ]}
                    textAlignVertical="top"
                  />
                  <View style={styles.sampleRow}>
                    {EDIT_LIFE_DIRECTION_SAMPLE_BODIES.map((_, i) => (
                      <Pressable
                        key={i}
                        onPress={() => fillSample(i)}
                        style={({ pressed }) => [
                          styles.sampleChip,
                          { opacity: pressed ? 0.75 : 1 },
                        ]}>
                        <Text style={{ fontSize: 11, color: SAGE }}>示例 {i + 1}</Text>
                      </Pressable>
                    ))}
                  </View>
                </View>
              </FoldRiseIn>

              <FoldRiseIn animate={motionOn} index={2} fromY={10}>
                <View style={[styles.section, styles.sectionBorder]}>
                  <Text style={styles.fieldLabel}>年度主题（≤40）</Text>
                  <TextInput
                    value={theme}
                    onChangeText={onThemeChange}
                    placeholder="给这一年一个短名字…"
                    placeholderTextColor="rgba(255,255,255,0.25)"
                    style={[styles.lineInput, { color: CREAM }]}
                  />
                </View>
              </FoldRiseIn>

              <FoldRiseIn animate={motionOn} index={3} fromY={10}>
                <View style={styles.section}>
                  <View style={styles.fieldHead}>
                    <Text style={styles.fieldLabel}>关键词坐标</Text>
                    <Text style={{ fontSize: 11, color: AMBER }}>
                      {keywords.length}/{EDIT_LIFE_DIRECTION_KEYWORD_MAX}
                    </Text>
                  </View>
                  <View style={styles.chips}>
                    {EDIT_LIFE_DIRECTION_KEYWORD_POOL.map((kw) => {
                      const on = keywords.includes(kw);
                      return (
                        <Pressable
                          key={kw}
                          onPress={() => toggleKeyword(kw)}
                          style={[
                            styles.chip,
                            on
                              ? { backgroundColor: SAGE, borderColor: SAGE }
                              : {
                                  backgroundColor: 'transparent',
                                  borderColor: 'rgba(255,255,255,0.16)',
                                },
                          ]}>
                          <Text
                            style={{
                              fontSize: 12,
                              fontWeight: '500',
                              color: on ? INK_DARK : '#E9F2ED',
                            }}>
                            {kw}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </FoldRiseIn>
            </ScrollView>
          </KeyboardAvoidingView>
        )}
      </SafeAreaView>
    </View>
  );
}
