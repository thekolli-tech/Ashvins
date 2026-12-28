import React from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from 'react-native';
import { router } from 'expo-router';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { useTheme } from '../services/theme-context';
import { JivaChatWidget } from './JivaChatWidget';

export type ShellMode = 'patient' | 'guardian';

interface TabItem {
  key: string;
  label: string;
  route: string;
}

const PATIENT_TABS: TabItem[] = [
  { key: 'home', label: 'Home', route: '/(patient)/home' },
  { key: 'today', label: 'Today', route: '/(patient)/today' },
  { key: 'medicines', label: 'Meds', route: '/(patient)/medicines' },
  { key: 'appointments', label: 'Visits', route: '/(patient)/appointments' },
  { key: 'vault', label: 'Vault', route: '/(patient)/vault' },
];

const GUARDIAN_TABS: TabItem[] = [
  { key: 'home', label: 'Home', route: '/(guardian)/home' },
  { key: 'care-plan', label: 'Plan', route: '/(guardian)/care-plan' },
  { key: 'checkins', label: 'Checks', route: '/(guardian)/checkins' },
  { key: 'invitations', label: 'Invites', route: '/(guardian)/invitations' },
  { key: 'settings', label: 'More', route: '/(guardian)/settings' },
];

interface AppShellProps {
  mode: ShellMode;
  activeTab: string;
  title: string;
  subtitle?: string;
  showJiva?: boolean;
  rightAction?: React.ReactNode;
  children: React.ReactNode;
}

