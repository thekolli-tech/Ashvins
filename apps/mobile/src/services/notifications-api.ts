import { Platform } from 'react-native';
import { getFirebaseAuth } from './firebase';
import { getNativeIdToken } from './native-phone-auth';

export type NotificationCategory =
  | 'appointments'
  | 'guardian'
  | 'pharmacy'
  | 'vault'
  | 'jiva'
  | 'account'
  | 'care_alerts';

export interface InAppNotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  safeBody: string;
  resourceType: string | null;
  resourceId: string | null;
  deepLink: string | null;
  readAt: string | null;
  createdAt: string;
}

export interface NotificationPreferences {
  appointmentsEnabled: boolean;
  guardianEnabled: boolean;
  pharmacyEnabled: boolean;
  vaultEnabled: boolean;
  jivaEnabled: boolean;
  accountEnabled: boolean;
  careAlertsEnabled: boolean;
  pushEnabled: boolean;
  inAppEnabled: boolean;
  quietHoursStart: string | null;
  quietHoursEnd: string | null;
  timezone: string;
}

const API_BASE = (
  process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://jiya-one-api.onrender.com/api/v1'
).replace(/\/+$/, '');

async function getBearer(): Promise<string> {
  const auth = getFirebaseAuth();
  const user = auth?.currentUser;
  const token = user
    ? await user.getIdToken()
    : Platform.OS !== 'web'
      ? await getNativeIdToken(false)
      : null;
  if (!token) {
    throw new Error('Please sign in to view your notifications.');
  }
  return token;
}

async function requestJson<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await getBearer();
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
      ...(init.headers ?? {}),
    },
  });
  const body = (await res.json().catch(() => ({}))) as { message?: string };
  if (!res.ok) {
    throw new Error(body.message ?? `Request failed (HTTP ${res.status}).`);
  }
  return body as T;
}

export function listInAppNotifications(params?: {
  limit?: number;
  offset?: number;
  category?: NotificationCategory;
  unreadOnly?: boolean;
}) {
  const q = new URLSearchParams();
  q.set('limit', String(params?.limit ?? 25));
  q.set('offset', String(params?.offset ?? 0));
  if (params?.category) q.set('category', params.category);
  if (params?.unreadOnly) q.set('unreadOnly', 'true');
  return requestJson<{ items: InAppNotificationItem[]; limit: number; offset: number }>(
    `/notifications?${q.toString()}`,
  );
}

export function fetchUnreadNotificationCount() {
  return requestJson<{ unreadCount: number }>('/notifications/unread-count');
}

export function markInAppNotificationRead(id: string) {
  return requestJson<{ id: string; readAt: string }>(`/notifications/${encodeURIComponent(id)}/read`, {
    method: 'POST',
  });
}

export function markAllInAppNotificationsRead() {
  return requestJson<{ updatedCount: number }>('/notifications/read-all', { method: 'POST' });
}

export function archiveInAppNotification(id: string) {
  return requestJson<{ archived: boolean; id: string }>(`/notifications/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
}

export function fetchNotificationPreferences() {
  return requestJson<NotificationPreferences>('/notifications/preferences');
}

export function saveNotificationPreferences(patch: Partial<NotificationPreferences>) {
  return requestJson<NotificationPreferences>('/notifications/preferences', {
    method: 'PUT',
    body: JSON.stringify(patch),
  });
}
