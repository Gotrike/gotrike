import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '../../theme/useTheme';

interface NotFoundScreenProps {
  onGoBack?: () => void;
}

export default function NotFoundScreen({ onGoBack }: NotFoundScreenProps) {
  const { colors } = useTheme();

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }} className="items-center justify-center px-6">
      <Text style={{ color: colors.primary }} className="text-7xl font-bold">404</Text>
      <Text style={{ color: colors.text }} className="mt-4 text-xl font-semibold">Page Not Found</Text>
      <Text style={{ color: colors.textSecondary }} className="mt-2 text-center text-sm">
        The page you're looking for doesn't exist or has been moved.
      </Text>
      {onGoBack && (
        <TouchableOpacity
          onPress={onGoBack}
          style={{ backgroundColor: colors.primary }}
          className="mt-8 rounded-xl px-8 py-3"
        >
          <Text className="font-semibold text-white">Go Back</Text>
        </TouchableOpacity>
      )}
    </View>
  );
}
