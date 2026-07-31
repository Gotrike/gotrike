import React from 'react';
import { View, Image, ActivityIndicator, StyleSheet } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import { TricycleIcon } from './Icons';

interface ProfileAvatarProps {
  uri?: string | null;
  size?: number;
  borderWidth?: number;
  borderColor?: string;
  loading?: boolean;
}

export default function ProfileAvatar({
  uri,
  size = 48,
  borderWidth = 0,
  borderColor,
  loading = false,
}: ProfileAvatarProps) {
  const { colors } = useTheme();
  const outer = size + borderWidth * 2;
  const iconSize = Math.round(size * 0.52);
  const resolvedBorder = borderColor ?? colors.border;

  return (
    <View
      style={[
        styles.wrap,
        {
          width: outer,
          height: outer,
          borderRadius: outer / 2,
          borderWidth,
          borderColor: resolvedBorder,
        },
      ]}
    >
      <View
        style={{
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: uri ? colors.primary + '14' : colors.primary,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {uri ? (
          <Image
            source={{ uri }}
            style={{ width: size, height: size, borderRadius: size / 2 }}
            resizeMode="cover"
          />
        ) : (
          <TricycleIcon size={iconSize} color="#ffffff" />
        )}
        {loading && (
          <View style={[StyleSheet.absoluteFillObject, styles.loadingOverlay]}>
            <ActivityIndicator size="small" color={uri ? colors.primary : '#ffffff'} />
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingOverlay: {
    backgroundColor: 'rgba(255,255,255,0.72)',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
