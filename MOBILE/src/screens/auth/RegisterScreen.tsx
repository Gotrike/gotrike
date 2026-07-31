import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  TextInput,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import Input from '../../components/ui/Input';
import Dialog from '../../components/ui/Dialog';
import DatePicker from '../../components/ui/DatePicker';
import SelectInput from '../../components/ui/SelectInput';
import { PassengerIcon, UploadIcon, ImageIcon, EyeIcon, EyeOffIcon, TricycleIcon } from '../../components/ui/Icons';
import { useTheme } from '../../theme/useTheme';
import authService, { type ValidId } from '../../services/authService';
import type { AuthScreen } from '../../navigation/AuthNavigator';

interface Props {
  onNavigate: (screen: AuthScreen) => void;
}

type ValidationErrors = {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  password?: string;
  confirmPassword?: string;
  birthdate?: string;
  idNumber?: string;
  idExpiration?: string;
  validId?: string;
};

const STEPS = ['Personal Info', 'ID Upload', 'OTP Verification'];
const MIN_REGISTRATION_AGE = 6;

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function latestAllowedBirthdate(): Date {
  const d = new Date();
  d.setFullYear(d.getFullYear() - MIN_REGISTRATION_AGE);
  d.setHours(0, 0, 0, 0);
  return d;
}

