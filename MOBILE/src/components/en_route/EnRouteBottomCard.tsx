import React from 'react';
import { View, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/useTheme';

interface EnRouteBottomCardProps {
  children: React.ReactNode;
  /** Full-width bottom sheet (driver nav) vs inset card (passenger). */
  variant?: 'card' | 'sheet';
}

export default function EnRouteBottomCard({
  children,
  variant = 'card',
}: EnRouteBottomCardProps) {
  const { colors } = useTheme();
  const isSheet = variant === 'sheet';

  return (
    <SafeAreaView edges={['bottom']} style={styles.wrapper} pointerEvents="box-none">
      <View
        style={[
          isSheet ? styles.sheet : styles.card,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
          },
        ]}
      >
        {isSheet && <View style={[styles.handle, { backgroundColor: colors.border }]} />}
        {children}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  card: {
    marginHorizontal: 16,
    marginBottom: 16,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 8,
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    paddingBottom: 16,
    borderTopWidth: 1,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: -4 },
    elevation: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
});
