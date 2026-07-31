import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Modal,
  StyleSheet,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { useTheme } from '../../theme/useTheme';
import AppMapView, { type AppMapViewHandle } from '../../components/maps/AppMapView';
import bookingService from '../../services/bookingService';
import fareService from '../../services/fareService';
import socketService from '../../services/socketService';
import { getRoute } from '../../services/routing';
import { getCurrentLocation, watchLocation, distanceInMeters, formatDistanceMeters, bearingBetween, headingDelta, smoothHeading, trimRouteAhead, routeLookaheadHeading, markerHeadingRotation, type LocationUpdate } from '../../utils/location';
import { Booking } from '../../types/booking';
import { FareSettings } from '../../types/fare';
import {
  DEFAULT_FARE_SETTINGS,
  formatPeso,
  formatTripDistanceKm,
  quoteTripFare,
} from '../../utils/fare';
import { formatEta, resolveTripEtaSeconds, resolveEtaLabel, resolveLegEtaDestination } from '../../utils/trip';
import { useLiveLegEta } from '../../hooks/useLiveLegEta';
import {
  EnRouteBottomCard,
  EnRouteContactRow,
  EnRouteRecenterButton,
  TripSummaryPill,
} from '../../components/en_route';

interface DriverEnRoutePageProps {
  bookingId: string;
  onBack: () => void;
  onDone: () => void;
}

const STATUS_STEPS = [
  { key: 'accepted', label: 'Accepted' },
  { key: 'arriving', label: 'On the way' },
  { key: 'picked_up', label: 'In trip' },
] as const;

/** Show action buttons when driver is within this radius of pickup/dropoff. */
const NEAR_LOCATION_RADIUS_M = 120;
const ROUTE_HEADING_LOOKAHEAD = 5;
/** How often the map UI re-renders from GPS (ms). Camera uses the same cadence. */
const NAV_UI_INTERVAL_MS = 450;
const ROUTE_TRIM_MIN_MOVE_M = 12;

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

