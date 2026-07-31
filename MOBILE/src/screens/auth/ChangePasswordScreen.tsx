import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Input from '../../components/ui/Input';
import { EyeIcon, EyeOffIcon } from '../../components/ui/Icons';
import { useTheme } from '../../theme/useTheme';
import api from '../../services/api';

interface ChangePasswordScreenProps {
  onBack: () => void;
}

export default function ChangePasswordScreen({ onBack }: ChangePasswordScreenProps) {
  const { colors } = useTheme();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [validationErrors, setValidationErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);

  const validateNewPassword = (value: string) => {
    const errors = { ...validationErrors };
    if (!value.trim()) {
      errors.newPassword = 'New password is required';
    } else if (value.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters';
    } else {
      delete errors.newPassword;
    }
    setValidationErrors(errors);

    if (confirmPassword && value !== confirmPassword) {
      setValidationErrors({ ...errors, confirmPassword: 'Passwords do not match' });
    } else if (confirmPassword) {
      const next = { ...errors };
      delete next.confirmPassword;
      setValidationErrors(next);
    }
  };

  const validateConfirmPassword = (value: string) => {
    const errors = { ...validationErrors };
    if (!value.trim()) {
      errors.confirmPassword = 'Please confirm your new password';
    } else if (value !== newPassword) {
      errors.confirmPassword = 'Passwords do not match';
    } else {
      delete errors.confirmPassword;
    }
    setValidationErrors(errors);
  };

  const handleSave = async () => {
    const errors: Record<string, string> = {};

    if (!currentPassword.trim()) {
      errors.currentPassword = 'Current password is required';
    }
    if (!newPassword.trim()) {
      errors.newPassword = 'New password is required';
    } else if (newPassword.length < 8) {
      errors.newPassword = 'Password must be at least 8 characters';
    }
    if (!confirmPassword.trim()) {
      errors.confirmPassword = 'Please confirm your new password';
    } else if (newPassword !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
    }
    if (currentPassword && newPassword && currentPassword === newPassword) {
      errors.newPassword = 'New password must be different from current password';
    }

    if (Object.keys(errors).length > 0) {
      setValidationErrors(errors);
      Alert.alert('Invalid', Object.values(errors)[0]);
      return;
    }

    setSaving(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword,
        newPassword,
      });
      Alert.alert('Success', 'Password changed successfully');
      onBack();
    } catch (error: any) {
      Alert.alert(
        'Error',
        error?.response?.data?.message || error?.message || 'Failed to change password',
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          backgroundColor: colors.primary,
          borderBottomLeftRadius: 28,
          borderBottomRightRadius: 28,
          overflow: 'hidden',
        }}
        className="px-6 pb-10 pt-16"
      >
        <View
          style={{ backgroundColor: 'rgba(255,255,255,0.10)' }}
          className="absolute -right-10 -top-10 h-40 w-40 rounded-full"
        />
        <View
          style={{ backgroundColor: 'rgba(255,255,255,0.07)' }}
          className="absolute -left-12 top-14 h-32 w-32 rounded-full"
        />
        <View className="flex-row items-center gap-3">
          <TouchableOpacity
            onPress={onBack}
            activeOpacity={0.7}
            style={{ backgroundColor: 'rgba(255,255,255,0.18)' }}
            className="h-10 w-10 items-center justify-center rounded-full"
          >
            <Text className="text-xl text-white">&larr;</Text>
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-xl font-bold text-white">Change Password</Text>
            <Text className="mt-0.5 text-sm text-white/80">Keep your account secure</Text>
          </View>
        </View>
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          className="flex-1 px-5 pt-6"
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: 32 }}
        >
          <View
            style={{ backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: 1, borderRadius: 16 }}
            className="mb-5 px-4 pt-4"
          >
          <Input
            label="Current Password"
            placeholder="Enter current password"
            value={currentPassword}
            onChangeText={(text) => {
              setCurrentPassword(text);
              if (validationErrors.currentPassword) {
                const next = { ...validationErrors };
                delete next.currentPassword;
                setValidationErrors(next);
              }
            }}
            error={validationErrors.currentPassword}
            secureTextEntry={!showCurrentPassword}
            editable={!saving}
            rightElement={
              <TouchableOpacity onPress={() => setShowCurrentPassword(!showCurrentPassword)}>
                {showCurrentPassword ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
              </TouchableOpacity>
            }
          />

          <Input
            label="New Password"
            placeholder="At least 8 characters"
            value={newPassword}
            onChangeText={(text) => {
              setNewPassword(text);
              validateNewPassword(text);
            }}
            error={validationErrors.newPassword}
            secureTextEntry={!showNewPassword}
            editable={!saving}
            rightElement={
              <TouchableOpacity onPress={() => setShowNewPassword(!showNewPassword)}>
                {showNewPassword ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
              </TouchableOpacity>
            }
          />

          <Input
            label="Confirm New Password"
            placeholder="Re-enter new password"
            value={confirmPassword}
            onChangeText={(text) => {
              setConfirmPassword(text);
              validateConfirmPassword(text);
            }}
            error={validationErrors.confirmPassword}
            secureTextEntry={!showConfirmPassword}
            editable={!saving}
            rightElement={
              <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)}>
                {showConfirmPassword ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
              </TouchableOpacity>
            }
          />
          </View>

          <View className="mb-2 flex-row items-start gap-2 px-1">
            <Text style={{ color: colors.textTertiary, fontSize: 12, lineHeight: 18 }}>
              Use at least 8 characters. Choose a password that's different from your current one.
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.9}
            style={{ backgroundColor: colors.primary, opacity: saving ? 0.6 : 1 }}
            className="mt-4 flex-row items-center justify-center gap-2 rounded-2xl py-4"
          >
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text className="text-base font-bold text-white">Change Password</Text>
            )}
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
