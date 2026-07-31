import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  Dimensions,
  ScrollView,
} from 'react-native';
import { useTheme } from '../../theme/useTheme';
import bookingService from '../../services/bookingService';
import authService from '../../services/authService';
import savedLocationService from '../../services/savedLocationService';
import IdentityNotVerifiedDialog from '../../components/ui/IdentityNotVerifiedDialog';
import { isIdentityVerified } from '../../utils/verification';
import { getRoute } from '../../services/routing';
import { encodeGooglePolyline } from '../../utils/polyline';
import { TricycleIcon, MapPinIcon } from '../../components/ui/Icons';
import AppMapView from '../../components/maps/AppMapView';
import { SavedLocation } from '../../types/savedLocation';
import LocationPickerScreen from './LocationPickerScreen';

interface LocationResult {
  address: string;
  latitude: number;
  longitude: number;
}

interface CreateBookingScreenProps {
  onBack: () => void;
  onBookingCreated: (bookingId: string) => void;
}

const SCREEN_H = Dimensions.get('window').height;

function toLocationResult(loc: SavedLocation): LocationResult {
  return {
    address: loc.address || loc.name,
    latitude: Number(loc.latitude),
    longitude: Number(loc.longitude),
  };
}

export default function CreateBookingScreen({ onBack, onBookingCreated }: CreateBookingScreenProps) {
  const { colors } = useTheme();
  const [view, setView] = useState<'form' | 'pickup-map' | 'dropoff-map' | 'pick-saved'>('form');
  const [savedPickTarget, setSavedPickTarget] = useState<'pickup' | 'dropoff' | null>(null);

  const [pickup, setPickup] = useState<LocationResult | null>(null);
  const [dropoff, setDropoff] = useState<LocationResult | null>(null);
  const [savedLocations, setSavedLocations] = useState<SavedLocation[]>([]);
  const [loading, setLoading] = useState(false);
  const [routeCoords, setRouteCoords] = useState<{ latitude: number; longitude: number }[] | null>(null);
  const [routeDistance, setRouteDistance] = useState<number | null>(null);
  const [routeDuration, setRouteDuration] = useState<number | null>(null);
  const [routing, setRouting] = useState(false);
  const [checkingActive, setCheckingActive] = useState(true);
  const [showVerificationDialog, setShowVerificationDialog] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const active = await bookingService.getActiveBooking();
      if (cancelled) return;
      if (active) {
        onBookingCreated(active.id);
      } else {
        setCheckingActive(false);
      }
    })();
    return () => { cancelled = true; };
  }, [onBookingCreated]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await savedLocationService.getSavedLocations();
        if (!cancelled) setSavedLocations(data);
      } catch {
        if (!cancelled) setSavedLocations([]);
      }
    })();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!pickup || !dropoff) {
      setRouteCoords(null);
      setRouteDistance(null);
      setRouteDuration(null);
      return;
    }
    (async () => {
      setRouting(true);
      const result = await getRoute(pickup.latitude, pickup.longitude, dropoff.latitude, dropoff.longitude);
      if (result) {
        setRouteCoords(result.coordinates);
        setRouteDistance(result.distance);
        setRouteDuration(result.duration);
      } else {
        setRouteCoords([
          { latitude: pickup.latitude, longitude: pickup.longitude },
          { latitude: dropoff.latitude, longitude: dropoff.longitude },
        ]);
        setRouteDistance(null);
        setRouteDuration(null);
      }
      setRouting(false);
    })();
  }, [pickup, dropoff]);

  const applySavedLocation = (loc: SavedLocation, target: 'pickup' | 'dropoff') => {
    const result = toLocationResult(loc);
    if (target === 'pickup') {
      setPickup(result);
    } else {
      setDropoff(result);
    }
    setSavedPickTarget(null);
    setView('form');
  };

  const openLocationPicker = (target: 'pickup' | 'dropoff') => {
    if (savedLocations.length > 0) {
      setSavedPickTarget(target);
      setView('pick-saved');
    } else {
      setView(target === 'pickup' ? 'pickup-map' : 'dropoff-map');
    }
  };

  const handleLocationSave = (loc: LocationResult) => {
    if (view === 'pickup-map') {
      setPickup(loc);
    } else {
      setDropoff(loc);
    }
    setView('form');
  };

  const handleLocationBack = () => {
    if (savedPickTarget) {
      setView('pick-saved');
    } else {
      setView('form');
    }
  };

  const handleBook = async () => {
    if (!pickup || !dropoff) {
      Alert.alert('Required', 'Please enter pickup and dropoff locations');
      return;
    }

    try {
      const user = await authService.getCurrentUser();
      if (!isIdentityVerified(user)) {
        setShowVerificationDialog(true);
        return;
      }
    } catch {
      setShowVerificationDialog(true);
      return;
    }

    setLoading(true);
    try {
      const booking = await bookingService.createBooking({
        pickupAddress: pickup.address,
        dropoffAddress: dropoff.address,
        pickupLatitude: pickup.latitude,
        pickupLongitude: pickup.longitude,
        dropoffLatitude: dropoff.latitude,
        dropoffLongitude: dropoff.longitude,
        googleDistanceMeters: routeDistance ?? undefined,
        googleDurationSeconds: routeDuration ?? undefined,
        routePolyline: routeCoords && routeCoords.length > 0 ? encodeGooglePolyline(routeCoords) : undefined,
      });
      onBookingCreated(booking.id);
    } catch (error: any) {
      Alert.alert('Error', error?.message || 'Failed to create booking');
    } finally {
      setLoading(false);
    }
  };

  if (checkingActive) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }} className="items-center justify-center">
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (view === 'pickup-map' || view === 'dropoff-map') {
    return <LocationPickerScreen onBack={handleLocationBack} onSave={handleLocationSave} />;
  }

  if (view === 'pick-saved' && savedPickTarget) {
    const targetLabel = savedPickTarget === 'pickup' ? 'pickup' : 'dropoff';
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <View style={{ backgroundColor: colors.primary }} className="px-6 pb-4 pt-16">
          <View className="flex-row items-center gap-4">
            <TouchableOpacity onPress={() => { setSavedPickTarget(null); setView('form'); }} activeOpacity={0.7}>
              <Text className="text-2xl text-white">&larr;</Text>
            </TouchableOpacity>
            <Text className="text-xl font-bold text-white capitalize">Choose {targetLabel}</Text>
          </View>
        </View>

        <ScrollView className="flex-1 px-4" contentContainerStyle={{ paddingTop: 16, paddingBottom: 24 }}>
          {savedLocations.map((loc) => (
            <TouchableOpacity
              key={loc.id}
              activeOpacity={0.85}
              onPress={() => applySavedLocation(loc, savedPickTarget)}
              style={{
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderWidth: 1,
                borderRadius: 14,
              }}
              className="mb-3 flex-row items-center gap-3 p-4"
            >
              <View
                style={{ backgroundColor: colors.primary + '18' }}
                className="h-10 w-10 items-center justify-center rounded-full"
              >
                <MapPinIcon size={20} color={colors.primary} />
              </View>
              <View className="flex-1">
                <Text style={{ color: colors.text }} className="text-base font-bold">{loc.name}</Text>
                {loc.address ? (
                  <Text style={{ color: colors.textSecondary, fontSize: 13 }} className="mt-0.5" numberOfLines={2}>
                    {loc.address}
                  </Text>
                ) : null}
              </View>
            </TouchableOpacity>
          ))}

          <TouchableOpacity
            onPress={() => setView(savedPickTarget === 'pickup' ? 'pickup-map' : 'dropoff-map')}
            activeOpacity={0.85}
            style={{ borderColor: colors.primary, borderWidth: 1.5 }}
            className="mt-2 items-center rounded-2xl py-3.5"
          >
            <Text style={{ color: colors.primary, fontWeight: '700' }}>Pick a different location on map</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>
    );
  }

  const markers = [];
  if (pickup) {
    markers.push({ id: 'pickup', latitude: pickup.latitude, longitude: pickup.longitude, title: 'Pickup', pinColor: '#0C73ED' });
  }
  if (dropoff) {
    markers.push({ id: 'dropoff', latitude: dropoff.latitude, longitude: dropoff.longitude, title: 'Dropoff', pinColor: '#ef4444' });
  }

  const region = pickup
    ? { latitude: pickup.latitude, longitude: pickup.longitude, latitudeDelta: 0.05, longitudeDelta: 0.05 }
    : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ backgroundColor: colors.primary }} className="px-6 pb-4 pt-16">
        <View className="flex-row items-center gap-4">
          <TouchableOpacity onPress={onBack} activeOpacity={0.7}>
            <Text className="text-2xl text-white">&larr;</Text>
          </TouchableOpacity>
          <Text className="text-xl font-bold text-white">Book a Ride</Text>
        </View>
      </View>

      {pickup && dropoff ? (
        <View style={{ height: SCREEN_H * 0.28 }}>
          {routing ? (
            <View style={{ backgroundColor: colors.surfaceAlt }} className="flex-1 items-center justify-center">
              <ActivityIndicator size="small" color={colors.primary} />
            </View>
          ) : routeCoords ? (
            <AppMapView
              initialRegion={region}
              markers={markers}
              routeCoordinates={routeCoords}
              mapInteractive={true}
              autoFitOverview={true}
            />
          ) : null}
        </View>
      ) : null}

      <ScrollView className="flex-1 px-5 pt-4" contentContainerStyle={{ paddingBottom: 24 }}>
        {savedLocations.length > 0 && (
          <View className="mb-4">
            <Text style={{ color: colors.textTertiary, fontSize: 11, fontWeight: '600' }} className="mb-2">
              SAVED LOCATIONS
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {savedLocations.map((loc) => (
                <TouchableOpacity
                  key={loc.id}
                  activeOpacity={0.85}
                  onPress={() => {
                    Alert.alert(loc.name, 'Use this location as', [
                      { text: 'Pickup', onPress: () => applySavedLocation(loc, 'pickup') },
                      { text: 'Dropoff', onPress: () => applySavedLocation(loc, 'dropoff') },
                      { text: 'Cancel', style: 'cancel' },
                    ]);
                  }}
                  style={{
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderWidth: 1,
                    borderRadius: 999,
                  }}
                  className="flex-row items-center gap-2 px-4 py-2.5"
                >
                  <MapPinIcon size={16} color={colors.primary} />
                  <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>{loc.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        <View className="gap-1">
          <TouchableOpacity
            onPress={() => openLocationPicker('pickup')}
            activeOpacity={0.7}
            style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 12 }}
            className="flex-row items-center gap-3 px-4 py-3.5"
          >
            <View className="h-3 w-3 rounded-full" style={{ backgroundColor: colors.primary }} />
            <View className="flex-1">
              {pickup ? (
                <Text style={{ color: colors.text }} className="text-base">{pickup.address}</Text>
              ) : (
                <Text style={{ color: colors.textTertiary }} className="text-base">Pickup location</Text>
              )}
            </View>
          </TouchableOpacity>

          <View className="ml-[18px] h-6 w-0.5" style={{ backgroundColor: colors.border }} />

          <TouchableOpacity
            onPress={() => openLocationPicker('dropoff')}
            activeOpacity={0.7}
            style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1, borderRadius: 12 }}
            className="flex-row items-center gap-3 px-4 py-3.5"
          >
            <View className="h-3 w-3 rounded-full bg-red-500" />
            <View className="flex-1">
              {dropoff ? (
                <Text style={{ color: colors.text }} className="text-base">{dropoff.address}</Text>
              ) : (
                <Text style={{ color: colors.textTertiary }} className="text-base">Dropoff location</Text>
              )}
            </View>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          onPress={handleBook}
          disabled={loading}
          activeOpacity={0.9}
          style={{ backgroundColor: colors.primary, opacity: loading ? 0.6 : 1 }}
          className="mt-6 flex-row items-center justify-center gap-2 rounded-2xl py-4"
        >
          {loading ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <TricycleIcon size={20} color="#fff" />
              <Text className="text-base font-bold text-white">Find Nearby Drivers</Text>
            </>
          )}
        </TouchableOpacity>
      </ScrollView>

      <IdentityNotVerifiedDialog
        visible={showVerificationDialog}
        onClose={() => setShowVerificationDialog(false)}
      />
    </View>
  );
}
