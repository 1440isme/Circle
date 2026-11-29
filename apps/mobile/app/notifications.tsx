import React, { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { MobileNotificationCenterModal } from '../src/components/notifications/MobileNotificationCenterModal';
import { getUnreadCountApi } from '../src/services/notifications.service';

export default function NotificationsScreen() {
  const router = useRouter();
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    let isMounted = true;
    getUnreadCountApi()
      .then((res) => {
        if (isMounted && res.success && res.data) {
          setUnreadCount(res.data.unreadCount);
        }
      })
      .catch((error) => {
        console.error('Failed to load unread notification count:', error);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const closeNotifications = () => {
    if (router.canGoBack()) {
      router.back();
      return;
    }
    router.replace('/(tabs)' as any);
  };

  return (
    <MobileNotificationCenterModal
      visible
      presentation="screen"
      onClose={closeNotifications}
      unreadCount={unreadCount}
      onUnreadCountChange={setUnreadCount}
    />
  );
}
