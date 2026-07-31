import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  Alert,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import Input from '../../components/ui/Input';
import DatePicker from '../../components/ui/DatePicker';
import SelectInput from '../../components/ui/SelectInput';
import { UploadIcon, ImageIcon } from '../../components/ui/Icons';
import { useTheme } from '../../theme/useTheme';
import authService, { type ValidId } from '../../services/authService';

interface ResubmitIdScreenProps {
  role: 'passenger' | 'driver';
  rejectionReason?: string;
  onBack: () => void;
  onSubmitted?: () => void;
}

function todayStart(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function maxIdExpirationDate(): Date {
  const d = new Date();
  d.setFullYear(d.getFullYear() + 20);
  d.setHours(0, 0, 0, 0);
  return d;
}

export default function ResubmitIdScreen({
  role,
  rejectionReason,
  onBack,
  onSubmitted,
}: ResubmitIdScreenProps) {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [imagePicking, setImagePicking] = useState(false);
  const [error, setError] = useState('');

  const [validIds, setValidIds] = useState<ValidId[]>([]);
  const [selectedValidIdId, setSelectedValidIdId] = useState<string | null>(null);
  const [idNumber, setIdNumber] = useState('');
  const [idExpiration, setIdExpiration] = useState<Date | undefined>(undefined);
  const [idFrontImage, setIdFrontImage] = useState<string | null>(null);
  const [idBackImage, setIdBackImage] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [user, ids] = await Promise.all([
        authService.getCurrentUser(),
        authService.getValidIds(role),
      ]);
      setValidIds(ids);
      const p = user.profile;
      if (p) {
        setIdNumber(p.idNumber || '');
        setSelectedValidIdId(p.validIdId || null);
        if (p.idExpirationDate) {
          setIdExpiration(new Date(p.idExpirationDate));
        }
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load profile');
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const pickImage = async (side: 'front' | 'back') => {
    if (imagePicking) return;

    setImagePicking(true);
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant permission to access your photo library');
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        allowsEditing: true,
        aspect: [4, 3],
      });

      if (!result.canceled && result.assets?.[0]?.uri) {
        if (side === 'front') {
          setIdFrontImage(result.assets[0].uri);
        } else {
          setIdBackImage(result.assets[0].uri);
        }
      }
    } catch {
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    } finally {
      setImagePicking(false);
    }
  };

  const handleSubmit = async () => {
    if (!selectedValidIdId) {
      setError('Please select a valid ID type');
      return;
    }
    if (!idNumber.trim()) {
      setError('ID number is required');
      return;
    }
    if (!idExpiration) {
      setError('ID expiration date is required');
      return;
    }
    if (idExpiration < todayStart()) {
      setError('ID expiration date cannot be in the past');
      return;
    }
    if (!idFrontImage) {
      setError('Please upload the front of your ID');
      return;
    }
    if (!idBackImage) {
      setError('Please upload the back of your ID');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      const [frontResult, backResult] = await Promise.all([
        authService.uploadImage(idFrontImage),
        authService.uploadImage(idBackImage),
      ]);

      if (!frontResult.success || !backResult.success) {
        throw new Error('Image upload failed');
      }

      await authService.updateProfile({
        validIdId: selectedValidIdId,
        idNumber: idNumber.trim(),
        idExpirationDate: idExpiration.toISOString().split('T')[0],
        idFrontImageUrl: frontResult.url,
        idBackImageUrl: backResult.url,
      });

      Alert.alert(
        'ID submitted',
        'Your ID photos have been submitted for review. We will notify you once verified.',
        [{ text: 'OK', onPress: () => onSubmitted?.() ?? onBack() }],
      );
    } catch (err: any) {
      setError(err?.message || 'Failed to submit ID');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }} className="items-center justify-center">
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={{ backgroundColor: colors.primary }} className="px-6 pb-6 pt-16">
        <View className="flex-row items-center gap-4">
          <TouchableOpacity onPress={onBack} activeOpacity={0.7} disabled={submitting}>
            <Text className="text-2xl text-white">&larr;</Text>
          </TouchableOpacity>
          <Text className="text-xl font-bold text-white">Re-upload ID</Text>
        </View>
      </View>

      <ScrollView className="flex-1 px-6 pt-6" contentContainerStyle={{ paddingBottom: 40 }}>
        {rejectionReason ? (
          <View
            style={{
              backgroundColor: colors.error + '12',
              borderColor: colors.error + '40',
              borderWidth: 1,
            }}
            className="mb-5 rounded-2xl px-4 py-3"
          >
            <Text style={{ color: colors.error, fontWeight: '700', fontSize: 14 }}>Rejection reason</Text>
            <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 4, lineHeight: 20 }}>
              {rejectionReason}
            </Text>
          </View>
        ) : null}

        <Text style={{ color: colors.textSecondary }} className="mb-6 text-sm leading-5">
          {role === 'driver'
            ? "Select National ID, Driver's License, or Voter's ID and upload clear photos of both sides."
            : 'Select your valid ID type and upload clear photos of both sides.'}
        </Text>

        <SelectInput
          label="Valid ID Type"
          placeholder="Select valid ID type"
          value={selectedValidIdId}
          onChange={setSelectedValidIdId}
          options={validIds.map((validId) => ({
            value: validId.id,
            label: validId.name,
            description: validId.description ?? undefined,
          }))}
          disabled={submitting}
          emptyMessage="No ID types available."
        />

        <Input
          label="ID Number"
          placeholder="Enter your ID number"
          value={idNumber}
          onChangeText={setIdNumber}
          editable={!submitting}
        />

        <DatePicker
          label="ID Expiration Date"
          value={idExpiration}
          onChange={setIdExpiration}
          placeholder="Select expiration date"
          disabled={submitting}
          minimumDate={todayStart()}
          maximumDate={maxIdExpirationDate()}
        />

        <TouchableOpacity
          onPress={() => pickImage('front')}
          disabled={submitting || imagePicking}
          style={{
            borderColor: colors.border,
            borderStyle: 'dashed',
            borderRadius: 16,
            borderWidth: 2,
            padding: idFrontImage ? 0 : 32,
            alignItems: 'center',
            marginBottom: 16,
            overflow: 'hidden',
            opacity: submitting || imagePicking ? 0.5 : 1,
          }}
          activeOpacity={0.7}
        >
          {idFrontImage ? (
            <Image source={{ uri: idFrontImage }} className="h-48 w-full rounded-2xl" resizeMode="cover" />
          ) : (
            <>
              <View
                style={{ backgroundColor: colors.surfaceAlt }}
                className="mb-3 h-16 w-16 items-center justify-center rounded-full"
              >
                <UploadIcon size={28} />
              </View>
              <Text style={{ color: colors.text }} className="text-base font-semibold">
                Upload Front of ID
              </Text>
              <Text style={{ color: colors.textTertiary }} className="mt-1 text-sm">
                Tap to choose from gallery
              </Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => pickImage('back')}
          disabled={submitting || imagePicking}
          style={{
            borderColor: colors.border,
            borderStyle: 'dashed',
            borderRadius: 16,
            borderWidth: 2,
            padding: idBackImage ? 0 : 32,
            alignItems: 'center',
            marginBottom: 16,
            overflow: 'hidden',
            opacity: submitting || imagePicking ? 0.5 : 1,
          }}
          activeOpacity={0.7}
        >
          {idBackImage ? (
            <Image source={{ uri: idBackImage }} className="h-48 w-full rounded-2xl" resizeMode="cover" />
          ) : (
            <>
              <View
                style={{ backgroundColor: colors.surfaceAlt }}
                className="mb-3 h-16 w-16 items-center justify-center rounded-full"
              >
                <ImageIcon size={28} />
              </View>
              <Text style={{ color: colors.text }} className="text-base font-semibold">
                Upload Back of ID
              </Text>
              <Text style={{ color: colors.textTertiary }} className="mt-1 text-sm">
                Tap to choose from gallery
              </Text>
            </>
          )}
        </TouchableOpacity>

        {error ? (
          <Text style={{ color: colors.error }} className="mb-4 text-sm">
            {error}
          </Text>
        ) : null}

        <TouchableOpacity
          onPress={handleSubmit}
          disabled={submitting}
          activeOpacity={0.85}
          style={{ backgroundColor: colors.primary, opacity: submitting ? 0.6 : 1 }}
          className="items-center rounded-2xl py-4"
        >
          {submitting ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <Text className="text-base font-bold text-white">Submit for review</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
