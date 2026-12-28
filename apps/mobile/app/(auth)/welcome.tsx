import { useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, fontFamilies, spacing } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import { PulseBackdrop } from '../../src/components/PulseBackdrop';
import { JivaChatWidget } from '../../src/components/JivaChatWidget';
import { useTheme } from '../../src/services/theme-context';

export default function WelcomeScreen() {
  const t = getMessages('en');
  const { theme, isDark, toggleTheme } = useTheme();
  const [consentOpen, setConsentOpen] = useState(false);

  const webSceneStyle =
    Platform.OS === 'web'
      ? ({
          backgroundImage: isDark
            ? 'radial-gradient(680px circle at 50% 50%, rgba(255, 107, 0, 0.08), transparent 62%)'
            : 'radial-gradient(680px circle at 50% 50%, rgba(255, 107, 0, 0.045), transparent 62%)',
        } as unknown as object)
      : undefined;

  return (
    <View style={[styles.scene, { backgroundColor: theme.bg }, webSceneStyle]}>
      {/* Orange ECG pulse meter sweeping across the background */}
      <PulseBackdrop />

      {/* Top Navigation Bar */}
      <View style={styles.topNav}>
        <Image
          source={require('../../assets/jiya-one-icon-transparent.png')}
          style={styles.navIcon}
          resizeMode="contain"
          accessibilityLabel="Jiya One"
        />

        <View style={styles.navActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
            onPress={toggleTheme}
            style={(state) => {
              const { pressed } = state;
              const hovered = Boolean((state as { hovered?: boolean }).hovered);
              return [
                styles.themeBtn,
                {
                  backgroundColor: theme.surface,
                  borderColor: theme.border,
                },
                pressed && styles.pressed,
                Platform.OS === 'web'
                  ? ({
                      transition: 'transform 160ms ease, border-color 160ms ease',
                      transform: hovered ? 'translateY(-1px)' : 'translateY(0px)',
                    } as unknown as object)
                  : undefined,
              ];
            }}
          >
            <Text style={[styles.themeIcon, { color: theme.text }]}>
              {isDark ? '☀' : '☾'}
            </Text>
            <Text style={[styles.themeLabel, { color: theme.textSecondary }]}>
              {isDark ? 'Light' : 'Dark'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => setConsentOpen(true)}
            style={(state) => {
              const { pressed } = state;
              const hovered = Boolean((state as { hovered?: boolean }).hovered);
              return [
                styles.navAuthBtn,
                pressed && styles.navAuthBtnPressed,
                Platform.OS === 'web'
                  ? ({
                      transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 180ms ease',
                      transform: pressed ? 'scale(0.98)' : hovered ? 'translateY(-1px)' : 'translateY(0px)',
                      backgroundImage: 'linear-gradient(180deg, #FF7A1A 0%, #FF6B00 100%)',
                      boxShadow: hovered
                        ? '0 8px 20px rgba(255, 107, 0, 0.24)'
                        : '0 4px 12px rgba(255, 107, 0, 0.16)',
                    } as unknown as object)
                  : undefined,
              ];
            }}
          >
            <Text style={styles.navAuthBtnText}>Login / Sign up</Text>
          </Pressable>
        </View>
      </View>

      {/* Pure centered transparent Jiya One logo */}
      <View style={styles.centerStage}>
        <Image
          source={require('../../assets/jiya-one-logo-transparent.png')}
          style={[
            styles.logo,
            isDark && Platform.OS === 'web'
              ? ({
                  filter: 'drop-shadow(0 6px 24px rgba(255, 107, 0, 0.18))',
                } as unknown as object)
              : undefined,
          ]}
          resizeMode="contain"
          accessibilityLabel="Jiya One powered by Genemax"
        />
      </View>

      {/* Interactive Jiva AI Chatbox Widget */}
      <JivaChatWidget />

      {/* Care, connected. pill anchored at bottom */}
      <View style={styles.bottomFooter} pointerEvents="none">
        <View
          style={[
            styles.pill,
            { backgroundColor: theme.pillBg, borderColor: theme.pillBorder },
          ]}
        >
          <View style={styles.pillPulse} />
          <Text style={[styles.pillText, { color: theme.pillText }]}>{t.brand.tagline}</Text>
        </View>
      </View>

      {/* Terms & Privacy Popup triggered by top Login / Sign up button */}
      <Modal
        visible={consentOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setConsentOpen(false)}
      >
        <Pressable
          style={[styles.modalBackdrop, { backgroundColor: theme.overlay }]}
          onPress={() => setConsentOpen(false)}
        >
          <Pressable
            style={[
              styles.modalCard,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
            onPress={() => undefined}
          >
            <Text style={[styles.modalTitle, { color: theme.text }]}>Before you continue</Text>
            <Text style={[styles.modalBody, { color: theme.textSecondary }]}>
              By continuing, you agree to the Jiya One Terms of Use and Privacy Policy. Jiya One is
              not an emergency response or diagnostic service.
            </Text>

            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setConsentOpen(false);
                  router.push('/(auth)/phone');
                }}
                style={(state) => {
                  const { pressed } = state;
                  const hovered = Boolean((state as { hovered?: boolean }).hovered);
                  return [
                    styles.modalContinueBtn,
                    pressed && styles.modalContinuePressed,
                    Platform.OS === 'web'
                      ? ({
                          transition: 'transform 180ms ease, box-shadow 180ms ease',
                          transform: pressed ? 'scale(0.99)' : hovered ? 'translateY(-1px)' : 'translateY(0px)',
                          backgroundImage: 'linear-gradient(180deg, #FF7A1A 0%, #FF6B00 100%)',
                          boxShadow: '0 8px 20px rgba(255, 107, 0, 0.20)',
                        } as unknown as object)
                      : undefined,
                  ];
                }}
              >
                <Text style={styles.modalContinueText}>Continue →</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => setConsentOpen(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={[styles.modalCancelText, { color: theme.textMuted }]}>Cancel</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  scene: {
    flex: 1,
    overflow: 'hidden',
  },
  topNav: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 28,
    paddingVertical: 16,
    zIndex: 10,
  },
  navIcon: {
    width: 38,
    height: 38,
  },
  navActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  themeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 999,
  },
  themeIcon: {
    fontSize: 13.5,
    lineHeight: 16,
  },
  themeLabel: {
    fontFamily: fontFamilies.display,
    fontSize: 13,
    fontWeight: '600',
  },
  pressed: {
    opacity: 0.85,
  },
  navAuthBtn: {
    backgroundColor: brandColors.pulseOrange,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navAuthBtnPressed: {
    backgroundColor: brandColors.pulseOrangeDeep,
  },
  navAuthBtnText: {
    fontFamily: fontFamilies.display,
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    letterSpacing: -0.1,
  },
  centerStage: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    zIndex: 5,
  },
  logo: {
    width: 300,
    height: 300,
    maxWidth: '88%',
  },
  bottomFooter: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 32,
    paddingTop: 12,
    zIndex: 10,
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 15,
    paddingVertical: 6,
  },
  pillPulse: {
    width: 6,
    height: 6,
    borderRadius: 999,
    backgroundColor: brandColors.pulseOrange,
  },
  pillText: {
    fontFamily: fontFamilies.display,
    fontSize: 11.5,
    fontWeight: '600',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    borderWidth: 1,
    paddingHorizontal: 26,
    paddingVertical: 28,
    shadowColor: '#0F1115',
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.14,
    shadowRadius: 36,
    elevation: 10,
  },
  modalTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginBottom: 10,
  },
  modalBody: {
    fontFamily: fontFamilies.sans,
    fontSize: 14.5,
    lineHeight: 22,
    marginBottom: 22,
  },
  modalActions: {
    gap: 10,
  },
  modalContinueBtn: {
    minHeight: accessibility.minTouchTarget,
    backgroundColor: brandColors.pulseOrange,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalContinuePressed: {
    backgroundColor: brandColors.pulseOrangeDeep,
  },
  modalContinueText: {
    fontFamily: fontFamilies.display,
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '600',
  },
  modalCancelBtn: {
    minHeight: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCancelText: {
    fontFamily: fontFamilies.display,
    fontSize: 14,
    fontWeight: '600',
  },
});
