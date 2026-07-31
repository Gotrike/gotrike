import { io, Socket } from 'socket.io-client';
import AsyncStorage from '@react-native-async-storage/async-storage';

let socket: Socket | null = null;
let connectPromise: Promise<Socket | null> | null = null;

const SOCKET_URL = process.env.EXPO_PUBLIC_SOCKET_URL || 'http://localhost:3001';

/** Handlers registered before connect() completes are stored here and bound once the socket exists. */
const listenerRegistry = new Map<string, Set<(...args: any[]) => void>>();

function attachListener(event: string, callback: (...args: any[]) => void) {
  if (!listenerRegistry.has(event)) {
    listenerRegistry.set(event, new Set());
  }
  listenerRegistry.get(event)!.add(callback);
  socket?.on(event, callback);
}

function detachListener(event: string, callback: (...args: any[]) => void) {
  listenerRegistry.get(event)?.delete(callback);
  socket?.off(event, callback);
}

function bindRegisteredListeners(target: Socket) {
  for (const [event, callbacks] of listenerRegistry) {
    for (const cb of callbacks) {
      target.off(event, cb);
      target.on(event, cb);
    }
  }
}

const socketService = {
  connect: async () => {
    try {
      if (socket?.connected) {
        return socket;
      }

      if (connectPromise) {
        return connectPromise;
      }

      connectPromise = (async () => {
        const token = await AsyncStorage.getItem('authToken');

        if (!token) {
          console.error('No auth token available');
          return null;
        }

        if (!socket) {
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

          socket.on('disconnect', () => {
            console.log('Socket disconnected');
          });

          socket.on('error', (error) => {
            console.error('Socket error:', error);
          });

          bindRegisteredListeners(socket);
        } else if (!socket.connected) {
          socket.connect();
        }

        return socket;
      })();

      return await connectPromise;
    } catch (error) {
      console.error('Socket connection error:', error);
      return null;
    } finally {
      connectPromise = null;
    }
  },

  getSocket: () => socket,

  isConnected: () => !!socket?.connected,

  disconnect: () => {
    if (socket) {
      socket.disconnect();
      socket = null;
    }
    connectPromise = null;
  },

  driverOnline: (latitude: number, longitude: number) => {
    socket?.emit('driver:online', { latitude, longitude });
  },

  driverOffline: () => {
    socket?.emit('driver:offline');
  },

  updateDriverLocation: (
    latitude: number,
    longitude: number,
    bookingId?: string,
    heading?: number | null,
  ) => {
    socket?.emit('driver:location-update', {
      latitude,
      longitude,
      bookingId,
      heading: heading ?? undefined,
    });
  },

  onDriverStatusChanged: (callback: (data: any) => void) => {
    attachListener('driver:status-changed', callback);
  },

  onLocationUpdate: (callback: (data: any) => void) => {
    attachListener('driver:location-update', callback);
  },

  requestRide: (data: {
    pickupLatitude: number;
    pickupLongitude: number;
    dropoffLatitude: number;
    dropoffLongitude: number;
    pickupAddress: string;
    dropoffAddress: string;
  }) => {
    socket?.emit('booking:request', data);
  },

  acceptBooking: (bookingId: string) => {
    socket?.emit('booking:accept', { bookingId });
  },

  driverArriving: (bookingId: string) => {
    socket?.emit('booking:arriving', { bookingId });
  },

  passengerPickedUp: (bookingId: string) => {
    socket?.emit('booking:picked-up', { bookingId });
  },

  completeBooking: (bookingId: string) => {
    socket?.emit('booking:complete', { bookingId });
  },

  cancelBooking: (bookingId: string, reason: string) => {
    socket?.emit('booking:cancel', { bookingId, reason });
  },

  onNewBookingRequest: (callback: (data: any) => void) => {
    attachListener('booking:new-request', callback);
  },

  onBookingAccepted: (callback: (data: any) => void) => {
    attachListener('booking:accepted', callback);
  },

  onBookingCreated: (callback: (data: any) => void) => {
    attachListener('booking:created', callback);
  },

  onDriverArriving: (callback: (data: any) => void) => {
    attachListener('booking:driver-arriving', callback);
  },

  onPassengerPickedUp: (callback: (data: any) => void) => {
    attachListener('booking:passenger-picked-up', callback);
  },

  onBookingCompleted: (callback: (data: any) => void) => {
    attachListener('booking:completed', callback);
  },

  onBookingCancelled: (callback: (data: any) => void) => {
    attachListener('booking:cancelled', callback);
  },

  onRideRequestNew: (callback: (data: any) => void) => {
    attachListener('ride-request:new', callback);
  },

  onRideRequestOffer: (callback: (data: any) => void) => {
    attachListener('ride-request:offer', callback);
  },

  onRideRequestAccepted: (callback: (data: any) => void) => {
    attachListener('ride-request:accepted', callback);
  },

  onRideRequestRejected: (callback: (data: any) => void) => {
    attachListener('ride-request:rejected', callback);
  },

  sendMessage: (recipientId: string, message: string, bookingId?: string) => {
    socket?.emit('message:send', { recipientId, message, bookingId });
  },

  onMessageReceived: (callback: (data: any) => void) => {
    attachListener('message:received', callback);
  },

  markNotificationRead: (notificationId: string) => {
    socket?.emit('notification:mark-read', { notificationId });
  },

  onNotificationMarkedRead: (callback: (data: any) => void) => {
    attachListener('notification:marked-read', callback);
  },

  onNotificationNew: (callback: (data: any) => void) => {
    attachListener('notification:new', callback);
  },

  removeAllListeners: () => {
    listenerRegistry.clear();
    socket?.removeAllListeners();
  },

  removeListener: (event: string, callback?: (...args: any[]) => void) => {
    if (callback) {
      detachListener(event, callback);
      return;
    }
    const callbacks = listenerRegistry.get(event);
    if (callbacks) {
      for (const cb of callbacks) {
        socket?.off(event, cb);
      }
      listenerRegistry.delete(event);
    }
  },
};

export default socketService;
