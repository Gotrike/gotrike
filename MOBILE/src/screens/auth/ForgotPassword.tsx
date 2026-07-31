import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import Input from '../../components/ui/Input';
import { useTheme } from '../../theme/useTheme';
import type { AuthScreen } from '../../navigation/AuthNavigator';

interface Props {
  onNavigate: (screen: AuthScreen) => void;
}

export default function ForgotPassword({ onNavigate }: Props) {
  const [email, setEmail] = useState('');
  const { colors, isDark } = useTheme();

  const handleReset = () => {
    console.log('Reset password for:', email);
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
          <View style={{ backgroundColor: colors.primary }} className="px-6 pb-20 pt-16">
            <View className="items-center">
              <View
                style={{ backgroundColor: colors.white }}
                className="mb-6 h-24 w-24 items-center justify-center rounded-full"
              >
                <Image
                  source={require('@/../assets/images/logo-nobg.png')}
                  className="h-20 w-20"
                  resizeMode="contain"
                />
              </View>
            </View>
            <Text className="text-center text-3xl font-bold text-white">Forgot Password</Text>
            <Text className="mt-2 text-center text-base text-white/80">
              {"We'll send you a reset link"}
            </Text>
          </View>

          <View
            style={{ flex: 1, backgroundColor: colors.surface }}
            className="-mt-10 rounded-t-3xl px-6 pt-10"
          >
            <Input
              label="Email Address"
              placeholder="Enter your email"
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
            />

            <TouchableOpacity
              onPress={handleReset}
              style={{
                backgroundColor: colors.primary,
                shadowColor: colors.shadow,
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 1,
                shadowRadius: 12,
                elevation: 6,
              }}
              className="items-center rounded-xl py-4"
              activeOpacity={0.85}
            >
              <Text className="text-lg font-bold text-white">Send Reset Link</Text>
            </TouchableOpacity>

            <View className="items-center pb-8 pt-8">
              <TouchableOpacity
                className="flex-row items-center"
                onPress={() => onNavigate('login')}
              >
                <Text style={{ color: colors.primaryDark }} className="text-sm font-semibold">
                  Back to Sign In
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
