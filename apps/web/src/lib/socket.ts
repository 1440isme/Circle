import { io, Socket } from 'socket.io-client';
import { getStoredTokens } from './auth-storage';

const SOCKET_URL =
  process.env.NEXT_PUBLIC_SOCKET_URL ||
  process.env.NEXT_PUBLIC_API_URL?.replace('/api/v1', '') ||
  'http://localhost:4000';

const TYPING_THROTTLE_MS = 3000;

let socket: Socket | null = null;
let currentActiveChannelId: string | null = null;
let hasBeenDisconnected = false;
const connectionListeners = new Set<(connected: boolean) => void>();
const reconnectListeners = new Set<() => void>();
const lastTypingEmitByChannel = new Map<string, number>();

function notifyConnectionChange(connected: boolean) {
  connectionListeners.forEach((listener) => {
    try {
      listener(connected);
    } catch {
      // ignore
    }
  });
}

function notifyReconnected() {
  reconnectListeners.forEach((listener) => {
    try {
      listener();
    } catch {
      // ignore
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

/**
 * Subscribe to successful Socket.IO reconnect events so active views can backfill missed messages.
 */
export function subscribeSocketReconnect(listener: () => void): () => void {
  reconnectListeners.add(listener);
  return () => {
    reconnectListeners.delete(listener);
  };
}

/**
 * Attaches Socket.IO event handlers immediately when available and automatically
 * re-attaches them once the socket connects or reconnects.
 */
export function subscribeSocketEvents(
  handlers: Record<string, (...args: any[]) => void>,
): () => void {
  let attachedSocket: Socket | null = null;
  const entries = Object.entries(handlers);

  const detach = () => {
    if (!attachedSocket) return;
    for (const [event, handler] of entries) {
      attachedSocket.off(event, handler);
    }
    attachedSocket = null;
  };

  const attach = () => {
    const next = getSocket();
    if (!next || next === attachedSocket) return;
    detach();
    attachedSocket = next;
    for (const [event, handler] of entries) {
      attachedSocket.on(event, handler);
    }
  };

  attach();
  const unsubscribe = subscribeSocketConnection((connected) => {
    if (connected) attach();
  });

  return () => {
    unsubscribe();
    detach();
  };
}

/**
 * Initializes or returns the existing Socket.IO singleton instance.
 */
export function getSocket(): Socket | null {
  if (typeof window === 'undefined') return null;

  const { accessToken } = getStoredTokens();
  if (!accessToken) {
    if (socket) {
      socket.disconnect();
      socket = null;
    }
    return null;
  }

  if (socket) {
    // If socket exists but disconnected or token changed, update auth
    if (!socket.connected) {
      socket.auth = { token: accessToken };
      socket.connect();
    }
    return socket;
  }

  hasBeenDisconnected = false;

  socket = io(SOCKET_URL, {
    auth: { token: accessToken },
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 15000,
    transports: ['websocket', 'polling'],
  });

  socket.io.on('reconnect_attempt', () => {
    const latest = getStoredTokens();
    if (socket && latest.accessToken) {
      socket.auth = { token: latest.accessToken };
    }
  });

  socket.on('connect', () => {
    notifyConnectionChange(true);
    if (currentActiveChannelId) {
      joinChannelRoom(currentActiveChannelId);
    }
    if (hasBeenDisconnected) {
      hasBeenDisconnected = false;
      notifyReconnected();
    }
  });

  socket.on('disconnect', () => {
    hasBeenDisconnected = true;
    notifyConnectionChange(false);
  });

  socket.on('connect_error', (error) => {
    hasBeenDisconnected = true;
    notifyConnectionChange(false);
    console.warn('[Socket.IO] Connection error:', error.message);
  });

  return socket;
}

/**
 * Cleanly disconnects the current socket instance (e.g. on logout).
 */
export function disconnectSocket(): void {
  if (socket) {
    socket.disconnect();
    socket = null;
    currentActiveChannelId = null;
    hasBeenDisconnected = false;
    lastTypingEmitByChannel.clear();
    notifyConnectionChange(false);
  }
}

// The gateway finishes its async user lookup after the transport connects.
// Retry only this initialization race, never a membership rejection.
function requestChannelJoin(client: Socket, channelId: string, attempt: number) {
  const connectionId = client.id;
  client.emit('chat:join-channel', { channelId }, (reply?: { success: boolean; error?: string }) => {
    if (reply?.error !== 'Unauthorized' || attempt >= 4) return;
    setTimeout(() => {
      if (client === socket && client.connected && client.id === connectionId && channelId === currentActiveChannelId) {
        requestChannelJoin(client, channelId, attempt + 1);
      }
    }, 100 * 2 ** attempt);
  });
}

/**
 * Join a specific channel room for realtime group chat events.
 */
export function joinChannelRoom(channelId: string): void {
  currentActiveChannelId = channelId;
  const s = getSocket();
  if (s?.connected && channelId) requestChannelJoin(s, channelId, 0);
}

/**
 * Leave a specific channel room.
 */
export function leaveChannelRoom(channelId: string): void {
  if (currentActiveChannelId === channelId) {
    currentActiveChannelId = null;
  }
  lastTypingEmitByChannel.delete(channelId);
  const s = getSocket();
  if (s && channelId) {
    s.emit('chat:leave-channel', { channelId });
  }
}

/**
 * Broadcast typing status to current channel members with a leading-edge 3-second throttle
 * for `isTyping: true` events (stop-typing events are always emitted immediately).
 */
export function sendTypingStatus(channelId: string, isTyping: boolean, userName?: string): void {
  const s = getSocket();
  if (!s || !channelId) return;

  if (isTyping) {
    const now = Date.now();
    const lastEmit = lastTypingEmitByChannel.get(channelId) ?? 0;
    if (now - lastEmit < TYPING_THROTTLE_MS) {
      return;
    }
    lastTypingEmitByChannel.set(channelId, now);
  } else {
    lastTypingEmitByChannel.delete(channelId);
  }

  s.emit('chat:typing', { channelId, isTyping, userName });
}

/**
 * Emit message read receipt to mark message as read.
 */
export function sendMessageRead(channelId: string, messageId: string): void {
  const s = getSocket();
  if (s && channelId && messageId) {
    s.emit('chat:read', { channelId, messageId });
  }
}

/**
 * Request list of currently online user IDs in a circle.
 */
export function queryCircleOnlineUsers(
  circleId: string,
  callback: (response: { success: boolean; circleId: string; onlineUserIds: string[] }) => void,
): void {
  const s = getSocket();
  if (s && circleId) {
    s.emit('presence:get-circle-online', { circleId }, callback);
  }
}

/**
 * Emit circle theme color update in realtime.
 */
export function sendCircleThemeUpdate(circleId: string, themeColor: string): void {
  const s = getSocket();
  if (s && circleId) {
    s.emit('circle:update-theme', { circleId, themeColor });
  }
}
