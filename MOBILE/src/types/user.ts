export interface User {
  id: string;
  email: string;
  phone: string;
  role: 'passenger' | 'driver';
  isVerified: boolean;
}

export interface PassengerProfile {
  id: string;
  userId: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  birthdate?: string;
  address?: string;
  profilePicture?: string;
}

export interface DriverProfile {
  id: string;
  userId: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  birthdate?: string;
  address?: string;
  profilePicture?: string;
  isOnline: boolean;
  currentLatitude?: number;
  currentLongitude?: number;
}

export interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (data: any) => Promise<void>;
  logout: () => Promise<void>;
}
