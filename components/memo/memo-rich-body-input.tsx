/**
 * 备忘正文编辑器：10tap (TipTap/ProseMirror)。
 * 编辑态权威为 TipTap；进出以 RichDoc 为准，禁止 HTML 落库。
 *
 * 注意：预置 WebView 只含 TenTapStartKit，不能挂自定义 codeBlock/hr 扩展。
 * 代码/分割线用内置 mark/段落约定表达（见 tiptap-richdoc）。
 */
import type { MemoFormatAction } from '@/lib/memo/memo-format';
import {
  buildMemoMdPasteInjectScript,
  markdownClipboardToTipTapContent,
  parseMemoMdPasteMessage,
  shouldImportClipboardAsMarkdown,
} from '@/hooks/bridges/memo-paste-import';
import {
  mapTipTapImageSrcs,
  richDocToTiptapJSON,
  tipTapDocKey,
  tiptapJSONToRichDoc,
} from '@/hooks/bridges/memo-tiptap-richdoc';
import type { MemoRichDoc } from '@/hooks/bridges/memo-richdoc';
import { resolveStoredImageDisplayUri } from '@/hooks/bridges/stored-images';
import {
  CoreBridge,
  PlaceholderBridge,
  RichText,
  TenTapStartKit,
  useEditorBridge,
  useEditorContent,
  type EditorBridge,
} from '@10play/tentap-editor';
import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
} from 'react';
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import type { WebViewMessageEvent } from 'react-native-webview';

/** WebView 里 `/uploads/...` 相对路径加载不了，需绝对 URL（或 file/content） */
async function displayUriForTipTap(uri: string): Promise<string> {
  const raw = uri.trim();
  if (!raw) return raw;
  if (/^(https?:|data:|file:|content:)/i.test(raw)) return raw;
  const resolved = await resolveStoredImageDisplayUri(raw);
  return (resolved && resolved.trim()) || raw;
}

type Props = {
  doc: MemoRichDoc;
  /** 仅在外部加载/重置正文时递增，避免编辑回写触发 setContent 冲掉格式 */
  docEpoch: number;
  onChangeDoc: (doc: MemoRichDoc) => void;
  placeholder?: string;
  textColor: string;
  placeholderColor: string;
  caretColor: string;
  backgroundColor?: string;
  containerStyle?: StyleProp<ViewStyle>;
  /** 铺满剩余高度 */
  fill?: boolean;
};

export type MemoRichBodyInputHandle = {
  applyFormat: (action: MemoFormatAction, extras?: { imageUri?: string }) => void;
};

function chromeCss(opts: {
  textColor: string;
  placeholderColor: string;
  caretColor: string;
  backgroundColor: string;
}): string {
  return `
    * { box-sizing: border-box; }
    html, body {
      margin: 0;
      padding: 0;
      background: ${opts.backgroundColor};
      color: ${opts.textColor};
      caret-color: ${opts.caretColor};
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    }
    .ProseMirror {
      min-height: 100%;
      padding: 14px;
      outline: none;
      line-height: 1.5;
      font-size: 16px;
      font-weight: 600;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .ProseMirror p { margin: 0 0 0.35em; }
    .ProseMirror h1 { font-size: 22px; font-weight: 800; line-height: 1.35; margin: 0.4em 0 0.3em; }
    .ProseMirror h2 { font-size: 19px; font-weight: 800; line-height: 1.4; margin: 0.35em 0 0.25em; }
    .ProseMirror h3 { font-size: 17px; font-weight: 800; line-height: 1.45; margin: 0.3em 0 0.2em; }
    .ProseMirror blockquote {
      margin: 0.4em 0;
      padding-left: 10px;
      border-left: 3px solid ${opts.placeholderColor};
      opacity: 0.92;
    }
    .ProseMirror ul, .ProseMirror ol { padding-left: 1.35em; margin: 0.25em 0; }
    .ProseMirror img {
      display: block;
      max-width: 100%;
      max-height: 280px;
      object-fit: contain;
      border-radius: 8px;
    }
    .is-editor-empty:first-child::before {
      color: ${opts.placeholderColor};
      font-weight: 600;
    }
    strong { font-weight: 800; }
    code {
      background: rgba(127, 127, 127, 0.14);
      border-radius: 4px;
      padding: 0.1em 0.35em;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-size: 0.92em;
      font-weight: 500;
    }
  `;
}

