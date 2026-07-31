import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { useTheme } from '../../theme/useTheme';
import AppMapView, { type AppMapViewHandle } from '../../components/maps/AppMapView';
import bookingService from '../../services/bookingService';
import fareService from '../../services/fareService';
import socketService from '../../services/socketService';
import { getRoute } from '../../services/routing';
import { headingDelta, markerHeadingRotation, distanceInMeters } from '../../utils/location';
import { Booking } from '../../types/booking';
import { FareSettings } from '../../types/fare';
import {
  DEFAULT_FARE_SETTINGS,
  quoteTripFare,
} from '../../utils/fare';
import { formatEta, resolveTripEtaSeconds, resolveEtaLabel, resolveLegEtaDestination, canRateDriver, isAlreadyReviewedError } from '../../utils/trip';
import { useLiveLegEta } from '../../hooks/useLiveLegEta';
import {
  EnRouteBottomCard,
  EnRouteContactRow,
  EnRouteRecenterButton,
  DriverRatingDialog,
  TripSummaryPill,
} from '../../components/en_route';

interface PassengerEnRoutePageProps {
  bookingId: string;
  onBack: () => void;
  onDone: () => void;
}

const STATUS_STEPS = [
  { key: 'accepted', label: 'Accepted' },
  { key: 'arriving', label: 'On the way' },
  { key: 'picked_up', label: 'In trip' },
] as const;

const PASSENGER_STATUS: Record<string, string> = {
  accepted: 'Driver accepted — waiting to depart',
  arriving: 'Driver is on the way to pickup',
  picked_up: 'Heading to your destination',
};

function bookingCoords(data: Booking) {
  return {
    pickupLat: Number(data.pickup_latitude),
    pickupLon: Number(data.pickup_longitude),
    dropoffLat: Number(data.dropoff_latitude),
    dropoffLon: Number(data.dropoff_longitude),
  };
}

function hasValidTripCoords(c: ReturnType<typeof bookingCoords>) {
  return [c.pickupLat, c.pickupLon, c.dropoffLat, c.dropoffLon].every(Number.isFinite);
}