export function AppShell({
  mode,
  activeTab,
  title,
  subtitle,
  showJiva = true,
  rightAction,
  children,
}: AppShellProps) {
  const { theme, isDark, toggleTheme } = useTheme();
  const tabs = mode === 'patient' ? PATIENT_TABS : GUARDIAN_TABS;

  const elevatedNavWeb =
    Platform.OS === 'web'
      ? ({
          backdropFilter: 'blur(14px)',
          boxShadow: isDark
            ? '0 10px 30px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,255,255,0.06)'
            : '0 10px 28px rgba(15,17,21,0.06), inset 0 1px 0 rgba(255,255,255,0.9)',
        } as unknown as object)
      : undefined;

  return (
    <View style={[styles.root, { backgroundColor: theme.bg }]}>
      {/* Sticky Top Header */}
      <View
        style={[
          styles.header,
          {
            backgroundColor: isDark ? 'rgba(11, 13, 18, 0.88)' : 'rgba(246, 247, 249, 0.88)',
            borderBottomColor: theme.border,
          },
        ]}
      >
        <View style={styles.headerInner}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Jiya One home"
            onPress={() => router.replace(mode === 'patient' ? '/(patient)/home' : '/(guardian)/home')}
            style={styles.brandRow}
          >
            <Image
              source={require('../../assets/jiya-one-icon-transparent.png')}
              style={styles.brandIcon}
              resizeMode="contain"
            />
            <Text style={[styles.modePill, { color: theme.textMuted, backgroundColor: theme.surface, borderColor: theme.border }]}>
              {mode === 'patient' ? 'Patient' : 'Guardian'}
            </Text>
          </Pressable>

          <View style={styles.headerRight}>
            {rightAction}
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              onPress={toggleTheme}
              style={[styles.iconChip, { backgroundColor: theme.surface, borderColor: theme.border }]}
            >
              <Text style={[styles.iconChipText, { color: theme.text }]}>{isDark ? '☀' : '☾'}</Text>
            </Pressable>
          </View>
        </View>
      </View>

      {/* Main Scrollable Content */}
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View style={styles.titleBlock}>
            <Text style={[styles.pageTitle, { color: theme.text }]}>{title}</Text>
            {subtitle ? (
              <Text style={[styles.pageSubtitle, { color: theme.textSecondary }]}>{subtitle}</Text>
            ) : null}
          </View>

          {children}
        </View>
      </ScrollView>

      {/* Subtle 3D Floating Pill Tab Bar */}
      <View style={styles.tabBarWrap} pointerEvents="box-none">
        <View
          style={[
            styles.tabBar,
            {
              backgroundColor: isDark ? 'rgba(20, 24, 33, 0.94)' : 'rgba(255, 255, 255, 0.94)',
              borderColor: theme.border,
            },
            elevatedNavWeb,
          ]}
        >
          {tabs.map((tab) => {
            const active = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: active }}
                onPress={() => router.replace(tab.route as never)}
                style={(state) => {
                  const hovered = Boolean((state as { hovered?: boolean }).hovered);
                  return [
                    styles.tabItem,
                    active && [
                      styles.tabItemActive,
                      Platform.OS === 'web'
                        ? ({
                            backgroundImage: 'linear-gradient(180deg, #FF7A1A 0%, #FF6B00 100%)',
                            boxShadow: '0 4px 12px rgba(255,107,0,0.28), inset 0 1px 0 rgba(255,255,255,0.28)',
                          } as unknown as object)
                        : undefined,
                    ],
                    !active && hovered && Platform.OS === 'web'
                      ? ({ backgroundColor: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(15,17,21,0.04)' } as unknown as object)
                      : undefined,
                  ];
                }}
              >
                <Text
                  numberOfLines={1}
                  style={[
                    styles.tabLabel,
                    { color: active ? '#FFFFFF' : theme.textSecondary },
                  ]}
                >
                  {tab.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {showJiva ? <JivaChatWidget /> : null}
    </View>
  );
}

interface DepthCardProps {
  children: React.ReactNode;
  style?: ViewStyle;
  onPress?: () => void;
  accent?: boolean;
}

export function DepthCard({ children, style, onPress, accent }: DepthCardProps) {
  const { theme, isDark } = useTheme();

  const surfaceWeb = (hovered: boolean) =>
    Platform.OS === 'web'
      ? ({
          transition: 'transform 180ms ease, box-shadow 180ms ease, border-color 180ms ease',
          transform: hovered && onPress ? 'translateY(-1.5px)' : 'translateY(0px)',
          boxShadow: accent
            ? '0 10px 24px rgba(255, 107, 0, 0.24), inset 0 1px 0 rgba(255,255,255,0.22)'
            : isDark
              ? hovered && onPress
                ? '0 14px 28px rgba(0,0,0,0.48), inset 0 1px 0 rgba(255,255,255,0.07)'
                : '0 6px 18px rgba(0,0,0,0.32), inset 0 1px 0 rgba(255,255,255,0.05)'
              : hovered && onPress
                ? '0 12px 26px rgba(15,17,21,0.08), inset 0 1px 0 rgba(255,255,255,0.95)'
                : '0 4px 14px rgba(15,17,21,0.045), inset 0 1px 0 rgba(255,255,255,0.9)',
        } as unknown as object)
      : undefined;

  const baseStyle: ViewStyle[] = [
    styles.card,
    {
      backgroundColor: accent ? brandColors.pulseOrange : theme.surface,
      borderColor: accent ? brandColors.pulseOrange : theme.border,
    },
    ...(style ? [style] : []),
  ];

  if (onPress) {
    return (
      <Pressable
        accessibilityRole="button"
        onPress={onPress}
        style={(state) => {
          const { pressed } = state;
          const hovered = Boolean((state as { hovered?: boolean }).hovered);
          return [
            ...baseStyle,
            surfaceWeb(hovered),
            pressed && { opacity: 0.94 },
          ];
        }}
      >
        {children}
      </Pressable>
    );
  }

  return <View style={[...baseStyle, surfaceWeb(false)]}>{children}</View>;
}

export function StatusPill({
  label,
  tone = 'neutral',
}: {
  label: string;
  tone?: 'neutral' | 'success' | 'warning' | 'danger' | 'accent';
}) {
  const { isDark } = useTheme();
  const colors = {
    neutral: { bg: isDark ? '#1F2633' : '#F3F4F6', fg: isDark ? '#C0C7D6' : '#4B5563' },
    success: { bg: isDark ? 'rgba(16,185,129,0.16)' : '#ECFDF5', fg: isDark ? '#6EE7B7' : '#047857' },
    warning: { bg: isDark ? 'rgba(245,158,11,0.16)' : '#FFFBEB', fg: isDark ? '#FCD34D' : '#B45309' },
    danger: { bg: isDark ? 'rgba(239,68,68,0.16)' : '#FEF2F2', fg: isDark ? '#FCA5A5' : '#B91C1C' },
    accent: { bg: isDark ? 'rgba(255,107,0,0.16)' : '#FFF5EC', fg: isDark ? '#FF9B52' : '#C2410C' },
  }[tone];

  return (
    <View style={[styles.pill, { backgroundColor: colors.bg }]}>
      <Text style={[styles.pillText, { color: colors.fg }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  header: {
    width: '100%',
    borderBottomWidth: 1,
    zIndex: 20,
  },
  headerInner: {
    width: '100%',
    maxWidth: 960,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  brandIcon: {
    width: 32,
    height: 32,
  },
  modePill: {
    fontFamily: fontFamilies.display,
    fontSize: 11.5,
    fontWeight: '600',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    borderWidth: 1,
    overflow: 'hidden',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconChip: {
    width: 36,
    height: 36,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconChipText: {
    fontSize: 14,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 156,
  },
  container: {
    width: '100%',
    maxWidth: 920,
    alignSelf: 'center',
    gap: 16,
  },
  titleBlock: {
    marginBottom: 4,
  },
  pageTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  pageSubtitle: {
    fontFamily: fontFamilies.sans,
    fontSize: 14.5,
    marginTop: 4,
    lineHeight: 21,
  },
  card: {
    borderRadius: 20,
    borderWidth: 1,
    padding: 18,
    shadowColor: '#0F1115',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 3,
  },
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
  },
  pillText: {
    fontFamily: fontFamilies.display,
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  tabBarWrap: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 18,
    alignItems: 'center',
    paddingHorizontal: 16,
    zIndex: 30,
  },
  tabBar: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 999,
    borderWidth: 1,
    padding: 5,
    gap: 4,
    maxWidth: 520,
    width: '100%',
    justifyContent: 'space-between',
  },
  tabItem: {
    flex: 1,
    minHeight: 40,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  tabItemActive: {
    backgroundColor: brandColors.pulseOrange,
  },
  tabLabel: {
    fontFamily: fontFamilies.display,
    fontSize: 12,
    fontWeight: '600',
  },
});
