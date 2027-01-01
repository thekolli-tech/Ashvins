import { PermissionsAndroid, Platform } from 'react-native';

export interface FcmRemoteMessage {
  messageId?: string;
  notification?: {
    title?: string;
    body?: string;
  };
  data?: Record<string, unknown>;
}

interface NativeMessagingInstance {
  requestPermission: () => Promise<number>;
  getToken: () => Promise<string>;
  onTokenRefresh: (listener: (token: string) => void) => () => void;
  onMessage: (listener: (message: FcmRemoteMessage) => void) => () => void;
  onNotificationOpenedApp: (listener: (message: FcmRemoteMessage) => void) => () => void;
  getInitialNotification: () => Promise<FcmRemoteMessage | null>;
  setBackgroundMessageHandler: (handler: (message: FcmRemoteMessage) => Promise<void>) => void;
}

type MessagingFactory = () => NativeMessagingInstance;

let lastRegisteredKey: string | null = null;
let inFlightKey: string | null = null;
let inFlightPromise: Promise<{ registered: boolean; skippedDuplicate: boolean }> | null = null;
let androidPermissionDenied = false;
const seenMessageIds = new Set<string>();
const MAX_SEEN_IDS = 100;
let backgroundHandlerRegistered = false;

function getNativeMessagingFactory(): MessagingFactory | null {
  if (Platform.OS === 'web') return null;
  try {
    const mod = require('@react-native-firebase/messaging') as {
      default?: MessagingFactory;
    };
    const factory = typeof mod === 'function' ? (mod as unknown as MessagingFactory) : mod?.default;
    return typeof factory === 'function' ? factory : null;
  } catch {
    return null;
  }
}

export function isNativeFcmAvailable(): boolean {
  return getNativeMessagingFactory() !== null;
}

export function resetFcmRegistrationCache(): void {
  lastRegisteredKey = null;
  inFlightKey = null;
  inFlightPromise = null;
  androidPermissionDenied = false;
  seenMessageIds.clear();
}

export function isDuplicateFcmMessage(messageId?: string): boolean {
  if (!messageId) return false;
  if (seenMessageIds.has(messageId)) return true;
  if (seenMessageIds.size >= MAX_SEEN_IDS) {
    const oldest = seenMessageIds.values().next().value;
    if (oldest) seenMessageIds.delete(oldest);
  }
  seenMessageIds.add(messageId);
  return false;
}

export type NotificationTargetRoute =
  | '/(patient)/today'
  | '/(patient)/appointments'
  | '/(patient)/medicines'
  | '/(patient)/vault'
  | '/(patient)/skydive'
  | '/(patient)/help'
  | '/(patient)/notifications'
  | '/(guardian)/home';

const ALLOWED_DEEP_LINKS = new Set<NotificationTargetRoute>([
  '/(patient)/today',
  '/(patient)/appointments',
  '/(patient)/medicines',
  '/(patient)/vault',
  '/(patient)/skydive',
  '/(patient)/help',
  '/(patient)/notifications',
  '/(guardian)/home',
]);

export function resolveNotificationTargetRoute(
  message: FcmRemoteMessage,
  userRole: string | undefined,
): NotificationTargetRoute {
  const deepLink = String(message.data?.deepLink ?? '').trim() as NotificationTargetRoute;
  if (ALLOWED_DEEP_LINKS.has(deepLink)) {
    return deepLink;
  }

  const category = String(message.data?.category ?? '').toLowerCase();
  if (category === 'appointments') return '/(patient)/appointments';
  if (category === 'pharmacy') return '/(patient)/medicines';
  if (category === 'vault') return '/(patient)/vault';
  if (category === 'jiva') return '/(patient)/skydive';
  if (category === 'account') return '/(patient)/help';
  if (category === 'guardian') return '/(guardian)/home';
  if (category === 'care_alerts') {
    return userRole === 'GUARDIAN' ? '/(guardian)/home' : '/(patient)/today';
  }

  const type = String(message.data?.type ?? '').toLowerCase();
  if (type === 'escalation' || userRole === 'GUARDIAN') {
    return '/(guardian)/home';
  }
  return '/(patient)/today';
}

export type NotificationPermissionOutcome = 'granted' | 'denied' | 'never_ask_again';

/**
 * Requests notification permission accurately across Android <13, Android 13+ (API 33+),
 * and iOS without repeatedly re-prompting users who have denied or permanently denied it.
 */
export async function requestAndroidNotificationPermission(): Promise<NotificationPermissionOutcome> {
  if (Platform.OS !== 'android') return 'granted';
  const apiLevel = Number(Platform.Version ?? 0);
  if (!Number.isFinite(apiLevel) || apiLevel < 33) {
    return 'granted';
  }

  const permission = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (!permission) return 'granted';
  const alreadyGranted = await PermissionsAndroid.check(permission).catch(() => false);
  if (alreadyGranted) {
    androidPermissionDenied = false;
    return 'granted';
  }
  if (androidPermissionDenied) {
    return 'denied';
  }

  const result = await PermissionsAndroid.request(permission).catch(
    () => PermissionsAndroid.RESULTS.DENIED,
  );
  if (result === PermissionsAndroid.RESULTS.GRANTED) {
    androidPermissionDenied = false;
    return 'granted';
  }
  androidPermissionDenied = true;
  if (result === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) {
    return 'never_ask_again';
  }
  return 'denied';
}