export default function PassengerEnRoutePage({ bookingId, onBack, onDone }: PassengerEnRoutePageProps) {
  const { colors } = useTheme();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [overviewRoute, setOverviewRoute] = useState<{ latitude: number; longitude: number }[]>([]);
  const [tripDurationSec, setTripDurationSec] = useState<number | null>(null);
  const [legRoute, setLegRoute] = useState<{ latitude: number; longitude: number }[]>([]);
  const [fareSettings, setFareSettings] = useState<FareSettings>(DEFAULT_FARE_SETTINGS);
  const [driverLocation, setDriverLocation] = useState<{
    latitude: number;
    longitude: number;
    heading: number | null;
  } | null>(null);
  const [showRatingDialog, setShowRatingDialog] = useState(false);
  const [ratingSubmitting, setRatingSubmitting] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const legRouteLoadedRef = useRef<string | null>(null);
  const mapRef = useRef<AppMapViewHandle>(null);
  const ratingPromptShownRef = useRef(false);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const promptRating = useCallback(() => {
    if (ratingPromptShownRef.current) return;
    ratingPromptShownRef.current = true;
    setShowRatingDialog(true);
  }, []);

  const finishTrip = useCallback(() => {
    setShowRatingDialog(false);
    onDoneRef.current();
  }, []);

  const isDriverEnRoute =
    booking?.status === 'accepted' ||
    booking?.status === 'arriving' ||
    booking?.status === 'picked_up';

  const fetchBooking = useCallback(async () => {
    try {
      const data = await bookingService.getBookingById(bookingId);
      setBooking(data);
      if (data.status === 'cancelled') {
        finishTrip();
      } else if (data.status === 'completed') {
        if (canRateDriver(data)) {
          promptRating();
        } else {
          finishTrip();
        }
      }
      return data;
    } catch {
      return null;
    }
  }, [bookingId, finishTrip, promptRating]);

  const loadOverviewRoute = useCallback(async (data: Booking) => {
    const c = bookingCoords(data);
    if (!hasValidTripCoords(c)) return;

    const result = await getRoute(c.pickupLat, c.pickupLon, c.dropoffLat, c.dropoffLon);
    setTripDurationSec(result?.duration ?? null);
    setOverviewRoute(
      result?.coordinates ?? [
        { latitude: c.pickupLat, longitude: c.pickupLon },
        { latitude: c.dropoffLat, longitude: c.dropoffLon },
      ],
    );
  }, []);

  const loadLegRoute = useCallback(
    async (data: Booking, from: { latitude: number; longitude: number }) => {
      const c = bookingCoords(data);
      if (!hasValidTripCoords(c)) return;

      const toPickup = data.status === 'arriving';
      const toLat = toPickup ? c.pickupLat : c.dropoffLat;
      const toLon = toPickup ? c.pickupLon : c.dropoffLon;

      const result = await getRoute(from.latitude, from.longitude, toLat, toLon);
      setLegRoute(
        result?.coordinates ?? [
          { latitude: from.latitude, longitude: from.longitude },
          { latitude: toLat, longitude: toLon },
        ],
      );
    },
    [],
  );

  useEffect(() => {
    let stopped = false;

    const init = async () => {
      setLoading(true);
      try {
        const settings = await fareService.getSettings();
        setFareSettings(settings);
      } catch {
        setFareSettings(DEFAULT_FARE_SETTINGS);
      }
      const data = await fetchBooking();
      if (stopped || !data) {
        setLoading(false);
        return;
      }
      await loadOverviewRoute(data);
      setLoading(false);
    };

    init();
    pollRef.current = setInterval(fetchBooking, 15000);

    socketService.connect();

    const refreshIfMatch = (payload: { bookingId?: string }) => {
      if (payload?.bookingId === bookingId) fetchBooking();
    };

    const onBookingCompleted = (payload: { bookingId?: string }) => {
      if (payload?.bookingId !== bookingId) return;
      setBooking((prev) => (prev ? { ...prev, status: 'completed' } : prev));
      promptRating();
    };

    const onDriverLocation = (payload: {
      bookingId?: string;
      latitude?: number;
      longitude?: number;
      heading?: number | null;
    }) => {
      if (payload?.bookingId !== bookingId) return;
      if (payload.latitude == null || payload.longitude == null) return;

      const latitude = Number(payload.latitude);
      const longitude = Number(payload.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

      const heading =
        payload.heading != null && Number.isFinite(Number(payload.heading))
          ? Number(payload.heading)
          : null;

      setDriverLocation((prev) => {
        if (!prev) return { latitude, longitude, heading };
        const samePos =
          Math.abs(prev.latitude - latitude) < 0.000001 &&
          Math.abs(prev.longitude - longitude) < 0.000001;
        if (
          samePos &&
          heading != null &&
          prev.heading != null &&
          headingDelta(heading, prev.heading) < 2
        ) {
          return prev;
        }
        return { latitude, longitude, heading: heading ?? prev.heading };
      });
    };

    socketService.onDriverArriving(refreshIfMatch);
    socketService.onPassengerPickedUp(refreshIfMatch);
    socketService.onBookingCompleted(onBookingCompleted);
    socketService.onBookingCancelled(refreshIfMatch);
    socketService.onLocationUpdate(onDriverLocation);

    return () => {
      stopped = true;
      if (pollRef.current) clearInterval(pollRef.current);
      socketService.removeListener('booking:driver-arriving', refreshIfMatch);
      socketService.removeListener('booking:passenger-picked-up', refreshIfMatch);
      socketService.removeListener('booking:completed', onBookingCompleted);
      socketService.removeListener('booking:cancelled', refreshIfMatch);
      socketService.removeListener('driver:location-update', onDriverLocation);
    };
  }, [bookingId, fetchBooking, loadOverviewRoute, promptRating]);

  const handleSubmitRating = async (rating: number, comment: string) => {
    setRatingSubmitting(true);
    try {
      await bookingService.submitDriverReview(bookingId, rating, comment || undefined);
      finishTrip();
    } catch (err: any) {
      const message = err?.message || 'Failed to submit review';
      if (isAlreadyReviewedError(err)) {
        finishTrip();
        return;
      }
      Alert.alert('Error', message);
    } finally {
      setRatingSubmitting(false);
    }
  };

  const handleCancelRide = () => {
    Alert.alert('Cancel Ride', 'Cancel this ride before your driver departs?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, Cancel',
        style: 'destructive',
        onPress: async () => {
          setCancelling(true);
          try {
            await bookingService.cancelBooking(bookingId, 'Cancelled by passenger');
            finishTrip();
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to cancel ride');
          } finally {
            setCancelling(false);
          }
        },
      },
    ]);
  };

  const driverDisplayName = useMemo(() => {
    if (!booking) return 'your driver';
    return `${booking.driver_first_name || 'Driver'} ${booking.driver_last_name || ''}`.trim();
  }, [booking]);

  useEffect(() => {
    if (!booking || !isDriverEnRoute || !driverLocation) return;

    const leg = booking.status;
    if (legRouteLoadedRef.current === leg) return;

    legRouteLoadedRef.current = leg;
    loadLegRoute(booking, driverLocation);
  }, [booking?.status, isDriverEnRoute, driverLocation, booking, loadLegRoute]);

  useEffect(() => {
    if (booking?.status === 'accepted') {
      legRouteLoadedRef.current = null;
      setLegRoute([]);
    }
  }, [booking?.status]);

  const mapPadding = useMemo(
    () => ({ top: 80, right: 40, bottom: 220, left: 40 }),
    [],
  );

  const staticMarkers = useMemo(() => {
    const pickupLat = Number(booking?.pickup_latitude);
    const pickupLon = Number(booking?.pickup_longitude);
    if (!Number.isFinite(pickupLat) || !Number.isFinite(pickupLon)) return [];

    const items = [
      {
        id: 'pickup',
        latitude: pickupLat,
        longitude: pickupLon,
        title: 'Pickup',
        pinColor: booking!.status === 'picked_up' ? '#9ca3af' : '#22c55e',
      },
    ];

    const dropoffLat = Number(booking?.dropoff_latitude);
    const dropoffLon = Number(booking?.dropoff_longitude);
    if (Number.isFinite(dropoffLat) && Number.isFinite(dropoffLon)) {
      items.push({
        id: 'dropoff',
        latitude: dropoffLat,
        longitude: dropoffLon,
        title: 'Dropoff',
        pinColor: booking!.status === 'picked_up' ? '#ef4444' : '#9ca3af',
      });
    }
    return items;
  }, [booking]);

  const isInTrip = booking?.status === 'picked_up';

  const liveVehicleMarker = useMemo(() => {
    if (!isDriverEnRoute || !driverLocation) return null;
    const latitude = Number(driverLocation.latitude);
    const longitude = Number(driverLocation.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

    const heading = driverLocation.heading ?? 0;

    if (isInTrip) {
      return {
        id: 'you',
        latitude,
        longitude,
        title: 'You',
        pinColor: '#4285F4',
        pinBackgroundColor: '#ffffff',
        pinBorderColor: '#22c55e',
        variant: 'tricycle' as const,
        rotation: markerHeadingRotation(heading),
      };
    }

    return {
      id: 'driver',
      latitude,
      longitude,
      title: 'Driver',
      pinColor: colors.primary,
      pinBackgroundColor: '#ffffff',
      pinBorderColor: colors.primary,
      variant: 'tricycle' as const,
      rotation: heading,
    };
  }, [
    isDriverEnRoute,
    isInTrip,
    driverLocation?.latitude,
    driverLocation?.longitude,
    driverLocation?.heading,
    colors.primary,
  ]);

  const activeRoute =
    isDriverEnRoute && legRoute.length > 1 ? legRoute : overviewRoute;
  const routeColor = isDriverEnRoute ? '#22d3ee' : '#22c55e';

  const stepIndex = STATUS_STEPS.findIndex((s) => s.key === booking?.status);
  const statusMessage = booking ? PASSENGER_STATUS[booking.status] ?? '' : '';

  const tripQuote = useMemo(
    () => (booking ? quoteTripFare(booking, fareSettings) : null),
    [booking, fareSettings],
  );

  const proximity = useMemo(() => {
    if (!driverLocation || !booking) {
      return { toPickup: null as number | null, toDropoff: null as number | null };
    }
    const c = bookingCoords(booking);
    if (!hasValidTripCoords(c)) {
      return { toPickup: null, toDropoff: null };
    }
    return {
      toPickup: distanceInMeters(driverLocation, { latitude: c.pickupLat, longitude: c.pickupLon }),
      toDropoff: distanceInMeters(driverLocation, { latitude: c.dropoffLat, longitude: c.dropoffLon }),
    };
  }, [driverLocation, booking]);

  const etaDestination = useMemo(() => {
    if (!booking || !isDriverEnRoute) return null;
    return resolveLegEtaDestination(booking);
  }, [booking, isDriverEnRoute]);

  const etaLegKey =
    booking?.status === 'arriving' || booking?.status === 'picked_up'
      ? `${booking.status}-${booking.id}`
      : '';

  const distanceToEtaDest =
    booking?.status === 'arriving' ? proximity.toPickup : proximity.toDropoff;

  const liveLegDurationSec = useLiveLegEta(
    driverLocation,
    etaDestination,
    isDriverEnRoute,
    etaLegKey,
    distanceToEtaDest,
  );

  const displayEta = useMemo(() => {
    if (isDriverEnRoute && liveLegDurationSec) {
      return formatEta(liveLegDurationSec);
    }
    if (booking) {
      return formatEta(resolveTripEtaSeconds(booking) ?? tripDurationSec);
    }
    return null;
  }, [isDriverEnRoute, liveLegDurationSec, booking, tripDurationSec]);

  const etaLabel = booking ? resolveEtaLabel(booking.status) : 'Trip ETA';

  if (loading || !booking) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <AppMapView
        ref={mapRef}
        markers={staticMarkers}
        liveMarker={liveVehicleMarker}
        routeCoordinates={activeRoute}
        routeColor={routeColor}
        showsUserLocation={false}
        cameraMode="overview"
        edgePadding={mapPadding}
      />

      <SafeAreaView
        edges={['top']}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, zIndex: 10 }}
        pointerEvents="box-none"
      >
        <View className="flex-row items-center justify-between px-4 mt-2" pointerEvents="box-none">
          {/* Circular Glassmorphic Back Button */}
          <TouchableOpacity
            onPress={onBack}
            activeOpacity={0.8}
            style={{
              backgroundColor: colors.surface,
              borderRadius: 999,
              width: 44,
              height: 44,
              justifyContent: 'center',
              alignItems: 'center',
              shadowColor: '#000',
              shadowOpacity: 0.12,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 3 },
              elevation: 4,
            }}
          >
            <Svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke={colors.text} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round">
              <Path d="M15 18l-6-6 6-6" />
            </Svg>
          </TouchableOpacity>

          {/* Floating Premium Status Header Banner */}
          <View
            style={{
              flex: 1,
              marginLeft: 12,
              backgroundColor: colors.surface,
              borderRadius: 22,
              height: 44,
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 16,
              shadowColor: '#000',
              shadowOpacity: 0.12,
              shadowRadius: 8,
              shadowOffset: { width: 0, height: 3 },
              elevation: 4,
            }}
          >
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: isDriverEnRoute ? '#10b981' : colors.primary }} className="mr-2.5" />
            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13, flex: 1 }} numberOfLines={1}>
              {statusMessage || 'Trip Status'}
            </Text>
            {displayEta ? (
              <View style={{ backgroundColor: colors.primary + '15', borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4 }}>
                <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 11 }}>
                  {displayEta}
                </Text>
              </View>
            ) : null}
          </View>
        </View>
      </SafeAreaView>

      <EnRouteBottomCard>
        <EnRouteRecenterButton onPress={() => mapRef.current?.recenter()} />
        
        {/* Custom Progress Step Tracker */}
        <View className="flex-row items-center justify-between px-2 mb-5 mt-1">
          {STATUS_STEPS.map((step, i) => {
            const isCompleted = i < stepIndex;
            const isActive = i === stepIndex;
            return (
              <View key={step.key} className="flex-1 items-center">
                <View className="flex-row items-center w-full">
                  {/* Left Connector Line */}
                  <View 
                    style={{ 
                      flex: 1, 
                      height: 3, 
                      backgroundColor: i === 0 ? 'transparent' : (isCompleted || isActive ? colors.primary : colors.border),
                      borderRadius: 1.5
                    }} 
                  />
                  
                  {/* Step Bubble */}
                  <View
                    style={{
                      width: 24,
                      height: 24,
                      borderRadius: 12,
                      borderWidth: 2,
                      borderColor: isCompleted || isActive ? colors.primary : colors.border,
                      backgroundColor: isActive ? colors.primary : colors.surface,
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    {isCompleted ? (
                      <Text style={{ color: colors.primary, fontSize: 10, fontWeight: 'bold' }}>✓</Text>
                    ) : (
                      <View 
                        style={{ 
                          width: 8, 
                          height: 8, 
                          borderRadius: 4, 
                          backgroundColor: isActive ? '#ffffff' : colors.textTertiary 
                        }} 
                      />
                    )}
                  </View>

                  {/* Right Connector Line */}
                  <View 
                    style={{ 
                      flex: 1, 
                      height: 3, 
                      backgroundColor: i === STATUS_STEPS.length - 1 ? 'transparent' : (isCompleted ? colors.primary : colors.border),
                      borderRadius: 1.5
                    }} 
                  />
                </View>
                <Text 
                  style={{ 
                    color: isActive ? colors.primary : (isCompleted ? colors.text : colors.textSecondary),
                    fontSize: 10,
                    fontWeight: isActive || isCompleted ? '700' : '500',
                    marginTop: 5
                  }}
                  className="text-center"
                >
                  {step.label}
                </Text>
              </View>
            );
          })}
        </View>

        <TripSummaryPill
          eta={displayEta}
          etaLabel={etaLabel}
          fare={tripQuote?.fare ?? null}
        />

        <EnRouteContactRow
          name={`${booking.driver_first_name || 'Driver'} ${booking.driver_last_name || ''}`.trim()}
          subtitle={statusMessage}
          profilePicture={booking.driver_profile_picture}
          phone={booking.driver_phone}
          className=""
        />

        {booking.status === 'accepted' && (
          <TouchableOpacity
            onPress={handleCancelRide}
            disabled={cancelling}
            activeOpacity={0.85}
            style={{ borderColor: colors.error, borderWidth: 1.5, opacity: cancelling ? 0.6 : 1 }}
            className="mt-4 items-center rounded-2xl py-3.5"
          >
            {cancelling ? (
              <ActivityIndicator color={colors.error} />
            ) : (
              <Text style={{ color: colors.error, fontWeight: '700' }}>Cancel Ride</Text>
            )}
          </TouchableOpacity>
        )}
      </EnRouteBottomCard>

      <DriverRatingDialog
        visible={showRatingDialog}
        driverName={driverDisplayName}
        submitting={ratingSubmitting}
        onSubmit={handleSubmitRating}
        onLater={finishTrip}
      />
    </View>
  );
}
