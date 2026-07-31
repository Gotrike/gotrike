import { Alert, Linking } from 'react-native';

export async function dialPhone(phone: string) {
  const cleaned = phone.replace(/[^\d+]/g, '');
  if (!cleaned) {
    Alert.alert('No phone number', 'A valid phone number is not available.');
    return;
  }

  const url = `tel:${cleaned}`;
  try {
    const canOpen = await Linking.canOpenURL(url);
    if (!canOpen) {
      Alert.alert('Cannot call', 'Phone dialer is not available on this device.');
      return;
    }
    await Linking.openURL(url);
  } catch {
    Alert.alert('Cannot call', 'Could not open the phone dialer.');
  }
}
