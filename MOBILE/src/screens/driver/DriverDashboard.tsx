import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import {
  View, Text, ScrollView, Image, TouchableOpacity,
  ActivityIndicator, Alert, StyleSheet,
} from 'react-native';
import { useTheme } from '../../theme/useTheme';
import IdentityNotVerifiedDialog from '../../components/ui/IdentityNotVerifiedDialog';
import DashboardNotificationsDialog, {
  DashboardNotificationBell,
} from '../../components/ui/DashboardNotifications';
import { TricycleIcon, UserIcon, StarIcon, BellIcon } from '../../components/ui/Icons';
import bookingService from '../../services/bookingService';
import authService from '../../services/authService';
import notificationService from '../../services/notificationService';
import socketService from '../../services/socketService';
import { getCurrentLocation } from '../../utils/location';
import { showToast } from '../../utils/toast';
import { isIdentityVerified, needsIdResubmission, extractRejectionReason } from '../../utils/verification';
import { Booking, RideRequest } from '../../types/booking';
import { AppNotification } from '../../types/notification';

const DIRECT_REQUEST_NOTIFICATION_TYPE = 'passenger_direct_request';

interface DriverDashboardProps {
  onViewBooking?: (bookingId: string) => void;
  onStartEnRoute?: (bookingId: string) => void;
  onResubmitId?: (rejectionReason?: string) => void;
}

