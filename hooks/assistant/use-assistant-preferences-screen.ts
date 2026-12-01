/**
 * useAssistantPreferencesScreen（2.G.8）：无 JSX。
 */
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

export type AssistantPreferencesScreenModel = Record<string, any>;

export function useAssistantPreferencesScreen(): AssistantPreferencesScreenModel {
const router = useRouter();
const {
  colors
} = useAppTheme();
const insets = useSafeAreaInsets();
const [snap, setSnap] = useState<AgentPrefSnapshot | null>(null);
const [loading, setLoading] = useState(true);
const [saving, setSaving] = useState(false);
const [editorOpen, setEditorOpen] = useState(false);
const [editing, setEditing] = useState<AgentPrefItem | null>(null);
const [draft, setDraft] = useState('');
const [keyboardHeight, setKeyboardHeight] = useState(0);
const reload = useCallback(async () => {
  setLoading(true);
  try {
    const next = await loadAgentPreferences(AGENT_PREFS_USER_ID);
    setSnap(next);
  } catch (e) {
    toast.error(toUserMessage(e, '加载偏好失败'));
  } finally {
    setLoading(false);
  }
}, []);
useEffect(() => {
  void reload();
}, [reload]);

// Modal 内 KeyboardAvoidingView 在 Android 常失效；用键盘高度顶起底栏
// Modal 内 KeyboardAvoidingView 在 Android 常失效；用键盘高度顶起底栏
useEffect(() => {
  if (!editorOpen) {
    setKeyboardHeight(0);
    return;
  }
  const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
  const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
  const onShow = Keyboard.addListener(showEvent, e => {
    setKeyboardHeight(Math.max(0, e.endCoordinates?.height ?? 0));
  });
  const onHide = Keyboard.addListener(hideEvent, () => setKeyboardHeight(0));
  return () => {
    onShow.remove();
    onHide.remove();
  };
}, [editorOpen]);
const closeEditor = useCallback(() => {
  Keyboard.dismiss();
  setEditorOpen(false);
  setKeyboardHeight(0);
}, []);
const openCreate = () => {
  setEditing(null);
  setDraft('');
  setEditorOpen(true);
};
const openEdit = (item: AgentPrefItem) => {
  setEditing(item);
  setDraft(item.content);
  setEditorOpen(true);
};
const onSave = async () => {
  const text = draft.trim();
  if (!text) {
    toast.error('请输入偏好内容');
    return;
  }
  setSaving(true);
  try {
    const next = editing ? await writeAgentPreferenceUpdate(editing.id, text) : await writeAgentPreferenceCreate(text);
    setSnap(next);
    closeEditor();
    toast.success(editing ? '已更新' : '已添加');
  } catch (e) {
    toast.error(toUserMessage(e, '保存失败'));
  } finally {
    setSaving(false);
  }
};
const onDelete = (item: AgentPrefItem) => {
  Alert.alert('删除偏好', `确定删除这条？\n「${item.content}」`, [{
    text: '取消',
    style: 'cancel'
  }, {
    text: '删除',
    style: 'destructive',
    onPress: () => {
      void (async () => {
        try {
          const next = await writeAgentPreferenceDelete(item.id);
          setSnap(next);
          toast.success('已删除');
        } catch (e) {
          toast.error(toUserMessage(e, '删除失败'));
        }
      })();
    }
  }]);
};
const count = snap?.items.length ?? 0;
const sheetBottomPad = keyboardHeight > 0 ? Math.max(12, keyboardHeight - (Platform.OS === 'ios' ? insets.bottom : 0) + 8) : Math.max(insets.bottom, 16);

  return {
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
  };
}
