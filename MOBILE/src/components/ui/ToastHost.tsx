import React, { useEffect, useRef, useState } from 'react';
import { Animated, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  registerToastHandler,
  unregisterToastHandler,
  type ToastPayload,
  type ToastType,
} from '../../utils/toast';

const TYPE_COLORS: Record<ToastType, { bg: string; border: string; title: string }> = {
  info: { bg: '#eff6ff', border: '#3b82f6', title: '#1e40af' },
  success: { bg: '#f0fdf4', border: '#22c55e', title: '#166534' },
  error: { bg: '#fef2f2', border: '#ef4444', title: '#991b1b' },
};

export default function ToastHost() {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastPayload | null>(null);
  const opacity = useRef(new Animated.Value(0)).current;
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    registerToastHandler((next) => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setToast(next);
      Animated.timing(opacity, { toValue: 1, duration: 200, useNativeDriver: true }).start();
      hideTimer.current = setTimeout(() => {
        Animated.timing(opacity, { toValue: 0, duration: 200, useNativeDriver: true }).start(
          () => setToast(null)
        );
      }, 3500);
    });
    return () => {
      unregisterToastHandler();
      if (hideTimer.current) clearTimeout(hideTimer.current);
    };
  }, [opacity]);

  if (!toast) return null;

  const palette = TYPE_COLORS[toast.type ?? 'info'];

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: insets.top + 12,
        left: 16,
        right: 16,
        opacity,
        zIndex: 9999,
        elevation: 10,
      }}
    >
      <View
        style={{
          backgroundColor: palette.bg,
          borderLeftWidth: 4,
          borderLeftColor: palette.border,
          borderRadius: 12,
          paddingHorizontal: 16,
          paddingVertical: 14,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 2 },
          shadowOpacity: 0.15,
          shadowRadius: 8,
        }}
      >
        <Text style={{ color: palette.title, fontWeight: '700', fontSize: 15 }}>{toast.title}</Text>
        {toast.message ? (
          <Text style={{ color: '#374151', fontSize: 13, marginTop: 4 }}>{toast.message}</Text>
        ) : null}
      </View>
    </Animated.View>
  );
}
