import type { NotificationCategory } from './notification-outbox.service';

export interface SafePushPayload {
  title: 'Jiya One';
  body: string;
  channelId: string;
  data: {
    category: NotificationCategory;
    deepLink: string;
    resourceType?: string;
    resourceId?: string;
    eventId?: string;
  };
}

const CHANNEL_MAP: Record<NotificationCategory, { channelId: string; safeBody: string; defaultLink: string }> = {
  appointments: {
    channelId: 'appointments',
    safeBody: 'You have an appointment update. Open Jiya One to view details.',
    defaultLink: '/(patient)/appointments',
  },
  guardian: {
    channelId: 'guardian',
    safeBody: 'You have a family care update. Open Jiya One to view details.',
    defaultLink: '/(guardian)/home',
  },
  pharmacy: {
    channelId: 'pharmacy',
    safeBody: 'You have a pharmacy refill update. Open Jiya One to view details.',
    defaultLink: '/(patient)/medicines',
  },
  vault: {
    channelId: 'vault',
    safeBody: 'You have a Health Vault sharing update. Open Jiya One to view details.',
    defaultLink: '/(patient)/vault',
  },
  jiva: {
    channelId: 'jiva',
    safeBody: 'You have a message from Jiva. Open Jiya One to view details.',
    defaultLink: '/(patient)/skydive',
  },
  account: {
    channelId: 'account',
    safeBody: 'You have an account notice. Open Jiya One to review.',
    defaultLink: '/(patient)/help',
  },
  care_alerts: {
    channelId: 'care_alerts',
    safeBody: 'You have a scheduled care check-in alert. Open Jiya One to view details.',
    defaultLink: '/(patient)/today',
  },
};

/**
 * Builds Android-compatible, lock-screen-safe FCM push payloads.
 * Strictly forbids PHI (medicine names, dosages, diagnoses, patient names).
 */
export function buildSafeCategoryPushPayload(params: {
  category: NotificationCategory;
  resourceType?: string;
  resourceId?: string;
  eventId?: string;
  deepLink?: string;
}): SafePushPayload {
  const cfg = CHANNEL_MAP[params.category];
  return {
    title: 'Jiya One',
    body: cfg.safeBody,
    channelId: cfg.channelId,
    data: {
      category: params.category,
      deepLink: params.deepLink ?? cfg.defaultLink,
      ...(params.resourceType ? { resourceType: params.resourceType } : {}),
      ...(params.resourceId ? { resourceId: params.resourceId } : {}),
      ...(params.eventId ? { eventId: params.eventId } : {}),
    },
  };
}
