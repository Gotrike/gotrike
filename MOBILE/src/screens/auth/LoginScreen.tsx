import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Input from '../../components/ui/Input';
import { EyeIcon, EyeOffIcon } from '../../components/ui/Icons';
import { useTheme } from '../../theme/useTheme';
import authService from '../../services/authService';
import type { AuthScreen } from '../../navigation/AuthNavigator';

interface Props {
  onNavigate: (screen: AuthScreen) => void;
  onLoginSuccess?: () => void;
}

export default function LoginScreen({ onNavigate, onLoginSuccess }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const { colors, isDark } = useTheme();

  const handleLogin = async () => {
    if (!email.trim()) {
      setError('Email is required');
      return;
    }
    if (!password.trim()) {
      setError('Password is required');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await authService.login({ email, password });
      
      if (response.success) {
        Alert.alert('Success', 'Login successful!');
        onLoginSuccess?.();
      } else {
        setError(response.message || 'Login failed');
      }
    } catch (err: any) {
      const errorMessage =
        err?.message || err?.response?.data?.message || 'Login failed';
      setError(errorMessage);
      Alert.alert('Error', errorMessage);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          {/* Top decorative area */}
          <View
            style={{ backgroundColor: colors.primary }}
            className="overflow-hidden px-6 pb-24 pt-20"
          >
            <View
              style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
              className="absolute -right-10 -top-12 h-48 w-48 rounded-full"
            />
            <View
              style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
              className="absolute -left-12 top-16 h-40 w-40 rounded-full"
            />
            <View className="items-center">
              <View
                style={{
                  backgroundColor: colors.white,
                  shadowColor: '#000',
                  shadowOffset: { width: 0, height: 6 },
                  shadowOpacity: 0.2,
                  shadowRadius: 12,
                  elevation: 8,
                }}
                className="mb-5 h-24 w-24 items-center justify-center rounded-3xl"
              >
                <Image
                  source={require('@/../assets/images/logo-nobg.png')}
                  className="h-20 w-20"
                  resizeMode="contain"
                />
              </View>
              <Text
                style={{ letterSpacing: 2 }}
                className="text-xs font-bold text-white/80"
              >
                GO TRIKE
              </Text>
            </View>
            <Text className="mt-4 text-center text-3xl font-bold text-white">Welcome Back</Text>
            <Text className="mt-2 text-center text-base text-white/80">
              Sign in to continue your journey
            </Text>
          </View>

          {/* Form card */}
          <View
            style={{ flex: 1, backgroundColor: colors.surface }}
            className="-mt-12 rounded-t-3xl px-6 pt-10"
          >
            <Text style={{ color: colors.text }} className="mb-1 text-xl font-bold">Sign In</Text>
            <Text style={{ color: colors.textTertiary }} className="mb-6 text-sm">
              Enter your credentials to access your account
            </Text>

            <Input
              label="Email Address"
              placeholder="Enter your email"
              value={email}
              onChangeText={(text) => {
                setEmail(text);
                setError('');
              }}
              keyboardType="email-address"
              editable={!loading}
            />

            <Input
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChangeText={(text) => {
                setPassword(text);
                setError('');
              }}
              secureTextEntry={!showPassword}
              editable={!loading}
              rightElement={
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                  {showPassword ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
                </TouchableOpacity>
              }
            />

            {error ? (
              <View className="mb-4 rounded-lg bg-red-100 px-4 py-3">
                <Text className="text-sm font-medium text-red-800">{error}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              className="mb-6 self-end"
              onPress={() => onNavigate('forgotPassword')}
              disabled={loading}
            >
              <Text style={{ color: colors.primaryDark, opacity: loading ? 0.5 : 1 }} className="text-sm font-semibold">
                Forgot Password?
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={handleLogin}
              disabled={loading}
              style={{
                backgroundColor: colors.primary,
                opacity: loading ? 0.6 : 1,
                shadowColor: colors.shadow,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 1,
                shadowRadius: 12,
                elevation: 6,
              }}
              className="flex-row items-center justify-center rounded-xl py-4"
              activeOpacity={0.85}
            >
              {loading && <ActivityIndicator color="white" style={{ marginRight: 8 }} />}
              <Text className="text-lg font-bold text-white">{loading ? 'Signing In...' : 'Sign In'}</Text>
            </TouchableOpacity>

            {/* Divider */}
            <View className="mt-8 flex-row items-center">
              <View style={{ height: 1, backgroundColor: colors.border }} className="flex-1" />
              <Text style={{ color: colors.textTertiary }} className="px-3 text-xs font-medium">
                New to GO TRIKE?
              </Text>
              <View style={{ height: 1, backgroundColor: colors.border }} className="flex-1" />
            </View>

            {/* Sign Up */}
            <View className="mt-5 pb-8">
              <TouchableOpacity
                onPress={() => onNavigate('register')}
                disabled={loading}
                style={{ borderColor: colors.primary, borderWidth: 1.5, opacity: loading ? 0.5 : 1 }}
                className="items-center rounded-xl py-3.5"
                activeOpacity={0.85}
              >
                <Text style={{ color: colors.primary }} className="text-base font-bold">
                  Create an account
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
