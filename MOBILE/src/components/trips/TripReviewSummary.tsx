import React from 'react';
import { View, Text } from 'react-native';
import { useTheme } from '../../theme/useTheme';

interface TripReviewSummaryProps {
  rating: number;
  comment?: string | null;
  label: string;
  compact?: boolean;
}

export default function TripReviewSummary({
  rating,
  comment,
  label,
  compact = false,
}: TripReviewSummaryProps) {
  const { colors } = useTheme();
  const stars = `${'★'.repeat(rating)}${'☆'.repeat(5 - rating)}`;

  return (
    <View
      className={compact ? 'mt-3 border-t pt-3' : undefined}
      style={compact ? { borderColor: colors.borderLight } : undefined}
    >
      <Text style={{ color: colors.textTertiary, fontSize: compact ? 11 : 12, fontWeight: '600' }}>
        {label.toUpperCase()}
      </Text>
      <View className="mt-1 flex-row items-center gap-2">
        <Text style={{ color: '#facc15', fontSize: compact ? 14 : 16, letterSpacing: 1 }}>{stars}</Text>
        <Text style={{ color: colors.textSecondary, fontSize: compact ? 12 : 13, fontWeight: '600' }}>
          {rating}/5
        </Text>
      </View>
      {comment ? (
        <Text
          style={{ color: colors.text, fontSize: compact ? 12 : 14, lineHeight: compact ? 18 : 20 }}
          className="mt-1.5"
          numberOfLines={compact ? 2 : undefined}
        >
          “{comment}”
        </Text>
      ) : compact ? null : (
        <Text style={{ color: colors.textTertiary, fontSize: 13 }} className="mt-1.5 italic">
          No comment left
        </Text>
      )}
    </View>
  );
}
