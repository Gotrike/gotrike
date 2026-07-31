import React from 'react';
import { Modal, View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import { CloseIcon } from './Icons';

interface DialogProps {
  visible: boolean;
  title: string;
  children: React.ReactNode;
  onClose: () => void;
}

export default function Dialog({ visible, title, children, onClose }: DialogProps) {
  const { colors } = useTheme();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{ backgroundColor: 'rgba(0,0,0,0.5)' }}
        className="flex-1 items-center justify-center px-6"
      >
        <View
          style={{ backgroundColor: colors.surface }}
          className="min-w-[300px] max-h-[70%] w-full rounded-2xl"
        >
          <View className="flex-row items-center justify-between border-b px-5 py-4" style={{ borderColor: colors.border }}>
            <Text style={{ color: colors.text }} className="text-lg font-bold">
              {title}
            </Text>
            <TouchableOpacity onPress={onClose} activeOpacity={0.6} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
              <CloseIcon size={20} color={colors.textTertiary} />
            </TouchableOpacity>
          </View>
          <ScrollView className="px-5 py-4" contentContainerStyle={{ flexGrow: 1 }}>
            {children}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
