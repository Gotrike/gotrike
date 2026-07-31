import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

// Determine API URL based on platform
// For production, use a real domain
// For development:
// - Android emulator: 10.0.2.2:3000
// - iOS simulator: localhost:3000 or your machine's IP
// - Physical device: your machine's local IP (e.g., 192.168.1.100:3000)
// - Expo Go: your machine's local IP

const getAPIBaseURL = () => {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  
  if (envUrl) {
    if (__DEV__) {
      console.log('Using API URL from environment:', envUrl);
    }
    return envUrl;
  }

  // For Android emulator
  if (Platform.OS === 'android') {
    const androidUrl = 'http://10.0.2.2:3000/api';
    if (__DEV__) {
      console.log('Using Android emulator API URL:', androidUrl);
    }
    return androidUrl;
  }

  // For iOS and physical devices
  const defaultUrl = 'http://localhost:3000/api';
  if (__DEV__) {
    console.log('Using default API URL:', defaultUrl);
  }
  return defaultUrl;
};

const API_BASE_URL = getAPIBaseURL();

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000, // Increased for large image uploads
  headers: {
    'Content-Type': 'application/json',
    'X-Client-Platform': 'mobile',
  },
});

// Add token to requests
api.interceptors.request.use(
  async (config) => {
    const token = await AsyncStorage.getItem('authToken');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Handle responses
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    if (error.response?.status === 401) {
      // Clear token if unauthorized
      await AsyncStorage.removeItem('authToken');
    }
    return Promise.reject(error);
  }
);

export default api;
