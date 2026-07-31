import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Platform,
  Modal,
} from 'react-native';
import DateTimePicker, {
  DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { useTheme } from '../../theme/useTheme';

function clampDate(date: Date, minimumDate?: Date, maximumDate?: Date): Date {
  const clamped = new Date(date);
  if (minimumDate && clamped < minimumDate) return new Date(minimumDate);
  if (maximumDate && clamped > maximumDate) return new Date(maximumDate);
  return clamped;
}

interface DatePickerProps {
  label: string;
  value: Date | undefined;
  onChange: (date: Date | undefined) => void;
  placeholder?: string;
  disabled?: boolean;
  minimumDate?: Date;
  maximumDate?: Date;
  error?: string;
}

export default function DatePicker({
  label,
  value,
  onChange,
  placeholder,
  disabled,
  minimumDate,
  maximumDate,
  error,
}: DatePickerProps) {
  const [show, setShow] = useState(false);
  const [tempDate, setTempDate] = useState<Date>(value || new Date());
  const { colors } = useTheme();

  const handleChange = (_event: DateTimePickerEvent, selectedDate?: Date) => {
    if (Platform.OS === 'android') {
      setShow(false);
      if (selectedDate) {
        onChange(clampDate(selectedDate, minimumDate, maximumDate));
      }
    } else if (selectedDate) {
      setTempDate(clampDate(selectedDate, minimumDate, maximumDate));
    }
  };

  const handleDone = () => {
    onChange(clampDate(tempDate, minimumDate, maximumDate));
    setShow(false);
  };

  const openPicker = () => {
    const initial = value || maximumDate || minimumDate || new Date();
    setTempDate(clampDate(initial, minimumDate, maximumDate));
    setShow(true);
  };

  const handleCancel = () => {
    setShow(false);
  };

  const displayDate = value
    ? value.toLocaleDateString('en-PH', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
      })
    : '';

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
        onPress={openPicker}
        disabled={disabled}
        style={{
          backgroundColor: colors.surfaceAlt,
          borderColor: error ? '#ef4444' : colors.border,
          borderWidth: error ? 1.5 : 1,
          opacity: disabled ? 0.5 : 1,
        }}
        className="rounded-lg px-4 py-3"
        activeOpacity={0.7}
      >
        <Text
          style={{ color: value ? colors.text : colors.textTertiary }}
          className="text-base"
        >
          {displayDate || placeholder || 'Select date'}
        </Text>
      </TouchableOpacity>

      {Platform.OS === 'ios' ? (
        <Modal visible={show} transparent animationType="slide" onRequestClose={handleCancel}>
          <View className="flex-1 justify-end">
            <TouchableOpacity className="flex-1" activeOpacity={1} onPress={handleCancel} />
            <View
              style={{
                backgroundColor: colors.surface,
                borderTopLeftRadius: 20,
                borderTopRightRadius: 20,
              }}
              className="px-6 pb-8 pt-4"
            >
              <View className="mb-4 flex-row items-center justify-between">
                <TouchableOpacity onPress={handleCancel}>
                  <Text style={{ color: colors.textTertiary }} className="text-base">
                    Cancel
                  </Text>
                </TouchableOpacity>
                <Text style={{ color: colors.text }} className="text-base font-semibold">
                  {label}
                </Text>
                <TouchableOpacity onPress={handleDone}>
                  <Text style={{ color: colors.primary }} className="text-base font-bold">
                    Done
                  </Text>
                </TouchableOpacity>
              </View>
              <DateTimePicker
                value={tempDate}
                mode="date"
                display="spinner"
                onChange={handleChange}
                minimumDate={minimumDate}
                maximumDate={maximumDate}
              />
            </View>
          </View>
        </Modal>
      ) : (
        show && (
          <DateTimePicker
            value={value || maximumDate || new Date()}
            mode="date"
            display="default"
            onChange={handleChange}
            minimumDate={minimumDate}
            maximumDate={maximumDate}
          />
        )
      )}
    </View>
  );
}
