import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import Dialog from '../../components/ui/Dialog';
import Input from '../../components/ui/Input';
import { ChevronRightIcon, UserIcon, EditIcon, EyeIcon, EyeOffIcon } from '../../components/ui/Icons';
import authService from '../../services/authService';

interface SettingsScreenProps {
  onBack: () => void;
  onNavigate: (page: 'edit-profile' | 'change-password') => void;
  onLogout: () => void;
}

export default function SettingsScreen({ onBack, onNavigate, onLogout }: SettingsScreenProps) {
  const { colors } = useTheme();
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  const rows = [
    {
      label: 'Edit Profile',
      desc: 'Name, email, phone, and address',
      icon: (c: string) => <UserIcon size={20} color={c} />,
      action: () => onNavigate('edit-profile'),
    },
    {
      label: 'Change Password',
      desc: 'Update your account password',
      icon: (c: string) => <EditIcon size={20} color={c} />,
      action: () => onNavigate('change-password'),
    },
  ];

  const closeDeleteDialog = () => {
    if (deleting) return;
    setShowDeleteDialog(false);
    setDeletePassword('');
    setDeleteError('');
    setShowPassword(false);
  };

  const handleConfirmDelete = async () => {
    if (!deletePassword.trim()) {
      setDeleteError('Please enter your password to confirm');
      return;
    }
    setDeleting(true);
    setDeleteError('');
    try {
      await authService.deleteAccount(deletePassword);
      setShowDeleteDialog(false);
      Alert.alert('Account deleted', 'Your account and data have been permanently removed.');
      onLogout();
    } catch (error: any) {
      setDeleteError(error?.message || 'Failed to delete account. Please try again.');
    } finally {
      setDeleting(false);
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
            <Text className="text-xl font-bold text-white">Settings</Text>
            <Text className="mt-0.5 text-sm text-white/80">Manage your account</Text>
          </View>
        </View>
      </View>

      <View className="flex-1 px-5 pt-6">
        {/* Account section */}
        <View className="mb-3 flex-row items-center">
          <View style={{ width: 3, height: 16, backgroundColor: colors.primary, borderRadius: 2, marginRight: 8 }} />
          <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600', letterSpacing: 0.3 }}>
            Account
          </Text>
        </View>
        <View className="gap-3">
          {rows.map((r, i) => (
            <TouchableOpacity
              key={i}
              onPress={r.action}
              activeOpacity={0.7}
              style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 14 }}
              className="flex-row items-center gap-3 px-4 py-4"
            >
              <View style={{ backgroundColor: colors.primary + '15', width: 40, height: 40, borderRadius: 10 }} className="items-center justify-center">
                {r.icon(colors.primary)}
              </View>
              <View className="flex-1">
                <Text style={{ color: colors.text, fontWeight: '600', fontSize: 15 }}>{r.label}</Text>
                <Text style={{ color: colors.textTertiary, fontSize: 12 }} className="mt-0.5">{r.desc}</Text>
              </View>
              <ChevronRightIcon size={20} color={colors.textTertiary} />
            </TouchableOpacity>
          ))}
        </View>

        {/* Danger zone */}
        <View className="mb-3 mt-8 flex-row items-center">
          <View style={{ width: 3, height: 16, backgroundColor: colors.error, borderRadius: 2, marginRight: 8 }} />
          <Text style={{ color: colors.error, fontSize: 14, fontWeight: '600', letterSpacing: 0.3 }}>
            Danger Zone
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => setShowDeleteDialog(true)}
          activeOpacity={0.7}
          style={{ backgroundColor: colors.error + '0a', borderColor: colors.error + '30', borderWidth: 1, borderRadius: 14 }}
          className="flex-row items-center gap-3 px-4 py-4"
        >
          <View style={{ backgroundColor: colors.error + '15', width: 40, height: 40, borderRadius: 10 }} className="items-center justify-center">
            <Text style={{ color: colors.error, fontSize: 20, fontWeight: '700' }}>!</Text>
          </View>
          <View className="flex-1">
            <Text style={{ color: colors.error, fontWeight: '600', fontSize: 15 }}>Delete Account</Text>
            <Text style={{ color: colors.textTertiary, fontSize: 12 }} className="mt-0.5">
              Permanently remove your account and data
            </Text>
          </View>
          <ChevronRightIcon size={20} color={colors.error} />
        </TouchableOpacity>
      </View>

      <Dialog visible={showDeleteDialog} title="Delete Account" onClose={closeDeleteDialog}>
        <View>
          <View
            style={{ backgroundColor: colors.error + '12', borderColor: colors.error + '30', borderWidth: 1 }}
            className="mb-4 rounded-xl px-4 py-3"
          >
            <Text style={{ color: colors.error, fontWeight: '700', fontSize: 14 }}>
              This action cannot be undone
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 4, lineHeight: 19 }}>
              Your profile, trips, and all related data will be permanently deleted.
            </Text>
          </View>

          <Text style={{ color: colors.textSecondary, fontSize: 13 }} className="mb-2">
            Enter your password to confirm.
          </Text>
          <Input
            placeholder="Your password"
            value={deletePassword}
            onChangeText={(text) => {
              setDeletePassword(text);
              if (deleteError) setDeleteError('');
            }}
            secureTextEntry={!showPassword}
            editable={!deleting}
            rightElement={
              <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                {showPassword ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
              </TouchableOpacity>
            }
          />

          {deleteError ? (
            <Text style={{ color: colors.error, fontSize: 13 }} className="-mt-3 mb-3 font-medium">
              {deleteError}
            </Text>
          ) : null}

          <View className="mt-2 flex-row gap-3">
            <TouchableOpacity
              onPress={closeDeleteDialog}
              disabled={deleting}
              activeOpacity={0.8}
              style={{ borderColor: colors.border, borderWidth: 1 }}
              className="flex-1 items-center rounded-xl py-3.5"
            >
              <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleConfirmDelete}
              disabled={deleting}
              activeOpacity={0.85}
              style={{ backgroundColor: colors.error, opacity: deleting ? 0.6 : 1 }}
              className="flex-1 items-center justify-center rounded-xl py-3.5"
            >
              {deleting ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text className="font-bold text-white">Delete</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Dialog>
    </View>
  );
}
