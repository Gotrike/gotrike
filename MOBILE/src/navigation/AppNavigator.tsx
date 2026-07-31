import React, { useState, useEffect } from 'react';
import { View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import BottomTab, { TabKey } from '../components/BottomTab';
import PassengerDashboard from '../screens/passenger/PassengerDashboard';
import DriverDashboard from '../screens/driver/DriverDashboard';
import TripsScreen from '../screens/shared/TripsScreen';
import ProfileScreen from '../screens/shared/ProfileScreen';
import CreateBookingScreen from '../screens/passenger/CreateBookingScreen';
import BookingStatusScreen from '../screens/shared/BookingStatusScreen';
import SettingsScreen from '../screens/shared/SettingsScreen';
import EditProfileScreen from '../screens/shared/EditProfileScreen';
import ChangePasswordScreen from '../screens/auth/ChangePasswordScreen';
import DriverEnRoutePage from '../screens/en_route/DriverEnRoutePage';
import PassengerEnRoutePage from '../screens/en_route/PassengerEnRoutePage';
import ResubmitIdScreen from '../screens/shared/ResubmitIdScreen';
import SavedLocationsScreen from '../screens/passenger/SavedLocationsScreen';
import DriverViewBookingScreen from '../screens/driver/DriverViewBookingScreen';

type ViewKey = TabKey | 'create-booking' | 'booking-status' | 'driver-en-route' | 'passenger-en-route' | 'driver-view-booking' | 'saved-locations' | 'settings' | 'edit-profile' | 'change-password' | 'resubmit-id';

interface AppNavigatorProps {
  onLogout: () => void;
}

export default function AppNavigator({ onLogout }: AppNavigatorProps) {
  const [activeView, setActiveView] = useState<ViewKey>('home');
  const [activeBookingId, setActiveBookingId] = useState<string | null>(null);
  const [role, setRole] = useState<'passenger' | 'driver'>('passenger');
  const [resubmitRejectionReason, setResubmitRejectionReason] = useState<string | undefined>();

  const openResubmitId = (rejectionReason?: string) => {
    setResubmitRejectionReason(rejectionReason);
    setActiveView('resubmit-id');
  };

  useEffect(() => {
    AsyncStorage.getItem('user').then((userStr) => {
      if (userStr) {
        try {
          const user = JSON.parse(userStr);
          if (user.role === 'passenger' || user.role === 'driver') {
            setRole(user.role);
          }
        } catch {}
      }
    });
  }, []);

  const handleTabPress = (tab: TabKey) => {
    setActiveView(tab);
  };

  const handleBookingCreated = (bookingId: string) => {
    setActiveBookingId(bookingId);
    setActiveView('booking-status');
  };

  const handleStartDriverEnRoute = (bookingId: string) => {
    setActiveBookingId(bookingId);
    setActiveView('driver-en-route');
  };

  const handleStartPassengerEnRoute = (bookingId: string) => {
    setActiveBookingId(bookingId);
    setActiveView('passenger-en-route');
  };

  const handleDriverViewBooking = (bookingId: string) => {
    setActiveBookingId(bookingId);
    setActiveView('driver-view-booking');
  };

  const handleBookingDone = () => {
    setActiveBookingId(null);
    setActiveView('home');
  };

  const renderScreen = () => {
    switch (activeView) {
      case 'resubmit-id':
        return (
          <ResubmitIdScreen
            role={role}
            rejectionReason={resubmitRejectionReason}
            onBack={() => setActiveView('home')}
            onSubmitted={() => {
              setResubmitRejectionReason(undefined);
              setActiveView('home');
            }}
          />
        );
      case 'change-password':
        return <ChangePasswordScreen onBack={() => setActiveView('settings')} />;
      case 'edit-profile':
        return <EditProfileScreen onBack={() => setActiveView('settings')} />;
      case 'settings':
        return (
          <SettingsScreen
            onBack={() => setActiveView('profile')}
            onNavigate={(page) => setActiveView(page)}
            onLogout={onLogout}
          />
        );
      case 'driver-en-route':
        return activeBookingId ? (
          <DriverEnRoutePage
            bookingId={activeBookingId}
            onBack={() => setActiveView('home')}
            onDone={handleBookingDone}
          />
        ) : null;
      case 'passenger-en-route':
        return activeBookingId ? (
          <PassengerEnRoutePage
            bookingId={activeBookingId}
            onBack={() => setActiveView('home')}
            onDone={handleBookingDone}
          />
        ) : null;
      case 'driver-view-booking':
        return activeBookingId ? (
          <DriverViewBookingScreen
            bookingId={activeBookingId}
            onBack={() => setActiveView('home')}
            onStartEnRoute={handleStartDriverEnRoute}
          />
        ) : null;
      case 'booking-status':
        return activeBookingId ? (
          <BookingStatusScreen
            bookingId={activeBookingId}
            onBack={() => setActiveView('home')}
            onDone={handleBookingDone}
            onStartEnRoute={handleStartPassengerEnRoute}
          />
        ) : null;
      case 'create-booking':
        return (
          <CreateBookingScreen
            onBack={() => setActiveView('home')}
            onBookingCreated={handleBookingCreated}
          />
        );
      case 'saved-locations':
        return <SavedLocationsScreen onBack={() => setActiveView('home')} />;
      case 'home':
        return role === 'driver' ? (
          <DriverDashboard
            onViewBooking={handleDriverViewBooking}
            onStartEnRoute={handleStartDriverEnRoute}
            onResubmitId={openResubmitId}
          />
        ) : (
          <PassengerDashboard
            onBookNow={() => setActiveView('create-booking')}
            onOpenSavedLocations={() => setActiveView('saved-locations')}
            onOpenBookingStatus={handleBookingCreated}
            onStartEnRoute={handleStartPassengerEnRoute}
            onResubmitId={openResubmitId}
          />
        );
      case 'trips':
        return <TripsScreen role={role} />;
      case 'profile':
        return (
          <ProfileScreen
            role={role}
            onLogout={onLogout}
            onSettings={() => setActiveView('settings')}
            onResubmitId={openResubmitId}
          />
        );
    }
  };

  const isTab = (v: ViewKey): v is TabKey => ['home', 'trips', 'profile'].includes(v);

  return (
    <View className="flex-1">
      <View className="flex-1">{renderScreen()}</View>
      {isTab(activeView) && <BottomTab activeTab={activeView} onTabPress={handleTabPress} />}
    </View>
  );
}
