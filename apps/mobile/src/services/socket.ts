import { io, Socket } from 'socket.io-client';
import { getAuthTokens } from './storage';
import { getApiBaseUrl } from './api';

let socket: Socket | null = null;
let currentActiveChannelId: string | null = null;
let hasConnectedOnce = false;
const connectionListeners = new Set<(connected: boolean) => void>();
const reconnectListeners = new Set<() => void>();
const TYPING_THROTTLE_MS = 3000;
const lastTypingEmitAtByChannel = new Map<string, number>();

function notifyConnectionChange(connected: boolean) {
  connectionListeners.forEach((listener) => {
    try {
      listener(connected);
    } catch {
      // ignore errors in listeners
    }
  });
}

function notifyReconnect() {
  reconnectListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore errors in listeners
    }
  });
}

export function subscribeSocketConnection(listener: (connected: boolean) => void): () => void {
  connectionListeners.add(listener);
  if (socket) {
    listener(socket.connected);
  } else {
    listener(false);
  }
  return () => {
    connectionListeners.delete(listener);
  };
}

export function subscribeSocketReconnect(listener: () => void): () => void {
  reconnectListeners.add(listener);
  return () => {
    reconnectListeners.delete(listener);
  };
}

export function isMobileSocketConnected(): boolean {
  return !!socket?.connected;
}

export async function getMobileSocket(): Promise<Socket | null> {
  const { accessToken } = await getAuthTokens();
  if (!accessToken) {
    if (socket) {
      socket.disconnect();
      socket = null;
      notifyConnectionChange(false);
    }
    return null;
  }

  if (socket) {
    if (!socket.connected) {
      socket.auth = { token: accessToken };
      socket.connect();
    }
    return socket;
  }

  const socketUrl = getApiBaseUrl().replace('/api/v1', '');

  socket = io(socketUrl, {
    auth: { token: accessToken },
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 15000,
    transports: ['websocket'],
  });

  socket.on('connect', () => {
    const isReconnect = hasConnectedOnce;
    hasConnectedOnce = true;
    notifyConnectionChange(true);
    if (currentActiveChannelId) {
      socket?.emit('chat:join-channel', { channelId: currentActiveChannelId });
    }
    if (isReconnect) {
      notifyReconnect();
    }
  });

  socket.io.on('reconnect_attempt', () => {
    void getAuthTokens()
      .then(({ accessToken: latestToken }) => {
        if (socket && latestToken) {
          socket.auth = { token: latestToken };
        }
      })
      .catch(() => {});
  });

  socket.on('disconnect', () => {
    notifyConnectionChange(false);
  });

  socket.on('connect_error', (error) => {
    notifyConnectionChange(false);
    console.warn('[Mobile Socket.IO] Connection error:', error.message);
  });

  return socket;
}

export const getSocket = getMobileSocket;
export function getSocketSync(): Socket | null {
  return socket;
}

export function disconnectMobileSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
    currentActiveChannelId = null;
    hasConnectedOnce = false;
    lastTypingEmitAtByChannel.clear();
    notifyConnectionChange(false);
  }
}

export async function joinMobileChannelRoom(channelId: string): Promise<void> {
  currentActiveChannelId = channelId;
  const s = await getMobileSocket();
  if (s && channelId) {
    s.emit('chat:join-channel', { channelId });
  }
}

export async function leaveMobileChannelRoom(channelId: string): Promise<void> {
  if (currentActiveChannelId === channelId) {
    currentActiveChannelId = null;
  }
  const s = await getMobileSocket();
  if (s && channelId) {
    s.emit('chat:leave-channel', { channelId });
  }
}

export async function sendMobileTypingStatus(
  channelId: string,
  isTyping: boolean,
  userName?: string,
): Promise<void> {
  if (!channelId) return;
  const now = Date.now();
  if (isTyping) {
    const lastSent = lastTypingEmitAtByChannel.get(channelId) ?? 0;
    if (now - lastSent < TYPING_THROTTLE_MS) {
      return;
    }
    lastTypingEmitAtByChannel.set(channelId, now);
  } else {
    lastTypingEmitAtByChannel.delete(channelId);
  }
  const s = await getMobileSocket();
  if (s) {
    s.emit('chat:typing', { channelId, isTyping, userName });
  }
}

export async function sendMobileMessageRead(
  channelId: string,
  messageId: string,
): Promise<void> {
  const s = await getMobileSocket();
  if (s && channelId && messageId) {
    s.emit('chat:read', { channelId, messageId });
  }
}

export async function sendMobileCircleThemeUpdate(
  circleId: string,
  themeColor: string,
): Promise<void> {
  const s = await getMobileSocket();
  if (s && circleId) {
    s.emit('circle:update-theme', { circleId, themeColor });
  }
}
