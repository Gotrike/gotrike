import React, { useEffect, useState, useRef, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { useTheme } from '../../theme/useTheme';
import bookingService from '../../services/bookingService';
import socketService from '../../services/socketService';
import { getRoute } from '../../services/routing';
import { Booking, RideRequest } from '../../types/booking';
import AppMapView from '../../components/maps/AppMapView';
import { ChevronLeftIcon, UserIcon } from '../../components/ui/Icons';
import { showToast } from '../../utils/toast';

interface DriverViewBookingScreenProps {
  bookingId: string;
  onBack: () => void;
  onStartEnRoute?: (bookingId: string) => void;
}

const SCREEN_H = Dimensions.get('window').height;

export default function DriverViewBookingScreen({
  bookingId,
  onBack,
  onStartEnRoute,
}: DriverViewBookingScreenProps) {
  const { colors } = useTheme();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [hasOffered, setHasOffered] = useState(false);
  const [routeCoords, setRouteCoords] = useState<{ latitude: number; longitude: number }[] | null>(null);
  const pollingIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchBookingAndOffers = async () => {
    try {
      const data = await bookingService.getBookingById(bookingId);
      
      // If the booking is already completed, cancelled, or accepted by another driver
      if (['completed', 'cancelled'].includes(data.status) || (data.status !== 'pending' && data.driver_id)) {
        Alert.alert('Booking Unavailable', 'This booking is no longer available.', [
          { text: 'OK', onPress: onBack },
        ]);
        return;
      }

      setBooking(data);

      // Check if driver has already offered
      const outgoingOffers = await bookingService.getDriverOutgoingOffers();
      const offered = outgoingOffers.some((o) => o.booking_id === bookingId);
      setHasOffered(offered);

      if (data.pickup_latitude && data.pickup_longitude && data.dropoff_latitude && data.dropoff_longitude && !routeCoords) {
        const result = await getRoute(
          data.pickup_latitude,
          data.pickup_longitude,
          data.dropoff_latitude,
          data.dropoff_longitude
        );
        setRouteCoords(
          result
            ? result.coordinates
            : [
                { latitude: data.pickup_latitude, longitude: data.pickup_longitude },
                { latitude: data.dropoff_latitude, longitude: data.dropoff_longitude },
              ]
        );
      }
    } catch (err: any) {
      console.error('Failed to fetch booking:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBookingAndOffers();
    pollingIntervalRef.current = setInterval(fetchBookingAndOffers, 5000);

    return () => {
      if (pollingIntervalRef.current) {
        clearInterval(pollingIntervalRef.current);
      }
    };
  }, [bookingId]);

  useEffect(() => {
    let stopped = false;
    
    const handleRideRequestAccepted = (data: { bookingId?: string }) => {
      if (data?.bookingId !== bookingId) return;
      if (onStartEnRoute) onStartEnRoute(bookingId);
    };

    const handleRideRequestRejected = (data: { bookingId?: string; booking_id?: string; initiator?: string }) => {
      const eventBookingId = data.bookingId ?? data.booking_id;
      if (eventBookingId !== bookingId) return;
      fetchBookingAndOffers();
    };

    const setupSockets = async () => {
      await socketService.connect();
      if (stopped) return;
      socketService.onRideRequestAccepted(handleRideRequestAccepted);
      socketService.onRideRequestRejected(handleRideRequestRejected);
    };

    setupSockets();

    return () => {
      stopped = true;
      socketService.removeListener('ride-request:accepted', handleRideRequestAccepted);
      socketService.removeListener('ride-request:rejected', handleRideRequestRejected);
    };
  }, [bookingId]);

  const handleOfferRide = async () => {
    if (!booking) return;
    setActionLoading(true);
    try {
      await bookingService.offerRide(booking.id);
      setHasOffered(true);
      showToast({
        title: 'Offer Sent',
        message: 'The passenger has been notified of your offer.',
        type: 'success',
      });
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to send offer');
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancelOffer = async () => {
    if (!booking) return;
    setActionLoading(true);
    try {
      await bookingService.cancelOffer(booking.id);
      setHasOffered(false);
      showToast({
        title: 'Offer Cancelled',
        message: 'You withdrew your ride offer.',
        type: 'info',
      });
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to cancel offer');
    } finally {
      setActionLoading(false);
    }
  };

  const staticMarkers = useMemo(() => {
    if (!booking) return [];
    const items = [];
    const pickupLat = Number(booking.pickup_latitude);
    const pickupLon = Number(booking.pickup_longitude);
    if (Number.isFinite(pickupLat) && Number.isFinite(pickupLon)) {
      items.push({
        id: 'pickup',
        latitude: pickupLat,
        longitude: pickupLon,
        title: 'Pickup',
        pinColor: '#22c55e',
      });
    }
    const dropoffLat = Number(booking.dropoff_latitude);
    const dropoffLon = Number(booking.dropoff_longitude);
    if (Number.isFinite(dropoffLat) && Number.isFinite(dropoffLon)) {
      items.push({
        id: 'dropoff',
        latitude: dropoffLat,
        longitude: dropoffLon,
        title: 'Dropoff',
        pinColor: '#ef4444',
      });
    }
    return items;
  }, [booking]);

  if (loading || !booking) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  const distanceText = booking.google_distance_meters
    ? `${(booking.google_distance_meters / 1000).toFixed(1)} km`
    : booking.distance_km
      ? `${Number(booking.distance_km).toFixed(1)} km`
      : 'N/A';

  const passengerName = [booking.passenger_first_name, booking.passenger_last_name]
    .filter(Boolean)
    .join(' ') || 'Passenger';

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {/* Map View */}
      <View style={{ height: SCREEN_H * 0.52 }}>
        <AppMapView
          markers={staticMarkers}
          routeCoordinates={routeCoords ?? []}
          mapInteractive={true}
          autoFitOverview={true}
        />
        
        {/* Floating Top Header */}
        <View style={styles.floatingHeader}>
          <TouchableOpacity
            onPress={onBack}
            activeOpacity={0.85}
            style={[styles.backBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
          >
            <ChevronLeftIcon size={24} color={colors.text} />
          </TouchableOpacity>
          <View style={[styles.headerTitleContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text style={[styles.headerTitle, { color: colors.text }]}>Ride Preview</Text>
          </View>
        </View>
      </View>

      {/* Booking Details Card */}
      <View
        style={[
          styles.bottomCard,
          {
            backgroundColor: colors.surface,
            borderTopColor: colors.border,
            shadowColor: '#000',
          },
        ]}
      >
        {/* Passenger Info */}
        <View className="flex-row items-center gap-3 mb-4">
          <View style={{ backgroundColor: colors.surfaceAlt }} className="h-11 w-11 items-center justify-center rounded-full">
            <UserIcon size={22} color={colors.primary} />
          </View>
          <View className="flex-1">
            <Text style={{ color: colors.text }} className="text-base font-bold">
              {passengerName}
            </Text>
            <Text style={{ color: colors.textTertiary }} className="text-xs">
              Passenger requested matching ride
            </Text>
          </View>
        </View>

        {/* Route Details */}
        <View className="mb-4 rounded-xl border p-3" style={{ backgroundColor: colors.surfaceAlt, borderColor: colors.border }}>
          <View className="flex-row items-start gap-3">
            <View className="mt-1.5 items-center">
              <View className="h-2.5 w-2.5 rounded-full bg-green-500" />
              <View className="my-1.5 h-7 w-0.5" style={{ backgroundColor: colors.border }} />
              <View className="h-2.5 w-2.5 rounded-full bg-red-500" />
            </View>
            <View className="flex-1 gap-4">
              <View>
                <Text style={{ color: colors.textTertiary, fontSize: 10, fontWeight: '600' }}>PICKUP</Text>
                <Text style={{ color: colors.text, fontSize: 13 }} numberOfLines={1}>{booking.pickup_address}</Text>
              </View>
              <View>
                <Text style={{ color: colors.textTertiary, fontSize: 10, fontWeight: '600' }}>DROPOFF</Text>
                <Text style={{ color: colors.text, fontSize: 13 }} numberOfLines={1}>{booking.dropoff_address}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Stats Summary (Distance & Fare) */}
        <View className="flex-row gap-3 mb-5">
          <View style={[styles.statBox, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]} className="flex-1 p-3">
            <Text style={{ color: colors.textTertiary }} className="text-xs">Distance</Text>
            <Text style={{ color: colors.text }} className="text-lg font-bold mt-0.5">{distanceText}</Text>
          </View>
          <View style={[styles.statBox, { backgroundColor: colors.surfaceAlt, borderColor: colors.border }]} className="flex-1 p-3">
            <Text style={{ color: colors.textTertiary }} className="text-xs">Est. Fare</Text>
            <Text style={{ color: colors.primary }} className="text-lg font-bold mt-0.5">
              ₱{booking.fare ? Number(booking.fare).toFixed(2) : '0.00'}
            </Text>
          </View>
        </View>

        {/* Action Button */}
        {hasOffered ? (
          <View className="gap-2">
            <TouchableOpacity
              onPress={handleCancelOffer}
              disabled={actionLoading}
              activeOpacity={0.9}
              style={{ backgroundColor: colors.error }}
              className="items-center rounded-xl py-3.5"
            >
              {actionLoading ? (
                <ActivityIndicator color="#fff" size="small" />
              ) : (
                <Text className="text-base font-bold text-white">Cancel Offer</Text>
              )}
            </TouchableOpacity>
            <Text style={{ color: colors.textTertiary }} className="text-center text-xs">
              Waiting for passenger response...
            </Text>
          </View>
        ) : (
          <TouchableOpacity
            onPress={handleOfferRide}
            disabled={actionLoading}
            activeOpacity={0.9}
            style={{ backgroundColor: colors.primary }}
            className="items-center rounded-xl py-3.5"
          >
            {actionLoading ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <Text className="text-base font-bold text-white">Offer Ride</Text>
            )}
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  floatingHeader: {
    position: 'absolute',
    top: 50,
    left: 20,
    right: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  headerTitleContainer: {
    flex: 1,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  headerTitle: {
    fontSize: 16,
    fontWeight: '700',
  },
  bottomCard: {
    flex: 1,
    borderTopWidth: 1,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 32,
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 10,
  },
  statBox: {
    borderWidth: 1,
    borderRadius: 14,
  },
});
