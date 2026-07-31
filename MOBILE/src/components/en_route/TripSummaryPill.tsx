import React from 'react';
import { View, Text, ActivityIndicator } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import { formatPeso } from '../../utils/fare';

interface TripSummaryPillProps {
  eta?: string | null;
  etaLabel?: string;
  fare?: number | null;
  loading?: boolean;
  className?: string;
}

export default function TripSummaryPill({
  eta,
  etaLabel = 'Trip ETA',
  fare,
  loading = false,
  className = 'mb-3',
}: TripSummaryPillProps) {
  const { colors } = useTheme();

  if (loading) {
    return (
      <View
        className={`items-center justify-center rounded-full py-2.5 ${className}`}
        style={{ backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: 1 }}
      >
        <ActivityIndicator size="small" color={colors.primary} />
      </View>
    );
  }

  const hasEta = !!eta;
  const hasFare = fare != null && Number.isFinite(fare);

  if (!hasEta && !hasFare) {
    return null;
  }

  return (
    <View
      className={`flex-row items-center justify-center gap-2 rounded-full px-4 py-2.5 ${className}`}
      style={{ backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: 1 }}
    >
      {hasEta && (
        <Text style={{ color: colors.textSecondary, fontSize: 13, fontWeight: '600' }}>
          {etaLabel} {eta}
        </Text>
      )}
      {hasEta && hasFare && (
        <View style={{ width: 4, height: 4, borderRadius: 2, backgroundColor: colors.textTertiary }} />
      )}
      {hasFare && (
        <Text style={{ fontSize: 13, fontWeight: '600' }}>
          <Text style={{ color: colors.textSecondary }}>Fare Amount: </Text>
          <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '800' }}>
            {formatPeso(fare)}
          </Text>
        </Text>
      )}
    </View>
  );
}
