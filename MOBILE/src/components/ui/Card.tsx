import React from 'react';
import { TouchableOpacity, View } from 'react-native';
import { useTheme } from '../../theme/useTheme';

interface CardProps {
  children: React.ReactNode;
  selected?: boolean;
  onPress?: () => void;
  className?: string;
}

export default function Card({ children, selected, onPress, className }: CardProps) {
  const { colors } = useTheme();

  const content = (
    <View
      style={{
        backgroundColor: selected ? colors.primary + '10' : colors.surface,
        borderColor: selected ? colors.primary : colors.border,
        borderWidth: selected ? 2 : 1,
        borderRadius: 16,
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.05,
        shadowRadius: 8,
        elevation: 2,
      }}
      className={`p-4 ${className || ''}`}
    >
      {children}
    </View>
  );

  if (onPress) {
    return (
      <TouchableOpacity activeOpacity={0.7} onPress={onPress}>
        {content}
      </TouchableOpacity>
    );
  }

  return content;
}
