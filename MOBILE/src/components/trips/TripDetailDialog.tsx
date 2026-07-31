import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../theme/useTheme';
import AppMapView from '../maps/AppMapView';
import ProfileAvatar from '../ui/ProfileAvatar';
import TripReviewSummary from './TripReviewSummary';
import { CloseIcon } from '../ui/Icons';
import bookingService from '../../services/bookingService';
import { getRoute } from '../../services/routing';
import { Booking } from '../../types/booking';
import { formatPeso, formatTripDistanceKm } from '../../utils/fare';
import { formatEta, canRateDriver } from '../../utils/trip';
import { getBookingRouteCoordinates } from '../../utils/polyline';
import { toReadableDate } from '../../utils/helpers';

const MAP_H = Dimensions.get('window').height * 0.28;

const STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  accepted: 'Accepted',
  arriving: 'Arriving',
  picked_up: 'Picked up',
  completed: 'Completed',
  cancelled: 'Cancelled',
};

const STATUS_COLORS: Record<string, string> = {
  pending: '#f59e0b',
  accepted: '#3b82f6',
  arriving: '#8b5cf6',
  picked_up: '#22c55e',
  completed: '#6b7280',
  cancelled: '#ef4444',
};

interface TripDetailDialogProps {
  visible: boolean;
  bookingId: string | null;
  role: 'passenger' | 'driver';
  onClose: () => void;
  onRateDriver?: (booking: Booking) => void;
  refreshKey?: number;
}

function DetailRow({
  label,
  value,
  colors,
}: {
  label: string;
  value: string;
  colors: ReturnType<typeof useTheme>['colors'];
}) {
  if (!value) return null;
  return (
    <View className="flex-row items-start justify-between gap-4 py-2">
      <Text style={{ color: colors.textTertiary, fontSize: 13 }} className="flex-1">{label}</Text>
      <Text style={{ color: colors.text, fontSize: 13, fontWeight: '600' }} className="flex-1 text-right">
        {value}
      </Text>
    </View>
  );
}

