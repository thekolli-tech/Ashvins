import { Platform } from 'react-native';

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
const seenMessageIds = new Set<string>();
const MAX_SEEN_IDS = 100;
let backgroundHandlerRegistered = false;

function getNativeMessagingFactory(): MessagingFactory | null {
  if (Platform.OS === 'web') return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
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

export function resolveNotificationTargetRoute(
  message: FcmRemoteMessage,
  userRole: string | undefined,
): '/(patient)/today' | '/(guardian)/home' {
  const type = String(message.data?.type ?? '').toLowerCase();
  if (type === 'escalation' || userRole === 'GUARDIAN') {
    return '/(guardian)/home';
  }
  return '/(patient)/today';
}

export async function requestFcmPermission(): Promise<boolean> {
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

  await params.registerFn({
    deviceId: params.deviceId,
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    appVersion: params.appVersion,
    pushToken: token,
  });
  lastRegisteredKey = dedupeKey;
  return { registered: true, skippedDuplicate: false };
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
