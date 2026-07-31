import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { View, Text, ScrollView, ActivityIndicator, RefreshControl, TouchableOpacity, Alert } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import Card from '../../components/ui/Card';
import Dialog from '../../components/ui/Dialog';
import TripDetailDialog from '../../components/trips/TripDetailDialog';
import DriverRatingDialog from '../../components/en_route/DriverRatingDialog';
import bookingService from '../../services/bookingService';
import authService from '../../services/authService';
import notificationService from '../../services/notificationService';
import socketService from '../../services/socketService';
import { Booking } from '../../types/booking';
import { AppNotification } from '../../types/notification';
import { toReadableDate } from '../../utils/helpers';
import { formatPeso } from '../../utils/fare';
import { canRateDriver, getDriverDisplayName, isAlreadyReviewedError } from '../../utils/trip';
import ProfileAvatar from '../../components/ui/ProfileAvatar';
import TripReviewSummary from '../../components/trips/TripReviewSummary';
import { BellIcon, ClipboardListIcon, TricycleIcon } from '../../components/ui/Icons';

interface TripsScreenProps {
  role: 'passenger' | 'driver';
}

const statusColors: Record<string, string> = {
  pending: '#f59e0b',
  accepted: '#3b82f6',
  arriving: '#8b5cf6',
  picked_up: '#22c55e',
  completed: '#6b7280',
  cancelled: '#ef4444',
};

const RATING_NOTIFICATION_TYPE = 'driver_rated';