export async function requestFcmPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    const androidOutcome = await requestAndroidNotificationPermission();
    if (androidOutcome !== 'granted') {
      return false;
    }
  }
  const factory = getNativeMessagingFactory();
  if (!factory) return false;
  try {
    // Firebase Messaging AuthorizationStatus: AUTHORIZED = 1, PROVISIONAL = 2
    const status = await factory().requestPermission();
    return status === 1 || status === 2;
  } catch {
    return false;
  }
}

export async function getNativeFcmToken(): Promise<string | null> {
  const factory = getNativeMessagingFactory();
  if (!factory) return null;
  try {
    const token = await factory().getToken();
    return token && token.trim().length >= 20 ? token.trim() : null;
  } catch {
    return null;
  }
}

export async function registerFcmDeviceToken(params: {
  userId: string;
  deviceId: string;
  appVersion: string;
  registerFn: (body: {
    deviceId: string;
    platform: 'android' | 'ios' | 'web';
    appVersion?: string;
    pushToken?: string;
  }) => Promise<unknown>;
  tokenOverride?: string;
}): Promise<{ registered: boolean; skippedDuplicate: boolean }> {
  if (Platform.OS === 'web' && !params.tokenOverride) {
    return { registered: false, skippedDuplicate: false };
  }

  const token = params.tokenOverride ?? (await getNativeFcmToken());
  if (!token) {
    return { registered: false, skippedDuplicate: false };
  }

  const dedupeKey = `${params.userId}:${params.deviceId}:${token}`;
  if (lastRegisteredKey === dedupeKey) {
    return { registered: false, skippedDuplicate: true };
  }
  // In-flight guard set BEFORE awaiting registerFn to prevent concurrent duplicate POST /devices/register.
  if (inFlightKey === dedupeKey && inFlightPromise) {
    await inFlightPromise;
    return { registered: false, skippedDuplicate: true };
  }

  inFlightKey = dedupeKey;
  inFlightPromise = (async () => {
    await params.registerFn({
      deviceId: params.deviceId,
      platform: Platform.OS === 'ios' ? 'ios' : 'android',
      appVersion: params.appVersion,
      pushToken: token,
    });
    lastRegisteredKey = dedupeKey;
    return { registered: true, skippedDuplicate: false };
  })();

  try {
    return await inFlightPromise;
  } finally {
    if (inFlightKey === dedupeKey) {
      inFlightKey = null;
      inFlightPromise = null;
    }
  }
}

export function registerFcmBackgroundHandler(): void {
  if (backgroundHandlerRegistered) return;
  const factory = getNativeMessagingFactory();
  if (!factory) return;
  try {
    factory().setBackgroundMessageHandler(async (message) => {
      // Lock-screen notifications are displayed by Android using FCM's generic payload.
      // Never log device tokens or patient health data here.
      isDuplicateFcmMessage(message.messageId);
    });
    backgroundHandlerRegistered = true;
  } catch {
    // Never crash startup if messaging native module is unavailable.
  }
}

export function subscribeFcmTokenRefresh(onToken: (token: string) => void): () => void {
  const factory = getNativeMessagingFactory();
  if (!factory) return () => undefined;
  try {
    return factory().onTokenRefresh((token) => {
      if (token && token.trim().length >= 20) {
        onToken(token.trim());
      }
    });
  } catch {
    return () => undefined;
  }
}

export function subscribeFcmForegroundMessages(
  onMessage: (message: FcmRemoteMessage) => void,
): () => void {
  const factory = getNativeMessagingFactory();
  if (!factory) return () => undefined;
  try {
    return factory().onMessage((message) => {
      if (isDuplicateFcmMessage(message.messageId)) return;
      onMessage(message);
    });
  } catch {
    return () => undefined;
  }
}

export function subscribeFcmNotificationOpened(
  onOpen: (message: FcmRemoteMessage) => void,
): () => void {
  const factory = getNativeMessagingFactory();
  if (!factory) return () => undefined;
  try {
    const messaging = factory();
    const unsub = messaging.onNotificationOpenedApp((message) => {
      if (isDuplicateFcmMessage(message.messageId)) return;
      onOpen(message);
    });
    void messaging
      .getInitialNotification()
      .then((initial) => {
        if (initial && !isDuplicateFcmMessage(initial.messageId)) {
          onOpen(initial);
        }
      })
      .catch(() => undefined);
    return unsub;
  } catch {
    return () => undefined;
  }
}
