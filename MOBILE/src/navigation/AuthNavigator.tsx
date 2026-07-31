import React, { useState } from 'react';
import LoginScreen from '../screens/auth/LoginScreen';
import RegisterScreen from '../screens/auth/RegisterScreen';
import ForgotPassword from '../screens/auth/ForgotPassword';

export type AuthScreen = 'login' | 'register' | 'forgotPassword';

interface AuthNavigatorProps {
  onLoginSuccess?: () => void;
}

export default function AuthNavigator({ onLoginSuccess }: AuthNavigatorProps) {
  const [screen, setScreen] = useState<AuthScreen>('login');

  const handleNavigate = (target: AuthScreen) => setScreen(target);

  switch (screen) {
    case 'register':
      return <RegisterScreen onNavigate={handleNavigate} />;
    case 'forgotPassword':
      return <ForgotPassword onNavigate={handleNavigate} />;
    default:
      return <LoginScreen onNavigate={handleNavigate} onLoginSuccess={onLoginSuccess} />;
  }
}