export default function DriverEnRoutePage({ bookingId, onBack, onDone }: DriverEnRoutePageProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [overviewRoute, setOverviewRoute] = useState<{ latitude: number; longitude: number }[]>([]);
  const [tripDurationSec, setTripDurationSec] = useState<number | null>(null);
  const [navRoute, setNavRoute] = useState<{ latitude: number; longitude: number }[]>([]);
  const [driverLocation, setDriverLocation] = useState<LocationUpdate | null>(null);
  const [showCompleteModal, setShowCompleteModal] = useState(false);
  const [fareSettings, setFareSettings] = useState<FareSettings>(DEFAULT_FARE_SETTINGS);
  const locationSubRef = useRef<Location.LocationSubscription | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const navLegRef = useRef<string | null>(null);
  const mapRef = useRef<AppMapViewHandle>(null);
  const lastSocketEmitRef = useRef({ at: 0, lat: 0, lon: 0, heading: null as number | null });
  const lastTrimIdxRef = useRef(0);
  const lastTrimPosRef = useRef<{ latitude: number; longitude: number } | null>(null);
  const trimmedRouteCacheRef = useRef<{ latitude: number; longitude: number }[]>([]);
  const smoothedHeadingRef = useRef(0);
  const routeHeadingRef = useRef(0);
  const driverLocationRef = useRef<LocationUpdate | null>(null);
  const lastUiPushRef = useRef(0);
  const lastUiLocationRef = useRef<LocationUpdate | null>(null);
  const [navHeading, setNavHeading] = useState(0);
  const [trimmedNavRoute, setTrimmedNavRoute] = useState<{ latitude: number; longitude: number }[]>([]);
  const onDoneRef = useRef(onDone);
  onDoneRef.current = onDone;

  const isNavigating = booking?.status === 'arriving' || booking?.status === 'picked_up';

  const tripQuote = useMemo(
    () => (booking ? quoteTripFare(booking, fareSettings) : null),
    [booking, fareSettings],
  );

  const openCompleteModal = () => {
    if (!tripQuote) {
      Alert.alert(
        'Trip distance unavailable',
        'Unable to calculate fare without trip distance. Please try again in a moment.',
      );
      return;
    }
    setShowCompleteModal(true);
  };

  const confirmCompleteRide = () => {
    Alert.alert(
      'Complete ride',
      'Are you sure you want to mark this ride as complete?',
      [
        { text: 'No', style: 'cancel' },
        { text: 'Yes', onPress: openCompleteModal },
      ],
    );
  };

  const fetchBooking = useCallback(async () => {
    try {
      const data = await bookingService.getBookingById(bookingId);
      setBooking(data);
      if (['completed', 'cancelled'].includes(data.status)) {
        onDoneRef.current();
      }
      return data;
    } catch {
      return null;
    }
  }, [bookingId]);

  /** Full trip: pickup → dropoff (shown before driver departs). */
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

  /** Active leg: driver → pickup (arriving) or driver → dropoff (picked up). */
  const loadNavRoute = useCallback(
    async (data: Booking, from: { latitude: number; longitude: number }) => {
      const c = bookingCoords(data);
      if (!hasValidTripCoords(c)) return;

      const toPickup = data.status === 'arriving';
      const toLat = toPickup ? c.pickupLat : c.dropoffLat;
      const toLon = toPickup ? c.pickupLon : c.dropoffLon;

      const result = await getRoute(from.latitude, from.longitude, toLat, toLon);
      setNavRoute(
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
    socketService.onBookingCancelled(refreshIfMatch);
    socketService.onBookingCompleted(refreshIfMatch);

    return () => {
      stopped = true;
      if (pollRef.current) clearInterval(pollRef.current);
      socketService.removeListener('booking:cancelled', refreshIfMatch);
      socketService.removeListener('booking:completed', refreshIfMatch);
    };
  }, [bookingId, fetchBooking, loadOverviewRoute]);

  useEffect(() => {
    if (!booking || !isNavigating) {
      if (locationSubRef.current) {
        locationSubRef.current.remove();
        locationSubRef.current = null;
      }
      return;
    }

    let active = true;

    watchLocation((update) => {
      if (!active) return;
      const latitude = Number(update.latitude);
      const longitude = Number(update.longitude);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

      driverLocationRef.current = update;
      const now = Date.now();
      const lastUi = lastUiLocationRef.current;
      const uiMoved =
        !lastUi ||
        lastUi.latitude !== latitude ||
        lastUi.longitude !== longitude;
      const uiHeadingChanged =
        update.heading != null &&
        (lastUi?.heading == null ||
          headingDelta(update.heading, lastUi.heading) >= 2);

      if (uiMoved || uiHeadingChanged || now - lastUiPushRef.current >= NAV_UI_INTERVAL_MS) {
        lastUiPushRef.current = now;
        lastUiLocationRef.current = update;
        setDriverLocation(update);
      }

      const last = lastSocketEmitRef.current;
      const positionMoved = last.lat !== latitude || last.lon !== longitude;
      const headingChanged =
        update.heading != null &&
        (last.heading == null || headingDelta(update.heading, last.heading) >= 3);

      if (positionMoved || headingChanged || now - last.at >= 2000) {
        socketService.updateDriverLocation(latitude, longitude, bookingId, update.heading);
        lastSocketEmitRef.current = {
          at: now,
          lat: latitude,
          lon: longitude,
          heading: update.heading,
        };
      }
    }).then((sub) => {
      if (!active) {
        sub?.remove();
        return;
      }
      locationSubRef.current = sub;
    });

    return () => {
      active = false;
      if (locationSubRef.current) {
        locationSubRef.current.remove();
        locationSubRef.current = null;
      }
    };
  }, [booking, bookingId, isNavigating]);

  useEffect(() => {
    if (!booking || !isNavigating) return;

    const leg = booking.status;
    if (leg !== 'arriving' && leg !== 'picked_up') return;
    if (navLegRef.current === leg) return;
    if (!driverLocation) return;

    navLegRef.current = leg;
    lastTrimIdxRef.current = 0;
    loadNavRoute(booking, driverLocation);
  }, [booking?.status, isNavigating, driverLocation, booking, loadNavRoute]);

  const handleImOnTheWay = async () => {
    setActionLoading('arriving');
    try {
      const loc = await getCurrentLocation();
      if (loc) {
        setDriverLocation(loc);
        smoothedHeadingRef.current = loc.heading ?? 0;
        setNavHeading(smoothedHeadingRef.current);
        if (booking) {
          navLegRef.current = 'arriving';
          lastTrimIdxRef.current = 0;
          await loadNavRoute({ ...booking, status: 'arriving' }, loc);
        }
      }

      const updated = await bookingService.updateStatus(bookingId, 'arriving');
      socketService.driverArriving(bookingId);
      setBooking(updated);

      if (loc) {
        socketService.updateDriverLocation(loc.latitude, loc.longitude, bookingId, loc.heading);
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to update status');
    } finally {
      setActionLoading(null);
    }
  };

  const handlePickedUp = () => {
    Alert.alert(
      'Confirm pickup',
      'Are you sure the passenger is picked up?',
      [
        { text: 'No', style: 'cancel' },
        { text: 'Yes', onPress: () => executePickedUp() },
      ],
    );
  };

  const executePickedUp = async () => {
    setActionLoading('picked_up');
    try {
      const loc = driverLocation ?? (await getCurrentLocation());
      if (loc) {
        setDriverLocation(loc);
      }

      const updated = await bookingService.updateStatus(bookingId, 'picked_up');
      socketService.passengerPickedUp(bookingId);
      setBooking(updated);

      navLegRef.current = null;
      lastTrimIdxRef.current = 0;
      lastTrimPosRef.current = null;
      trimmedRouteCacheRef.current = [];
      setTrimmedNavRoute([]);
      setNavRoute([]);

      if (loc) {
        navLegRef.current = 'picked_up';
        await loadNavRoute(updated, loc);
        mapRef.current?.recenter();
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to update status');
    } finally {
      setActionLoading(null);
    }
  };

  const handleComplete = async () => {
    if (!tripQuote) return;
    setActionLoading('complete');
    try {
      await bookingService.updateStatus(bookingId, 'completed');
      socketService.completeBooking(bookingId);
      setShowCompleteModal(false);
      onDone();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to complete ride');
    } finally {
      setActionLoading(null);
    }
  };

  const mapPadding = useMemo(
    () => ({ top: 72, right: 40, bottom: 200, left: 40 }),
    [],
  );

  const markers = useMemo(() => {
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

  const navigationTarget = useMemo(() => {
    if (!booking || booking.status === 'accepted') return null;
    const c = bookingCoords(booking);
    if (booking.status === 'arriving') {
      return { latitude: c.pickupLat, longitude: c.pickupLon };
    }
    if (booking.status === 'picked_up') {
      return { latitude: c.dropoffLat, longitude: c.dropoffLon };
    }
    return null;
  }, [booking]);

  useEffect(() => {
    if (!isNavigating || navRoute.length < 2) {
      setTrimmedNavRoute(navRoute);
      trimmedRouteCacheRef.current = navRoute;
      return;
    }
    if (!driverLocation) {
      setTrimmedNavRoute(navRoute);
      return;
    }

    const latitude = Number(driverLocation.latitude);
    const longitude = Number(driverLocation.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    const driver = { latitude, longitude };
    const lastTrimPos = lastTrimPosRef.current;

    if (
      lastTrimPos &&
      trimmedRouteCacheRef.current.length > 1 &&
      distanceInMeters(lastTrimPos, driver) < ROUTE_TRIM_MIN_MOVE_M
    ) {
      const cached = trimmedRouteCacheRef.current;
      if (cached[0].latitude !== latitude || cached[0].longitude !== longitude) {
        const shifted = [{ latitude, longitude }, ...cached.slice(1)];
        trimmedRouteCacheRef.current = shifted;
        setTrimmedNavRoute(shifted);
      }
      return;
    }

    lastTrimPosRef.current = driver;
    const trimmed = trimRouteAhead(navRoute, driver, lastTrimIdxRef);
    trimmedRouteCacheRef.current = trimmed;
    setTrimmedNavRoute(trimmed);
  }, [isNavigating, navRoute, driverLocation?.latitude, driverLocation?.longitude]);

  useEffect(() => {
    if (!isNavigating || !driverLocation || trimmedNavRoute.length < 2) {
      routeHeadingRef.current = smoothedHeadingRef.current;
      return;
    }

    const latitude = Number(driverLocation.latitude);
    const longitude = Number(driverLocation.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    const bearing =
      routeLookaheadHeading(
        { latitude, longitude },
        trimmedNavRoute,
        ROUTE_HEADING_LOOKAHEAD,
      ) ?? smoothedHeadingRef.current;

    const prev = routeHeadingRef.current;
    let delta = bearing - prev;
    if (delta > 180) delta -= 360;
    if (delta < -180) delta += 360;
    routeHeadingRef.current = prev + delta * 0.3;
  }, [isNavigating, driverLocation?.latitude, driverLocation?.longitude, trimmedNavRoute]);

  useEffect(() => {
    if (!isNavigating || !driverLocation) return;

    const latitude = Number(driverLocation.latitude);
    const longitude = Number(driverLocation.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return;

    let rawHeading = driverLocation.heading;
    if (rawHeading == null || !Number.isFinite(rawHeading)) {
      rawHeading =
        routeLookaheadHeading(
          { latitude, longitude },
          trimmedNavRoute,
          ROUTE_HEADING_LOOKAHEAD,
        ) ??
        (navigationTarget ? bearingBetween({ latitude, longitude }, navigationTarget) : null);
    }

    if (rawHeading == null || !Number.isFinite(rawHeading)) return;

    smoothedHeadingRef.current = smoothHeading(smoothedHeadingRef.current, rawHeading);
    setNavHeading(smoothedHeadingRef.current);
  }, [
    isNavigating,
    driverLocation?.latitude,
    driverLocation?.longitude,
    driverLocation?.heading,
    trimmedNavRoute,
    navigationTarget,
  ]);

  const liveDriverMarker = useMemo(() => {
    if (!isNavigating || !driverLocation) return null;
    const latitude = Number(driverLocation.latitude);
    const longitude = Number(driverLocation.longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

    return {
      id: 'driver',
      latitude,
      longitude,
      title: 'You',
      pinColor: '#4285F4',
      variant: 'navigation' as const,
      rotation: markerHeadingRotation(navHeading),
    };
  }, [isNavigating, driverLocation?.latitude, driverLocation?.longitude, navHeading]);

  const activeRoute = isNavigating && trimmedNavRoute.length > 1 ? trimmedNavRoute : overviewRoute;
  const routeColor = isNavigating ? '#22d3ee' : '#22c55e';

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

  const nearPickup =
    proximity.toPickup != null && proximity.toPickup <= NEAR_LOCATION_RADIUS_M;
  const nearDropoff =
    proximity.toDropoff != null && proximity.toDropoff <= NEAR_LOCATION_RADIUS_M;

  const etaDestination = useMemo(() => {
    if (!booking || !isNavigating) return null;
    return resolveLegEtaDestination(booking);
  }, [booking, isNavigating]);

  const etaLegKey =
    booking?.status === 'arriving' || booking?.status === 'picked_up'
      ? `${booking.status}-${booking.id}`
      : '';

  const distanceToEtaDest =
    booking?.status === 'arriving' ? proximity.toPickup : proximity.toDropoff;

  const liveLegDurationSec = useLiveLegEta(
    driverLocation,
    etaDestination,
    isNavigating,
    etaLegKey,
    distanceToEtaDest,
  );

  const displayEta = useMemo(() => {
    if (isNavigating && liveLegDurationSec) {
      return formatEta(liveLegDurationSec);
    }
    if (booking) {
      return formatEta(resolveTripEtaSeconds(booking) ?? tripDurationSec);
    }
    return null;
  }, [isNavigating, liveLegDurationSec, booking, tripDurationSec]);

  const etaLabel = booking ? resolveEtaLabel(booking.status) : 'Trip ETA';

  const statusLabel = useMemo(() => {
    switch (booking?.status) {
      case 'accepted':
        return 'Review trip route';
      case 'arriving':
        return 'Heading to pickup';
      case 'picked_up':
        return 'Heading to dropoff';
      default:
        return '';
    }
  }, [booking?.status]);

  const stepIndex = STATUS_STEPS.findIndex((s) => s.key === booking?.status);

  if (loading || !booking) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <AppMapView
        ref={mapRef}
        fillScreen
        markers={markers}
        liveMarker={liveDriverMarker}
        routeCoordinates={activeRoute}
        routeColor={routeColor}
        showsUserLocation={false}
        cameraMode={isNavigating ? 'navigation' : 'overview'}
        followCoordinate={isNavigating ? driverLocation : null}
        followHeading={isNavigating ? navHeading : null}
        navigationTarget={navigationTarget}
        followOnLocationUpdates={isNavigating}
        edgePadding={mapPadding}
      />

      <TouchableOpacity
        onPress={onBack}
        style={[
          styles.backBtn,
          {
            top: insets.top + 10,
            backgroundColor: colors.surface,
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <Text style={{ color: colors.text, fontSize: 22, fontWeight: '600' }}>←</Text>
      </TouchableOpacity>

      <EnRouteBottomCard variant="sheet">
        {isNavigating && (
          <EnRouteRecenterButton onPress={() => mapRef.current?.recenter()} />
        )}
        <View className="flex-row items-center justify-center gap-2 mb-3">
          {STATUS_STEPS.map((step, i) => (
            <React.Fragment key={step.key}>
              <View
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: i <= stepIndex ? colors.primary : colors.border,
                }}
              />
              {i < STATUS_STEPS.length - 1 && (
                <View
                  style={{
                    flex: 1,
                    height: 2,
                    backgroundColor: i < stepIndex ? colors.primary : colors.border,
                    maxWidth: 32,
                  }}
                />
              )}
            </React.Fragment>
          ))}
        </View>

        <TripSummaryPill
          eta={displayEta}
          etaLabel={etaLabel}
          fare={tripQuote?.fare ?? null}
        />

        <EnRouteContactRow
          name={
            booking.passenger_last_name?.charAt(0)
              ? `${booking.passenger_first_name || 'Passenger'} ${booking.passenger_last_name.charAt(0)}.`
              : booking.passenger_first_name || 'Passenger'
          }
          subtitle={booking.status === 'picked_up' ? booking.dropoff_address : booking.pickup_address}
          profilePicture={booking.passenger_profile_picture}
          phone={booking.passenger_phone}
          trailing={
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600' }}>{statusLabel}</Text>
          }
        />

        {booking.status === 'accepted' && (
          <TouchableOpacity
            style={{ backgroundColor: colors.primary }}
            className="items-center rounded-xl py-3.5"
            onPress={handleImOnTheWay}
            disabled={actionLoading === 'arriving'}
          >
            {actionLoading === 'arriving' ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text className="font-bold text-white text-base">I'm on the way</Text>
            )}
          </TouchableOpacity>
        )}

        {booking.status === 'arriving' && (
          nearPickup ? (
            <TouchableOpacity
              style={{ backgroundColor: '#3b82f6' }}
              className="items-center rounded-xl py-3.5"
              onPress={handlePickedUp}
              disabled={actionLoading === 'picked_up'}
            >
              {actionLoading === 'picked_up' ? (
                <ActivityIndicator size="small" color="#fff" />
              ) : (
                <Text className="font-bold text-white text-base">Picked up passenger</Text>
              )}
            </TouchableOpacity>
          ) : (
            <View
              style={{ backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: 1 }}
              className="items-center rounded-xl py-3.5 px-4"
            >
              <Text style={{ color: colors.textSecondary }} className="text-sm text-center">
                {!driverLocation
                  ? 'Waiting for your location…'
                  : proximity.toPickup != null
                    ? `Head to pickup — ${formatDistanceMeters(proximity.toPickup)}`
                    : 'Head to the pickup location'}
              </Text>
            </View>
          )
        )}

        {booking.status === 'picked_up' && (
          nearDropoff ? (
            <TouchableOpacity
              style={{ backgroundColor: '#22c55e' }}
              className="items-center rounded-xl py-3.5"
              onPress={confirmCompleteRide}
              disabled={actionLoading === 'complete'}
            >
              <Text className="font-bold text-white text-base">Complete ride</Text>
            </TouchableOpacity>
          ) : (
            <View
              style={{ backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: 1 }}
              className="items-center rounded-xl py-3.5 px-4"
            >
              <Text style={{ color: colors.textSecondary }} className="text-sm text-center">
                {!driverLocation
                  ? 'Waiting for your location…'
                  : proximity.toDropoff != null
                    ? `Head to dropoff — ${formatDistanceMeters(proximity.toDropoff)}`
                    : 'Head to the dropoff location'}
              </Text>
            </View>
          )
        )}
      </EnRouteBottomCard>

      <Modal visible={showCompleteModal} transparent animationType="fade" onRequestClose={() => setShowCompleteModal(false)}>
        <View style={{ backgroundColor: 'rgba(0,0,0,0.5)' }} className="flex-1 items-center justify-center px-6">
          <View style={{ backgroundColor: colors.surface }} className="w-full rounded-2xl p-6">
            <Text style={{ color: colors.text }} className="text-lg font-bold mb-2">Confirm fare</Text>
            <Text style={{ color: colors.textSecondary }} className="text-sm mb-4">
              Fare is calculated from the configured municipality rates.
            </Text>
            {tripQuote && (
              <View
                style={{ backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: 1 }}
                className="rounded-xl px-4 py-4 mb-4 gap-3"
              >
                <View className="flex-row items-center justify-between">
                  <Text style={{ color: colors.textSecondary }} className="text-sm">Trip distance</Text>
                  <Text style={{ color: colors.text }} className="font-semibold">
                    {formatTripDistanceKm(tripQuote.distanceKm)}
                  </Text>
                </View>
                <View className="flex-row items-center justify-between">
                  <Text style={{ color: colors.textSecondary }} className="text-sm">Total fare</Text>
                  <Text style={{ color: colors.primary }} className="text-xl font-bold">
                    {formatPeso(tripQuote.fare)}
                  </Text>
                </View>
                <Text style={{ color: colors.textTertiary }} className="text-xs">
                  Base {formatPeso(fareSettings.baseFare)} for first {fareSettings.baseDistanceKm} km, then{' '}
                  {formatPeso(fareSettings.additionalFarePerKm)}/km
                </Text>
              </View>
            )}
            <View className="flex-row gap-3">
              <TouchableOpacity
                style={{ borderColor: colors.border, borderWidth: 1 }}
                className="flex-1 items-center rounded-xl py-3"
                onPress={() => setShowCompleteModal(false)}
              >
                <Text style={{ color: colors.textSecondary }} className="font-bold">Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={{ backgroundColor: colors.primary }}
                className="flex-1 items-center rounded-xl py-3"
                onPress={handleComplete}
                disabled={actionLoading === 'complete' || !tripQuote}
              >
                {actionLoading === 'complete' ? (
                  <ActivityIndicator size="small" color="#fff" />
                ) : (
                  <Text className="font-bold text-white">Complete ride</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#000',
  },
  backBtn: {
    position: 'absolute',
    left: 16,
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
});
