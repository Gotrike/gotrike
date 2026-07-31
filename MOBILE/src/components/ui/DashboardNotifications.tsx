import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '../../theme/useTheme';
import Dialog from './Dialog';
import { BellIcon } from './Icons';
import { AppNotification } from '../../types/notification';
import { toReadableDate } from '../../utils/helpers';

function getNotificationAccent(
  notification: AppNotification,
  colors: { surfaceAlt: string; border: string; error: string; primary: string; textTertiary: string },
) {
  const isRejected =
    notification.type === 'id_verification_rejected' ||
    notification.type?.endsWith('_rejected') === true;

  if (isRejected) {
    return {
      backgroundColor: notification.is_read ? colors.surfaceAlt : colors.error + '12',
      borderColor: notification.is_read ? colors.border : colors.error + '40',
      dotColor: colors.error,
      iconColor: notification.is_read ? colors.textTertiary : colors.error,
    };
  }

  return {
    backgroundColor: notification.is_read ? colors.surfaceAlt : colors.primary + '10',
    borderColor: notification.is_read ? colors.border : colors.primary + '40',
    dotColor: colors.primary,
    iconColor: notification.is_read ? colors.textTertiary : colors.primary,
  };
}

interface DashboardNotificationsDialogProps {
  visible: boolean;
  title?: string;
  notifications: AppNotification[];
  emptyMessage?: string;
  onClose: () => void;
  onNotificationPress?: (notification: AppNotification) => void;
}

export function DashboardNotificationBell({
  count,
  onPress,
  iconColor,
  badgeBorderColor,
}: {
  count: number;
  onPress: () => void;
  iconColor: string;
  badgeBorderColor: string;
}) {
  const { colors } = useTheme();

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.85}
      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
      style={{ position: 'relative' }}
      accessibilityRole="button"
      accessibilityLabel="Notifications"
    >
      <BellIcon size={26} color={iconColor} />
      {count > 0 && (
        <View
          style={{
            position: 'absolute',
            top: -4,
            right: -6,
            minWidth: 18,
            height: 18,
            borderRadius: 9,
            backgroundColor: colors.error,
            alignItems: 'center',
            justifyContent: 'center',
            paddingHorizontal: 4,
            borderWidth: 2,
            borderColor: badgeBorderColor,
          }}
        >
          <Text style={{ color: '#fff', fontSize: 10, fontWeight: '700' }}>
            {count > 9 ? '9+' : count}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
}

export default function DashboardNotificationsDialog({
  visible,
  title = 'Notifications',
  notifications,
  emptyMessage = 'No notifications yet.',
  onClose,
  onNotificationPress,
}: DashboardNotificationsDialogProps) {
  const { colors } = useTheme();

  return (
    <Dialog visible={visible} title={title} onClose={onClose}>
      {notifications.length === 0 ? (
        <View className="items-center py-8">
          <BellIcon size={36} color={colors.textTertiary} />
          <Text style={{ color: colors.textSecondary }} className="mt-3 text-center text-sm">
            {emptyMessage}
          </Text>
        </View>
      ) : (
        <View className="gap-2.5 pb-2">
          {notifications.map((notification) => {
            const accent = getNotificationAccent(notification, colors);
            return (
            <TouchableOpacity
              key={notification.id}
              activeOpacity={0.85}
              onPress={() => onNotificationPress?.(notification)}
              style={{
                backgroundColor: accent.backgroundColor,
                borderColor: accent.borderColor,
                borderWidth: 1,
              }}
              className="rounded-2xl px-4 py-3"
            >
              <View className="flex-row items-start gap-2">
                {!notification.is_read && (
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: accent.dotColor,
                      marginTop: 5,
                    }}
                  />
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
                <BellIcon size={16} color={accent.iconColor} />
              </View>
            </TouchableOpacity>
            );
          })}
        </View>
      )}
    </Dialog>
  );
}