export default function DriverDashboard({ onViewBooking, onStartEnRoute, onResubmitId }: DriverDashboardProps) {
  const { colors } = useTheme();
  const [isOnline, setIsOnline] = useState(false);
  const [loading, setLoading] = useState(true);
  const [togglingOnline, setTogglingOnline] = useState(false);
  const [activeBooking, setActiveBooking] = useState<Booking | null>(null);
  const [availableBookings, setAvailableBookings] = useState<Booking[]>([]);
  const [incomingRequests, setIncomingRequests] = useState<RideRequest[]>([]);
  const [myOutgoingOffers, setMyOutgoingOffers] = useState<RideRequest[]>([]);
  const [stats, setStats] = useState({ trips: 0, rating: '0.0' });
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotificationsDialog, setShowNotificationsDialog] = useState(false);
  const [identityVerified, setIdentityVerified] = useState(true);
  const [needsResubmission, setNeedsResubmission] = useState(false);
  const [showVerificationDialog, setShowVerificationDialog] = useState(false);
  const pollingRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const data = await notificationService.getNotifications();
      setNotifications(data);
    } catch {
      setNotifications([]);
    }
  }, []);

  const markBookingNotificationsRead = useCallback(async (bookingId: string) => {
    try {
      const updated = await notificationService.markReadByReference(
        bookingId,
        DIRECT_REQUEST_NOTIFICATION_TYPE,
      );
      if (updated.length === 0) return;
      const updatedIds = new Set(updated.map((n) => n.id));
      setNotifications((prev) =>
        prev.map((n) => (updatedIds.has(n.id) ? { ...n, is_read: true } : n)),
      );
    } catch {
      // Non-blocking
    }
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const [user, allBookings] = await Promise.all([
        authService.getCurrentUser(),
        bookingService.getBookings(),
      ]);

      const active = allBookings.find((b) => !['completed', 'cancelled'].includes(b.status));
      setActiveBooking(active || null);

      const profileOnline = user.profile?.isOnline ?? false;
      const hasActiveRide = !!active;

      if (hasActiveRide && !profileOnline) {
        try {
          const loc = await getCurrentLocation();
          await authService.toggleDriverOnline({
            isOnline: true,
            latitude: loc?.latitude,
            longitude: loc?.longitude,
          });
          await socketService.connect();
          if (loc) {
            socketService.driverOnline(loc.latitude, loc.longitude);
          }
          setIsOnline(true);
        } catch {
          setIsOnline(true);
        }
      } else {
        setIsOnline(profileOnline || hasActiveRide);
      }

      const completed = allBookings.filter((b) => b.status === 'completed');
      const avgRating = Number(user.driverStats?.averageRating ?? 0).toFixed(1);
      setIdentityVerified(isIdentityVerified(user));
      setNeedsResubmission(needsIdResubmission(user));
      setStats({ trips: completed.length, rating: avgRating });
    } catch {}
  }, []);

  const fetchAvailable = useCallback(async () => {
    try {
      const [available, incoming, outgoing] = await Promise.all([
        bookingService.getAvailableBookings(),
        bookingService.getDriverIncomingRequests(),
        bookingService.getDriverOutgoingOffers(),
      ]);
      setAvailableBookings(available);
      setIncomingRequests(incoming);
      setMyOutgoingOffers(outgoing);
      await loadNotifications();
    } catch {}
  }, [loadNotifications]);

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([fetchData(), fetchAvailable()]);
      setLoading(false);
    };
    init();
  }, [fetchData, fetchAvailable]);

  useEffect(() => {
    if (activeBooking) {
      pollingRef.current = setInterval(() => {
        fetchData();
      }, 5000);
    } else {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    }
    return () => {
      if (pollingRef.current) {
        clearInterval(pollingRef.current);
        pollingRef.current = null;
      }
    };
  }, [activeBooking, fetchData]);

  useEffect(() => {
    let cancelled = false;

    const onNewBooking = () => fetchAvailable();
    const onBookingAccepted = () => {
      fetchData();
      fetchAvailable();
    };
    const onBookingCancelled = () => {
      fetchData();
      fetchAvailable();
    };
    const onBookingCompleted = () => fetchData();
    const onRideRequestNew = () => {
      fetchAvailable();
      loadNotifications();
    };
    const onRideRequestRejected = (data: {
      initiator?: 'passenger' | 'driver';
      message?: string;
    }) => {
      fetchAvailable();
      if (data.initiator === 'driver') {
        showToast({
          title: 'Offer declined',
          message: data.message ?? 'The passenger declined your ride offer.',
          type: 'info',
        });
      }
    };
    const onRideRequestAccepted = (data: { bookingId?: string }) => {
      fetchData();
      fetchAvailable();
      if (data?.bookingId) onStartEnRoute?.(data.bookingId);
    };

    const onNotificationNew = (notification: AppNotification) => {
      setNotifications((prev) => {
        if (prev.some((item) => item.id === notification.id)) return prev;
        return [notification, ...prev];
      });
      if (notification.type === DIRECT_REQUEST_NOTIFICATION_TYPE) {
        fetchAvailable();
      }
      if (
        notification.type === 'id_verification_approved' ||
        notification.type === 'id_verification_rejected'
      ) {
        fetchData();
      }
    };

    const setup = async () => {
      await socketService.connect();
      if (cancelled) return;

      socketService.onNewBookingRequest(onNewBooking);
      socketService.onBookingAccepted(onBookingAccepted);
      socketService.onBookingCancelled(onBookingCancelled);
      socketService.onBookingCompleted(onBookingCompleted);
      socketService.onRideRequestNew(onRideRequestNew);
      socketService.onRideRequestRejected(onRideRequestRejected);
      socketService.onRideRequestAccepted(onRideRequestAccepted);
      socketService.onNotificationNew(onNotificationNew);
    };

    setup();

    return () => {
      cancelled = true;
      socketService.removeListener('booking:new-request', onNewBooking);
      socketService.removeListener('booking:accepted', onBookingAccepted);
      socketService.removeListener('booking:cancelled', onBookingCancelled);
      socketService.removeListener('booking:completed', onBookingCompleted);
      socketService.removeListener('ride-request:new', onRideRequestNew);
      socketService.removeListener('ride-request:rejected', onRideRequestRejected);
      socketService.removeListener('ride-request:accepted', onRideRequestAccepted);
      socketService.removeListener('notification:new', onNotificationNew);
    };
  }, [fetchData, fetchAvailable, loadNotifications, onStartEnRoute]);

  const handleToggleOnline = async () => {
    if (isOnline && activeBooking) {
      Alert.alert(
        'Active ride',
        'You have an active ride. Complete or cancel it before going offline.',
      );
      return;
    }

    if (!isOnline && !identityVerified) {
      setShowVerificationDialog(true);
      return;
    }

    setTogglingOnline(true);
    try {
      const loc = await getCurrentLocation();
      const newStatus = !isOnline;
      await authService.toggleDriverOnline({
        isOnline: newStatus,
        latitude: loc?.latitude,
        longitude: loc?.longitude,
      });
      setIsOnline(newStatus);
      if (newStatus && loc) {
        socketService.driverOnline(loc.latitude, loc.longitude);
      } else if (!newStatus) {
        socketService.driverOffline();
      }
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to toggle online status');
    } finally {
      setTogglingOnline(false);
    }
  };

  const handleAcceptRequest = async (requestId: string, bookingId: string) => {
    setActionLoading(requestId);
    try {
      await bookingService.respondToRideRequest(requestId, 'accept');
      await markBookingNotificationsRead(bookingId);
      await fetchData();
      await fetchAvailable();
      onStartEnRoute?.(bookingId);
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to accept request');
    } finally {
      setActionLoading(null);
    }
  };

  const handleRejectRequest = async (requestId: string, bookingId?: string) => {
    setActionLoading(`reject-${requestId}`);
    try {
      await bookingService.respondToRideRequest(requestId, 'reject');
      if (bookingId) {
        await markBookingNotificationsRead(bookingId);
      }
      await fetchAvailable();
      showToast({
        title: 'Request Declined',
        message: 'You declined the passenger\'s ride request.',
        type: 'info',
      });
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to reject request');
    } finally {
      setActionLoading(null);
    }
  };

  const handleOfferRide = async (bookingId: string) => {
    setActionLoading(bookingId);
    try {
      await bookingService.offerRide(bookingId);
      Alert.alert('Offer Sent', 'The passenger will be notified of your ride offer.');
      await fetchAvailable();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to send offer');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancelOffer = async (bookingId: string) => {
    setActionLoading(`cancel-offer-${bookingId}`);
    try {
      await bookingService.cancelOffer(bookingId);
      showToast({
        title: 'Offer Cancelled',
        message: 'You have cancelled your ride offer.',
        type: 'info',
      });
      await fetchAvailable();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to cancel offer');
    } finally {
      setActionLoading(null);
    }
  };

  const handleUpdateStatus = async (bookingId: string, status: string) => {
    setActionLoading(`${status}-${bookingId}`);
    try {
      const updated = await bookingService.updateStatus(bookingId, status);
      if (status === 'arriving') socketService.driverArriving(bookingId);
      else if (status === 'picked_up') socketService.passengerPickedUp(bookingId);
      setActiveBooking(updated);
      fetchData();
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Failed to update status');
    } finally {
      setActionLoading(null);
    }
  };

  const handleCancel = (bookingId: string) => {
    Alert.alert('Cancel Booking', 'Are you sure you want to cancel this booking?', [
      { text: 'No', style: 'cancel' },
      {
        text: 'Yes, cancel',
        style: 'destructive',
        onPress: async () => {
          setActionLoading(`cancel-${bookingId}`);
          try {
            await bookingService.cancelBooking(bookingId, 'Cancelled by driver');
            socketService.cancelBooking(bookingId, 'Cancelled by driver');
            setActiveBooking(null);
            fetchData();
          } catch (err: any) {
            Alert.alert('Error', err?.message || 'Failed to cancel booking');
          } finally {
            setActionLoading(null);
          }
        },
      },
    ]);
  };

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    return d.toLocaleTimeString('en-PH', { hour: '2-digit', minute: '2-digit' });
  };

  const directRequestBookingIds = new Set(incomingRequests.map((r) => r.booking_id));

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.is_read),
    [notifications],
  );

  const unreadDirectRequestNotifications = useMemo(
    () => unreadNotifications.filter((n) => n.type === DIRECT_REQUEST_NOTIFICATION_TYPE),
    [unreadNotifications],
  );

  const unreadDirectRequestBookingIds = useMemo(
    () => new Set(unreadDirectRequestNotifications.map((n) => n.reference_id).filter(Boolean) as string[]),
    [unreadDirectRequestNotifications],
  );

  const unreadNotificationCount = unreadNotifications.length;

  const handleNotificationPress = async (notification: AppNotification) => {
    if (!notification.is_read) {
      try {
        await notificationService.markAsRead(notification.id);
        setNotifications((prev) =>
          prev.map((n) => (n.id === notification.id ? { ...n, is_read: true } : n)),
        );
      } catch {
        // Non-blocking
      }
    }

    if (
      notification.type === 'id_verification_approved' ||
      notification.type === 'id_verification_rejected'
    ) {
      await fetchData();
    }

    if (notification.type === 'id_verification_rejected') {
      onResubmitId?.(extractRejectionReason(notification.message));
    }

    setShowNotificationsDialog(false);
  };

  const passengerRequestedYou = (booking: Booking) =>
    Boolean(booking.passenger_requested_you) || directRequestBookingIds.has(booking.id);

  const getDirectRequestId = (booking: Booking) =>
    booking.direct_request_id ||
    incomingRequests.find((r) => r.booking_id === booking.id)?.id;

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView className="flex-1" contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 64, paddingBottom: 24 }}>
        <View className="flex-row items-center justify-between">
          <View className="flex-1">
            <Text style={{ color: colors.primary, fontSize: 13, letterSpacing: 1 }} className="font-bold">GO TRIKE</Text>
            <Text style={{ color: colors.text, fontSize: 26 }} className="mt-1 font-bold">Driver Dashboard</Text>
          </View>
          <View className="flex-row items-center gap-3">
            <DashboardNotificationBell
              count={unreadNotificationCount}
              onPress={() => setShowNotificationsDialog(true)}
              iconColor={colors.primary}
              badgeBorderColor={colors.background}
            />
            <Image
              source={require('../../../assets/images/logo-nobg.png')}
              className="h-11 w-11"
              resizeMode="contain"
            />
          </View>
        </View>

        {/* Online status card */}
        <View
          style={[
            styles.statusCard,
            {
              backgroundColor: isOnline ? colors.primary : colors.surface,
              borderColor: isOnline ? colors.primary : colors.border,
              shadowColor: isOnline ? colors.primary : '#000',
            },
          ]}
          className="mt-7 flex-row items-center justify-between p-4"
        >
          <View className="flex-1 flex-row items-center gap-3">
            <View
              style={{ backgroundColor: isOnline ? 'rgba(255,255,255,0.2)' : colors.surfaceAlt }}
              className="h-11 w-11 items-center justify-center rounded-full"
            >
              <View
                className="h-3 w-3 rounded-full"
                style={{ backgroundColor: isOnline ? '#fff' : colors.textTertiary }}
              />
            </View>
            <View className="flex-1">
              <Text
                style={{ color: isOnline ? '#fff' : colors.text, fontSize: 16 }}
                className="font-bold"
              >
                {isOnline ? "You're online" : "You're offline"}
              </Text>
              <Text
                style={{ color: isOnline ? 'rgba(255,255,255,0.85)' : colors.textTertiary, fontSize: 12 }}
                className="mt-0.5"
              >
                {isOnline ? 'Receiving ride requests' : 'Go online to start earning'}
              </Text>
            </View>
          </View>
          <TouchableOpacity
            activeOpacity={0.9}
            style={{
              backgroundColor: isOnline ? 'rgba(255,255,255,0.18)' : colors.primary,
              borderWidth: isOnline ? 1 : 0,
              borderColor: 'rgba(255,255,255,0.5)',
            }}
            className="rounded-xl px-4 py-2.5"
            onPress={handleToggleOnline}
            disabled={togglingOnline}
          >
            {togglingOnline ? (
              <ActivityIndicator size="small" color="#fff" />
            ) : (
              <Text className="text-sm font-bold text-white">
                {isOnline ? 'Go Offline' : 'Go Online'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <View className="mt-4 flex-row gap-3">
          <View
            style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            className="flex-1 py-5 px-4"
          >
            <View
              style={{ backgroundColor: colors.primary + '15' }}
              className="h-10 w-10 items-center justify-center rounded-full"
            >
              <TricycleIcon size={20} color={colors.primary} />
            </View>
            <Text style={{ color: colors.text, fontSize: 26 }} className="mt-3 font-bold">{stats.trips}</Text>
            <Text style={{ color: colors.textTertiary, fontSize: 12 }} className="mt-0.5">Trips</Text>
          </View>
          <View
            style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            className="flex-1 py-5 px-4"
          >
            <View
              style={{ backgroundColor: colors.primary + '15' }}
              className="h-10 w-10 items-center justify-center rounded-full"
            >
              <StarIcon size={20} color={colors.primary} />
            </View>
            <Text style={{ color: colors.text, fontSize: 26 }} className="mt-3 font-bold">{stats.rating}</Text>
            <Text style={{ color: colors.textTertiary, fontSize: 12 }} className="mt-0.5">Rating</Text>
          </View>
        </View>

        {isOnline && availableBookings.length > 0 && (
          <View className="mt-6">
            <Text style={{ color: colors.text, fontSize: 16 }} className="font-bold mb-3">
              Ride Requests ({availableBookings.length})
            </Text>
            {availableBookings.map((booking) => {
              const requestedYou = passengerRequestedYou(booking);
              const directRequestId = getDirectRequestId(booking);
              const hasUnreadNotification = unreadDirectRequestBookingIds.has(booking.id);
              return (
              <View
                key={booking.id}
                style={{
                  backgroundColor: colors.surface,
                  borderColor: requestedYou ? colors.primary : colors.border,
                  borderWidth: requestedYou ? 2 : 1,
                }}
                className="mb-3 rounded-2xl p-4"
              >
                <View className="flex-row items-center gap-3">
                  <View
                    style={{ backgroundColor: colors.surfaceAlt }}
                    className="h-10 w-10 items-center justify-center rounded-full"
                  >
                    <UserIcon size={20} color={colors.primary} />
                  </View>
                  <View className="flex-1">
                    <Text style={{ color: colors.text }} className="text-base font-bold">
                      {booking.passenger_first_name || 'Passenger'}{' '}
                      {(booking.passenger_last_name || '')?.charAt(0) || ''}
                    </Text>
                    {requestedYou ? (
                      <View className="flex-row items-center gap-2">
                        <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '600' }}>
                          Requested a Ride
                        </Text>
                        {hasUnreadNotification && (
                          <View className="flex-row items-center gap-1 rounded-full px-1.5 py-0.5" style={{ backgroundColor: '#fef3c7' }}>
                            <BellIcon size={10} color="#d97706" />
                            <Text style={{ color: '#d97706', fontSize: 9, fontWeight: '700' }}>NEW</Text>
                          </View>
                        )}
                      </View>
                    ) : (
                      <Text style={{ color: colors.textTertiary }} className="text-xs">
                        {formatTime(booking.booked_at)}
                      </Text>
                    )}
                  </View>
                </View>

                <View className="mt-3 gap-2">
                  <View className="flex-row items-start gap-2">
                    <View className="mt-1 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors.primary }} />
                    <Text style={{ color: colors.textSecondary }} className="flex-1 text-sm" numberOfLines={1}>
                      {booking.pickup_address}
                    </Text>
                  </View>
                  <View className="flex-row items-start gap-2">
                    <View className="mt-1 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors.error }} />
                    <Text style={{ color: colors.textSecondary }} className="flex-1 text-sm" numberOfLines={1}>
                      {booking.dropoff_address}
                    </Text>
                  </View>
                  {booking.google_distance_meters && (
                    <Text style={{ color: colors.textTertiary }} className="text-xs mt-1">
                      {(booking.google_distance_meters / 1000).toFixed(1)} km
                    </Text>
                  )}
                </View>

                {requestedYou && directRequestId ? (
                  <View className="mt-3 flex-row gap-2">
                    <TouchableOpacity
                      style={{ borderColor: colors.border, borderWidth: 1 }}
                      className="flex-1 items-center rounded-xl py-3"
                      onPress={() => handleRejectRequest(directRequestId, booking.id)}
                      disabled={actionLoading === `reject-${directRequestId}`}
                    >
                      <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>Reject</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={{ backgroundColor: colors.primary }}
                      className="flex-1 items-center rounded-xl py-3"
                      onPress={() => handleAcceptRequest(directRequestId, booking.id)}
                      disabled={actionLoading === directRequestId}
                    >
                      {actionLoading === directRequestId ? (
                        <ActivityIndicator size="small" color="#fff" />
                      ) : (
                        <Text className="font-bold text-white">Accept</Text>
                      )}
                    </TouchableOpacity>
                  </View>
                ) : requestedYou ? (
                  <View
                    style={{ backgroundColor: colors.primary + '15' }}
                    className="mt-3 items-center rounded-xl py-3"
                  >
                    <Text style={{ color: colors.primary, fontWeight: '600' }}>Requested a Ride</Text>
                  </View>
                ) : (
                  <View className="mt-3 flex-row gap-2">
                    {onViewBooking && (
                      <TouchableOpacity
                        style={{ borderColor: colors.border, borderWidth: 1 }}
                        className="flex-1 items-center rounded-xl py-3"
                        onPress={() => onViewBooking(booking.id)}
                      >
                        <Text style={{ color: colors.textSecondary, fontWeight: '600' }}>View on Map</Text>
                      </TouchableOpacity>
                    )}
                    {myOutgoingOffers.some((o) => o.booking_id === booking.id) ? (
                      <TouchableOpacity
                        style={{ backgroundColor: colors.error }}
                        className="flex-1 items-center rounded-xl py-3"
                        onPress={() => handleCancelOffer(booking.id)}
                        disabled={actionLoading === `cancel-offer-${booking.id}`}
                      >
                        {actionLoading === `cancel-offer-${booking.id}` ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <Text className="font-bold text-white">Cancel Offer</Text>
                        )}
                      </TouchableOpacity>
                    ) : (
                      <TouchableOpacity
                        style={{ backgroundColor: colors.primary }}
                        className="flex-1 items-center rounded-xl py-3"
                        onPress={() => handleOfferRide(booking.id)}
                        disabled={actionLoading === booking.id}
                      >
                        {actionLoading === booking.id ? (
                          <ActivityIndicator size="small" color="#fff" />
                        ) : (
                          <Text className="font-bold text-white">Offer Ride</Text>
                        )}
                      </TouchableOpacity>
                    )}
                  </View>
                )}
              </View>
            );
            })}
          </View>
        )}

        {isOnline && availableBookings.length === 0 && !activeBooking && (
          <View style={{ backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: 1, borderRadius: 16 }} className="mt-8 items-center py-10">
            <TricycleIcon size={36} color={colors.textTertiary} />
            <Text style={{ color: colors.textTertiary }} className="mt-3 text-sm">Waiting for ride requests...</Text>
          </View>
        )}

        {!isOnline && !activeBooking && (
          <View style={{ backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: 1, borderRadius: 16 }} className="mt-8 items-center py-10">
            <TricycleIcon size={36} color={colors.textTertiary} />
            <Text style={{ color: colors.textTertiary }} className="mt-3 text-sm">Go online to receive ride requests</Text>
          </View>
        )}

        {activeBooking && (
          <View className="mt-6">
            <Text style={{ color: colors.text, fontSize: 16 }} className="font-bold mb-3">Active Ride</Text>
            <View
              style={{ backgroundColor: colors.surface, borderColor: getStatusColor(activeBooking.status, colors), borderWidth: 2 }}
              className="rounded-2xl p-4"
            >
              <View className="flex-row items-center justify-between mb-3">
                <Text style={{ color: colors.text }} className="text-lg font-bold">Trip #{activeBooking.id.slice(0, 8)}</Text>
                <StatusBadge status={activeBooking.status} colors={colors} />
              </View>

              <View className="flex-row items-center gap-3 mb-3">
                <View style={{ backgroundColor: colors.surfaceAlt }} className="h-10 w-10 items-center justify-center rounded-full">
                  <UserIcon size={20} color={colors.primary} />
                </View>
                <View className="flex-1">
                  <Text style={{ color: colors.text }} className="text-base font-bold">
                    {activeBooking.passenger_first_name || 'Passenger'}{' '}
                    {(activeBooking.passenger_last_name || '')?.charAt(0) || ''}
                  </Text>
                </View>
              </View>

              <View className="gap-2">
                <View className="flex-row items-start gap-2">
                  <View className="mt-1 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors.primary }} />
                  <Text style={{ color: colors.textSecondary }} className="flex-1 text-sm" numberOfLines={2}>
                    {activeBooking.pickup_address}
                  </Text>
                </View>
                <View className="flex-row items-start gap-2">
                  <View className="mt-1 h-2.5 w-2.5 rounded-full" style={{ backgroundColor: colors.error }} />
                  <Text style={{ color: colors.textSecondary }} className="flex-1 text-sm" numberOfLines={2}>
                    {activeBooking.dropoff_address}
                  </Text>
                </View>
              </View>

              <View style={{ borderTopWidth: 1, borderColor: colors.border }} className="mt-4 pt-4 gap-2">
                {['accepted', 'arriving', 'picked_up'].includes(activeBooking.status) && onStartEnRoute && (
                  <TouchableOpacity
                    style={{ backgroundColor: colors.primary }}
                    className="items-center rounded-xl py-3"
                    onPress={() => onStartEnRoute(activeBooking.id)}
                  >
                    <Text className="font-bold text-white">Continue trip</Text>
                  </TouchableOpacity>
                )}
                {activeBooking.status === 'pending' && (
                  <TouchableOpacity
                    style={{ backgroundColor: colors.error }}
                    className="items-center rounded-xl py-3"
                    onPress={() => handleCancel(activeBooking.id)}
                    disabled={actionLoading === `cancel-${activeBooking.id}`}
                  >
                    {actionLoading === `cancel-${activeBooking.id}` ? (
                      <ActivityIndicator size="small" color="#fff" />
                    ) : (
                      <Text className="font-bold text-white">Cancel Request</Text>
                    )}
                  </TouchableOpacity>
                )}
              </View>
            </View>
          </View>
        )}

      </ScrollView>

      <DashboardNotificationsDialog
        visible={showNotificationsDialog}
        title="Notifications"
        notifications={notifications}
        emptyMessage="No notifications yet."
        onClose={() => setShowNotificationsDialog(false)}
        onNotificationPress={handleNotificationPress}
      />

      <IdentityNotVerifiedDialog
        visible={showVerificationDialog}
        onClose={() => setShowVerificationDialog(false)}
        needsResubmission={needsResubmission}
        onResubmit={() => onResubmitId?.()}
      />
    </View>
  );
}

