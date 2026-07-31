import api from './api';

/**
 * Check if the backend server is reachable
 * Call this when debugging connection issues
 */
export const checkBackendConnection = async () => {
  try {
    console.log('Checking backend connection...');
    const response = await api.get('/health');
    console.log('✅ Backend is reachable:', response.data);
    return { success: true, data: response.data };
  } catch (error: any) {
    const errorMsg = error.message || 'Unknown error';
    console.error('❌ Backend connection failed:', errorMsg);
    console.error('Error details:', error);
    return {
      success: false,
      error: errorMsg,
      tips: [
        '1. Make sure the backend server is running (npm start in BACKEND folder)',
        '2. Check your .env.local file has the correct EXPO_PUBLIC_API_URL',
        '3. For physical device: Use your machine\'s local IP (e.g., http://192.168.1.100:3000/api)',
        '4. For Android emulator: Use http://10.0.2.2:3000/api',
        '5. For iOS simulator: Use http://localhost:3000/api',
        '6. Verify firewall isn\'t blocking port 3000',
      ],
    };
  }
};

export default checkBackendConnection;
