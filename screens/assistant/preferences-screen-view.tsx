/**
 * AssistantPreferencesScreenView 纯展示（2.G.8）。
 */
// @ts-nocheck
/**
 * Agent 偏好管理：自然语言条目 CRUD，真相源在 Agent 端文件。
 */
import { MaterialIcons } from '@expo/vector-icons';
import { Radius, Spacing } from '@/constants/design-tokens';
import { appFonts } from '@/constants/app-fonts';
import { useAppTheme } from '@/hooks/use-app-theme';
import { AGENT_PREFS_USER_ID, formatPrefsUpdatedAt, loadAgentPreferences, writeAgentPreferenceCreate, writeAgentPreferenceDelete, writeAgentPreferenceUpdate, type AgentPrefItem, type AgentPrefSnapshot } from '@/hooks/assistant/assistant-prefs-entity-writes';
import { toast, toUserMessage } from '@/lib/app-feedback';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Keyboard, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { preferencesScreenStyles as styles } from '@/screens/assistant/preferences-screen.styles';
import type { AssistantPreferencesScreenModel } from '@/hooks/assistant/use-assistant-preferences-screen';

function sourceLabel(source: AgentPrefItem['source']): string {
  if (source === 'chat') return '对话记住';
  if (source === 'system') return '系统';
  return '手动添加';
}
function sourceIcon(source: AgentPrefItem['source']): keyof typeof MaterialIcons.glyphMap {
  if (source === 'chat') return 'chat-bubble-outline';
  if (source === 'system') return 'settings';
  return 'edit';
}

