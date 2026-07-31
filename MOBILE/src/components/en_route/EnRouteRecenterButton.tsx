import React from 'react';
import { TouchableOpacity, Text } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import { RecenterIcon } from '../ui/Icons';

interface EnRouteRecenterButtonProps {
  onPress: () => void;
}

export default function EnRouteRecenterButton({ onPress }: EnRouteRecenterButtonProps) {
  const { colors } = useTheme();

  return (
    <TouchableOpacity
      onPress={onPress}
      style={{
        backgroundColor: colors.surfaceAlt,
        borderColor: colors.border,
        borderWidth: 1,
      }}
      className="mb-3 flex-row items-center justify-center gap-2 rounded-xl py-2.5"
      accessibilityRole="button"
      accessibilityLabel="Recenter map"
    >
      <RecenterIcon size={16} color={colors.primary} />
      <Text style={{ color: colors.primary }} className="text-sm font-semibold">
        Recenter
      </Text>
    </TouchableOpacity>
  );
}
