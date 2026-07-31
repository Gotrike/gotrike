import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useTheme } from '../../theme/useTheme';

interface DriverRatingDialogProps {
  visible: boolean;
  driverName: string;
  submitting?: boolean;
  title?: string;
  subtitle?: string;
  onSubmit: (rating: number, comment: string) => void;
  onLater: () => void;
}

export default function DriverRatingDialog({
  visible,
  driverName,
  submitting = false,
  title = 'Trip completed!',
  subtitle,
  onSubmit,
  onLater,
}: DriverRatingDialogProps) {
  const { colors } = useTheme();
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');

  useEffect(() => {
    if (!visible) return;
    setRating(0);
    setComment('');
  }, [visible]);

  const handleLater = () => {
    onLater();
  };

  const handleSubmit = () => {
    if (rating < 1 || submitting) return;
    onSubmit(rating, comment.trim());
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleLater}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <View
          style={{ backgroundColor: 'rgba(0,0,0,0.55)' }}
          className="flex-1 items-center justify-center px-6"
        >
          <View
            style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }}
            className="w-full rounded-2xl p-6"
          >
            <Text style={{ color: colors.text }} className="text-xl font-bold text-center mb-1">
              {title}
            </Text>
            <Text style={{ color: colors.textSecondary }} className="text-sm text-center mb-5">
              {subtitle ?? `How was your ride with ${driverName}?`}
            </Text>

            <View className="flex-row items-center justify-center gap-2 mb-5">
              {[1, 2, 3, 4, 5].map((star) => (
                <TouchableOpacity
                  key={star}
                  onPress={() => setRating(star)}
                  accessibilityRole="button"
                  accessibilityLabel={`Rate ${star} star${star === 1 ? '' : 's'}`}
                  hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                >
                  <Text style={{ fontSize: 36, color: star <= rating ? '#facc15' : colors.border }}>
                    ★
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TextInput
              style={{
                backgroundColor: colors.surfaceAlt,
                color: colors.text,
                borderColor: colors.border,
                borderWidth: 1,
                minHeight: 96,
                textAlignVertical: 'top',
              }}
              className="rounded-xl px-4 py-3 mb-5"
              placeholder="Add a comment (optional)"
              placeholderTextColor={colors.textTertiary}
              multiline
              numberOfLines={4}
              value={comment}
              onChangeText={setComment}
              editable={!submitting}
            />

            <View className="flex-row gap-3">
              <TouchableOpacity
                style={{ borderColor: colors.border, borderWidth: 1 }}
                className="flex-1 items-center rounded-xl py-3.5"
                onPress={handleLater}
                disabled={submitting}
              >
                <Text style={{ color: colors.textSecondary }} className="font-semibold">
                  Maybe later
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{
                  backgroundColor: rating >= 1 ? colors.primary : colors.border,
                }}
                className="flex-1 items-center rounded-xl py-3.5"
                onPress={handleSubmit}
                disabled={rating < 1 || submitting}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text className="font-bold text-white">Submit</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
