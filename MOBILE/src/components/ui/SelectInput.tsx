import React, { useMemo, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Modal,
  ScrollView,
  ActivityIndicator,
} from 'react-native';
import { useTheme } from '../../theme/useTheme';

export interface SelectOption {
  value: string;
  label: string;
  description?: string;
}

interface SelectInputProps {
  label: string;
  value: string | null;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
  emptyMessage?: string;
}

export default function SelectInput({
  label,
  value,
  onChange,
  options,
  placeholder = 'Select an option',
  disabled = false,
  loading = false,
  error,
  emptyMessage = 'No options available',
}: SelectInputProps) {
  const [show, setShow] = useState(false);
  const { colors } = useTheme();

  const selectedOption = useMemo(
    () => options.find((option) => option.value === value),
    [options, value]
  );

  const handleSelect = (optionValue: string) => {
    onChange(optionValue);
    setShow(false);
  };

  const isDisabled = disabled || loading || options.length === 0;

  return (
    <View className="mb-5 w-full">
      <View className="mb-2 flex-row items-center justify-between">
        <Text style={{ color: colors.textSecondary }} className="text-sm font-medium">
          {label}
        </Text>
        {error ? (
          <Text style={{ color: '#ef4444' }} className="text-xs font-medium">
            ✕ {error}
          </Text>
        ) : value && !error ? (
          <Text style={{ color: '#10b981' }} className="text-xs font-medium">
            ✓
          </Text>
        ) : null}
      </View>

      <TouchableOpacity
        onPress={() => setShow(true)}
        disabled={isDisabled}
        style={{
          backgroundColor: colors.surfaceAlt,
          borderColor: error ? '#ef4444' : colors.border,
          borderWidth: error ? 1.5 : 1,
          opacity: isDisabled ? 0.5 : 1,
        }}
        className="flex-row items-center justify-between rounded-lg px-4 py-3"
        activeOpacity={0.7}
      >
        {loading ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <>
            <Text
              style={{ color: selectedOption ? colors.text : colors.textTertiary }}
              className="flex-1 text-base"
              numberOfLines={1}
            >
              {selectedOption?.label || placeholder}
            </Text>
            <Text style={{ color: colors.textTertiary }} className="ml-2 text-base">
              ▼
            </Text>
          </>
        )}
      </TouchableOpacity>

      <Modal visible={show} transparent animationType="slide" onRequestClose={() => setShow(false)}>
        <View className="flex-1 justify-end">
          <TouchableOpacity
            className="flex-1"
            activeOpacity={1}
            onPress={() => setShow(false)}
          />
          <View
            style={{
              backgroundColor: colors.surface,
              borderTopLeftRadius: 20,
              borderTopRightRadius: 20,
              maxHeight: '70%',
            }}
            className="px-6 pb-8 pt-4"
          >
            <View className="mb-4 flex-row items-center justify-between">
              <TouchableOpacity onPress={() => setShow(false)}>
                <Text style={{ color: colors.textTertiary }} className="text-base">
                  Cancel
                </Text>
              </TouchableOpacity>
              <Text style={{ color: colors.text }} className="text-base font-semibold">
                {label}
              </Text>
              <View className="w-12" />
            </View>

            {options.length === 0 ? (
              <Text style={{ color: colors.textTertiary }} className="py-6 text-center text-sm">
                {emptyMessage}
              </Text>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false}>
                {options.map((option) => {
                  const isSelected = option.value === value;
                  return (
                    <TouchableOpacity
                      key={option.value}
                      onPress={() => handleSelect(option.value)}
                      activeOpacity={0.7}
                      style={{
                        borderWidth: 1.5,
                        borderColor: isSelected ? colors.primary : colors.border,
                        backgroundColor: isSelected ? colors.primary + '12' : colors.surfaceAlt,
                        borderRadius: 12,
                        paddingHorizontal: 14,
                        paddingVertical: 12,
                        marginBottom: 8,
                      }}
                    >
                      <Text
                        style={{ color: isSelected ? colors.primaryDark : colors.text }}
                        className="text-sm font-semibold"
                      >
                        {option.label}
                      </Text>
                      {option.description ? (
                        <Text style={{ color: colors.textTertiary }} className="mt-0.5 text-xs">
                          {option.description}
                        </Text>
                      ) : null}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
}
