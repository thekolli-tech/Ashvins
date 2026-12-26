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
import { JIVA_MOODS, JivaMascot } from '../../src/components/JivaMascot';

export default function WelcomeScreen() {
  const t = getMessages('en');
  const [consentOpen, setConsentOpen] = useState(false);
  const [jivaIndex, setJivaIndex] = useState(0);
  const currentMood = JIVA_MOODS[jivaIndex] ?? 'happy';

  const cycleMood = () => setJivaIndex((i) => (i + 1) % JIVA_MOODS.length);

  const webSceneStyle =
    Platform.OS === 'web'
      ? ({
          backgroundImage:
            'radial-gradient(680px circle at 50% 50%, rgba(255, 107, 0, 0.045), transparent 62%)',
        } as unknown as object)
      : undefined;

  return (
    <View style={[styles.scene, webSceneStyle]}>
      {/* Orange ECG pulse meter sweeping across the background */}
      <PulseBackdrop />

      {/* Top Navigation Bar */}
      <View style={styles.topNav}>
        <Image
          source={require('../../assets/ashvins-icon-transparent.png')}
          style={styles.navIcon}
          resizeMode="contain"
          accessibilityLabel="Ashvins"
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => setConsentOpen(true)}
          style={({ pressed, hovered }) => [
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
          ]}
        >
          <Text style={styles.navAuthBtnText}>Login / Sign up</Text>
        </Pressable>
      </View>

      {/* Pure centered transparent Ashvins logo */}
      <View style={styles.centerStage}>
        <Image
          source={require('../../assets/ashvins-logo-transparent.png')}
          style={styles.logo}
          resizeMode="contain"
          accessibilityLabel="Ashvins by Genemax"
        />
      </View>

      {/* Meet Jiva floating softly in the bottom-right corner */}
      <View style={styles.jivaCorner}>
        <JivaMascot
          mood={currentMood}
          size={86}
          label="Meet Jiva"
          onPress={cycleMood}
        />
      </View>

      {/* Care, connected. pill anchored at bottom */}
      <View style={styles.bottomFooter}>
        <View style={styles.pill}>
          <View style={styles.pillPulse} />
          <Text style={styles.pillText}>{t.brand.tagline}</Text>
        </View>
      </View>

      {/* Terms & Privacy Popup triggered by top Login / Sign up button */}
      <Modal
        visible={consentOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setConsentOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setConsentOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <Text style={styles.modalTitle}>Before you continue</Text>
            <Text style={styles.modalBody}>
              By continuing, you agree to the Ashvins Terms of Use and Privacy Policy. Ashvins is
              not an emergency response or diagnostic service.
            </Text>

            <View style={styles.modalActions}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  setConsentOpen(false);
                  router.push('/(auth)/phone');
                }}
                style={({ pressed, hovered }) => [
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
                ]}
              >
                <Text style={styles.modalContinueText}>Continue →</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                onPress={() => setConsentOpen(false)}
                style={styles.modalCancelBtn}
              >
                <Text style={styles.modalCancelText}>Cancel</Text>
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
    backgroundColor: '#F6F7F9',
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
    width: 48,
    height: 33,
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
    width: 340,
    height: 238,
    maxWidth: '90%',
  },
  jivaCorner: {
    position: 'absolute',
    right: 28,
    bottom: 28,
    zIndex: 12,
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
    backgroundColor: '#FFF6EF',
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 0, 0.18)',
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
    color: brandColors.pulseOrangeDeep,
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 17, 21, 0.42)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: '#FFFFFF',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#EAECEF',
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
    color: brandColors.obsidian,
    letterSpacing: -0.3,
    marginBottom: 10,
  },
  modalBody: {
    fontFamily: fontFamilies.sans,
    fontSize: 14.5,
    lineHeight: 22,
    color: '#4B5563',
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
    color: '#6B7280',
    fontSize: 14,
    fontWeight: '600',
  },
});
