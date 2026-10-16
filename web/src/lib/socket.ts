import { io, type Socket } from 'socket.io-client';
import { useEffect, useState } from 'react';
import { API_BASE, deviceId } from './api';

let socket: Socket | null = null;
let modSocket: Socket | null = null;

/** One shared realtime connection per tab. Websocket transport, auto-reconnect with backoff, state recovery. */
export function getSocket(): Socket {
  if (!socket) {
    socket = io(API_BASE || undefined, {
      transports: ['websocket', 'polling'],
      auth: { deviceId: deviceId(), platform: 'web' },
      reconnectionDelay: 500,
      reconnectionDelayMax: 5000,
      timeout: 8000,
    });
  }
  return socket;
}

export function getModSocket(token: string): Socket {
  if (modSocket && (modSocket.auth as { modToken?: string }).modToken !== token) {
    modSocket.disconnect();
    modSocket = null;
  }
  if (!modSocket) {
    modSocket = io(API_BASE || undefined, {
      transports: ['websocket', 'polling'],
      auth: { deviceId: deviceId(), platform: 'web-mod', modToken: token },
      reconnectionDelay: 500,
      reconnectionDelayMax: 5000,
    });
  }
  return modSocket;
}

export function closeModSocket() {
  modSocket?.disconnect();
  modSocket = null;
}

export function useConnectionState(s: Socket): boolean {
  const [connected, setConnected] = useState(s.connected);
  useEffect(() => {
    const on = () => setConnected(true);
    const off = () => setConnected(false);
    s.on('connect', on);
    s.on('disconnect', off);
    setConnected(s.connected);
    return () => {
      s.off('connect', on);
      s.off('disconnect', off);
    };
  }, [s]);
  return connected;
}
