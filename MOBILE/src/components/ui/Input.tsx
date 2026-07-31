import React from 'react';
import { TextInput, View, Text } from 'react-native';
import { useTheme } from '../../theme/useTheme';

interface InputProps {
  label?: string;
  placeholder?: string;
  value?: string;
  onChangeText?: (text: string) => void;
  secureTextEntry?: boolean;
  keyboardType?: 'default' | 'email-address' | 'numeric' | 'phone-pad';
  editable?: boolean;
  className?: string;
  error?: string;
  rightElement?: React.ReactNode;
}

export default function Input({
  label,
  placeholder,
  value,
  onChangeText,
  secureTextEntry = false,
  keyboardType = 'default',
  editable = true,
  className,
  error,
  rightElement,
}: InputProps) {
  const { colors } = useTheme();
  const hasError = !!error;

  return (
    <View className="mb-5 w-full">
      {label && (
        <View className="flex-row items-center justify-between">
          <Text style={{ color: colors.textSecondary }} className="mb-2 text-sm font-medium">
            {label}
          </Text>
          {hasError && (
            <Text style={{ color: '#ef4444' }} className="mb-2 text-xs font-medium">
              ✕ {error}
            </Text>
          )}
          {!hasError && value && !error && (
            <Text style={{ color: '#10b981' }} className="mb-2 text-xs font-medium">
              ✓
            </Text>
          )}
        </View>
      )}
      <View className="relative">
        <TextInput
          placeholder={placeholder}
          value={value}
          onChangeText={onChangeText}
          secureTextEntry={secureTextEntry}
          keyboardType={keyboardType}
          editable={editable}
          placeholderTextColor={colors.textTertiary}
          style={{
            fontFamily: 'System',
            backgroundColor: editable ? colors.surfaceAlt : colors.surface,
            borderColor: hasError ? '#ef4444' : colors.border,
            color: colors.text,
            borderWidth: hasError ? 1.5 : 1,
          }}
          className="rounded-lg border px-4 py-3 text-base"
        />
        {rightElement && (
          <View className="absolute bottom-0 right-3 top-0 justify-center">
            {rightElement}
          </View>
        )}
      </View>
    </View>
  );
}
