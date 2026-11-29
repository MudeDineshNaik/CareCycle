import { playTimerChime } from './timerAlert.js';

export function getNotificationPermissionStatus() {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  return Notification.permission; // 'default' | 'granted' | 'denied'
}

export async function requestBrowserNotificationPermission() {
  if (typeof window === 'undefined' || typeof Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    const result = await Notification.requestPermission();
    return result;
  } catch {
    return getNotificationPermissionStatus();
  }
}

export async function registerReminderServiceWorker() {
  if (
    typeof navigator === 'undefined' ||
    !('serviceWorker' in navigator)
  ) {
    return null;
  }
  try {
    const registration = await navigator.serviceWorker.register('/sw.js');
    return registration;
  } catch {
    return null;
  }
}

export async function showSystemNotification({
  title,
  body,
  tag,
  soundEnabled = true,
  swRegistration = null,
}) {
  if (soundEnabled) {
    playTimerChime();
  }

  if (getNotificationPermissionStatus() !== 'granted') {
    return false;
  }

  try {
    if (swRegistration && typeof swRegistration.showNotification === 'function') {
      await swRegistration.showNotification(title, {
        body,
        icon: '/favicon.svg',
        tag,
      });
      return true;
    }

    new Notification(title, { body, tag });
    return true;
  } catch {
    return false;
  }
}

