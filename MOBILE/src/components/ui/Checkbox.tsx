import React from 'react';
import { TouchableOpacity, View, Text } from 'react-native';
import { useTheme } from '../../theme/useTheme';

interface CheckboxProps {
  checked: boolean;
  onToggle: () => void;
  label: string;
}

export default function Checkbox({ checked, onToggle, label }: CheckboxProps) {
  const { colors } = useTheme();

  return (
    <TouchableOpacity className="flex-row items-center" onPress={onToggle} activeOpacity={0.7}>
      <View
        style={{
          width: 22,
          height: 22,
          borderRadius: 6,
          borderWidth: 2,
          borderColor: checked ? colors.primary : colors.border,
          backgroundColor: checked ? colors.primary : 'transparent',
          alignItems: 'center',
          justifyContent: 'center',
          marginRight: 10,
        }}
      >
        {checked && (
          <Text style={{ color: '#fff', fontSize: 14, lineHeight: 18, fontWeight: '700' }}>
            ✓
          </Text>
        )}
      </View>
      <Text style={{ color: colors.textSecondary, flexShrink: 1 }} className="text-sm">
        {label}
      </Text>
    </TouchableOpacity>
  );
}