function earliestAllowedBirthdate(): Date {
  const d = new Date();
  d.setFullYear(d.getFullYear() - 100);
  d.setHours(0, 0, 0, 0);
  return d;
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

export default function RegisterScreen({ onNavigate }: Props) {
  const [step, setStep] = useState(1);
  const [role, setRole] = useState<'passenger' | 'driver' | null>(null);

  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [birthdate, setBirthdate] = useState<Date | undefined>(undefined);
  const [address, setAddress] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(false);
  const [dialogVisible, setDialogVisible] = useState(false);
  const [dialogTitle, setDialogTitle] = useState('');
  const [dialogContent, setDialogContent] = useState('');

  const [idNumber, setIdNumber] = useState('');
  const [idExpiration, setIdExpiration] = useState<Date | undefined>(undefined);
  const [selectedValidIdId, setSelectedValidIdId] = useState<string | null>(null);
  const [validIds, setValidIds] = useState<ValidId[]>([]);
  const [validIdsLoading, setValidIdsLoading] = useState(false);
  const [idFrontImage, setIdFrontImage] = useState<string | null>(null);
  const [idBackImage, setIdBackImage] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imagePicking, setImagePicking] = useState(false);
  
  // Real-time validation state
  const [validationErrors, setValidationErrors] = useState<ValidationErrors>({});

  // Store registration data temporarily before OTP verification

  const loadValidIds = useCallback(async (selectedRole: 'passenger' | 'driver') => {
    setValidIdsLoading(true);
    try {
      const ids = await authService.getValidIds(selectedRole);
      setValidIds(ids);
      setSelectedValidIdId((current) =>
        current && ids.some((id) => id.id === current) ? current : null
      );
    } catch {
      setValidIds([]);
      setSelectedValidIdId(null);
    } finally {
      setValidIdsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (role) {
      loadValidIds(role);
    } else {
      setValidIds([]);
      setSelectedValidIdId(null);
    }
  }, [role, loadValidIds]);

  const pickImage = async (side: 'front' | 'back') => {
    if (imagePicking) return; // Prevent duplicate calls
    
    setImagePicking(true);
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert('Permission Required', 'Please grant permission to access your photo library');
        setImagePicking(false);
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.8,
        allowsEditing: true,
        aspect: [4, 3],
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        if (side === 'front') {
          setIdFrontImage(result.assets[0].uri);
        } else {
          setIdBackImage(result.assets[0].uri);
        }
      }
    } catch (err: any) {
      console.error('Image picker error:', err);
      Alert.alert('Error', 'Failed to pick image. Please try again.');
    } finally {
      setImagePicking(false);
    }
  };

  // Real-time validation functions
  const validateFirstName = (value: string) => {
    const errors = { ...validationErrors };
    if (!value.trim()) {
      errors.firstName = 'First name is required';
    } else if (value.trim().length < 2) {
      errors.firstName = 'First name must be at least 2 characters';
    } else {
      delete errors.firstName;
    }
    setValidationErrors(errors);
  };

  const validateLastName = (value: string) => {
    const errors = { ...validationErrors };
    if (!value.trim()) {
      errors.lastName = 'Last name is required';
    } else if (value.trim().length < 2) {
      errors.lastName = 'Last name must be at least 2 characters';
    } else {
      delete errors.lastName;
    }
    setValidationErrors(errors);
  };

  const validateEmail = (value: string) => {
    const errors = { ...validationErrors };
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!value.trim()) {
      errors.email = 'Email is required';
    } else if (!emailRegex.test(value)) {
      errors.email = 'Please enter a valid email address';
    } else {
      delete errors.email;
    }
    setValidationErrors(errors);
  };

  const validatePhone = (value: string) => {
    const errors = { ...validationErrors };
    const phoneRegex = /^(\+63|0)[0-9]{9,}$/;
    if (!value.trim()) {
      errors.phone = 'Phone number is required';
    } else if (!phoneRegex.test(value.replace(/\s/g, ''))) {
      errors.phone = 'Please enter a valid phone number';
    } else {
      delete errors.phone;
    }
    setValidationErrors(errors);
  };

  const validatePassword = (value: string) => {
    const errors = { ...validationErrors };
    if (!value.trim()) {
      errors.password = 'Password is required';
    } else if (value.length < 8) {
      errors.password = 'Password must be at least 8 characters';
    } else {
      delete errors.password;
    }
    setValidationErrors(errors);

    // Also validate confirmPassword if it has content
    if (confirmPassword && value !== confirmPassword) {
      errors.confirmPassword = 'Passwords do not match';
      setValidationErrors(errors);
    }
  };

  const validateConfirmPassword = (value: string) => {
    const errors = { ...validationErrors };
    if (!value.trim()) {
      errors.confirmPassword = 'Please confirm your password';
    } else if (value !== password) {
      errors.confirmPassword = 'Passwords do not match';
    } else {
      delete errors.confirmPassword;
    }
    setValidationErrors(errors);
  };

  const validateIdNumber = (value: string) => {
    const errors = { ...validationErrors };
    if (!value.trim()) {
      errors.idNumber = 'ID number is required';
    } else if (value.trim().length < 3) {
      errors.idNumber = 'ID number must be at least 3 characters';
    } else {
      delete errors.idNumber;
    }
    setValidationErrors(errors);
  };

  const validateBirthdate = (value: Date | undefined) => {
    const errors = { ...validationErrors };
    if (!value) {
      errors.birthdate = 'Birthdate is required';
    } else {
      const birth = startOfDay(value);
      const today = startOfDay(new Date());
      if (birth > today) {
        errors.birthdate = 'Birthdate cannot be in the future';
      } else if (birth > latestAllowedBirthdate()) {
        errors.birthdate = 'You must be at least 6 years old to register';
      } else {
        delete errors.birthdate;
      }
    }
    setValidationErrors(errors);
  };

  const validateIdExpiration = (value: Date | undefined) => {
    const errors = { ...validationErrors };
    if (!value) {
      errors.idExpiration = 'ID expiration date is required';
    } else if (startOfDay(value) < todayStart()) {
      errors.idExpiration = 'ID expiration date cannot be in the past';
    } else if (startOfDay(value) > maxIdExpirationDate()) {
      errors.idExpiration = 'ID expiration date is too far in the future';
    } else {
      delete errors.idExpiration;
    }
    setValidationErrors(errors);
  };

  const validateValidId = (value: string | null) => {
    const errors = { ...validationErrors };
    if (!value) {
      errors.validId = 'Please select a valid ID type';
    } else {
      delete errors.validId;
    }
    setValidationErrors(errors);
  };

  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const otpRefs = useRef<(TextInput | null)[]>([]);

  const handleOtpChange = (text: string, index: number) => {
    const digit = text.replace(/[^0-9]/g, '').slice(-1);
    const next = [...otp];
    next[index] = digit;
    setOtp(next);
    if (digit && index < 5) {
      otpRefs.current[index + 1]?.focus();
    }
  };

  const handleOtpKeyPress = (key: string, index: number) => {
    if (key === 'Backspace' && !otp[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const { colors, isDark } = useTheme();

  const handleNext = () => {
    if (step < 3) {
      setStep(s => s + 1);
    }
  };

  const handleBack = () => {
    if (step > 1) setStep(s => s - 1);
  };

  const handleRegister = async () => {
    if (!role) {
      setError('Please select a role');
      return;
    }

    if (!firstName.trim()) {
      setError('First name is required');
      return;
    }

    if (!lastName.trim()) {
      setError('Last name is required');
      return;
    }

    if (!email.trim()) {
      setError('Email is required');
      return;
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setError('Please enter a valid email address');
      return;
    }

    if (!phone.trim()) {
      setError('Phone number is required');
      return;
    }

    if (!birthdate) {
      setError('Birthdate is required');
      return;
    }

    const birth = startOfDay(birthdate);
    const today = startOfDay(new Date());
    if (birth > today) {
      setError('Birthdate cannot be in the future');
      return;
    }
    if (birth > latestAllowedBirthdate()) {
      setError('You must be at least 6 years old to register');
      return;
    }

    if (!password.trim()) {
      setError('Password is required');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters');
      return;
    }

    if (!confirmPassword.trim()) {
      setError('Please confirm your password');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    if (!idNumber.trim()) {
      setError('ID number is required');
      return;
    }

    if (!selectedValidIdId) {
      setError('Please select a valid ID type');
      return;
    }

    if (!idExpiration) {
      setError('ID expiration date is required');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const registrationData = {
        email,
        phone,
        password,
        confirmPassword,
        role,
        firstName,
        middleName,
        lastName,
        birthdate: birthdate?.toISOString().split('T')[0],
        address,
        validIdId: selectedValidIdId,
        idExpirationDate: idExpiration?.toISOString().split('T')[0],
        idNumber,
      };

      const response = await authService.register(registrationData);

      if (!response.success) {
        throw new Error(response.message || 'Registration failed');
      }

      setStep(3);
    } catch (err: any) {
      const msg = err?.message || 'Registration failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async () => {
    const code = otp.join('');

    if (code.length !== 6) {
      setError('Please enter all 6 digits');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const response = await authService.verifyEmail(email, code);

      if (!response.success) {
        setError(response.message || 'OTP verification failed');
        return;
      }

      if (idFrontImage || idBackImage) {
        try {
          const uploadData: any = {};

          if (idFrontImage) {
            const frontResult = await authService.uploadImage(idFrontImage);
            if (frontResult.success) {
              uploadData.idFrontImageUrl = frontResult.url;
            }
          }

          if (idBackImage) {
            const backResult = await authService.uploadImage(idBackImage);
            if (backResult.success) {
              uploadData.idBackImageUrl = backResult.url;
            }
          }

          if (Object.keys(uploadData).length > 0) {
            await authService.updateProfile(uploadData);
          }
        } catch (imgErr: any) {
          console.error('Image upload after verification failed:', imgErr.message);
        }
      }

      Alert.alert('Success', 'Email verified and account created successfully!');
      onNavigate('login');
    } catch (err: any) {
      const errorMessage = err.message || 'Verification failed';
      setError(errorMessage);
    } finally {
      setLoading(false);
    }
  };

  const renderStepIndicator = () => (
    <View className="flex-row items-center justify-center px-6 pt-6">
      {STEPS.map((label, i) => {
        const idx = i + 1;
        const isActive = idx === step;
        const isDone = idx < step;
        return (
          <View key={label} className="flex-row items-center">
            <View className="items-center">
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: isDone
                    ? colors.primary
                    : isActive
                      ? colors.primary
                      : colors.surfaceAlt,
                  borderColor: isDone
                    ? colors.primary
                    : isActive
                      ? colors.primary
                      : colors.border,
                  borderWidth: 2,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <Text
                  style={{
                    color: isDone || isActive ? '#fff' : colors.textTertiary,
                    fontWeight: '700',
                    fontSize: 13,
                  }}
                >
                  {isDone ? '✓' : idx}
                </Text>
              </View>
              <Text
                style={{
                  color: isActive ? colors.text : colors.textTertiary,
                  fontSize: 10,
                  marginTop: 4,
                  fontWeight: isActive ? '600' : '400',
                }}
              >
                {label}
              </Text>
            </View>
            {i < STEPS.length - 1 && (
              <View
                style={{
                  width: 24,
                  height: 2,
                  backgroundColor: isDone ? colors.primary : colors.border,
                  marginHorizontal: 4,
                  marginBottom: 14,
                }}
              />
            )}
          </View>
        );
      })}
    </View>
  );

  const renderStep1 = () => (
    <ScrollView className="px-6 pt-8" nestedScrollEnabled>
      <Text style={{ color: colors.text }} className="mb-2 text-xl font-bold">
        Personal Information
      </Text>
      <Text style={{ color: colors.textSecondary }} className="mb-6 text-sm">
        Choose your role and fill in your details
      </Text>

      {/* Role selector as tab-style buttons */}
      <View className="mb-6 flex-row gap-3">
        <TouchableOpacity
          onPress={() => setRole('passenger')}
          activeOpacity={0.7}
          style={{
            flex: 1,
            backgroundColor: role === 'passenger' ? colors.primary : colors.surfaceAlt,
            borderColor: role === 'passenger' ? colors.primary : colors.border,
            borderWidth: 2,
            borderRadius: 12,
            paddingVertical: 12,
            alignItems: 'center',
          }}
        >
          <PassengerIcon size={28} color={role === 'passenger' ? '#fff' : colors.primary} />
          <Text
            style={{ color: role === 'passenger' ? '#fff' : colors.text }}
            className="mt-1 text-sm font-bold"
          >
            Passenger
          </Text>
          <Text
            style={{ color: role === 'passenger' ? '#fff' : colors.textSecondary }}
            className="text-xs"
          >
            Book rides
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => setRole('driver')}
          activeOpacity={0.7}
          style={{
            flex: 1,
            backgroundColor: role === 'driver' ? colors.primary : colors.surfaceAlt,
            borderColor: role === 'driver' ? colors.primary : colors.border,
            borderWidth: 2,
            borderRadius: 12,
            paddingVertical: 12,
            alignItems: 'center',
          }}
        >
          <TricycleIcon size={28} color={role === 'driver' ? '#fff' : colors.primary} />
          <Text
            style={{
              color: role === 'driver' ? '#fff' : colors.text,
              textAlign: 'center',
              width: '100%',
            }}
            className="mt-1 text-sm font-bold"
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.85}
          >
            Tricycle Driver
          </Text>
          <Text
            style={{ color: role === 'driver' ? '#fff' : colors.textSecondary, textAlign: 'center' }}
            className="text-xs"
          >
            Earn money
          </Text>
        </TouchableOpacity>
      </View>

      <Input
        label="First Name"
        placeholder="John"
        value={firstName}
        onChangeText={(text) => {
          setFirstName(text);
          validateFirstName(text);
        }}
        error={validationErrors.firstName}
        editable={!loading}
      />

      <Input
        label="Middle Name"
        placeholder="(optional)"
        value={middleName}
        onChangeText={setMiddleName}
        editable={!loading}
      />

      <Input
        label="Last Name"
        placeholder="Doe"
        value={lastName}
        onChangeText={(text) => {
          setLastName(text);
          validateLastName(text);
        }}
        error={validationErrors.lastName}
        editable={!loading}
      />

      <Input
        label="Email Address"
        placeholder="john@email.com"
        value={email}
        onChangeText={(text) => {
          setEmail(text);
          validateEmail(text);
        }}
        error={validationErrors.email}
        keyboardType="email-address"
        editable={!loading}
      />

      <Input
        label="Phone Number"
        placeholder="+63 912 345 6789"
        value={phone}
        onChangeText={(text) => {
          setPhone(text);
          validatePhone(text);
        }}
        error={validationErrors.phone}
        keyboardType="phone-pad"
        editable={!loading}
      />

      <DatePicker
        label="Birthdate"
        value={birthdate}
        onChange={(date) => {
          setBirthdate(date);
          validateBirthdate(date);
        }}
        placeholder="Select your birthdate"
        disabled={loading}
        minimumDate={earliestAllowedBirthdate()}
        maximumDate={latestAllowedBirthdate()}
        error={validationErrors.birthdate}
      />

      <Input
        label="Address"
        placeholder="Your complete address"
        value={address}
        onChangeText={setAddress}
        editable={!loading}
      />

      <Input
        label="Password"
        placeholder="Create a strong password"
        value={password}
        onChangeText={(text) => {
          setPassword(text);
          validatePassword(text);
        }}
        error={validationErrors.password}
        secureTextEntry={!showPassword}
        editable={!loading}
        rightElement={
          <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
            {showPassword ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
          </TouchableOpacity>
        }
      />

      <Input
        label="Confirm Password"
        placeholder="Re-enter your password"
        value={confirmPassword}
        onChangeText={(text) => {
          setConfirmPassword(text);
          validateConfirmPassword(text);
        }}
        error={validationErrors.confirmPassword}
        secureTextEntry={!showConfirmPassword}
        editable={!loading}
        rightElement={
          <TouchableOpacity onPress={() => setShowConfirmPassword(!showConfirmPassword)}>
            {showConfirmPassword ? <EyeOffIcon size={20} /> : <EyeIcon size={20} />}
          </TouchableOpacity>
        }
      />

      <View className="mb-6 items-start px-2">
        <TouchableOpacity
          className="flex-row items-start"
          activeOpacity={0.7}
          onPress={() => setAgreeTerms(!agreeTerms)}
          disabled={loading}
        >
          <View
            style={{
              width: 22,
              height: 22,
              borderRadius: 6,
              borderWidth: 2,
              borderColor: agreeTerms ? colors.primary : colors.border,
              backgroundColor: agreeTerms ? colors.primary : 'transparent',
              alignItems: 'center',
              justifyContent: 'center',
              marginTop: 1,
              marginRight: 10,
              opacity: loading ? 0.5 : 1,
            }}
          >
            {agreeTerms && (
              <Text style={{ color: '#fff', fontSize: 14, lineHeight: 18, fontWeight: '700' }}>
                ✓
              </Text>
            )}
          </View>
          <Text style={{ color: colors.textTertiary }} className="flex-1 text-sm leading-5">
            I agree to the{' '}
            <Text
              style={{ color: colors.primaryDark }}
              className="font-bold"
              onPress={() => {
                setDialogTitle('Terms and Conditions');
                setDialogContent(
                  'By using GoTrike, you agree to the following terms...\n\n1. You must be at least 18 years old to use this service.\n2. You are responsible for maintaining the confidentiality of your account.\n3. All information provided must be accurate and complete.\n4. GoTrike reserves the right to suspend or terminate accounts that violate these terms.\n5. We may update these terms at any time and will notify users of significant changes.'
                );
                setDialogVisible(true);
              }}
            >
              Terms and Conditions
            </Text>{' '}
            and{' '}
            <Text
              style={{ color: colors.primaryDark }}
              className="font-bold"
              onPress={() => {
                setDialogTitle('Privacy Policy');
                setDialogContent(
                  'Your privacy is important to us.\n\n1. We collect personal information you provide during registration.\n2. Your data is used solely for providing and improving our services.\n3. We do not share your personal information with third parties without your consent.\n4. We implement security measures to protect your data.\n5. You have the right to access, update, or delete your personal data at any time.\n6. By using GoTrike, you consent to our data practices as described in this policy.'
                );
                setDialogVisible(true);
              }}
            >
              Privacy Policy
            </Text>
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );

  const renderStep2 = () => (
    <View className="px-6 pt-8">
      <Text style={{ color: colors.text }} className="mb-2 text-xl font-bold">
        ID Verification
      </Text>
      <Text style={{ color: colors.textSecondary }} className="mb-6 text-sm">
        {role === 'driver'
          ? "Select National ID, Driver's License, or Voter's ID and upload clear photos"
          : 'Select a valid government ID and upload clear photos'}
      </Text>

      <SelectInput
        label="Valid ID Type"
        placeholder="Select valid ID type"
        value={selectedValidIdId}
        onChange={(id) => {
          setSelectedValidIdId(id);
          validateValidId(id);
        }}
        options={validIds.map((validId) => ({
          value: validId.id,
          label: validId.name,
          description: validId.description ?? undefined,
        }))}
        loading={validIdsLoading}
        disabled={loading}
        error={validationErrors.validId}
        emptyMessage="No ID types available. Go back and select your role, then try again."
      />

      <Input
        label="ID Number"
        placeholder="Enter your ID number"
        value={idNumber}
        onChangeText={(text) => {
          setIdNumber(text);
          validateIdNumber(text);
        }}
        error={validationErrors.idNumber}
        editable={!loading}
      />

      <DatePicker
        label="ID Expiration Date"
        value={idExpiration}
        onChange={(date) => {
          setIdExpiration(date);
          validateIdExpiration(date);
        }}
        placeholder="Select expiration date"
        disabled={loading}
        minimumDate={todayStart()}
        maximumDate={maxIdExpirationDate()}
        error={validationErrors.idExpiration}
      />

      <TouchableOpacity
        onPress={() => pickImage('front')}
        disabled={loading || imagePicking}
        style={{
          borderColor: colors.border,
          borderStyle: 'dashed',
          borderRadius: 16,
          borderWidth: 2,
          padding: idFrontImage ? 0 : 32,
          alignItems: 'center',
          marginBottom: 16,
          overflow: 'hidden',
          opacity: loading || imagePicking ? 0.5 : 1,
        }}
        activeOpacity={0.7}
      >
        {idFrontImage ? (
          <Image
            source={{ uri: idFrontImage }}
            className="h-48 w-full rounded-2xl"
            resizeMode="cover"
          />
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
              Tap to take a photo or choose from gallery
            </Text>
          </>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => pickImage('back')}
        disabled={loading || imagePicking}
        style={{
          borderColor: colors.border,
          borderStyle: 'dashed',
          borderRadius: 16,
          borderWidth: 2,
          padding: idBackImage ? 0 : 32,
          alignItems: 'center',
          marginBottom: 16,
          overflow: 'hidden',
          opacity: loading || imagePicking ? 0.5 : 1,
        }}
        activeOpacity={0.7}
      >
        {idBackImage ? (
          <Image
            source={{ uri: idBackImage }}
            className="h-48 w-full rounded-2xl"
            resizeMode="cover"
          />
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
              Tap to take a photo or choose from gallery
            </Text>
          </>
        )}
      </TouchableOpacity>

    </View>
  );

  const renderStep3 = () => (
    <View className="px-6 pt-8">
      <Text style={{ color: colors.text }} className="mb-2 text-xl font-bold">
        Email Verification
      </Text>
      <Text style={{ color: colors.textSecondary }} className="mb-8 text-center text-sm">
        Enter the 6-digit code sent to {email || 'your email'}
      </Text>

      <View className="mb-8 flex-row justify-center gap-3">
        {otp.map((digit, i) => (
          <TextInput
            key={i}
            ref={ref => {
              otpRefs.current[i] = ref;
            }}
            value={digit}
            onChangeText={text => handleOtpChange(text, i)}
            onKeyPress={({ nativeEvent }) => handleOtpKeyPress(nativeEvent.key, i)}
            keyboardType="number-pad"
            maxLength={1}
            style={{
              width: 48,
              height: 56,
              borderRadius: 12,
              borderWidth: 2,
              borderColor: digit ? colors.primary : colors.border,
              backgroundColor: digit ? colors.primary + '10' : colors.surface,
              color: colors.text,
              fontSize: 22,
              fontWeight: '700',
              textAlign: 'center',
            }}
          />
        ))}
      </View>

      <TouchableOpacity className="flex-row items-center justify-center">
        <Text style={{ color: colors.textTertiary }} className="text-sm">
          {"Didn't receive the code? "}
        </Text>
        <Text style={{ color: colors.primaryDark }} className="text-sm font-semibold">
          Resend
        </Text>
      </TouchableOpacity>
    </View>
  );

  const isStep1Valid =
    role !== null &&
    firstName.trim() !== '' &&
    lastName.trim() !== '' &&
    email.trim() !== '' &&
    phone.trim() !== '' &&
    !!birthdate &&
    !validationErrors.birthdate &&
    password.trim() !== '' &&
    confirmPassword.trim() !== '' &&
    password === confirmPassword &&
    agreeTerms;
  const isStep2Valid =
    !!selectedValidIdId &&
    idNumber.trim() !== '' &&
    !!idExpiration &&
    !validationErrors.idExpiration;
  const isStep3Valid = otp.every(d => d !== '');

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <View
          style={{ backgroundColor: colors.primary }}
          className="overflow-hidden px-6 pb-14 pt-4"
        >
          <View
            style={{ backgroundColor: 'rgba(255,255,255,0.12)' }}
            className="absolute -right-10 -top-10 h-40 w-40 rounded-full"
          />
          <View
            style={{ backgroundColor: 'rgba(255,255,255,0.08)' }}
            className="absolute -left-12 bottom-0 h-32 w-32 rounded-full"
          />
          <View className="items-center">
            <View
              style={{
                backgroundColor: colors.white,
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 6 },
                shadowOpacity: 0.2,
                shadowRadius: 12,
                elevation: 8,
              }}
              className="mb-4 h-24 w-24 items-center justify-center rounded-3xl"
            >
              <Image
                source={require('@/../assets/images/logo-nobg.png')}
                className="h-20 w-20"
                resizeMode="contain"
              />
            </View>
          </View>
          <Text className="text-center text-2xl font-bold text-white">Create Account</Text>
          <Text className="mt-1 text-center text-sm text-white/80">
            Step {step} of 3 — {STEPS[step - 1]}
          </Text>
        </View>

        <View
          style={{ backgroundColor: colors.surface }}
          className="-mt-6 rounded-t-3xl"
        >
          {renderStepIndicator()}
        </View>

        <ScrollView
          className="flex-1"
          contentContainerStyle={{ flexGrow: 1 }}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={{ flex: 1, backgroundColor: colors.surface }}
          >
            {step === 1 && renderStep1()}
            {step === 2 && renderStep2()}
            {step === 3 && renderStep3()}

            <View className="px-6 pb-8 pt-4">
              {error ? (
                <View className="mb-4 rounded-lg bg-red-100 px-4 py-3">
                  <Text className="text-sm font-medium text-red-800">{error}</Text>
                </View>
              ) : null}

              {step < 3 ? (
                <TouchableOpacity
                  onPress={step === 2 ? handleRegister : handleNext}
                  disabled={
                    step === 1
                      ? !isStep1Valid
                      : step === 2
                        ? !isStep2Valid || loading
                        : false
                  }
                  style={{
                    backgroundColor: colors.primary,
                    opacity:
                      step === 1
                        ? !isStep1Valid ? 0.4 : 1
                        : step === 2
                          ? !isStep2Valid || loading ? 0.4 : 1
                          : 1,
                    shadowColor: colors.shadow,
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 1,
                    shadowRadius: 12,
                    elevation: 6,
                  }}
                  className="flex-row items-center justify-center rounded-xl py-4"
                  activeOpacity={0.85}
                >
                  {loading && <ActivityIndicator color="white" style={{ marginRight: 8 }} />}
                  <Text className="text-lg font-bold text-white">
                    {step === 2 ? (loading ? 'Next Step...' : 'Next Step') : 'Next Step'}
                  </Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  onPress={handleVerifyEmail}
                  disabled={!isStep3Valid || loading}
                  style={{
                    backgroundColor: colors.primary,
                    opacity: isStep3Valid && !loading ? 1 : 0.4,
                    shadowColor: colors.shadow,
                    shadowOffset: { width: 0, height: 4 },
                    shadowOpacity: 1,
                    shadowRadius: 12,
                    elevation: 6,
                  }}
                  className="flex-row items-center justify-center rounded-xl py-4"
                  activeOpacity={0.85}
                >
                  {loading && <ActivityIndicator color="white" style={{ marginRight: 8 }} />}
                  <Text className="text-lg font-bold text-white">
                    {loading ? 'Creating Account...' : 'Verify Email'}
                  </Text>
                </TouchableOpacity>
              )}

              {step > 1 && (
                <TouchableOpacity
                  onPress={handleBack}
                  className="mt-3 items-center py-3"
                  activeOpacity={0.7}
                >
                  <Text style={{ color: colors.textSecondary }} className="text-sm font-semibold">
                    Back
                  </Text>
                </TouchableOpacity>
              )}

              {step === 1 && (
                <View className="mt-6 items-center">
                  <TouchableOpacity onPress={() => onNavigate('login')}>
                    <Text style={{ color: colors.textTertiary }} className="text-center text-sm">
                      {"Already have an account? "}
                      <Text style={{ color: colors.primaryDark }} className="font-bold">
                        Sign In
                      </Text>
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      <Dialog
        visible={dialogVisible}
        title={dialogTitle}
        onClose={() => setDialogVisible(false)}
      >
        {dialogContent}
      </Dialog>
    </SafeAreaView>
  );
}
