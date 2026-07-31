import React, { useEffect, useState, useRef, useMemo } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator, Alert, ScrollView, Dimensions, Image } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import bookingService from '../../services/bookingService';
import fareService from '../../services/fareService';
import socketService from '../../services/socketService';
import { getRoute } from '../../services/routing';
import { Booking, NearbyDriver, RideRequest } from '../../types/booking';
import { FareSettings } from '../../types/fare';
import AppMapView from '../../components/maps/AppMapView';
import { TricycleIcon, PassengerIcon } from '../../components/ui/Icons';
import { TripSummaryPill } from '../../components/en_route';
import { DEFAULT_FARE_SETTINGS, quoteTripFare } from '../../utils/fare';
import {
  formatEta,
  resolveTripEtaSeconds,
  resolveEtaLabel,
  usesLiveLegEta,
  resolveLegEtaDestination,
} from '../../utils/trip';
import { distanceInMeters } from '../../utils/location';
import { useLiveLegEta } from '../../hooks/useLiveLegEta';
import { showToast } from '../../utils/toast';

interface BookingStatusScreenProps {
  bookingId: string;
  onBack: () => void;
  onDone: () => void;
  onStartEnRoute?: (bookingId: string) => void;
}

const SCREEN_H = Dimensions.get('window').height;

const STATUS_LABELS: Record<string, { label: string; color: string }> = {
  pending: { label: 'Finding driver...', color: '#f59e0b' },
  accepted: { label: 'Driver accepted', color: '#3b82f6' },
  arriving: { label: 'Driver arriving', color: '#8b5cf6' },
  picked_up: { label: 'On the way', color: '#22c55e' },
  completed: { label: 'Completed', color: '#6b7280' },
  cancelled: { label: 'Cancelled', color: '#ef4444' },
};

