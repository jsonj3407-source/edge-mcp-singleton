import { MessageTarget } from '@/common/message-types';

import { handleGifMessage } from './gif-encoder';
import { initKeepalive } from './rr-keepalive';

initKeepalive();

interface OffscreenMessage {
  target: MessageTarget | string;
  type: string;
}

type MessageResponse = {
  result?: string;
  error?: string;
  success?: boolean;
};

chrome.runtime.onMessage.addListener(
  (
    message: OffscreenMessage,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: MessageResponse) => void,
  ) => {
    if (message.target !== MessageTarget.Offscreen) {
      return;
    }

    if (handleGifMessage(message, sendResponse)) {
      return true;
    }

    sendResponse({ error: `Unknown message type: ${message.type}` });
    return false;
  },
);