export default function TripDetailDialog({
  visible,
  bookingId,
  role,
  onClose,
  onRateDriver,
  refreshKey = 0,
}: TripDetailDialogProps) {
  const { colors } = useTheme();
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(false);
  const [routeCoords, setRouteCoords] = useState<{ latitude: number; longitude: number }[]>([]);
  const [routeLoading, setRouteLoading] = useState(false);

  const loadBooking = useCallback(async () => {
    if (!bookingId) return;
    setLoading(true);
    try {
      const data = await bookingService.getBookingById(bookingId);
      setBooking(data);
    } catch {
      setBooking(null);
    } finally {
      setLoading(false);
    }
  }, [bookingId]);

  useEffect(() => {
    if (visible && bookingId) {
      loadBooking();
    } else if (!visible) {
      setBooking(null);
      setRouteCoords([]);
    }
  }, [visible, bookingId, loadBooking, refreshKey]);

  const pickup = useMemo(() => {
    if (!booking) return null;
    const latitude = Number(booking.pickup_latitude);
    const longitude = Number(booking.pickup_longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    return { latitude, longitude };
  }, [booking]);

  const dropoff = useMemo(() => {
    if (!booking) return null;
    const latitude = Number(booking.dropoff_latitude);
    const longitude = Number(booking.dropoff_longitude);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    return { latitude, longitude };
  }, [booking]);

  useEffect(() => {
    if (!booking || !visible) return;

    let cancelled = false;

    const loadRoute = async () => {
      setRouteLoading(true);
      const fromPolyline = getBookingRouteCoordinates(booking.route_polyline, pickup, dropoff);

      if (fromPolyline.length > 2) {
        if (!cancelled) {
          setRouteCoords(fromPolyline);
          setRouteLoading(false);
        }
        return;
      }

      if (pickup && dropoff) {
        const result = await getRoute(
          pickup.latitude,
          pickup.longitude,
          dropoff.latitude,
          dropoff.longitude,
        );
        if (!cancelled) {
          setRouteCoords(
            result?.coordinates ?? [
              pickup,
              dropoff,
            ],
          );
        }
      } else if (!cancelled) {
        setRouteCoords(fromPolyline);
      }

      if (!cancelled) setRouteLoading(false);
    };

    loadRoute();

    return () => {
      cancelled = true;
    };
  }, [booking, pickup, dropoff, visible]);

  const markers = useMemo(() => {
    const items = [];
    if (pickup) {
      items.push({
        id: 'pickup',
        latitude: pickup.latitude,
        longitude: pickup.longitude,
        title: 'Pickup',
        pinColor: '#0C73ED',
      });
    }
    if (dropoff) {
      items.push({
        id: 'dropoff',
        latitude: dropoff.latitude,
        longitude: dropoff.longitude,
        title: 'Dropoff',
        pinColor: '#ef4444',
      });
    }
    return items;
  });

  const region = pickup
    ? { latitude: pickup.latitude, longitude: pickup.longitude, latitudeDelta: 0.05, longitudeDelta: 0.05 }
    : undefined;

  const counterparty = useMemo(() => {
    if (!booking) return null;
    if (role === 'passenger') {
      return {
        label: 'Driver',
        name: `${booking.driver_first_name || 'Driver'} ${booking.driver_last_name || ''}`.trim(),
        picture: booking.driver_profile_picture,
        phone: booking.driver_phone,
      };
    }
    return {
      label: 'Passenger',
      name: `${booking.passenger_first_name || 'Passenger'} ${booking.passenger_last_name || ''}`.trim(),
      picture: booking.passenger_profile_picture,
      phone: booking.passenger_phone,
    };
  }, [booking, role, colors.primary]);

  const tripEta = booking ? formatEta(booking.google_duration_seconds) : null;
  const distanceKm =
    booking?.distance_km != null
      ? formatTripDistanceKm(Number(booking.distance_km))
      : booking?.google_distance_meters
        ? formatTripDistanceKm(Number(booking.google_distance_meters) / 1000)
        : null;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }} edges={['top', 'bottom']}>
        <View
          style={{ borderBottomColor: colors.border, borderBottomWidth: 1 }}
          className="flex-row items-center justify-between px-4 py-3"
        >
          <View className="flex-1 flex-row items-center gap-2.5">
            <Text style={{ color: colors.text, fontSize: 18 }} className="font-bold">Trip details</Text>
            {booking && (
              <View
                style={{ backgroundColor: (STATUS_COLORS[booking.status] || '#6b7280') + '18' }}
                className="rounded-full px-2.5 py-0.5"
              >
                <Text
                  style={{ color: STATUS_COLORS[booking.status] || '#6b7280', fontSize: 11, fontWeight: '700' }}
                >
                  {STATUS_LABELS[booking.status] ?? booking.status}
                </Text>
              </View>
            )}
          </View>
          <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
            <CloseIcon size={22} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : !booking ? (
          <View className="flex-1 items-center justify-center px-6">
            <Text style={{ color: colors.textSecondary }} className="text-center">Unable to load trip details.</Text>
          </View>
        ) : (
          <>
            <View style={{ height: MAP_H, backgroundColor: colors.surfaceAlt }}>
              {routeLoading && routeCoords.length === 0 ? (
                <View className="flex-1 items-center justify-center">
                  <ActivityIndicator size="small" color={colors.primary} />
                </View>
              ) : region && markers.length > 0 ? (
                <AppMapView
                  initialRegion={region}
                  markers={markers}
                  routeCoordinates={routeCoords.length > 0 ? routeCoords : undefined}
                  mapInteractive={false}
                  autoFitOverview={routeCoords.length > 1}
                />
              ) : (
                <View className="flex-1 items-center justify-center px-6">
                  <Text style={{ color: colors.textTertiary }} className="text-sm text-center">
                    Map unavailable for this trip
                  </Text>
                </View>
              )}
            </View>

            <ScrollView className="flex-1 px-5 pt-4" contentContainerStyle={{ paddingBottom: 24 }}>
              {counterparty && (
                <View
                  style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }}
                  className="mb-4 flex-row items-center gap-3 rounded-2xl p-4"
                >
                  <ProfileAvatar uri={counterparty.picture} size={52} />
                  <View className="flex-1">
                    <Text style={{ color: colors.textTertiary, fontSize: 11, fontWeight: '600' }}>
                      {counterparty.label.toUpperCase()}
                    </Text>
                    <Text style={{ color: colors.text, fontSize: 16 }} className="font-bold">
                      {counterparty.name}
                    </Text>
                    {counterparty.phone ? (
                      <Text style={{ color: colors.textSecondary, fontSize: 13 }} className="mt-0.5">
                        {counterparty.phone}
                      </Text>
                    ) : null}
                  </View>
                </View>
              )}

              <View
                style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }}
                className="mb-4 rounded-2xl p-4"
              >
                <Text style={{ color: colors.textTertiary, fontSize: 11, fontWeight: '600' }} className="mb-3">
                  ROUTE
                </Text>
                <View className="gap-3">
                  <View className="flex-row items-start gap-2">
                    <View className="mt-1 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors.primary }} />
                    <View className="flex-1">
                      <Text style={{ color: colors.textTertiary, fontSize: 11 }}>PICKUP</Text>
                      <Text style={{ color: colors.text, fontSize: 14 }}>{booking.pickup_address}</Text>
                    </View>
                  </View>
                  <View className="flex-row items-start gap-2">
                    <View className="mt-1 h-2.5 w-2.5 rounded-full bg-red-500" />
                    <View className="flex-1">
                      <Text style={{ color: colors.textTertiary, fontSize: 11 }}>DROPOFF</Text>
                      <Text style={{ color: colors.text, fontSize: 14 }}>{booking.dropoff_address}</Text>
                    </View>
                  </View>
                </View>
              </View>

              <View
                style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }}
                className="rounded-2xl px-4 py-2"
              >
                <DetailRow
                  label="Trip ID"
                  value={`#${booking.id.slice(0, 8)}`}
                  colors={colors}
                />
                <DetailRow
                  label="Status"
                  value={STATUS_LABELS[booking.status] ?? booking.status}
                  colors={colors}
                />
                <DetailRow label="Booked" value={toReadableDate(booking.booked_at)} colors={colors} />
                {booking.completed_at ? (
                  <DetailRow label="Completed" value={toReadableDate(booking.completed_at)} colors={colors} />
                ) : null}
                {distanceKm ? <DetailRow label="Distance" value={distanceKm} colors={colors} /> : null}
                {tripEta ? <DetailRow label="Trip ETA" value={tripEta} colors={colors} /> : null}
                {booking.fare != null ? (
                  <DetailRow
                    label={role === 'driver' ? 'Earnings' : 'Fare'}
                    value={formatPeso(Number(booking.fare))}
                    colors={colors}
                  />
                ) : null}
              </View>

              {booking.passenger_review_rating != null ? (
                <View
                  style={{ backgroundColor: colors.surface, borderColor: colors.border, borderWidth: 1 }}
                  className="mt-4 rounded-2xl px-4 py-3"
                >
                  <TripReviewSummary
                    rating={booking.passenger_review_rating}
                    comment={booking.passenger_review_comment}
                    label={role === 'driver' ? 'Passenger review' : 'Your review'}
                  />
                </View>
              ) : null}

              {role === 'passenger' && canRateDriver(booking) && onRateDriver ? (
                <TouchableOpacity
                  style={{ backgroundColor: colors.primary }}
                  className="mt-4 items-center rounded-xl py-3.5"
                  onPress={() => onRateDriver(booking)}
                  activeOpacity={0.85}
                >
                  <Text className="font-bold text-white">Rate driver</Text>
                </TouchableOpacity>
              ) : null}
            </ScrollView>
          </>
        )}
      </SafeAreaView>
    </Modal>
  );
}