function runFormat(editor: EditorBridge, action: MemoFormatAction, extras?: { imageUri?: string }) {
  const state = editor.getEditorState() as {
    isTaskListActive?: boolean;
    isBulletListActive?: boolean;
    isOrderedListActive?: boolean;
  };
  const inList =
    Boolean(state.isTaskListActive) ||
    Boolean(state.isBulletListActive) ||
    Boolean(state.isOrderedListActive);

  switch (action) {
    case 'bold':
      editor.toggleBold();
      break;
    case 'italic':
      editor.toggleItalic();
      break;
    case 'strike':
      editor.toggleStrike();
      break;
    case 'heading-1':
      editor.toggleHeading(1);
      break;
    case 'heading-2':
      editor.toggleHeading(2);
      break;
    case 'heading-3':
      editor.toggleHeading(3);
      break;
    case 'bullet':
      editor.toggleBulletList();
      break;
    case 'ordered':
      editor.toggleOrderedList();
      break;
    case 'todo':
      editor.toggleTaskList();
      break;
    case 'quote':
      editor.toggleBlockquote();
      break;
    case 'code':
      // 预置 schema 无 codeBlock，行内 code mark 可工作
      editor.toggleCode();
      break;
    case 'divider':
      // 预置 schema 无 horizontalRule；用约定段落，保存时还原为 divider
      editor.insertContent([
        { type: 'paragraph', content: [{ type: 'text', text: '---' }] },
        { type: 'paragraph' },
      ]);
      break;
    case 'image':
      if (extras?.imageUri) {
        const uri = extras.imageUri;
        // insertContent：插在光标处并保留既有正文；避免 setImage+focus 在相册返回后选区异常时整段被替换
        void displayUriForTipTap(uri).then(src => {
          editor.insertContent([
            { type: 'image', attrs: { src } },
            { type: 'paragraph' },
          ]);
        });
      }
      break;
    case 'indent-in':
      if (state.isTaskListActive) editor.sinkTaskListItem();
      else if (inList) editor.sink();
      break;
    case 'indent-out':
      if (state.isTaskListActive) editor.liftTaskListItem();
      else if (inList) editor.lift();
      break;
    default:
      break;
  }
}

