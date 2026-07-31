import React, { useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import SplashScreen from '../screens/common/SplashScreen';
import AuthNavigator from './AuthNavigator';
import AppNavigator from './AppNavigator';
import socketService from '../services/socketService';
import { isMobileAllowedRole } from '../services/authService';
import { showToast } from '../utils/toast';

type RootNavigatorState = 'splash' | 'login' | 'app';

export default function RootNavigator() {
  const [state, setState] = useState<RootNavigatorState>('splash');

  const handleSplashAnimationComplete = () => {
    checkAuth();
  };

  const checkAuth = async () => {
    const token = await AsyncStorage.getItem('authToken');
    const userJson = await AsyncStorage.getItem('user');

    if (token && userJson) {
      try {
        const user = JSON.parse(userJson) as { role?: string };
        if (!isMobileAllowedRole(user.role)) {
          await AsyncStorage.removeItem('authToken');
          await AsyncStorage.removeItem('user');
          setState('login');
          return;
        }
      } catch {
        await AsyncStorage.removeItem('authToken');
        await AsyncStorage.removeItem('user');
        setState('login');
        return;
      }
    }

    setState(token ? 'app' : 'login');
  };

  useEffect(() => {
    if (state !== 'app') return;

    let cancelled = false;

    const handleRideRequestRejected = (data: {
      message?: string;
      initiator?: 'passenger' | 'driver';
    }) => {
      if (data.initiator !== 'passenger') return;
      showToast({
        title: 'Request declined',
        message: data.message ?? 'The driver declined your ride request.',
        type: 'info',
      });
    };

    const setup = async () => {
      await socketService.connect();
      if (cancelled) return;
      socketService.onRideRequestRejected(handleRideRequestRejected);
    };

    setup();

    return () => {
      cancelled = true;
      socketService.removeListener('ride-request:rejected', handleRideRequestRejected);
    };
  }, [state]);

  const handleLogout = () => {
    socketService.disconnect();
    setState('login');
  };

  if (state === 'splash') {
    return <SplashScreen onAnimationComplete={handleSplashAnimationComplete} />;
  }

  if (state === 'app') {
    return <AppNavigator onLogout={handleLogout} />;
  }

  return <AuthNavigator onLoginSuccess={() => setState('app')} />;
}
