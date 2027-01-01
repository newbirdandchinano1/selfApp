/**
 * 收纳箱 · Agent 司库对话（半屏 Modal）。
 */
import { MotionPressable } from '@/components/ui/motion-pressable';
import type { StorageBoxScreenModel } from '@/hooks/profile/use-storage-box-screen';
import { MaterialIcons } from '@expo/vector-icons';
import React, { useEffect, useRef } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';

import { storageBoxScreenStyles as s } from './storage-box-screen.styles';

type Props = Pick<
  StorageBoxScreenModel,
  | 'fold'
  | 'palette'
  | 'fonts'
  | 'insets'
  | 'aiMessages'
  | 'aiInput'
  | 'setAiInput'
  | 'aiBusy'
  | 'aiQuickPrompts'
  | 'closeOverlay'
  | 'askAi'
> & { visible: boolean };

export function StorageBoxAiSheet(p: Props) {
  const { fold, palette, fonts, insets, visible } = p;
  const scrollRef = useRef<ScrollView>(null);

  const scrollToBottom = (animated = true) => {
    // 布局完成后再滚，避免长气泡高度未算完
    requestAnimationFrame(() => {
      scrollRef.current?.scrollToEnd({ animated });
    });
  };

  useEffect(() => {
    if (!visible) return;
    const t = setTimeout(() => scrollToBottom(true), 80);
    return () => clearTimeout(t);
  }, [p.aiMessages, p.aiBusy, visible]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={p.closeOverlay}>
      <View style={s.aiBackdrop}>
        <Pressable style={{ flex: 1 }} onPress={p.closeOverlay} />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={[
            s.aiSheet,
            {
              backgroundColor: palette.paper,
              borderColor: palette.line,
              paddingBottom: Math.max(insets.bottom, 8),
            },
          ]}>
          <View
            style={[
              s.aiHeader,
              { backgroundColor: fold.paper2, borderBottomColor: palette.line },
            ]}>
            <View style={s.aiHeaderLeft}>
              <View
                style={[
                  s.brandIcon,
                  {
                    backgroundColor: fold.pineButton,
                    borderWidth: 1,
                    borderColor: 'rgba(196,125,59,0.4)',
                  },
                ]}>
                <MaterialIcons name="auto-awesome" size={16} color={fold.amber} />
              </View>
              <View>
                <Text style={[s.overlayTitle, { color: palette.ink, fontFamily: fonts.serif }]}>
                  收纳 AI 司库
                </Text>
                <Text style={{ fontSize: 11, color: palette.muted, marginTop: 2 }}>
                  经 Agent 查询收纳台账
                </Text>
              </View>
            </View>
            <MotionPressable
              onPress={p.closeOverlay}
              style={[
                s.iconBtn,
                { backgroundColor: palette.card, borderWidth: 0.5, borderColor: palette.line },
              ]}
              pressScale={0.95}>
              <MaterialIcons name="close" size={16} color={palette.muted} />
            </MotionPressable>
          </View>

          <ScrollView
            ref={scrollRef}
            style={s.aiScroll}
            contentContainerStyle={s.aiMessages}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => scrollToBottom(true)}>
            {p.aiMessages.map(msg =>
              msg.role === 'user' ? (
                <View key={msg.id} style={[s.aiBubbleRow, s.aiBubbleRowUser]}>
                  <View
                    style={[
                      s.aiBubble,
                      {
                        backgroundColor: fold.pineButton,
                        borderColor: fold.pineButton,
                        borderTopRightRadius: 4,
                      },
                    ]}>
                    <Text style={[s.aiBubbleText, { color: fold.onPineButton }]}>{msg.text}</Text>
                  </View>
                </View>
              ) : (
                <View key={msg.id} style={s.aiBubbleRow}>
                  <View style={[s.aiAvatar, { backgroundColor: fold.pineButton }]}>
                    <MaterialIcons name="smart-toy" size={16} color={fold.amber} />
                  </View>
                  <View
                    style={[
                      s.aiBubble,
                      {
                        backgroundColor: palette.card,
                        borderColor: palette.line,
                        borderTopLeftRadius: 4,
                      },
                    ]}>
                    <Text style={[s.aiBubbleText, { color: palette.ink }]}>{msg.text}</Text>
                  </View>
                </View>
              ),
            )}

            {p.aiMessages.length <= 1 ? (
              <View style={s.aiQuickWrap}>
                {p.aiQuickPrompts.map(prompt => (
                  <MotionPressable
                    key={prompt}
                    onPress={() => void p.askAi(prompt)}
                    style={[
                      s.aiQuick,
                      { backgroundColor: palette.card, borderColor: palette.line },
                    ]}
                    pressScale={0.97}>
                    <Text style={[s.aiQuickText, { color: palette.muted }]}>{prompt}</Text>
                  </MotionPressable>
                ))}
              </View>
            ) : null}

            {p.aiBusy ? (
              <View style={s.aiBubbleRow}>
                <View style={[s.aiAvatar, { backgroundColor: fold.pineButton }]}>
                  <MaterialIcons name="smart-toy" size={16} color={fold.amber} />
                </View>
                <View
                  style={[
                    s.aiBubble,
                    {
                      backgroundColor: palette.card,
                      borderColor: palette.line,
                      borderTopLeftRadius: 4,
                    },
                  ]}>
                  <Text style={[s.aiBubbleText, { color: palette.muted }]}>
                    正在翻阅收纳台账...
                  </Text>
                </View>
              </View>
            ) : null}
          </ScrollView>

          <View
            style={[
              s.aiInputRow,
              { borderTopColor: palette.line, backgroundColor: palette.paper },
            ]}>
            <TextInput
              value={p.aiInput}
              onChangeText={p.setAiInput}
              placeholder="问问司库：我的东西放在哪..."
              placeholderTextColor={palette.faint}
              editable={!p.aiBusy}
              onSubmitEditing={() => void p.askAi()}
              returnKeyType="send"
              style={[
                s.textInput,
                {
                  flex: 1,
                  paddingVertical: 10,
                  backgroundColor: palette.card,
                  borderColor: palette.line,
                  color: palette.ink,
                },
              ]}
            />
            <MotionPressable
              onPress={() => void p.askAi()}
              disabled={p.aiBusy || !p.aiInput.trim()}
              style={[
                s.aiSend,
                {
                  backgroundColor: fold.pineButton,
                  opacity: p.aiBusy || !p.aiInput.trim() ? 0.5 : 1,
                },
              ]}
              pressScale={0.95}>
              <MaterialIcons name="send" size={16} color={fold.onPineButton} />
            </MotionPressable>
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}