export const MemoRichBodyInput = forwardRef<MemoRichBodyInputHandle, Props>(
  function MemoRichBodyInput(
    {
      doc,
      docEpoch,
      onChangeDoc,
      placeholder = '写下想法…',
      textColor,
      placeholderColor,
      caretColor,
      backgroundColor = 'transparent',
      containerStyle,
      fill = false,
    },
    ref,
  ) {
    const suppressEchoRef = useRef(false);
    const lastKeyRef = useRef(tipTapDocKey(richDocToTiptapJSON(doc)));
    const appliedEpochRef = useRef<number | null>(null);
    const docRef = useRef(doc);
    docRef.current = doc;
    const onChangeDocRef = useRef(onChangeDoc);
    onChangeDocRef.current = onChangeDoc;

    const bridgeExtensions = useMemo(
      () => [
        ...TenTapStartKit,
        PlaceholderBridge.configureExtension({ placeholder }),
        CoreBridge.configureCSS(
          chromeCss({ textColor, placeholderColor, caretColor, backgroundColor }),
        ),
      ],
      [backgroundColor, caretColor, placeholder, placeholderColor, textColor],
    );

    const initialContent = useMemo(() => richDocToTiptapJSON(doc), []);

    // tentap + bridge 组合会触发 TS2589
    const editor = useEditorBridge({
      autofocus: false,
      // fill 模式由页面 KeyboardAvoidingView 负责避让；再开 avoidIosKeyboard 会叠出大块空白
      avoidIosKeyboard: !fill,
      dynamicHeight: !fill,
      initialContent,
      bridgeExtensions,
      theme: {
        webview: {
          backgroundColor: 'transparent',
        },
        webviewContainer: {
          flex: fill ? 1 : undefined,
          backgroundColor: 'transparent',
        },
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
    } as any);

    const jsonContent = useEditorContent(editor, { type: 'json', debounceInterval: 80 });

    useEffect(() => {
      if (!jsonContent) return;
      if (suppressEchoRef.current) return;
      const key = tipTapDocKey(jsonContent);
      if (key === lastKeyRef.current) return;
      lastKeyRef.current = key;
      onChangeDocRef.current(tiptapJSONToRichDoc(jsonContent));
    }, [jsonContent]);

    // 只在外部 epoch 变化时灌入文档，禁止把编辑回写再 setContent
    useEffect(() => {
      if (appliedEpochRef.current === docEpoch) return;
      appliedEpochRef.current = docEpoch;
      let cancelled = false;
      suppressEchoRef.current = true;
      void (async () => {
        const base = richDocToTiptapJSON(docRef.current);
        const next = await mapTipTapImageSrcs(base, displayUriForTipTap);
        if (cancelled) return;
        lastKeyRef.current = tipTapDocKey(next);
        editor.setContent(next, { emitUpdate: false });
        setTimeout(() => {
          if (!cancelled) suppressEchoRef.current = false;
        }, 160);
      })();
      return () => {
        cancelled = true;
      };
    }, [docEpoch, editor]);

    useEffect(() => {
      editor.setPlaceholder?.(placeholder);
    }, [editor, placeholder]);

    // 外部 MD 粘贴：注入 capture 监听（脚本幂等）；编辑器 ready / 回声后补注
    const pasteScript = useMemo(() => buildMemoMdPasteInjectScript(), []);
    useEffect(() => {
      const inject = () => {
        try {
          editor.injectJS?.(pasteScript);
        } catch {
          /* WebView 未就绪 */
        }
      };
      inject();
      const t1 = setTimeout(inject, 400);
      const t2 = setTimeout(inject, 1200);
      return () => {
        clearTimeout(t1);
        clearTimeout(t2);
      };
    }, [editor, pasteScript, jsonContent]);

    const handleWebMessage = useCallback(
      (event: WebViewMessageEvent) => {
        let raw: unknown = event.nativeEvent.data;
        if (typeof raw === 'string') {
          try {
            raw = JSON.parse(raw);
          } catch {
            return;
          }
        }
        const msg = parseMemoMdPasteMessage(raw);
        if (!msg) return;
        if (shouldImportClipboardAsMarkdown({ text: msg.text, html: msg.html })) {
          editor.insertContent(markdownClipboardToTipTapContent(msg.text));
        } else {
          // 已 preventDefault：退化为纯文本插入
          editor.insertContent(msg.text);
        }
      },
      [editor],
    );

    const applyFormat = useCallback(
      (action: MemoFormatAction, extras?: { imageUri?: string }) => {
        // 各 bridge 命令内部已 chain().focus()；勿再 focus('end') 以免选区跳走
        runFormat(editor, action, extras);
      },
      [editor],
    );

    useImperativeHandle(ref, () => ({ applyFormat }), [applyFormat]);

    return (
      <View style={[styles.wrap, fill ? styles.fill : null, containerStyle]}>
        <RichText
          editor={editor}
          style={fill ? styles.fillWeb : undefined}
          onMessage={handleWebMessage}
          exclusivelyUseCustomOnMessage={false}
          originWhitelist={['*']}
          mixedContentMode="always"
          allowFileAccess
          allowingReadAccessToURL={Platform.OS === 'ios' ? 'file://' : undefined}
        />
      </View>
    );
  },
);

const styles = StyleSheet.create({
  wrap: {
    overflow: 'hidden',
  },
  fill: {
    flex: 1,
    minHeight: 0,
  },
  fillWeb: {
    flex: 1,
    backgroundColor: 'transparent',
  },
});
