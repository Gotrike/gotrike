import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
} from 'react-native';
import { useTheme } from '../../theme/useTheme';
import IdentityNotVerifiedDialog from '../../components/ui/IdentityNotVerifiedDialog';
import DashboardNotificationsDialog, {
  DashboardNotificationBell,
} from '../../components/ui/DashboardNotifications';
import { PassengerIcon, TricycleIcon, MapPinIcon } from '../../components/ui/Icons';
import authService from '../../services/authService';
import bookingService from '../../services/bookingService';
import notificationService from '../../services/notificationService';
import socketService from '../../services/socketService';
import { isIdentityVerified, needsIdResubmission, extractRejectionReason } from '../../utils/verification';
import { Booking } from '../../types/booking';
import { AppNotification } from '../../types/notification';

interface PassengerDashboardProps {
  onBookNow?: () => void;
  onOpenSavedLocations?: () => void;
  onOpenBookingStatus?: (bookingId: string) => void;
  onStartEnRoute?: (bookingId: string) => void;
  onResubmitId?: (rejectionReason?: string) => void;
}

const STATUS_LABELS: Record<string, { label: string; bg: string; text: string }> = {
  pending: { label: 'Finding driver', bg: '#f59e0b20', text: '#f59e0b' },
  accepted: { label: 'Driver accepted', bg: '#3b82f620', text: '#3b82f6' },
  arriving: { label: 'Driver arriving', bg: '#8b5cf620', text: '#8b5cf6' },
  picked_up: { label: 'On the way', bg: '#22c55e20', text: '#22c55e' },
};

function getStatusBorderColor(status: string, colors: { border: string }): string {
  const map: Record<string, string> = {
    pending: '#f59e0b',
    accepted: '#3b82f6',
    arriving: '#8b5cf6',
    picked_up: '#22c55e',
  };
  return map[status] || colors.border;
}

