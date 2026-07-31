import { useEffect } from 'react';
import socketService from '@/services/socketService';
import { useSocket } from '@/contexts/SocketContext';

export function useSocketEvent<T = unknown>(
  event: string,
  handler: (data: T) => void,
  deps: unknown[] = []
) {
  const { connected } = useSocket();

  useEffect(() => {
    if (!connected) return;

    const socket = socketService.getSocket();
    if (!socket) return;

    socket.on(event, handler);
    return () => {
      socket.off(event, handler);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [connected, event, ...deps]);
}
