import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const SESSION_META_KEY = 'ghealth_session_meta';
const DEVICE_ID_KEY = 'ghealth_device_id';

export interface StoredSessionMeta {
  userId: string;
  role: string;
  onboardingCompleted: boolean;
  fullName?: string;
  phone?: string;
}

const webMemoryStore = new Map<string, string>();

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === 'web') {
    webMemoryStore.set(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value);
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    return webMemoryStore.get(key) ?? null;
  }
  return SecureStore.getItemAsync(key);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    webMemoryStore.delete(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

export async function saveSessionMeta(meta: StoredSessionMeta): Promise<void> {
  await setItem(SESSION_META_KEY, JSON.stringify(meta));
}

export async function getSessionMeta(): Promise<StoredSessionMeta | null> {
  const raw = await getItem(SESSION_META_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredSessionMeta;
  } catch {
    return null;
  }
}

export async function clearSessionMeta(): Promise<void> {
  await deleteItem(SESSION_META_KEY);
}

export async function getOrCreateDeviceId(): Promise<string> {
  const existing = await getItem(DEVICE_ID_KEY);
  if (existing) return existing;
  const generated = `${Platform.OS}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  await setItem(DEVICE_ID_KEY, generated);
  return generated;
}