export default function PassengerDashboard({
  onBookNow,
  onOpenSavedLocations,
  onOpenBookingStatus,
  onStartEnRoute,
  onResubmitId,
}: PassengerDashboardProps) {
  const { colors } = useTheme();
  const [loading, setLoading] = useState(true);
  const [activeBooking, setActiveBooking] = useState<Booking | null>(null);
  const [totalTrips, setTotalTrips] = useState(0);
  const [identityVerified, setIdentityVerified] = useState(true);
  const [needsResubmission, setNeedsResubmission] = useState(false);
  const [showVerificationDialog, setShowVerificationDialog] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotificationsDialog, setShowNotificationsDialog] = useState(false);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const loadNotifications = useCallback(async () => {
    try {
      const data = await notificationService.getNotifications();
      setNotifications(data);
    } catch {
      setNotifications([]);
    }
  }, []);

  const fetchDashboardData = useCallback(async () => {
    try {
      const [user, active, allBookings] = await Promise.all([
        authService.getCurrentUser(),
        bookingService.getActiveBooking(),
        bookingService.getBookings(),
      ]);
      setIdentityVerified(isIdentityVerified(user));
      setNeedsResubmission(needsIdResubmission(user));
      setActiveBooking(active);
      setTotalTrips(allBookings.filter((b) => b.status === 'completed').length);
      await loadNotifications();
    } catch {
      setActiveBooking(null);
      setTotalTrips(0);
    }
  }, [loadNotifications]);

  const handleBookNowPress = () => {
    if (!identityVerified) {
      setShowVerificationDialog(true);
      return;
    }
    onBookNow?.();
  };

  const handleResubmitPress = () => {
    onResubmitId?.();
  };

  const unreadNotifications = useMemo(
    () => notifications.filter((n) => !n.is_read),
    [notifications],
  );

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
      await fetchDashboardData();
    }

    if (notification.type === 'id_verification_rejected') {
      onResubmitId?.(extractRejectionReason(notification.message));
    }

    setShowNotificationsDialog(false);
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await fetchDashboardData();
      setLoading(false);
    };
    init();
  }, [fetchDashboardData]);

  useEffect(() => {
    if (activeBooking) {
      pollRef.current = setInterval(fetchDashboardData, 10000);
    } else if (pollRef.current) {
      clearInterval(pollRef.current);
      pollRef.current = null;
    }
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [activeBooking, fetchDashboardData]);

  useEffect(() => {
    let cancelled = false;

    const refreshIfActive = (data: { bookingId?: string }) => {
      if (!data?.bookingId) return;
      if (activeBooking?.id === data.bookingId || !activeBooking) {
        fetchDashboardData();
      }
    };

    const onTripEnded = () => fetchDashboardData();

    const onNotificationNew = (notification: AppNotification) => {
      setNotifications((prev) => {
        if (prev.some((item) => item.id === notification.id)) return prev;
        return [notification, ...prev];
      });
      if (
        notification.type === 'id_verification_approved' ||
        notification.type === 'id_verification_rejected'
      ) {
        fetchDashboardData();
      }
    };

    const setup = async () => {
      await socketService.connect();
      if (cancelled) return;

      socketService.onBookingAccepted(refreshIfActive);
      socketService.onDriverArriving(refreshIfActive);
      socketService.onPassengerPickedUp(refreshIfActive);
      socketService.onBookingCompleted(onTripEnded);
      socketService.onBookingCancelled(onTripEnded);
      socketService.onNotificationNew(onNotificationNew);
    };

    setup();

    return () => {
      cancelled = true;
      socketService.removeListener('booking:accepted', refreshIfActive);
      socketService.removeListener('booking:driver-arriving', refreshIfActive);
      socketService.removeListener('booking:passenger-picked-up', refreshIfActive);
      socketService.removeListener('booking:completed', onTripEnded);
      socketService.removeListener('booking:cancelled', onTripEnded);
      socketService.removeListener('notification:new', onNotificationNew);
    };
  }, [activeBooking?.id, fetchDashboardData]);

  const handleActiveRidePress = () => {
    if (!activeBooking) return;

    const hasLiveTrip =
      !!activeBooking.driver_id &&
      ['accepted', 'arriving', 'picked_up'].includes(activeBooking.status);

    if (hasLiveTrip) {
      onStartEnRoute?.(activeBooking.id);
    } else {
      onOpenBookingStatus?.(activeBooking.id);
    }
  };

  const statusConfig = activeBooking
    ? STATUS_LABELS[activeBooking.status] ?? {
        label: activeBooking.status,
        bg: colors.border,
        text: colors.textSecondary,
      }
    : null;

  const hasDriver = !!activeBooking?.driver_id;
  const showContinueLabel =
    hasDriver && ['accepted', 'arriving', 'picked_up'].includes(activeBooking?.status ?? '');

  /** Dashboard sits above BottomTab — float FAB just above that bar on the right. */
  const FAB_BOTTOM = 20;
  const FAB_CLEARANCE = 88;

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }} className="items-center justify-center">
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        className="flex-1"
        contentContainerStyle={{
          paddingHorizontal: 20,
          paddingTop: 64,
          paddingBottom: FAB_CLEARANCE,
        }}
      >
        <View className="flex-row items-center justify-between">
          <View className="flex-1">
            <Text style={{ color: colors.primary, fontSize: 13, letterSpacing: 1 }} className="font-bold">GO TRIKE</Text>
            <Text style={{ color: colors.text, fontSize: 26 }} className="mt-1 font-bold">Find Your Ride</Text>
          </View>
          <View className="flex-row items-center gap-3">
            <DashboardNotificationBell
              count={unreadNotifications.length}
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

        {/* Hero booking CTA */}
        <TouchableOpacity
          activeOpacity={0.9}
          onPress={handleBookNowPress}
          style={[styles.heroCard, { backgroundColor: colors.primary, shadowColor: colors.primary }]}
          className="mt-7 overflow-hidden p-5"
        >
          <View
            style={{ backgroundColor: 'rgba(255,255,255,0.14)' }}
            className="absolute -right-6 -top-8 h-32 w-32 rounded-full"
          />
          <View
            style={{ backgroundColor: 'rgba(255,255,255,0.10)' }}
            className="absolute -bottom-10 -right-2 h-24 w-24 rounded-full"
          />
          <Text style={{ color: 'rgba(255,255,255,0.85)', fontSize: 13 }} className="font-semibold">
            Ready to go?
          </Text>
          <Text className="mt-1 text-xl font-bold text-white">Book a tricycle ride</Text>

          <View
            style={{ backgroundColor: 'rgba(255,255,255,0.95)' }}
            className="mt-4 flex-row items-center gap-3 rounded-xl px-4 py-3"
          >
            <MapPinIcon size={18} color={colors.primary} />
            <Text style={{ color: colors.textSecondary, fontSize: 15 }} className="flex-1">Where to?</Text>
            <Text style={{ color: colors.primary, fontSize: 16 }} className="font-bold">→</Text>
          </View>
        </TouchableOpacity>

        <View className="mt-6 flex-row gap-3">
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
            <Text style={{ color: colors.text, fontSize: 26 }} className="mt-3 font-bold">{totalTrips}</Text>
            <Text style={{ color: colors.textTertiary, fontSize: 12 }} className="mt-0.5">Total Trips</Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={onOpenSavedLocations}
            style={[styles.statCard, { backgroundColor: colors.surface, borderColor: colors.border }]}
            className="flex-1 py-5 px-4"
          >
            <View
              style={{ backgroundColor: colors.primary + '15' }}
              className="h-10 w-10 items-center justify-center rounded-full"
            >
              <MapPinIcon size={20} color={colors.primary} />
            </View>
            <Text style={{ color: colors.text, fontSize: 16 }} className="mt-3 font-bold">Saved</Text>
            <Text style={{ color: colors.textTertiary, fontSize: 12 }} className="mt-0.5">Places</Text>
          </TouchableOpacity>
        </View>

        {activeBooking && (
          <View className="mt-8">
            <Text style={{ color: colors.text, fontSize: 16 }} className="font-bold mb-3">Active Ride</Text>
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={handleActiveRidePress}
              style={{
                backgroundColor: colors.surface,
                borderColor: getStatusBorderColor(activeBooking.status, colors),
                borderWidth: 2,
                borderRadius: 16,
              }}
              className="p-4"
            >
              <View className="flex-row items-center justify-between mb-3">
                <Text style={{ color: colors.text }} className="text-lg font-bold">
                  Trip #{activeBooking.id.slice(0, 8)}
                </Text>
                {statusConfig && (
                  <View style={{ backgroundColor: statusConfig.bg }} className="rounded-full px-3 py-1">
                    <Text style={{ color: statusConfig.text, fontSize: 12 }} className="font-bold">
                      {statusConfig.label}
                    </Text>
                  </View>
                )}
              </View>

              {hasDriver ? (
                <View className="flex-row items-center gap-3 mb-3">
                  {activeBooking.driver_profile_picture ? (
                    <Image
                      source={{ uri: activeBooking.driver_profile_picture }}
                      style={{ width: 44, height: 44, borderRadius: 22 }}
                    />
                  ) : (
                    <View
                      style={{ backgroundColor: colors.primary + '20' }}
                      className="h-11 w-11 items-center justify-center rounded-full"
                    >
                      <TricycleIcon size={22} color={colors.primary} />
                    </View>
                  )}
                  <View className="flex-1">
                    <Text style={{ color: colors.textTertiary, fontSize: 11 }}>YOUR DRIVER</Text>
                    <Text style={{ color: colors.text }} className="text-base font-bold">
                      {activeBooking.driver_first_name || 'Driver'}{' '}
                      {activeBooking.driver_last_name || ''}
                    </Text>
                  </View>
                </View>
              ) : (
                <View className="flex-row items-center gap-3 mb-3">
                  <View
                    style={{ backgroundColor: colors.surfaceAlt }}
                    className="h-11 w-11 items-center justify-center rounded-full"
                  >
                    <ActivityIndicator size="small" color={colors.primary} />
                  </View>
                  <Text style={{ color: colors.textSecondary }} className="flex-1 text-sm">
                    Looking for a nearby driver…
                  </Text>
                </View>
              )}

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

              <View
                style={{ borderTopWidth: 1, borderColor: colors.border }}
                className="mt-4 pt-3 flex-row items-center justify-between"
              >
                <Text style={{ color: colors.primary, fontWeight: '700' }}>
                  {showContinueLabel ? 'Continue trip →' : 'View ride status →'}
                </Text>
              </View>
            </TouchableOpacity>
          </View>
        )}

        {!activeBooking && (
          <View
            style={{ backgroundColor: colors.surfaceAlt, borderColor: colors.border, borderWidth: 1, borderRadius: 16 }}
            className="mt-8 items-center py-10"
          >
            <PassengerIcon size={36} color={colors.textTertiary} />
            <Text style={{ color: colors.textTertiary }} className="mt-3 text-sm">No recent trips</Text>
          </View>
        )}
      </ScrollView>

      <TouchableOpacity
        activeOpacity={0.9}
        onPress={handleBookNowPress}
        style={[
          styles.fab,
          {
            backgroundColor: colors.primary,
            bottom: FAB_BOTTOM,
            shadowColor: '#000',
          },
        ]}
        accessibilityRole="button"
        accessibilityLabel="Book Now"
      >
        <TricycleIcon size={22} color="#fff" />
        <Text className="text-base font-bold text-white">Book Now</Text>
      </TouchableOpacity>

      <IdentityNotVerifiedDialog
        visible={showVerificationDialog}
        onClose={() => setShowVerificationDialog(false)}
        needsResubmission={needsResubmission}
        onResubmit={handleResubmitPress}
      />

      <DashboardNotificationsDialog
        visible={showNotificationsDialog}
        title="Notifications"
        notifications={notifications}
        emptyMessage="No notifications yet."
        onClose={() => setShowNotificationsDialog(false)}
        onNotificationPress={handleNotificationPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: 20,
    zIndex: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderRadius: 999,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.22,
    shadowRadius: 8,
    elevation: 6,
  },
  heroCard: {
    borderRadius: 20,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 6,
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
