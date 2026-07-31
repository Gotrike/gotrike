import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, ActivityIndicator, ScrollView } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import authService from '../../services/authService';

interface EditProfileScreenProps {
  onBack: () => void;
}

export default function EditProfileScreen({ onBack }: EditProfileScreenProps) {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const user = await authService.getCurrentUser();
        if (user?.profile) {
          setFirstName(user.profile.firstName || '');
          setMiddleName(user.profile.middleName || '');
          setLastName(user.profile.lastName || '');
          setAddress(user.profile.address || '');
        }
        setEmail(user?.email || '');
        setPhone(user?.phone || '');
      } catch {} finally {
        setLoading(false);
      }
    })();
  }, []);

  const handleSave = async () => {
    if (!firstName.trim() || !lastName.trim()) {
      Alert.alert('Required', 'First name and last name are required');
      return;
    }
    setSaving(true);
    try {
      await authService.updateProfile({
        firstName: firstName.trim(),
        middleName: middleName.trim() || null,
        lastName: lastName.trim(),
        address: address.trim() || null,
      });
      Alert.alert('Saved', 'Profile updated successfully');
      onBack();
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to update profile');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }} className="items-center justify-center">
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const inputStyle = (flex = false) => ({
    backgroundColor: colors.surface,
    borderColor: colors.border,
    borderWidth: 1,
    borderRadius: 12,
    color: colors.text,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    flex: flex ? 1 : undefined,
  });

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
            <Text className="text-xl font-bold text-white">Edit Profile</Text>
            <Text className="mt-0.5 text-sm text-white/80">Update your personal details</Text>
          </View>
        </View>
      </View>

      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingTop: 20, paddingBottom: 40 }}>
        {/* Name */}
        <SectionCard title="Full Name" colors={colors}>
          <View className="flex-row gap-3">
            <TextInput placeholder="First" placeholderTextColor={colors.textTertiary} value={firstName} onChangeText={setFirstName} style={inputStyle(true)} />
            <TextInput placeholder="M.I." placeholderTextColor={colors.textTertiary} value={middleName} onChangeText={setMiddleName} style={[inputStyle(true), { flex: 0.6 }]} />
          </View>
          <TextInput placeholder="Last name" placeholderTextColor={colors.textTertiary} value={lastName} onChangeText={setLastName} style={[inputStyle(), { marginTop: 10 }]} />
        </SectionCard>

        {/* Contact */}
        <SectionCard title="Contact Info" colors={colors}>
          <View className="flex-row items-center" style={{ position: 'relative' }}>
            <TextInput placeholder="Email" placeholderTextColor={colors.textTertiary} value={email} editable={false} style={[inputStyle(), { opacity: 0.5, flex: 1 }]} />
          </View>
          <Text style={{ color: colors.textTertiary, fontSize: 11, marginTop: 4, marginLeft: 2 }}>
            Email address can't be changed
          </Text>
          <TextInput placeholder="Phone" placeholderTextColor={colors.textTertiary} value={phone} onChangeText={setPhone} keyboardType="phone-pad" style={[inputStyle(), { marginTop: 10 }]} />
        </SectionCard>

        {/* Address */}
        <SectionCard title="Address" colors={colors}>
          <TextInput placeholder="Home address" placeholderTextColor={colors.textTertiary} value={address} onChangeText={setAddress} multiline numberOfLines={3} style={[inputStyle(), { minHeight: 80, textAlignVertical: 'top' }]} />
        </SectionCard>

        <TouchableOpacity
          onPress={handleSave}
          disabled={saving}
          activeOpacity={0.9}
          style={{
            backgroundColor: colors.primary,
            opacity: saving ? 0.6 : 1,
            shadowColor: colors.shadow,
            shadowOffset: { width: 0, height: 4 },
            shadowOpacity: 1,
            shadowRadius: 12,
            elevation: 6,
          }}
          className="mt-6 flex-row items-center justify-center gap-2 rounded-2xl py-4"
        >
          {saving ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text className="text-base font-bold text-white">Save Changes</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

function SectionCard({
  title,
  colors,
  children,
}: {
  title: string;
  colors: ReturnType<typeof useTheme>['colors'];
  children: React.ReactNode;
}) {
  return (
    <View className="mb-4">
      <View className="mb-3 flex-row items-center">
        <View style={{ width: 3, height: 16, backgroundColor: colors.primary, borderRadius: 2, marginRight: 8 }} />
        <Text style={{ color: colors.text, fontSize: 14, fontWeight: '600', letterSpacing: 0.3 }}>
          {title}
        </Text>
      </View>
      <View
        style={{
          backgroundColor: colors.surfaceAlt,
          borderColor: colors.border,
          borderWidth: 1,
          borderRadius: 16,
          padding: 14,
        }}
      >
        {children}
      </View>
    </View>
  );
}