export function AssistantPreferencesScreenView(model: AssistantPreferencesScreenModel) {
  const {
    closeEditor,
    colors,
    count,
    draft,
    editing,
    editorOpen,
    insets,
    keyboardHeight,
    loading,
    onDelete,
    onSave,
    openCreate,
    openEdit,
    reload,
    router,
    saving,
    setDraft,
    setEditing,
    setEditorOpen,
    setKeyboardHeight,
    setLoading,
    setSaving,
    setSnap,
    sheetBottomPad,
    snap,
  } = model;

  return (
<View style={[styles.root, {
  backgroundColor: colors.background
}]}>
      <View style={[styles.headWrap, {
    paddingTop: insets.top,
    backgroundColor: colors.headerScrim,
    borderBottomColor: colors.outline
  }]}>
        <View style={styles.head}>
          <Pressable onPress={() => {
        if (router.canGoBack()) router.back();else router.replace('/assistant/chat' as never);
      }} accessibilityLabel="返回" hitSlop={8} style={({
        pressed
      }) => [styles.iconBtn, {
        backgroundColor: colors.surface,
        borderColor: colors.outline,
        opacity: pressed ? 0.85 : 1
      }]}>
            <Text style={[styles.backGlyph, {
          color: colors.primary
        }]}>‹</Text>
          </Pressable>

          <View style={styles.headCopy}>
            <Text style={[styles.title, {
          color: colors.text
        }]}>偏好管理</Text>
            <Text style={[styles.subtitle, {
          color: colors.textMuted
        }]} numberOfLines={1}>
              Agent 据此组织回答
            </Text>
          </View>

          <Pressable onPress={openCreate} accessibilityLabel="添加偏好" hitSlop={8} style={({
        pressed
      }) => [styles.addBtn, {
        backgroundColor: colors.primary,
        opacity: pressed ? 0.88 : 1
      }]}>
            <MaterialIcons name="add" size={18} color={colors.onPrimary} />
            <Text style={[styles.addBtnText, {
          color: colors.onPrimary
        }]}>添加</Text>
          </Pressable>
        </View>
      </View>

      <View style={styles.metaBlock}>
        <View style={[styles.metaCard, {
      backgroundColor: colors.primaryMuted,
      borderColor: colors.outline
    }]}>
          <View style={styles.metaTop}>
            <View style={[styles.metaMark, {
          backgroundColor: colors.primary
        }]}>
              <Text style={[styles.metaMarkGlyph, {
            color: colors.onPrimary
          }]}>◎</Text>
            </View>
            <View style={styles.metaCopy}>
              <Text style={[styles.metaTitle, {
            color: colors.text
          }]}>
                {count > 0 ? `${count} 条偏好` : '暂无偏好'}
              </Text>
              <Text style={[styles.metaSync, {
            color: colors.textMuted
          }]}>
                上次同步 · v{snap?.version ?? 0} · {formatPrefsUpdatedAt(snap?.updated_at || '')}
              </Text>
            </View>
          </View>
          <Text style={[styles.metaHint, {
        color: colors.textSecondary
      }]}>
            用自然语言写下你希望 Agent 长期遵守的习惯。对话里说「记住…」也会写到这里。
          </Text>
        </View>
      </View>

      {loading && !snap ? <View style={styles.center}>
          <ActivityIndicator color={colors.primary} />
        </View> : <FlatList data={snap?.items ?? []} keyExtractor={item => item.id} contentContainerStyle={[styles.list, count === 0 ? styles.listEmpty : null, {
    paddingBottom: Math.max(insets.bottom, 24) + 24
  }]} refreshing={loading} onRefresh={() => void reload()} keyboardShouldPersistTaps="handled" ItemSeparatorComponent={() => <View style={{
    height: 10
  }} />} ListEmptyComponent={<View style={styles.emptyWrap}>
              <View style={[styles.emptyIcon, {
      backgroundColor: colors.surface,
      borderColor: colors.outline
    }]}>
                <MaterialIcons name="psychology" size={28} color={colors.primary} />
              </View>
              <Text style={[styles.emptyTitle, {
      color: colors.text
    }]}>还没有偏好</Text>
              <Text style={[styles.emptyBody, {
      color: colors.textMuted
    }]}>
                点右上角添加，或在对话里说「记住回答尽量简洁」。
              </Text>
              <Pressable onPress={openCreate} style={({
      pressed
    }) => [styles.emptyCta, {
      backgroundColor: colors.primary,
      opacity: pressed ? 0.9 : 1
    }]}>
                <Text style={[styles.emptyCtaText, {
        color: colors.onPrimary
      }]}>写第一条偏好</Text>
              </Pressable>
            </View>} renderItem={({
    item
  }) => <Pressable onPress={() => openEdit(item)} style={({
    pressed
  }) => [styles.row, {
    backgroundColor: colors.surface,
    borderColor: colors.outline,
    opacity: pressed ? 0.92 : 1
  }]}>
              <Text style={[styles.rowBody, {
      color: colors.text
    }]}>{item.content}</Text>
              <View style={styles.rowMeta}>
                <View style={[styles.tag, {
        backgroundColor: colors.primaryMuted
      }]}>
                  <MaterialIcons name={sourceIcon(item.source)} size={12} color={colors.secondary} />
                  <Text style={[styles.tagText, {
          color: colors.secondary
        }]}>
                    {sourceLabel(item.source)}
                  </Text>
                </View>
                <Pressable onPress={() => onDelete(item)} hitSlop={10} accessibilityLabel="删除偏好" style={({
        pressed
      }) => [styles.deleteBtn, {
        borderColor: colors.outline,
        opacity: pressed ? 0.7 : 1
      }]}>
                  <MaterialIcons name="delete-outline" size={16} color={colors.danger} />
                </Pressable>
              </View>
            </Pressable>} />}

      <Modal visible={editorOpen} animationType="fade" transparent onRequestClose={closeEditor} statusBarTranslucent>
        <View style={[styles.modalRoot, {
      backgroundColor: colors.overlay
    }]}>
          <Pressable style={StyleSheet.absoluteFill} onPress={closeEditor} />
          <View style={[styles.sheet, {
        backgroundColor: colors.background,
        paddingBottom: sheetBottomPad,
        borderColor: colors.outline
      }]}>
            <View style={[styles.sheetHandle, {
          backgroundColor: colors.outline
        }]} />
            <View style={styles.sheetHead}>
              <Text style={[styles.sheetTitle, {
            color: colors.text
          }]}>
                {editing ? '编辑偏好' : '添加偏好'}
              </Text>
              <Text style={[styles.sheetSub, {
            color: colors.textMuted
          }]}>
                一句话即可，Agent 会在回答时参考
              </Text>
            </View>

            <TextInput value={draft} onChangeText={setDraft} placeholder="例如：回答尽量简洁；周末不做高强度建议" placeholderTextColor={colors.textMuted} multiline autoFocus maxLength={500} textAlignVertical="top" style={[styles.input, {
          color: colors.text,
          borderColor: colors.outlineStrong ?? colors.outline,
          backgroundColor: colors.surface
        }]} />
            <Text style={[styles.counter, {
          color: colors.textMuted
        }]}>
              {draft.trim().length}/500
            </Text>

            <View style={styles.sheetActions}>
              <Pressable onPress={closeEditor} hitSlop={8} style={({
            pressed
          }) => [styles.sheetBtnGhost, {
            borderColor: colors.outline,
            backgroundColor: colors.surface,
            opacity: pressed ? 0.85 : 1
          }]}>
                <Text style={[styles.sheetBtnGhostText, {
              color: colors.textSecondary
            }]}>取消</Text>
              </Pressable>
              <Pressable onPress={() => void onSave()} disabled={saving || !draft.trim()} hitSlop={8} style={({
            pressed
          }) => [styles.sheetBtnPrimary, {
            backgroundColor: colors.primary,
            opacity: saving || !draft.trim() ? 0.45 : pressed ? 0.9 : 1
          }]}>
                <Text style={[styles.sheetBtnPrimaryText, {
              color: colors.onPrimary
            }]}>
                  {saving ? '保存中…' : '保存'}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
