import { io, type Socket } from 'socket.io-client';

let socket: Socket | null = null;

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3001';

export interface AdminActivityEvent {
  type: 'booking' | 'driver' | 'user' | 'verification';
  action: string;
  payload: Record<string, unknown>;
  timestamp: number;
}

const socketService = {
  connect: (token: string) => {
    if (socket?.connected) return socket;

    socket = io(SOCKET_URL, {
      auth: { token },
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionDelayMax: 5000,
      reconnectionAttempts: Infinity,
      transports: ['websocket', 'polling'],
    });

    socket.on('connect', () => {
      console.log('Socket connected:', socket?.id);
    });

    socket.on('disconnect', (reason) => {
      console.log('Socket disconnected:', reason);
    });

    socket.on('connect_error', (error) => {
      console.error('Socket connect error:', error.message);
    });

    return socket;
  },

  getSocket: () => socket,

  isConnected: () => !!socket?.connected,

  disconnect: () => {
    socket?.removeAllListeners();
    socket?.disconnect();
    socket = null;
  },

  onAdminActivity: (callback: (data: AdminActivityEvent) => void) => {
    socket?.on('admin:activity', callback);
  },

  onAdminNotification: (callback: (data: unknown) => void) => {
    socket?.on('admin:notification', callback);
  },

  onNotificationNew: (callback: (data: unknown) => void) => {
    socket?.on('notification:new', callback);
  },

  onAdminConnected: (callback: (data: { message: string }) => void) => {
    socket?.on('admin:connected', callback);
  },

  onNewBookingRequest: (callback: (data: unknown) => void) => {
    socket?.on('booking:new-request', callback);
  },

  onBookingCreated: (callback: (data: unknown) => void) => {
    socket?.on('booking:created', callback);
  },

  onBookingAccepted: (callback: (data: unknown) => void) => {
    socket?.on('booking:accepted', callback);
  },

  onBookingCompleted: (callback: (data: unknown) => void) => {
    socket?.on('booking:completed', callback);
  },

  onBookingCancelled: (callback: (data: unknown) => void) => {
    socket?.on('booking:cancelled', callback);
  },

  onDriverStatusChanged: (callback: (data: unknown) => void) => {
    socket?.on('driver:status-changed', callback);
  },

  removeListener: (event: string, callback?: (...args: unknown[]) => void) => {
    if (callback) socket?.off(event, callback as (...args: unknown[]) => void);
    else socket?.removeAllListeners(event);
  },
};

export default socketService;
