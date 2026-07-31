import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import { PhoneIcon } from '../ui/Icons';
import ProfileAvatar from '../ui/ProfileAvatar';
import { dialPhone } from '../../utils/phone';

interface EnRouteContactRowProps {
  name: string;
  subtitle?: string;
  profilePicture?: string | null;
  phone?: string | null;
  trailing?: React.ReactNode;
  className?: string;
}

export default function EnRouteContactRow({
  name,
  subtitle,
  profilePicture,
  phone,
  trailing,
  className = 'mb-3',
}: EnRouteContactRowProps) {
  const { colors } = useTheme();

  return (
    <View className={className}>
      <View className="flex-row items-center gap-3">
        <ProfileAvatar uri={profilePicture} size={44} />

        <View className="flex-1">
          <View className="flex-row items-center gap-2">
            <Text style={{ color: colors.text }} className="flex-1 text-base font-bold" numberOfLines={1}>
              {name}
            </Text>
            {trailing}
          </View>
          {subtitle ? (
            <Text style={{ color: colors.textSecondary }} className="text-xs" numberOfLines={2}>
              {subtitle}
            </Text>
          ) : null}
        </View>
      </View>

      {phone ? (
        <View className="mt-2.5 flex-row items-center gap-2 pl-[52px]">
          <Text style={{ color: colors.textSecondary }} className="flex-1 text-sm" numberOfLines={1}>
            {phone}
          </Text>
          <TouchableOpacity
            onPress={() => dialPhone(phone)}
            style={{ backgroundColor: colors.primary }}
            className="flex-row items-center gap-1.5 rounded-lg px-3.5 py-2"
            accessibilityRole="button"
            accessibilityLabel={`Call ${name}`}
          >
            <PhoneIcon size={14} color="#fff" />
            <Text className="text-xs font-bold text-white">Call</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}
