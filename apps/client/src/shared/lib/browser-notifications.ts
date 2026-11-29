export type BrowserNotificationPermission = NotificationPermission | 'unsupported';

export function browserNotificationsSupported(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function browserNotificationPermission(): BrowserNotificationPermission {
  return browserNotificationsSupported() ? Notification.permission : 'unsupported';
}

export async function requestBrowserNotifications(): Promise<BrowserNotificationPermission> {
  if (!browserNotificationsSupported()) return 'unsupported';
  return Notification.requestPermission();
}

export function showBrowserNotification(title: string, body: string): void {
  if (browserNotificationsSupported() && Notification.permission === 'granted') {
    new Notification(title, { body });
  }
}