function StatusBadge({ status, colors }: { status: string; colors: any }) {
  const config: Record<string, { label: string; bg: string; text: string }> = {
    pending:   { label: 'Pending',   bg: '#f59e0b20', text: '#f59e0b' },
    accepted:  { label: 'Accepted',  bg: '#3b82f620', text: '#3b82f6' },
    arriving:  { label: 'Arriving',  bg: '#8b5cf620', text: '#8b5cf6' },
    picked_up: { label: 'Picked Up', bg: '#22c55e20', text: '#22c55e' },
    completed: { label: 'Completed', bg: '#6b728020', text: '#6b7280' },
    cancelled: { label: 'Cancelled', bg: '#ef444420', text: '#ef4444' },
  };
  const c = config[status] || { label: status, bg: colors.border, text: colors.textSecondary };
  return (
    <View style={{ backgroundColor: c.bg }} className="rounded-full px-3 py-1">
      <Text style={{ color: c.text, fontSize: 12 }} className="font-bold">{c.label}</Text>
    </View>
  );
}

function getStatusColor(status: string, colors: any): string {
  const map: Record<string, string> = {
    pending: '#f59e0b', accepted: '#3b82f6', arriving: '#8b5cf6',
    picked_up: '#22c55e', completed: '#6b7280', cancelled: '#ef4444',
  };
  return map[status] || colors.border;
}

const styles = StyleSheet.create({
  statusCard: {
    borderWidth: 1,
    borderRadius: 18,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 4,
  },
  statCard: {
    borderWidth: 1,
    borderRadius: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 6,
    elevation: 1,
  },
});
