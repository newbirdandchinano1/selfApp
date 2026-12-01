/**
 * MessagesFeedPanel 薄壳（7.C.3）：状态在 useMessagesFeedPanel，JSX 在 MessagesFeedPanelView。
 */
import { useMessagesFeedPanel } from '@/hooks/profile/use-messages-feed-panel';
import type {
  MessagesFeedPanelHandle,
  MessagesFeedPanelProps,
} from '@/hooks/profile/use-messages-feed-panel';
import { MessagesFeedPanelView } from '@/screens/profile/messages/messages-feed-panel-view';
import React, { forwardRef, useImperativeHandle } from 'react';

export type { MessagesFeedPanelHandle } from '@/hooks/profile/use-messages-feed-panel';

export const MessagesFeedPanel = forwardRef<MessagesFeedPanelHandle, MessagesFeedPanelProps>(
  function MessagesFeedPanel(props, ref) {
    const model = useMessagesFeedPanel(props);
    useImperativeHandle(ref, () => ({ markAllRead: model.markAllRead }), [model.markAllRead]);
    return <MessagesFeedPanelView {...model} />;
  },
);