export default function BookingStatusScreen({ bookingId, onBack, onDone, onStartEnRoute }: BookingStatusScreenProps) {
  const { colors } = useTheme();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);
  const [routeCoords, setRouteCoords] = useState<{ latitude: number; longitude: number }[] | null>(null);
  const [routeDurationSec, setRouteDurationSec] = useState<number | null>(null);
  const [fareSettings, setFareSettings] = useState<FareSettings>(DEFAULT_FARE_SETTINGS);
  const [nearbyDrivers, setNearbyDrivers] = useState<NearbyDriver[]>([]);
  const [rideRequests, setRideRequests] = useState<RideRequest[]>([]);
  const [requestingDriverId, setRequestingDriverId] = useState<string | null>(null);
  const [respondingRequestId, setRespondingRequestId] = useState<string | null>(null);
  const [driverLocation, setDriverLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchRideData = async () => {
    try {
      const [drivers, requests] = await Promise.all([
        bookingService.getNearbyDrivers(bookingId).catch(() => [] as NearbyDriver[]),
        bookingService.getBookingRideRequests(bookingId).catch(() => [] as RideRequest[]),
      ]);
      setNearbyDrivers(drivers);
      setRideRequests(requests);
    } catch {
      setNearbyDrivers([]);
      setRideRequests([]);
    }
  };

  useEffect(() => {
    let stopped = false;
    const fetchBooking = async () => {
      try {
        const data = await bookingService.getBookingById(bookingId);
        if (stopped) return;
        setBooking(data);
        if (data && ['completed', 'cancelled'].includes(data.status)) {
          if (intervalRef.current) clearInterval(intervalRef.current);
        } else if (data?.status === 'pending' && !data.driver_id) {
          await fetchRideData();
        }
        if (data?.pickup_latitude && data?.pickup_longitude && data?.dropoff_latitude && data?.dropoff_longitude) {
          const result = await getRoute(data.pickup_latitude, data.pickup_longitude, data.dropoff_latitude, data.dropoff_longitude);
          if (!stopped) {
            setRouteCoords(result ? result.coordinates : [
              { latitude: data.pickup_latitude, longitude: data.pickup_longitude },
              { latitude: data.dropoff_latitude, longitude: data.dropoff_longitude },
            ]);
            setRouteDurationSec(result?.duration ?? null);
          }
        }
      } catch {
        // ignore
      } finally {
        if (!stopped) setLoading(false);
      }
    };

    const loadFareSettings = async () => {
      try {
        const settings = await fareService.getSettings();
        if (!stopped) setFareSettings(settings);
      } catch {
        if (!stopped) setFareSettings(DEFAULT_FARE_SETTINGS);
      }
    };

    const refreshIfMatch = (data: { bookingId?: string }) => {
      if (data?.bookingId === bookingId) fetchBooking();
    };

    const handleRideRequestAccepted = (data: { bookingId?: string }) => {
      if (data?.bookingId !== bookingId) return;
      fetchBooking();
      showToast({
        title: 'Driver accepted',
        message: 'Your driver accepted the ride. Tap Go to en route to track your trip.',
        type: 'success',
      });
    };

    const handleRideRequestOffer = (data: { booking_id?: string; driver_first_name?: string; driver_last_name?: string }) => {
      if (data?.booking_id !== bookingId) return;
      fetchRideData();
      const driverName = [data.driver_first_name, data.driver_last_name].filter(Boolean).join(' ');
      showToast({
        title: 'New ride offer',
        message: driverName ? `${driverName} sent you a ride offer.` : 'A driver sent you a ride offer.',
        type: 'info',
      });
    };

    const onLocationUpdate = (data: {
      bookingId?: string;
      latitude?: number;
      longitude?: number;
    }) => {
      if (data?.bookingId !== bookingId) return;

      const latitude = Number(data.latitude);
      const longitude = Number(data.longitude);
      if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
        setDriverLocation({ latitude, longitude });
      }
    };

    const handleRideRequestRejected = (data: {
      bookingId?: string;
      booking_id?: string;
      initiator?: 'passenger' | 'driver';
      message?: string;
    }) => {
      const eventBookingId = data.bookingId ?? data.booking_id;
      if (eventBookingId !== bookingId) return;
      fetchRideData();
      if (data.initiator === 'passenger') {
        showToast({
          title: 'Request declined',
          message: data.message ?? 'The driver declined your ride request.',
          type: 'info',
        });
      } else if (data.initiator === 'driver') {
        showToast({
          title: 'Offer withdrawn',
          message: data.message ?? 'The driver withdrew their ride offer.',
          type: 'info',
        });
      }
    };

    const setupSockets = async () => {
      await socketService.connect();
      if (stopped) return;

      socketService.onBookingAccepted(refreshIfMatch);
      socketService.onDriverArriving(refreshIfMatch);
      socketService.onPassengerPickedUp(refreshIfMatch);
      socketService.onBookingCompleted(refreshIfMatch);
      socketService.onBookingCancelled(refreshIfMatch);
      socketService.onRideRequestOffer(handleRideRequestOffer);
      socketService.onRideRequestAccepted(handleRideRequestAccepted);
      socketService.onRideRequestRejected(handleRideRequestRejected);
      socketService.onLocationUpdate(onLocationUpdate);
    };

    fetchBooking();
    loadFareSettings();
    intervalRef.current = setInterval(fetchBooking, 15000);
    setupSockets();

    return () => {
      stopped = true;
      if (intervalRef.current) clearInterval(intervalRef.current);
      socketService.removeListener('booking:accepted', refreshIfMatch);
      socketService.removeListener('booking:driver-arriving', refreshIfMatch);
      socketService.removeListener('booking:passenger-picked-up', refreshIfMatch);
      socketService.removeListener('booking:completed', refreshIfMatch);
      socketService.removeListener('booking:cancelled', refreshIfMatch);
      socketService.removeListener('ride-request:offer', handleRideRequestOffer);
      socketService.removeListener('ride-request:accepted', handleRideRequestAccepted);
      socketService.removeListener('ride-request:rejected', handleRideRequestRejected);
      socketService.removeListener('driver:location-update', onLocationUpdate);
    };
  }, [bookingId]);

  const handleRequestDriver = async (driverId: string) => {
    setRequestingDriverId(driverId);
    try {
      await bookingService.requestDriver(bookingId, driverId);
      await fetchRideData();
      Alert.alert('Request Sent', 'The driver will be notified of your ride request.');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to send request');
    } finally {
      setRequestingDriverId(null);
    }
  };

  const handleRespondToOffer = async (requestId: string, action: 'accept' | 'reject') => {
    setRespondingRequestId(requestId);
    try {
      await bookingService.respondToRideRequest(requestId, action);
      const data = await bookingService.getBookingById(bookingId);
      setBooking(data);
      await fetchRideData();
      if (action === 'reject') {
        showToast({
          title: 'Offer declined',
          message: 'You declined the driver\'s ride offer.',
          type: 'info',
        });
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to respond');
    } finally {
      setRespondingRequestId(null);
    }
  };

  const handleCancel = () => {
    Alert.alert('Cancel Ride', 'Are you sure you want to cancel this ride request?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          try {
            await bookingService.cancelBooking(bookingId, 'Cancelled by passenger');
            const data = await bookingService.getBookingById(bookingId);
            setBooking(data);
            if (intervalRef.current) clearInterval(intervalRef.current);
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to cancel booking');
          } finally {
            setCancelling(false);
          }
        },
      },
    ]);
  };

  const tripQuote = useMemo(
    () => (booking ? quoteTripFare(booking, fareSettings) : null),
    [booking, fareSettings],
  );

  const showLiveLegEta = booking ? usesLiveLegEta(booking.status) : false;

  const etaDestination = useMemo(
    () => (booking && showLiveLegEta ? resolveLegEtaDestination(booking) : null),
    [booking, showLiveLegEta],
  );

  const proximity = useMemo(() => {
    if (!driverLocation || !booking || !etaDestination) {
      return null;
    }
    return distanceInMeters(driverLocation, etaDestination);
  }, [driverLocation, booking, etaDestination]);

  const etaLegKey =
    booking && showLiveLegEta ? `${booking.status}-${booking.id}` : '';

  const liveLegDurationSec = useLiveLegEta(
    driverLocation,
    etaDestination,
    showLiveLegEta,
    etaLegKey,
    proximity,
  );

  const etaLabel = booking ? resolveEtaLabel(booking.status) : 'Trip ETA';

  const tripEta = useMemo(() => {
    if (!booking) return null;
    if (showLiveLegEta && liveLegDurationSec) {
      return formatEta(liveLegDurationSec);
    }
    return formatEta(resolveTripEtaSeconds(booking) ?? routeDurationSec);
  }, [booking, showLiveLegEta, liveLegDurationSec, routeDurationSec]);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }} className="items-center justify-center">
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  if (!booking) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }} className="items-center justify-center px-6">
        <Text style={{ color: colors.text }} className="text-lg">Booking not found</Text>
        <TouchableOpacity onPress={onDone} activeOpacity={0.8} style={{ backgroundColor: colors.primary }} className="mt-4 rounded-2xl px-8 py-3">
          <Text className="font-bold text-white">Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const statusInfo = STATUS_LABELS[booking.status] || { label: booking.status, color: '#6b7280' };
  const isActive = !['completed', 'cancelled'].includes(booking.status);
  const isPending = booking.status === 'pending';
  const hasDriver = !!booking.driver_id;
  const canCancelRide = booking.status === 'pending' || booking.status === 'accepted';
  const canGoEnRoute =
    hasDriver && ['accepted', 'arriving', 'picked_up'].includes(booking.status);
  const pendingOffers = rideRequests.filter(
    (r) => r.initiator === 'driver' && r.status === 'pending'
  );
  const sentRequests = rideRequests.filter(
    (r) => r.initiator === 'passenger' && r.status === 'pending'
  );

  const getDriverRequestStatus = (driverId: string) => {
    const req = rideRequests.find((r) => r.driver_id === driverId);
    if (!req) return null;
    if (req.status === 'pending' && req.initiator === 'passenger') return 'pending';
    if (req.status === 'pending' && req.initiator === 'driver') return 'offered';
    if (req.status === 'rejected') return 'rejected';
    return req.status;
  };

  const markers = [];
  const pickupLat = Number(booking.pickup_latitude);
  const pickupLon = Number(booking.pickup_longitude);
  const dropoffLat = Number(booking.dropoff_latitude);
  const dropoffLon = Number(booking.dropoff_longitude);

  if (Number.isFinite(pickupLat) && Number.isFinite(pickupLon)) {
    markers.push({
      id: 'pickup',
      latitude: pickupLat,
      longitude: pickupLon,
      title: 'Pickup',
      pinColor: '#22c55e',
    });
  }
  if (Number.isFinite(dropoffLat) && Number.isFinite(dropoffLon)) {
    markers.push({
      id: 'dropoff',
      latitude: dropoffLat,
      longitude: dropoffLon,
      title: 'Dropoff',
      pinColor: '#ef4444',
    });
  }

  const region =
    Number.isFinite(pickupLat) && Number.isFinite(pickupLon)
      ? { latitude: pickupLat, longitude: pickupLon, latitudeDelta: 0.05, longitudeDelta: 0.05 }
      : undefined;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View style={{ backgroundColor: colors.primary }} className="px-6 pb-4 pt-16">
        <View className="flex-row items-center gap-4">
          <TouchableOpacity onPress={onBack} activeOpacity={0.7}>
            <Text className="text-2xl text-white">&larr;</Text>
          </TouchableOpacity>
          <Text className="text-xl font-bold text-white">My Ride</Text>
        </View>
      </View>

      {/* Map — kept outside ScrollView (Android crashes when MapView scrolls inside ScrollView) */}
      <View style={{ height: SCREEN_H * 0.28 }}>
        {region && markers.length > 0 ? (
          <AppMapView
            initialRegion={region}
            markers={markers}
            routeCoordinates={routeCoords ?? undefined}
            mapInteractive={true}
            autoFitOverview={true}
          />
        ) : (
          <View style={{ backgroundColor: colors.surfaceAlt }} className="flex-1 items-center justify-center">
            <ActivityIndicator size="small" color={colors.primary} />
          </View>
        )}
      </View>

      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled">
        <View className="px-5 pt-4 pb-8">
          {/* Status */}
          <View className="mb-5 flex-row items-center gap-3">
            <View style={{ backgroundColor: statusInfo.color + '20' }} className="rounded-full px-4 py-2">
              <Text style={{ color: statusInfo.color, fontWeight: '700', fontSize: 14 }}>{statusInfo.label}</Text>
            </View>
            {isPending && <ActivityIndicator size="small" color={colors.primary} />}
          </View>

          {isActive && hasDriver && (tripEta || tripQuote) && (
            <TripSummaryPill
              eta={tripEta}
              etaLabel={etaLabel}
              fare={tripQuote?.fare ?? null}
            />
          )}

          {/* Driver Offers — passenger can accept/reject */}
          {isPending && pendingOffers.length > 0 && (
            <View className="mb-5 rounded-2xl border p-4" style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
              <Text style={{ color: colors.textTertiary, fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 }} className="mb-3">
                Driver Offers ({pendingOffers.length})
              </Text>
              {pendingOffers.map((offer) => (
                <View key={offer.id} className="mb-3 rounded-xl p-3" style={{ backgroundColor: colors.surfaceAlt }}>
                  <View className="flex-row items-center gap-3">
                    {offer.driver_profile_picture ? (
                      <Image source={{ uri: offer.driver_profile_picture }} style={{ width: 44, height: 44, borderRadius: 22 }} />
                    ) : (
                      <View style={{ backgroundColor: colors.primary + '20', width: 44, height: 44, borderRadius: 22 }} className="items-center justify-center">
                        <TricycleIcon size={20} color={colors.primary} />
                      </View>
                    )}
                    <View className="flex-1">
                      <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
                        {offer.driver_first_name} {offer.driver_last_name}
                      </Text>
                      <Text style={{ color: colors.textTertiary, fontSize: 12 }}>
                        {offer.vehicle_plate_number ? `Plate: ${offer.vehicle_plate_number}` : 'Tricycle Driver'}
                      </Text>
                    </View>
                  </View>
                  <View className="mt-3 flex-row gap-2">
                    <TouchableOpacity
                      onPress={() => handleRespondToOffer(offer.id, 'reject')}
                      disabled={respondingRequestId === offer.id}
                      style={{ borderColor: colors.border, borderWidth: 1, opacity: respondingRequestId === offer.id ? 0.6 : 1 }}
                      className="flex-1 items-center rounded-xl py-2.5"
                    >
                      <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Reject</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => handleRespondToOffer(offer.id, 'accept')}
                      disabled={respondingRequestId === offer.id}
                      style={{ backgroundColor: colors.primary, opacity: respondingRequestId === offer.id ? 0.6 : 1 }}
                      className="flex-1 items-center rounded-xl py-2.5"
                    >
                      {respondingRequestId === offer.id ? (
                        <ActivityIndicator color="#fff" size="small" />
                      ) : (
                        <Text className="font-bold text-white">Accept</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          )}

          {/* Available Drivers — passenger can request */}
          {isPending && !hasDriver && (
            <View className="mb-5 rounded-2xl border p-4" style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
              <Text style={{ color: colors.textTertiary, fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 }} className="mb-3">
                Available Drivers Nearby
              </Text>
              {nearbyDrivers.length === 0 ? (
                <View className="items-center py-4">
                  <ActivityIndicator size="small" color={colors.primary} />
                  <Text style={{ color: colors.textTertiary, fontSize: 13 }} className="mt-2">
                    Searching for online drivers...
                  </Text>
                </View>
              ) : (
                nearbyDrivers.map((driver) => {
                  const reqStatus = getDriverRequestStatus(driver.user_id);
                  const isRequesting = requestingDriverId === driver.user_id;
                  return (
                    <View key={driver.user_id} className="mb-3 flex-row items-center gap-3 rounded-xl p-3" style={{ backgroundColor: colors.surfaceAlt }}>
                      {driver.profile_picture ? (
                        <Image source={{ uri: driver.profile_picture }} style={{ width: 44, height: 44, borderRadius: 22 }} />
                      ) : (
                        <View style={{ backgroundColor: colors.primary + '20', width: 44, height: 44, borderRadius: 22 }} className="items-center justify-center">
                          <TricycleIcon size={20} color={colors.primary} />
                        </View>
                      )}
                      <View className="flex-1">
                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 15 }}>
                          {driver.first_name} {driver.last_name}
                        </Text>
                        <Text style={{ color: colors.textTertiary, fontSize: 12 }}>
                          {driver.distance_km.toFixed(1)} km away
                          {driver.plate_number ? ` · ${driver.plate_number}` : ''}
                        </Text>
                      </View>
                      {reqStatus === 'pending' ? (
                        <View style={{ backgroundColor: '#f59e0b20' }} className="rounded-full px-3 py-1.5">
                          <Text style={{ color: '#f59e0b', fontSize: 12, fontWeight: '600' }}>Requested</Text>
                        </View>
                      ) : reqStatus === 'offered' ? (
                        <View style={{ backgroundColor: colors.primary + '20' }} className="rounded-full px-3 py-1.5">
                          <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600' }}>Offered</Text>
                        </View>
                      ) : (
                        <TouchableOpacity
                          onPress={() => handleRequestDriver(driver.user_id)}
                          disabled={isRequesting}
                          style={{ backgroundColor: colors.primary, opacity: isRequesting ? 0.6 : 1 }}
                          className="rounded-xl px-4 py-2"
                        >
                          {isRequesting ? (
                            <ActivityIndicator color="#fff" size="small" />
                          ) : (
                            <Text className="text-sm font-bold text-white">Request</Text>
                          )}
                        </TouchableOpacity>
                      )}
                    </View>
                  );
                })
              )}
              {sentRequests.length > 0 && (
                <Text style={{ color: colors.textTertiary, fontSize: 12 }} className="mt-1 text-center">
                  Waiting for {sentRequests.length} driver{sentRequests.length > 1 ? 's' : ''} to respond...
                </Text>
              )}
            </View>
          )}

          {/* Driver accepted — go to live map */}
          {canGoEnRoute && onStartEnRoute && (
            <View
              className="mb-5 rounded-2xl border p-4"
              style={{ backgroundColor: colors.primary + '12', borderColor: colors.primary + '40' }}
            >
              <Text style={{ color: colors.primary, fontWeight: '700', fontSize: 16 }} className="mb-1">
                Driver accepted
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: 13 }} className="mb-4">
                {booking.status === 'accepted'
                  ? 'Your driver is assigned. Track the ride on the live map.'
                  : booking.status === 'arriving'
                    ? 'Your driver is on the way to the pickup point.'
                    : 'You are on the way to your destination.'}
              </Text>
              <TripSummaryPill
                eta={tripEta}
                etaLabel={etaLabel}
                fare={tripQuote?.fare ?? null}
                className="mb-4"
              />
              <TouchableOpacity
                onPress={() => onStartEnRoute(bookingId)}
                activeOpacity={0.9}
                style={{ backgroundColor: colors.primary }}
                className="items-center rounded-2xl py-4"
              >
                <Text className="text-base font-bold text-white">Go to en route</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Matched Driver */}
          {hasDriver && (
            <View className="mb-5 rounded-2xl border p-4" style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
              <Text style={{ color: colors.textTertiary, fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 }} className="mb-3">
                Your Driver
              </Text>
              <View className="flex-row items-center gap-3">
                {booking.driver_profile_picture ? (
                  <Image source={{ uri: booking.driver_profile_picture }} style={{ width: 48, height: 48, borderRadius: 24 }} />
                ) : (
                  <View style={{ backgroundColor: colors.primary + '20', width: 48, height: 48, borderRadius: 24 }} className="items-center justify-center">
                    <PassengerIcon size={22} color={colors.primary} />
                  </View>
                )}
                <View className="flex-1">
                  <Text style={{ color: colors.text, fontWeight: '700', fontSize: 16 }}>
                    {booking.driver_first_name} {booking.driver_last_name}
                  </Text>
                  <View className="mt-1 flex-row items-center gap-2">
                    <Text style={{ color: colors.textTertiary, fontSize: 12 }}>Tricycle</Text>
                    <View style={{ width: 3, height: 3, borderRadius: 1.5, backgroundColor: colors.textTertiary }} />
                    <Text style={{ color: colors.textTertiary, fontSize: 12 }}>
                      {booking.status === 'accepted' ? 'Accepted your ride' : booking.status === 'arriving' ? 'Arriving at pickup' : booking.status === 'picked_up' ? 'On the way to destination' : ''}
                    </Text>
                  </View>
                </View>
              </View>
              <TripSummaryPill
                eta={tripEta}
                etaLabel={etaLabel}
                fare={tripQuote?.fare ?? booking.fare ?? null}
                className="mt-4"
              />
            </View>
          )}

          {/* Trip Details */}
          <View className="mb-5 rounded-2xl border p-4" style={{ backgroundColor: colors.surface, borderColor: colors.border }}>
            <Text style={{ color: colors.textTertiary, fontSize: 12, fontWeight: '600', textTransform: 'uppercase', letterSpacing: 0.5 }} className="mb-3">
              Trip Details
            </Text>

            <View className="flex-row items-start gap-3">
              <View className="mt-1 items-center">
                <View className="h-3 w-3 rounded-full bg-green-500" />
                <View className="my-1 h-8 w-0.5" style={{ backgroundColor: colors.border }} />
                <View className="h-3 w-3 rounded-full bg-red-500" />
              </View>
              <View className="flex-1 gap-5">
                <View>
                  <Text style={{ color: colors.textTertiary, fontSize: 11 }}>PICKUP</Text>
                  <Text style={{ color: colors.text, fontSize: 14 }} numberOfLines={2}>{booking.pickup_address}</Text>
                </View>
                <View>
                  <Text style={{ color: colors.textTertiary, fontSize: 11 }}>DROPOFF</Text>
                  <Text style={{ color: colors.text, fontSize: 14 }} numberOfLines={2}>{booking.dropoff_address}</Text>
                </View>
              </View>
            </View>

            {booking.distance_km != null && (
              <View className="mt-4 flex-row items-center gap-2">
                <Text style={{ color: colors.textTertiary, fontSize: 12 }}>Distance:</Text>
                <Text style={{ color: colors.text, fontWeight: '600', fontSize: 13 }}>{Number(booking.distance_km).toFixed(1)} km</Text>
              </View>
            )}
          </View>

          {/* Actions */}
          <View className="gap-3">
            {canCancelRide && (
              <TouchableOpacity
                onPress={handleCancel}
                disabled={cancelling}
                activeOpacity={0.8}
                style={{ backgroundColor: '#ef4444', opacity: cancelling ? 0.6 : 1 }}
                className="flex-row items-center justify-center gap-2 rounded-2xl py-4"
              >
                {cancelling ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text className="text-base font-bold text-white">
                    {isPending ? 'Cancel Request' : 'Cancel Ride'}
                  </Text>
                )}
              </TouchableOpacity>
            )}
            {!isActive && (
              <TouchableOpacity
                onPress={onDone}
                activeOpacity={0.9}
                style={{ backgroundColor: colors.primary }}
                className="flex-row items-center justify-center gap-2 rounded-2xl py-4"
              >
                <TricycleIcon size={20} color="#fff" />
                <Text className="text-base font-bold text-white">Book New Ride</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      </ScrollView>
    </View>
  );
}
