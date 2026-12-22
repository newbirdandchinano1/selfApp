/**
 * MessagesInboxPanel 薄壳（7.C.3）：状态在 useMessagesInboxPanel，JSX 在 MessagesInboxPanelView。
 */
import { useMessagesInboxPanel } from '@/hooks/profile/use-messages-inbox-panel';
import type {
  MessagesInboxPanelHandle,
  MessagesInboxPanelProps,
} from '@/hooks/profile/use-messages-inbox-panel';
import { MessagesInboxPanelView } from '@/screens/profile/messages/messages-inbox-panel-view';
import React, { forwardRef, useImperativeHandle } from 'react';

export type { MessagesInboxItem, MessagesInboxPanelHandle } from '@/hooks/profile/use-messages-inbox-panel';

export const MessagesInboxPanel = forwardRef<MessagesInboxPanelHandle, MessagesInboxPanelProps>(
  function MessagesInboxPanel(props, ref) {
    const model = useMessagesInboxPanel(props);
    useImperativeHandle(
      ref,
      () => ({ markAllRead: model.markAllRead, clearAll: model.clearAll }),
      [model.clearAll, model.markAllRead],
    );
    return <MessagesInboxPanelView {...model} />;
  },
);
