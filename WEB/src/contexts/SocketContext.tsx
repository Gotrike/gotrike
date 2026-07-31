import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import authService from '@/services/authService';
import socketService, { type AdminActivityEvent } from '@/services/socketService';

interface SocketContextValue {
  connected: boolean;
  lastActivity: AdminActivityEvent | null;
}

const SocketContext = createContext<SocketContextValue>({
  connected: false,
  lastActivity: null,
});

export function SocketProvider({ children }: { children: ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [lastActivity, setLastActivity] = useState<AdminActivityEvent | null>(null);

  const handleActivity = useCallback((data: AdminActivityEvent) => {
    setLastActivity(data);
  }, []);

  useEffect(() => {
    const token = authService.getToken();
    if (!token || !authService.isAdmin()) return;

    const socket = socketService.connect(token);
    if (!socket) return;

    const onConnect = () => setConnected(true);
    const onDisconnect = () => setConnected(false);

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socketService.onAdminActivity(handleActivity);

    if (socket.connected) setConnected(true);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('admin:activity', handleActivity);
      socketService.disconnect();
      setConnected(false);
    };
  }, [handleActivity]);

  return (
    <SocketContext.Provider value={{ connected, lastActivity }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  return useContext(SocketContext);
}