export default function TripsScreen({ role: roleProp }: TripsScreenProps) {
  const { colors } = useTheme();
  const [effectiveRole, setEffectiveRole] = useState<'passenger' | 'driver'>(roleProp);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);
  const [ratingTarget, setRatingTarget] = useState<Booking | null>(null);
  const [ratingSubmitting, setRatingSubmitting] = useState(false);
  const [detailRefreshKey, setDetailRefreshKey] = useState(0);
  const [ratingNotifications, setRatingNotifications] = useState<AppNotification[]>([]);
  const [showNotificationsDialog, setShowNotificationsDialog] = useState(false);

  useEffect(() => {
    authService.getCurrentUser().then((user) => {
      if (user.role === 'passenger' || user.role === 'driver') {
        setEffectiveRole(user.role);
      }
    }).catch(() => setEffectiveRole(roleProp));
  }, [roleProp]);

  const loadRatingNotifications = useCallback(async () => {
    if (effectiveRole !== 'driver') {
      setRatingNotifications([]);
      return;
    }
    try {
      const data = await notificationService.getNotifications({ type: RATING_NOTIFICATION_TYPE });
      setRatingNotifications(data);
    } catch {
      setRatingNotifications([]);
    }
  }, [effectiveRole]);

  const loadBookings = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const data = await bookingService.getBookings();
      setBookings(data);
      await loadRatingNotifications();
    } catch {
      setBookings([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [loadRatingNotifications]);

  useEffect(() => {
    loadBookings();
  }, [loadBookings, effectiveRole]);

  useEffect(() => {
    if (effectiveRole !== 'driver') return;

    socketService.connect();
    const handleNewNotification = (notification: AppNotification) => {
      if (notification.type === RATING_NOTIFICATION_TYPE) {
        setRatingNotifications((prev) => {
          if (prev.some((item) => item.id === notification.id)) return prev;
          return [notification, ...prev];
        });
      }
    };

    socketService.onNotificationNew(handleNewNotification);
    return () => {
      socketService.removeListener('notification:new', handleNewNotification);
    };
  }, [effectiveRole]);

  const unreadRatingNotifications = useMemo(
    () => ratingNotifications.filter((n) => !n.is_read),
    [ratingNotifications],
  );

  const unreadRatingBookingIds = useMemo(
    () => new Set(unreadRatingNotifications.map((n) => n.reference_id).filter(Boolean) as string[]),
    [unreadRatingNotifications],
  );

  const markTripNotificationsRead = async (bookingId: string) => {
    if (!unreadRatingBookingIds.has(bookingId)) return;
    try {
      const updated = await notificationService.markReadByReference(bookingId, RATING_NOTIFICATION_TYPE);
      if (updated.length === 0) return;
      const updatedIds = new Set(updated.map((n) => n.id));
      setRatingNotifications((prev) =>
        prev.map((n) => (updatedIds.has(n.id) ? { ...n, is_read: true } : n)),
      );
    } catch {
      // Non-blocking
    }
  };

  const openTripDetails = async (bookingId: string) => {
    if (effectiveRole === 'driver') {
      await markTripNotificationsRead(bookingId);
    }
    setSelectedBookingId(bookingId);
  };

  const handleNotificationPress = async (notification: AppNotification) => {
    if (!notification.is_read) {
      try {
        await notificationService.markAsRead(notification.id);
        setRatingNotifications((prev) =>
          prev.map((n) => (n.id === notification.id ? { ...n, is_read: true } : n)),
        );
      } catch {
        // Non-blocking
      }
    }
    setShowNotificationsDialog(false);
    if (notification.reference_id) {
      setSelectedBookingId(notification.reference_id);
      setDetailRefreshKey((key) => key + 1);
    }
  };

  const handleSubmitRating = async (rating: number, comment: string) => {
    if (!ratingTarget) return;
    setRatingSubmitting(true);
    try {
      await bookingService.submitDriverReview(ratingTarget.id, rating, comment || undefined);
      setRatingTarget(null);
      setDetailRefreshKey((key) => key + 1);
      await loadBookings(true);
    } catch (error: any) {
      if (isAlreadyReviewedError(error)) {
        setRatingTarget(null);
        setDetailRefreshKey((key) => key + 1);
        await loadBookings(true);
        return;
      }
      Alert.alert('Unable to submit rating', error?.message || 'Please try again.');
    } finally {
      setRatingSubmitting(false);
    }
  };

  const isDriver = effectiveRole === 'driver';
  const unreadCount = unreadRatingNotifications.length;

  const getCounterpartyName = (b: Booking) => {
    if (!isDriver) {
      if (!b.driver_id) return 'No driver assigned';
      return getDriverDisplayName(b);
    }
    return `${b.passenger_first_name || 'Passenger'} ${b.passenger_last_name || ''}`.trim();
  };

  const getCounterpartyPicture = (b: Booking) =>
    isDriver ? b.passenger_profile_picture : b.driver_profile_picture;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <View
        style={{
          backgroundColor: colors.primary,
          borderBottomLeftRadius: 28,
          borderBottomRightRadius: 28,
          overflow: 'hidden',
        }}
        className="px-6 pb-10 pt-16"
      >
        <View
          style={{ backgroundColor: 'rgba(255,255,255,0.10)' }}
          className="absolute -right-10 -top-10 h-44 w-44 rounded-full"
        />
        <View
          style={{ backgroundColor: 'rgba(255,255,255,0.07)' }}
          className="absolute -left-12 top-16 h-36 w-36 rounded-full"
        />
        <View className="flex-row items-start gap-3">
          {isDriver ? (
            <View
              style={{ backgroundColor: 'rgba(255,255,255,0.18)' }}
              className="h-11 w-11 items-center justify-center rounded-full"
            >
              <TricycleIcon size={24} color="#fff" />
            </View>
          ) : null}
          <View className="flex-1">
            <Text className="text-2xl font-bold text-white">{isDriver ? 'My Rides' : 'My Trips'}</Text>
            <Text className="mt-1 text-sm text-white/80">
              {isDriver ? 'Tap a ride for map, passenger info, and fare' : 'Tap a trip for map, driver info, and fare'}
            </Text>
          </View>
          {isDriver && (
            <TouchableOpacity
              onPress={() => setShowNotificationsDialog(true)}
              activeOpacity={0.85}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              style={{ position: 'relative', marginTop: 2 }}
              accessibilityRole="button"
              accessibilityLabel="Rating notifications"
            >
              <BellIcon size={26} color="#fff" />
              {unreadCount > 0 && (
                <View
                  style={{
                    position: 'absolute',
                    top: -4,
                    right: -6,
                    minWidth: 18,
                    height: 18,
                    borderRadius: 9,
                    backgroundColor: '#ef4444',
                    alignItems: 'center',
                    justifyContent: 'center',
                    paddingHorizontal: 4,
                    borderWidth: 2,
                    borderColor: colors.primary,
                  }}
                >
                  <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView
        className="flex-1 px-4"
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadBookings(true)}
            tintColor={colors.primary}
          />
        }
      >
        {loading ? (
          <View className="items-center justify-center py-20">
            <ActivityIndicator size="large" color={colors.primary} />
          </View>
        ) : bookings.length === 0 ? (
          <Card className="items-center py-14">
            {isDriver ? (
              <TricycleIcon size={40} color={colors.textTertiary} />
            ) : (
              <ClipboardListIcon size={40} color={colors.textTertiary} />
            )}
            <Text style={{ color: colors.textTertiary }} className="mt-4 text-sm">
              {isDriver ? 'No rides yet' : 'No trips yet'}
            </Text>
          </Card>
        ) : (
          <View className="gap-3">
            {bookings.map((b) => {
              const counterpartyName = getCounterpartyName(b);
              const profilePicture = getCounterpartyPicture(b);
              const showRateButton = !isDriver && canRateDriver(b);
              const hasUnreadRating = isDriver && unreadRatingBookingIds.has(b.id);

              return (
                <Card key={b.id}>
                  <TouchableOpacity activeOpacity={0.85} onPress={() => openTripDetails(b.id)}>
                    <View className="flex-row items-center gap-3">
                      <ProfileAvatar uri={profilePicture} size={44} />
                      <View className="flex-1">
                        <View className="flex-row items-center gap-1.5">
                          <Text style={{ color: colors.textTertiary, fontSize: 10, fontWeight: '600' }}>
                            {isDriver ? 'PASSENGER' : 'DRIVER'}
                          </Text>
                          {hasUnreadRating && (
                            <View className="flex-row items-center gap-1 rounded-full px-1.5 py-0.5" style={{ backgroundColor: '#fef3c7' }}>
                              <BellIcon size={10} color="#d97706" />
                              <Text style={{ color: '#d97706', fontSize: 9, fontWeight: '700' }}>NEW RATING</Text>
                            </View>
                          )}
                        </View>
                        <Text style={{ color: colors.text, fontSize: 14 }} className="font-bold" numberOfLines={1}>
                          {counterpartyName}
                        </Text>
                        <Text style={{ color: colors.textSecondary, fontSize: 12 }} className="mt-0.5" numberOfLines={1}>
                          {b.pickup_address} → {b.dropoff_address}
                        </Text>
                        <Text style={{ color: colors.textTertiary, fontSize: 11 }} className="mt-1">
                          {toReadableDate(b.booked_at)}
                        </Text>
                      </View>
                      <View
                        style={{
                          backgroundColor: (statusColors[b.status] || '#6b7280') + '18',
                          paddingHorizontal: 10,
                          paddingVertical: 3,
                          borderRadius: 10,
                        }}
                      >
                        <Text
                          style={{ color: statusColors[b.status] || '#6b7280', fontSize: 11, fontWeight: '600' }}
                          className="capitalize"
                        >
                          {b.status.replace('_', ' ')}
                        </Text>
                      </View>
                    </View>
                    {b.fare != null && (
                      <View
                        className="mt-3 flex-row items-center justify-between border-t pt-3"
                        style={{ borderColor: colors.borderLight }}
                      >
                        <Text style={{ color: colors.textTertiary, fontSize: 12 }}>
                          {isDriver ? 'Earnings' : 'Fare'}
                        </Text>
                        <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }}>
                          {formatPeso(Number(b.fare))}
                        </Text>
                      </View>
                    )}
                    {b.passenger_review_rating != null && (
                      <TripReviewSummary
                        rating={b.passenger_review_rating}
                        comment={b.passenger_review_comment}
                        label={isDriver ? 'Passenger review' : 'Your review'}
                        compact
                      />
                    )}
                    <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600' }} className="mt-3">
                      Tap for full details →
                    </Text>
                  </TouchableOpacity>
                  {showRateButton && (
                    <TouchableOpacity
                      style={{ backgroundColor: colors.primary }}
                      className="mt-3 items-center rounded-xl py-3"
                      onPress={() => setRatingTarget(b)}
                      activeOpacity={0.85}
                    >
                      <Text className="font-bold text-white">Rate driver</Text>
                    </TouchableOpacity>
                  )}
                </Card>
              );
            })}
          </View>
        )}
      </ScrollView>

      <Dialog
        visible={showNotificationsDialog}
        title="Rating notifications"
        onClose={() => setShowNotificationsDialog(false)}
      >
        {ratingNotifications.length === 0 ? (
          <View className="items-center py-8">
            <BellIcon size={36} color={colors.textTertiary} />
            <Text style={{ color: colors.textSecondary }} className="mt-3 text-center text-sm">
              No rating notifications yet.
            </Text>
          </View>
        ) : (
          <View className="gap-2.5 pb-2">
            {ratingNotifications.map((notification) => (
              <TouchableOpacity
                key={notification.id}
                activeOpacity={0.85}
                onPress={() => handleNotificationPress(notification)}
                style={{
                  backgroundColor: notification.is_read ? colors.surfaceAlt : colors.primary + '10',
                  borderColor: notification.is_read ? colors.border : colors.primary + '40',
                  borderWidth: 1,
                }}
                className="rounded-2xl px-4 py-3"
              >
                <View className="flex-row items-start gap-2">
                  {!notification.is_read && (
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 5 }} />
                  )}
                  <View className="flex-1">
                    <Text style={{ color: colors.text, fontSize: 14, fontWeight: '700' }}>
                      {notification.title}
                    </Text>
                    <Text style={{ color: colors.textSecondary, fontSize: 13 }} className="mt-1 leading-5">
                      {notification.message}
                    </Text>
                    <Text style={{ color: colors.textTertiary, fontSize: 11 }} className="mt-1.5">
                      {toReadableDate(notification.created_at)}
                    </Text>
                  </View>
                  <BellIcon size={16} color={notification.is_read ? colors.textTertiary : colors.primary} />
                </View>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </Dialog>

      <TripDetailDialog
        visible={selectedBookingId != null}
        bookingId={selectedBookingId}
        role={effectiveRole}
        onClose={() => setSelectedBookingId(null)}
        onRateDriver={(booking) => setRatingTarget(booking)}
        refreshKey={detailRefreshKey}
      />

      <DriverRatingDialog
        visible={ratingTarget != null}
        driverName={ratingTarget ? getDriverDisplayName(ratingTarget) : 'your driver'}
        submitting={ratingSubmitting}
        title="Rate your driver"
        onSubmit={handleSubmitRating}
        onLater={() => setRatingTarget(null)}
      />
    </View>
  );
}
