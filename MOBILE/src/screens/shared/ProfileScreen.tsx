import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Image,
  Dimensions,
  StyleSheet,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as ImagePicker from 'expo-image-picker';
import { useTheme } from '../../theme/useTheme';
import Card from '../../components/ui/Card';
import Dialog from '../../components/ui/Dialog';
import ProfileAvatar from '../../components/ui/ProfileAvatar';
import { EyeIcon, EyeOffIcon, SettingsIcon, ImageIcon, EditIcon } from '../../components/ui/Icons';
import authService, { User } from '../../services/authService';
import { toReadableDate } from '../../utils/helpers';
import { needsIdResubmission, isIdPendingReview, isIdentityVerified } from '../../utils/verification';

const SCREEN_WIDTH = Dimensions.get('window').width;
const HEADER_AVATAR_SIZE = 104;

interface ProfileScreenProps {
  role: 'passenger' | 'driver';
  onLogout: () => void;
  onSettings: () => void;
  onResubmitId?: (rejectionReason?: string) => void;
}

export default function ProfileScreen({ role, onLogout, onSettings, onResubmitId }: ProfileScreenProps) {
  const { colors } = useTheme();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [previewProfile, setPreviewProfile] = useState<string | null>(null);
  const [showId, setShowId] = useState(false);
  const [showIdNumber, setShowIdNumber] = useState(false);
  const [showProfileDialog, setShowProfileDialog] = useState(false);

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      const userData = await authService.getCurrentUser();
      setUser(userData);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await AsyncStorage.removeItem('authToken');
          await AsyncStorage.removeItem('user');
          onLogout();
        },
      },
    ]);
  };

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Camera roll permission is required to change your profile picture.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setShowProfileDialog(false);
      await uploadProfilePicture(result.assets[0].uri);
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Camera permission is required to take a photo.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.7,
    });

    if (!result.canceled && result.assets?.[0]?.uri) {
      setShowProfileDialog(false);
      await uploadProfilePicture(result.assets[0].uri);
    }
  };

  const uploadProfilePicture = async (uri: string) => {
    setUploadingPhoto(true);
    try {
      const uploadResult = await authService.uploadImage(uri);
      if (uploadResult.success) {
        await authService.updateProfile({ profilePicture: uploadResult.url });
        await loadProfile();
      }
    } catch (error: any) {
      Alert.alert('Upload Failed', error?.message || 'Could not upload profile picture.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleRemoveProfilePicture = async () => {
    setShowProfileDialog(false);
    try {
      await authService.updateProfile({ profilePicture: null });
      await loadProfile();
    } catch (error: any) {
      Alert.alert('Failed', error?.message || 'Could not remove profile picture.');
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }} className="items-center justify-center">
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const p = user?.profile;
  const hasCustomPhoto = Boolean(p?.profilePicture);
  const mustResubmitId = needsIdResubmission(user);
  const idPendingReview = isIdPendingReview(user);
  const isVerified = isIdentityVerified(user);

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={[styles.header, { backgroundColor: colors.primary }]}>
        <View
          style={{ backgroundColor: 'rgba(255,255,255,0.10)' }}
          className="absolute -right-12 -top-10 h-52 w-52 rounded-full"
        />
        <View
          style={{ backgroundColor: 'rgba(255,255,255,0.07)' }}
          className="absolute -left-14 top-20 h-44 w-44 rounded-full"
        />
        <TouchableOpacity onPress={onSettings} activeOpacity={0.7} style={styles.settingsBtn}>
          <SettingsIcon size={24} color="#fff" />
        </TouchableOpacity>
 
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => setShowProfileDialog(true)}
          disabled={uploadingPhoto}
          style={styles.avatarTapArea}
        >
          <View style={styles.avatarRing}>
            <ProfileAvatar
              uri={p?.profilePicture}
              size={HEADER_AVATAR_SIZE}
              borderWidth={4}
              borderColor="rgba(255,255,255,0.95)"
              loading={uploadingPhoto}
            />
            <View style={[styles.editBadge, { backgroundColor: colors.primary, borderColor: '#fff' }]}>
              <EditIcon size={14} color="#fff" />
            </View>
          </View>
          <Text style={styles.avatarHint}>Tap to change photo</Text>
        </TouchableOpacity>
 
        <Text className="text-xl font-bold tracking-wide text-white">
          {p ? `${p.firstName} ${p.lastName}` : 'My Profile'}
        </Text>
        <View className="mt-3 flex-row items-center">
          <Text className="text-sm font-medium capitalize text-white/80">
            {role === 'driver' ? 'Tricycle Driver' : 'Passenger'}
          </Text>
          <View className="mx-2 h-1 w-1 rounded-full bg-white/40" />
          <View
            style={{
              backgroundColor: isVerified ? 'rgba(74,222,128,0.2)' : 'rgba(251,191,36,0.2)',
              paddingHorizontal: 10,
              paddingVertical: 3,
              borderRadius: 12,
              flexDirection: 'row',
              alignItems: 'center',
            }}
          >
            <View
              style={{
                width: 6,
                height: 6,
                borderRadius: 3,
                backgroundColor: isVerified ? '#4ade80' : '#fbbf24',
                marginRight: 6,
              }}
            />
            <Text
              style={{
                fontSize: 12,
                color: isVerified ? '#4ade80' : '#fbbf24',
                fontWeight: '600',
              }}
            >
              {isVerified ? 'Verified' : 'Unverified'}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView className="flex-1 px-5" contentContainerStyle={{ paddingTop: 24, paddingBottom: 40 }}>
        {mustResubmitId && (
          <TouchableOpacity
            onPress={() => onResubmitId?.()}
            activeOpacity={0.85}
            style={{
              backgroundColor: colors.error + '12',
              borderColor: colors.error + '40',
              borderWidth: 1,
            }}
            className="mb-6 rounded-2xl px-4 py-4"
          >
            <Text style={{ color: colors.error, fontWeight: '700', fontSize: 15 }}>
              ID verification rejected
            </Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 6, lineHeight: 20 }}>
              Your ID was rejected. Tap here to upload new photos for review.
            </Text>
          </TouchableOpacity>
        )}

        {p && (
          <>
            <SectionHeader title="Personal Details" colors={colors} />
            <Card className="mb-6">
              <View className="gap-4 py-2">
                <DetailItem label="Full Name" value={`${p.firstName}${p.middleName ? ' ' + p.middleName : ''} ${p.lastName}`} colors={colors} />
                {p.birthdate && <DetailItem label="Birthdate" value={toReadableDate(p.birthdate)} colors={colors} />}
              </View>
            </Card>

            <SectionHeader title="Contact" colors={colors} />
            <Card className="mb-6">
              <View className="gap-4 py-2">
                <DetailItem label="Email" value={user?.email} colors={colors} />
                <DetailItem label="Phone" value={user?.phone} colors={colors} />
                {p.address && <DetailItem label="Address" value={p.address} colors={colors} />}
              </View>
            </Card>

            <SectionHeader title="Additional Info" colors={colors} />
            <Card className="mb-6">
              <View className="gap-4 py-2">
                <DetailItem label="Member Since" value={toReadableDate(user?.createdAt)} colors={colors} />
                <DetailItem label="Role" value={role === 'driver' ? 'Tricycle Driver' : 'Passenger'} colors={colors} />
                <DetailItem label="Account Status" value={user?.isVerified ? 'Verified' : 'Unverified'} colors={colors} valueColor={user?.isVerified ? '#22c55e' : undefined} />
              </View>
            </Card>

            {p.idNumber && (
              <>
                <TouchableOpacity
                  onPress={() => setShowId((prev) => !prev)}
                  activeOpacity={0.7}
                  className="mb-3 flex-row items-center justify-between"
                >
                  <View className="flex-row items-center">
                    <View style={{ width: 3, height: 16, backgroundColor: colors.primary, borderRadius: 2, marginRight: 8 }} />
                    <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600', letterSpacing: 0.3 }}>
                      ID Verification
                    </Text>
                  </View>
                  <Text style={{ color: colors.textTertiary, fontSize: 14 }}>{showId ? '▲' : '▼'}</Text>
                </TouchableOpacity>
                {showId && (
                  <Card className="mb-6">
                    <View className="gap-4 py-2">
                      <DetailItem
                        label="Status"
                        value={
                          p.isVerified
                            ? 'Verified'
                            : mustResubmitId
                              ? 'Rejected — re-upload required'
                              : idPendingReview
                                ? 'Pending Verification'
                                : 'Unverified'
                        }
                        colors={colors}
                        valueColor={
                          p.isVerified ? '#22c55e' : mustResubmitId ? colors.error : '#f59e0b'
                        }
                      />
                      <View>
                        <Text style={{ color: colors.textTertiary, fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 }}>ID Number</Text>
                        <View className="mt-0.5 flex-row items-center">
                          <Text style={{ color: colors.text, fontSize: 15, fontWeight: '500' }} className="mr-2">
                            {showIdNumber ? p.idNumber : p.idNumber.replace(/./g, '*')}
                          </Text>
                          <TouchableOpacity onPress={() => setShowIdNumber((prev) => !prev)} activeOpacity={0.6} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                            {showIdNumber ? <EyeOffIcon size={18} color={colors.textTertiary} /> : <EyeIcon size={18} color={colors.textTertiary} />}
                          </TouchableOpacity>
                        </View>
                      </View>
                      {p.idExpirationDate && <DetailItem label="Expiration" value={toReadableDate(p.idExpirationDate)} colors={colors} />}

                      {(p.idFrontImageUrl || p.idBackImageUrl) && (
                        <View className="flex-row gap-3 pt-2">
                          {p.idFrontImageUrl && (
                            <View className="flex-1">
                              <Text style={{ color: colors.textTertiary }} className="mb-2 text-xs font-medium uppercase tracking-wider">Front</Text>
                              <TouchableOpacity activeOpacity={0.85} onPress={() => setPreviewImage(p.idFrontImageUrl ?? null)}>
                                <Image source={{ uri: p.idFrontImageUrl }} className="h-28 w-full rounded-xl" resizeMode="cover" style={{ backgroundColor: colors.borderLight }} />
                              </TouchableOpacity>
                            </View>
                          )}
                          {p.idBackImageUrl && (
                            <View className="flex-1">
                              <Text style={{ color: colors.textTertiary }} className="mb-2 text-xs font-medium uppercase tracking-wider">Back</Text>
                              <TouchableOpacity activeOpacity={0.85} onPress={() => setPreviewImage(p.idBackImageUrl ?? null)}>
                                <Image source={{ uri: p.idBackImageUrl }} className="h-28 w-full rounded-xl" resizeMode="cover" style={{ backgroundColor: colors.borderLight }} />
                              </TouchableOpacity>
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                  </Card>
                )}
              </>
            )}
          </>
        )}

        {!p && (
          <View className="flex-1 items-center justify-center py-20">
            <View
              style={{ backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: 1 }}
              className="w-full items-center rounded-2xl px-8 py-12"
            >
              <ProfileAvatar size={72} />
              <Text style={{ color: colors.textSecondary }} className="mt-4 text-center text-sm leading-5">
                Profile data is not available.
              </Text>
            </View>
          </View>
        )}

        <TouchableOpacity
          onPress={handleLogout}
          activeOpacity={0.7}
          style={{
            backgroundColor: colors.error + '0a',
            borderColor: colors.error + '30',
            borderWidth: 1,
            borderRadius: 16,
          }}
          className="mt-8 items-center py-4"
        >
          <Text style={{ color: colors.error, fontWeight: '600', fontSize: 15, letterSpacing: 0.3 }}>
            Logout
          </Text>
        </TouchableOpacity>
      </ScrollView>

      <Dialog visible={!!previewImage} title="ID Card Preview" onClose={() => setPreviewImage(null)}>
        <View className="items-center py-2">
          {previewImage && (
            <Image
              source={{ uri: previewImage }}
              style={{ width: SCREEN_WIDTH - 80, height: SCREEN_WIDTH - 80 }}
              className="rounded-xl"
              resizeMode="contain"
            />
          )}
        </View>
      </Dialog>

      <Dialog visible={showProfileDialog} title="Profile Photo" onClose={() => setShowProfileDialog(false)}>
        <View className="items-center pt-2 pb-1">
          <ProfileAvatar uri={p?.profilePicture} size={96} borderWidth={3} borderColor={colors.border} />
          <Text style={{ color: colors.textSecondary, fontSize: 13 }} className="mt-3 text-center">
            {hasCustomPhoto
              ? 'Your uploaded photo is shown across the app.'
              : 'Default GoTrike avatar. Add a photo so drivers and passengers can recognize you.'}
          </Text>
        </View>

        <View className="mt-5 gap-2.5">
          <PhotoActionButton
            label="Take Photo"
            subtitle="Use your camera"
            colors={colors}
            onPress={takePhoto}
            primary
          />
          <PhotoActionButton
            label="Choose from Gallery"
            subtitle="Pick an existing image"
            icon={<ImageIcon size={20} color={colors.primary} />}
            colors={colors}
            onPress={pickImage}
          />
          {hasCustomPhoto && (
            <>
              <PhotoActionButton
                label="View Current Photo"
                colors={colors}
                onPress={() => {
                  setShowProfileDialog(false);
                  setPreviewProfile(p!.profilePicture!);
                }}
              />
              <PhotoActionButton
                label="Use Default Avatar"
                subtitle="Remove uploaded photo"
                colors={colors}
                onPress={handleRemoveProfilePicture}
                destructive
              />
            </>
          )}
        </View>
      </Dialog>

      <Dialog visible={!!previewProfile} title="Profile Photo" onClose={() => setPreviewProfile(null)}>
        <View className="items-center py-4">
          {previewProfile && (
            <Image
              source={{ uri: previewProfile }}
              style={{ width: SCREEN_WIDTH - 80, height: SCREEN_WIDTH - 80, borderRadius: 16 }}
              resizeMode="cover"
            />
          )}
        </View>
      </Dialog>
    </View>
  );
}

function PhotoActionButton({
  label,
  subtitle,
  icon,
  colors,
  onPress,
  primary,
  destructive,
}: {
  label: string;
  subtitle?: string;
  icon?: React.ReactNode;
  colors: ReturnType<typeof useTheme>['colors'];
  onPress: () => void;
  primary?: boolean;
  destructive?: boolean;
}) {
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      style={{
        backgroundColor: primary ? colors.primary : destructive ? colors.error + '0a' : colors.surfaceAlt,
        borderColor: primary ? colors.primary : destructive ? colors.error + '30' : colors.border,
        borderWidth: 1,
      }}
      className="flex-row items-center gap-3 rounded-2xl px-4 py-3.5"
    >
      {icon ? <View className="w-6 items-center">{icon}</View> : null}
      <View className="flex-1">
        <Text
          style={{
            color: primary ? '#fff' : destructive ? colors.error : colors.text,
            fontSize: 15,
            fontWeight: '600',
          }}
        >
          {label}
        </Text>
        {subtitle ? (
          <Text
            style={{
              color: primary ? 'rgba(255,255,255,0.82)' : colors.textTertiary,
              fontSize: 12,
              marginTop: 2,
            }}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
    </TouchableOpacity>
  );
}

function SectionHeader({ title, colors }: { title: string; colors: ReturnType<typeof useTheme>['colors'] }) {
  return (
    <View className="mb-3 flex-row items-center">
      <View style={{ width: 3, height: 16, backgroundColor: colors.primary, borderRadius: 2, marginRight: 8 }} />
      <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600', letterSpacing: 0.3 }}>
        {title}
      </Text>
    </View>
  );
}

function DetailItem({
  label,
  value,
  colors,
  valueColor,
}: {
  label: string;
  value?: string;
  colors: ReturnType<typeof useTheme>['colors'];
  valueColor?: string;
}) {
  if (!value) return null;
  return (
    <View>
      <Text style={{ color: colors.textTertiary, fontSize: 11, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 }}>{label}</Text>
      <Text style={{ color: valueColor || colors.text, fontSize: 15, fontWeight: '500' }} className="mt-0.5">
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingTop: 60,
    paddingBottom: 44,
    alignItems: 'center',
    paddingHorizontal: 24,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  settingsBtn: {
    position: 'absolute',
    top: 56,
    right: 20,
  },
  avatarTapArea: {
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarRing: {
    position: 'relative',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 6,
  },
  editBadge: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarHint: {
    marginTop: 10,
    fontSize: 12,
    fontWeight: '600',
    color: 'rgba(255,255,255,0.78)',
  },
});
