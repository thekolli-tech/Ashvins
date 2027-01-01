import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';
import { SkeletonBlock } from '../../src/components/Motion';
import {
  archiveInAppNotification,
  fetchNotificationPreferences,
  fetchUnreadNotificationCount,
  listInAppNotifications,
  markAllInAppNotificationsRead,
  markInAppNotificationRead,
  saveNotificationPreferences,
  type InAppNotificationItem,
  type NotificationCategory,
  type NotificationPreferences,
} from '../../src/services/notifications-api';
import { resolveNotificationTargetRoute } from '../../src/services/native-fcm';
import { useTheme } from '../../src/services/theme-context';

const CATEGORY_TABS: Array<{ id: NotificationCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'care_alerts', label: 'Care' },
  { id: 'appointments', label: 'Visits' },
  { id: 'guardian', label: 'Family' },
  { id: 'pharmacy', label: 'Pharmacy' },
  { id: 'vault', label: 'Vault' },
  { id: 'jiva', label: 'Jiva' },
  { id: 'account', label: 'Account' },
];

export default function NotificationsScreen() {
  const { theme } = useTheme();
  const [items, setItems] = useState<InAppNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [category, setCategory] = useState<NotificationCategory | 'all'>('all');
  const [unreadOnly, setUnreadOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showPrefs, setShowPrefs] = useState(false);
  const [prefs, setPrefs] = useState<NotificationPreferences | null>(null);
  const [quietStart, setQuietStart] = useState('');
  const [quietEnd, setQuietEnd] = useState('');
  const [savingPrefs, setSavingPrefs] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [listRes, countRes] = await Promise.all([
        listInAppNotifications({
          limit: 30,
          category: category === 'all' ? undefined : category,
          unreadOnly: unreadOnly || undefined,
        }),
        fetchUnreadNotificationCount(),
      ]);
      setItems(listRes.items);
      setUnreadCount(countRes.unreadCount);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load notifications right now. Please try again later.',
      );
    } finally {
      setLoading(false);
    }
  }, [category, unreadOnly]);

  useEffect(() => {
    void load();
  }, [load]);

  const togglePreferences = async () => {
    const next = !showPrefs;
    setShowPrefs(next);
    if (next && !prefs) {
      try {
        const p = await fetchNotificationPreferences();
        setPrefs(p);
        setQuietStart(p.quietHoursStart ?? '');
        setQuietEnd(p.quietHoursEnd ?? '');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to load preferences.');
      }
    }
  };

  const handleSavePrefs = async () => {
    if (!prefs || savingPrefs) return;
    setSavingPrefs(true);
    setError(null);
    try {
      const updated = await saveNotificationPreferences({
        pushEnabled: prefs.pushEnabled,
        inAppEnabled: prefs.inAppEnabled,
        appointmentsEnabled: prefs.appointmentsEnabled,
        guardianEnabled: prefs.guardianEnabled,
        pharmacyEnabled: prefs.pharmacyEnabled,
        vaultEnabled: prefs.vaultEnabled,
        jivaEnabled: prefs.jivaEnabled,
        accountEnabled: prefs.accountEnabled,
        careAlertsEnabled: prefs.careAlertsEnabled,
        quietHoursStart: quietStart.trim() ? quietStart.trim() : null,
        quietHoursEnd: quietEnd.trim() ? quietEnd.trim() : null,
      });
      setPrefs(updated);
      setShowPrefs(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to save preferences.');
    } finally {
      setSavingPrefs(false);
    }
  };

  const handleOpenItem = async (item: InAppNotificationItem) => {
    if (!item.readAt) {
      try {
        const res = await markInAppNotificationRead(item.id);
        setItems((prev) => prev.map((x) => (x.id === item.id ? { ...x, readAt: res.readAt } : x)));
        setUnreadCount((c) => Math.max(0, c - 1));
      } catch {
        // Still allow navigation
      }
    }
    const route = resolveNotificationTargetRoute(
      { data: { category: item.category, deepLink: item.deepLink ?? undefined } },
      'PATIENT',
    );
    router.push(route as Parameters<typeof router.push>[0]);
  };

  const handleArchive = async (id: string, wasUnread: boolean) => {
    try {
      await archiveInAppNotification(id);
      setItems((prev) => prev.filter((x) => x.id !== id));
      if (wasUnread) setUnreadCount((c) => Math.max(0, c - 1));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to archive notification.');
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await markAllInAppNotificationsRead();
      const nowIso = new Date().toISOString();
      setItems((prev) => prev.map((x) => ({ ...x, readAt: x.readAt ?? nowIso })));
      setUnreadCount(0);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to mark all as read.');
    }
  };

  return (
    <AppShell
      mode="patient"
      activeTab="home"
      title={`Notifications${unreadCount > 0 ? ` (${unreadCount})` : ''}`}
      subtitle="Lock-screen-private updates across visits, family, pharmacy, and care alerts."
      rightAction={
        <Pressable
          accessibilityRole="button"
          onPress={() => void togglePreferences()}
          style={[styles.chipBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
        >
          <Text style={[styles.chipBtnText, { color: theme.text }]}>
            {showPrefs ? 'Close' : 'Settings'}
          </Text>
        </Pressable>
      }
    >
      {showPrefs && prefs ? (
        <DepthCard style={styles.card}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>Notification preferences</Text>
          <Text style={[styles.note, { color: theme.textMuted }]}>
            Urgent care alerts and offline medicine alarms are never silenced by quiet hours.
          </Text>
          <View style={styles.rowWrap}>
            {(
              [
                ['pushEnabled', 'Push alerts'],
                ['inAppEnabled', 'In-app inbox'],
                ['appointmentsEnabled', 'Visits'],
                ['guardianEnabled', 'Family'],
                ['pharmacyEnabled', 'Pharmacy'],
                ['vaultEnabled', 'Vault'],
                ['jivaEnabled', 'Jiva'],
                ['accountEnabled', 'Account'],
              ] as const
            ).map(([key, label]) => {
              const active = prefs[key];
              return (
                <Pressable
                  key={key}
                  accessibilityRole="switch"
                  onPress={() => setPrefs((p) => (p ? { ...p, [key]: !p[key] } : p))}
                  style={[
                    styles.filterChip,
                    {
                      backgroundColor: active ? brandColors.pulseOrange : theme.surfaceAlt,
                      borderColor: active ? brandColors.pulseOrange : theme.border,
                    },
                  ]}
                >
                  <Text style={[styles.filterText, { color: active ? '#FFFFFF' : theme.text }]}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={[styles.label, { color: theme.text }]}>Quiet hours (24-hr HH:MM, optional)</Text>
          <View style={styles.quietRow}>
            <TextInput
              value={quietStart}
              onChangeText={setQuietStart}
              placeholder="22:00"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
            />
            <TextInput
              value={quietEnd}
              onChangeText={setQuietEnd}
              placeholder="07:00"
              placeholderTextColor={theme.textMuted}
              style={[styles.input, { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text }]}
            />
          </View>
          <Pressable
            disabled={savingPrefs}
            onPress={() => void handleSavePrefs()}
            style={styles.primaryBtn}
          >
            <Text style={styles.primaryBtnText}>{savingPrefs ? 'Saving…' : 'Save preferences'}</Text>
          </Pressable>
        </DepthCard>
      ) : null}

      <View style={styles.rowWrap}>
        {CATEGORY_TABS.map((tab) => {
          const active = category === tab.id;
          return (
            <Pressable
              key={tab.id}
              onPress={() => setCategory(tab.id)}
              style={[
                styles.filterChip,
                {
                  backgroundColor: active ? brandColors.pulseOrange : theme.surface,
                  borderColor: active ? brandColors.pulseOrange : theme.border,
                },
              ]}
            >
              <Text style={[styles.filterText, { color: active ? '#FFFFFF' : theme.textSecondary }]}>
                {tab.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.actionRow}>
        <Pressable
          onPress={() => setUnreadOnly((v) => !v)}
          style={[
            styles.chipBtn,
            {
              backgroundColor: unreadOnly ? brandColors.pulseOrange : theme.surface,
              borderColor: unreadOnly ? brandColors.pulseOrange : theme.border,
            },
          ]}
        >
          <Text style={[styles.chipBtnText, { color: unreadOnly ? '#FFFFFF' : theme.text }]}>
            {unreadOnly ? 'Unread only ✓' : 'Unread only'}
          </Text>
        </Pressable>
        {unreadCount > 0 ? (
          <Pressable
            onPress={() => void handleMarkAllRead()}
            style={[styles.chipBtn, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Text style={[styles.chipBtnText, { color: theme.text }]}>Mark all read</Text>
          </Pressable>
        ) : null}
      </View>

      {error ? (
        <DepthCard style={styles.card}>
          <Text style={{ color: '#DC2626', fontFamily: fontFamilies.sans, fontSize: 13 }}>
            {error}
          </Text>
        </DepthCard>
      ) : null}

      {loading ? (
        <View style={{ gap: 10 }}>
          <SkeletonBlock height={76} />
          <SkeletonBlock height={76} />
        </View>
      ) : items.length === 0 ? (
        <DepthCard style={styles.card}>
          <Text style={[styles.cardTitle, { color: theme.text }]}>You&apos;re all caught up</Text>
          <Text style={[styles.note, { color: theme.textMuted }]}>
            No notifications match this filter yet.
          </Text>
        </DepthCard>
      ) : (
        <View style={{ gap: 10 }}>
          {items.map((item) => {
            const unread = !item.readAt;
            return (
              <DepthCard
                key={item.id}
                onPress={() => void handleOpenItem(item)}
                style={
                  unread
                    ? { ...styles.card, borderColor: brandColors.pulseOrange, borderWidth: 1.5 }
                    : styles.card
                }
              >
                <View style={styles.itemTop}>
                  <StatusPill label={item.category.replace('_', ' ')} tone={unread ? 'accent' : 'neutral'} />
                  <Pressable onPress={() => void handleArchive(item.id, unread)}>
                    <Text style={[styles.archiveText, { color: theme.textMuted }]}>Archive</Text>
                  </Pressable>
                </View>
                <Text style={[styles.cardTitle, { color: theme.text }]}>{item.title}</Text>
                <Text style={[styles.note, { color: theme.textSecondary }]}>{item.safeBody}</Text>
              </DepthCard>
            );
          })}
        </View>
      )}
    </AppShell>
  );
}

const styles = StyleSheet.create({
  card: { gap: 8 },
  cardTitle: { fontFamily: fontFamilies.display, fontWeight: '700', fontSize: 16 },
  note: { fontFamily: fontFamilies.sans, fontSize: 13, lineHeight: 19 },
  label: { fontFamily: fontFamilies.sans, fontWeight: '600', fontSize: 13, marginTop: 4 },
  rowWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  quietRow: { flexDirection: 'row', gap: 10 },
  filterChip: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  filterText: { fontFamily: fontFamilies.sans, fontWeight: '600', fontSize: 12 },
  chipBtn: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  chipBtnText: { fontFamily: fontFamilies.sans, fontWeight: '600', fontSize: 12 },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontFamily: fontFamilies.sans,
    fontSize: 14,
  },
  primaryBtn: {
    backgroundColor: brandColors.pulseOrange,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    marginTop: 4,
  },
  primaryBtnText: { color: '#FFFFFF', fontFamily: fontFamilies.sans, fontWeight: '700', fontSize: 14 },
  itemTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  archiveText: { fontFamily: fontFamilies.sans, fontWeight: '600', fontSize: 12 },
});
