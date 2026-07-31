import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/useTheme';
import { HomeIcon, ClipboardListIcon, UserIcon } from './ui/Icons';

export type TabKey = 'home' | 'trips' | 'profile';

interface TabConfig {
  key: TabKey;
  label: string;
  icon: React.FC<{ size?: number; color?: string }>;
}

const TABS: TabConfig[] = [
  { key: 'home', label: 'Home', icon: HomeIcon },
  { key: 'trips', label: 'Trips', icon: ClipboardListIcon },
  { key: 'profile', label: 'Profile', icon: UserIcon },
];

interface BottomTabProps {
  activeTab: TabKey;
  onTabPress: (tab: TabKey) => void;
}

export default function BottomTab({ activeTab, onTabPress }: BottomTabProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderTopColor: colors.border,
        borderTopWidth: 1,
        paddingBottom: insets.bottom,
      }}
      className="flex-row"
    >
      {TABS.map((tab) => {
        const isActive = activeTab === tab.key;
        const Icon = tab.icon;
        return (
          <TouchableOpacity
            key={tab.key}
            onPress={() => onTabPress(tab.key)}
            activeOpacity={0.7}
            className="flex-1 items-center justify-center py-2"
          >
            <Icon size={24} color={isActive ? colors.primary : colors.textTertiary} />
            <Text
              style={{
                color: isActive ? colors.primary : colors.textTertiary,
                fontSize: 11,
                marginTop: 2,
              }}
              className="font-medium"
            >
              {tab.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
