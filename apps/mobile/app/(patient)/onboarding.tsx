import { createElement, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, fontFamilies, lightTheme, spacing } from '@g-health/design-tokens';
import type { SupportedLocale } from '@g-health/shared-types';
import { WORLD_LANGUAGES, type LanguageOption } from '../../src/constants/languages';
import { mobileApiClient } from '../../src/services/api';
import {
  formatFileSize,
  pickAllowedDocument,
  type PickedDocument,
} from '../../src/services/document-picker';
import { isPreviewOtpEnabled, useAuth } from '../../src/services/auth-context';

type OnboardingRole = 'PATIENT' | 'GUARDIAN' | 'PHARMACY' | 'PROVIDER';
type ProviderSubType = 'hospital' | 'clinic' | 'doctor' | 'lab';
type ScreenView = 'roles' | 'form' | 'pending';

const ROLE_OPTIONS: Array<{
  id: OnboardingRole;
  title: string;
  desc: string;
  tag: string;
}> = [
  { id: 'PATIENT', title: 'Senior or patient', desc: 'Manage my own care', tag: '01' },
  { id: 'GUARDIAN', title: 'Family or guardian', desc: 'Help someone I care for', tag: '02' },
  { id: 'PHARMACY', title: 'Medical store', desc: 'Handle refill requests', tag: '03' },
  { id: 'PROVIDER', title: 'Hospital, clinic or lab', desc: 'Manage visits and reports', tag: '04' },
];

const PROVIDER_TYPES: Array<{ id: ProviderSubType; label: string }> = [
  { id: 'hospital', label: 'Hospital' },
  { id: 'clinic', label: 'Clinic' },
  { id: 'doctor', label: 'Doctor' },
  { id: 'lab', label: 'Lab' },
];

const RELATIONSHIPS = ['Son', 'Daughter', 'Spouse', 'Sibling', 'Caregiver', 'Other'];

function openFilePicker(
  onSelect: (file: PickedDocument) => void,
  onError: (msg: string) => void,
) {
  void pickAllowedDocument().then((res) => {
    if (res.status === 'selected') {
      onSelect(res.file);
    } else if (res.status === 'error') {
      onError(res.message);
    }
  });
}

export default function OnboardingScreen() {
  const { user, isDevPreview, refreshSession, completeDevOnboarding } = useAuth();
  const [view, setView] = useState<ScreenView>('roles');
  const [role, setRole] = useState<OnboardingRole>('PATIENT');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Shared
  const [phone] = useState(user?.phone ?? '');
  const [email, setEmail] = useState('');
  const [agreed, setAgreed] = useState(false);

  // Patient fields
  const [fullName, setFullName] = useState(user?.fullName === 'New User' ? '' : user?.fullName ?? '');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [selectedLanguage, setSelectedLanguage] = useState<LanguageOption>(WORLD_LANGUAGES[0]!);
  const [langModalOpen, setLangModalOpen] = useState(false);
  const [langSearch, setLangSearch] = useState('');
  const [timezone] = useState('Asia/Kolkata');

  const SUPPORTED_SET = new Set<SupportedLocale>(['en', 'kn', 'te', 'ta', 'hi', 'ml']);
  const preferredLanguage: SupportedLocale = SUPPORTED_SET.has(selectedLanguage.code as SupportedLocale)
    ? (selectedLanguage.code as SupportedLocale)
    : 'en';
  const filteredLanguages = WORLD_LANGUAGES.filter((l) => {
    const q = langSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      l.name.toLowerCase().includes(q) ||
      l.nativeName.toLowerCase().includes(q) ||
      l.code.toLowerCase().includes(q)
    );
  });

  // Guardian fields
  const [guardianName, setGuardianName] = useState('');
  const [relationship, setRelationship] = useState('Son');
  const [inviteCode, setInviteCode] = useState('');
  const [consentAck, setConsentAck] = useState(false);

  // Medical store fields
  const [storeName, setStoreName] = useState('');
  const [drugLicence, setDrugLicence] = useState('');
  const [pharmacistName, setPharmacistName] = useState('');
  const [pharmacistReg, setPharmacistReg] = useState('');
  const [storeAddress, setStoreAddress] = useState('');
  const [pinCode, setPinCode] = useState('');
  const [licenceFile, setLicenceFile] = useState<PickedDocument | null>(null);

  // Provider (hospital / clinic / doctor / lab) fields
  const [providerType, setProviderType] = useState<ProviderSubType>('clinic');
  const [orgName, setOrgName] = useState('');
  const [regNumber, setRegNumber] = useState('');
  const [adminName, setAdminName] = useState('');
  const [certFile, setCertFile] = useState<PickedDocument | null>(null);

  // Pre-fill existing saved profile details when editing or switching roles.
  useEffect(() => {
    if (isDevPreview) return;
    let active = true;
    void mobileApiClient
      .getOnboardingStatus()
      .then((status) => {
        if (!active || !status?.profile) return;
        if (status.profile.fullName && status.profile.fullName !== 'New User') {
          setFullName((prev) => prev || status.profile.fullName);
          setGuardianName((prev) => prev || status.profile.fullName);
        }
        if (status.profile.dateOfBirth) {
          setDateOfBirth((prev) => prev || status.profile.dateOfBirth!);
        }
        const savedLang = WORLD_LANGUAGES.find((l) => l.code === status.profile.preferredLanguage);
        if (savedLang) setSelectedLanguage(savedLang);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [isDevPreview]);

  const selectRole = (next: OnboardingRole) => {
    setRole(next);
    setError(null);
    setView('form');
  };

  const handleSubmit = async () => {
    setError(null);

    if (role === 'PATIENT') {
      if (fullName.trim().length < 2) return setError('Please enter your full name.');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth.trim())) {
        return setError('Please enter your date of birth as YYYY-MM-DD (e.g. 1958-04-12).');
      }
      if (!agreed) return setError('Please agree to the terms and privacy notice.');

      setSaving(true);
      try {
        if (isDevPreview && isPreviewOtpEnabled) {
          await completeDevOnboarding({
            fullName: fullName.trim(),
            dateOfBirth: dateOfBirth.trim(),
            preferredLanguage,
            timezone,
            accessibilityPreferences: { largeText: true, highContrast: true, voiceHints: false },
            selectedRole: 'PATIENT',
          });
          router.replace('/(patient)/home');
          return;
        }
        await mobileApiClient.completeOnboarding({
          fullName: fullName.trim(),
          dateOfBirth: dateOfBirth.trim(),
          preferredLanguage,
          timezone,
          accessibilityPreferences: { largeText: true, highContrast: true, voiceHints: false },
        });
        await refreshSession('PATIENT');
        router.replace('/(patient)/home');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to complete sign up.');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (role === 'GUARDIAN') {
      if (guardianName.trim().length < 2) return setError('Please enter your name.');
      if (!consentAck) {
        return setError('Please confirm that you will only see what the patient allows.');
      }
      setSaving(true);
      try {
        if (isDevPreview && isPreviewOtpEnabled) {
          await completeDevOnboarding({
            fullName: guardianName.trim(),
            dateOfBirth: '1990-01-01',
            preferredLanguage,
            timezone,
            accessibilityPreferences: { largeText: false, highContrast: false, voiceHints: false },
            selectedRole: 'GUARDIAN',
          });
          router.replace('/(guardian)/home');
          return;
        }
        await mobileApiClient.updateProfile({ fullName: guardianName.trim() }).catch(() => undefined);
        await refreshSession('GUARDIAN');
        router.replace('/(guardian)/home');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to request access.');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (role === 'PHARMACY') {
      if (storeName.trim().length < 2) return setError('Please enter your store name.');
      if (drugLicence.trim().length < 3) return setError('Please enter the drug licence number.');
      if (pharmacistName.trim().length < 2) return setError('Please enter the pharmacist name.');
      if (storeAddress.trim().length < 4) return setError('Please enter the store address.');
      if (!/^\d{6}$/.test(pinCode.trim())) return setError('Please enter a valid 6-digit PIN code.');
      if (!email.trim().includes('@')) return setError('Please enter a valid email address.');
      if (!licenceFile) return setError('Please upload your drug licence (PDF or photo).');
      setSaving(true);
      try {
        if (!(isDevPreview && isPreviewOtpEnabled)) {
          await mobileApiClient.registerPharmacy({
            name: storeName.trim(),
            registrationNumber: drugLicence.trim(),
          });
        }
        setView('pending');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to submit pharmacy registration.');
      } finally {
        setSaving(false);
      }
      return;
    }

    if (role === 'PROVIDER') {
      if (orgName.trim().length < 2) return setError('Please enter the organisation name.');
      if (regNumber.trim().length < 3) return setError('Please enter the registration number.');
      if (adminName.trim().length < 2) return setError('Please enter the admin name.');
      if (!email.trim().includes('@')) return setError('Please enter a valid email address.');
      if (!certFile) return setError('Please upload your registration certificate (PDF or photo).');
      setView('pending');
    }
  };

  const renderPrimaryButton = (label: string, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      disabled={saving}
      onPress={onPress}
      style={(state) => {
        const { pressed } = state;
        const hovered = Boolean((state as { hovered?: boolean }).hovered);
        return [
          styles.button,
          saving && styles.buttonDisabled,
          Platform.OS === 'web'
            ? ({
                transition: 'transform 180ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 180ms ease',
                transform: pressed ? 'translateY(1px) scale(0.99)' : hovered ? 'translateY(-1px)' : 'translateY(0px)',
                backgroundImage: 'linear-gradient(180deg, #FF7A1A 0%, #FF6B00 100%)',
                boxShadow: '0 8px 20px rgba(255, 107, 0, 0.18), 0 1px 3px rgba(255, 107, 0, 0.10)',
              } as unknown as object)
            : undefined,
        ];
      }}
    >
      {saving ? (
        <ActivityIndicator color="#FFFFFF" />
      ) : (
        <Text style={styles.buttonText}>{label}</Text>
      )}
    </Pressable>
  );

  // ---- VIEW 1: CHOOSE YOUR ROLE ----
  if (view === 'roles') {
    return (
      <ScrollView contentContainerStyle={styles.outer} showsVerticalScrollIndicator={false}>
        <View style={styles.shell}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace('/(auth)/welcome')}
            style={styles.backLink}
          >
            <Text style={styles.backLinkText}>← Back</Text>
          </Pressable>

          <Text style={styles.heading}>Choose your role</Text>
          <Text style={styles.subheading}>How will you use Jiya One?</Text>

          <View style={styles.roleList}>
            {ROLE_OPTIONS.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => selectRole(item.id)}
                style={(state) => {
                  const { pressed } = state;
                  const hovered = Boolean((state as { hovered?: boolean }).hovered);
                  return [
                    styles.roleRowCard,
                    pressed && styles.roleRowCardPressed,
                    Platform.OS === 'web'
                      ? ({
                          transition: 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms ease, border-color 200ms ease',
                          transform: hovered ? 'translateY(-1px)' : 'translateY(0px)',
                          borderColor: hovered ? '#D4DAE3' : '#ECEFF3',
                          boxShadow: hovered ? '0 8px 20px rgba(15, 17, 21, 0.05)' : 'none',
                        } as unknown as object)
                      : undefined,
                  ];
                }}
              >
                <View style={styles.roleTag}>
                  <Text style={styles.roleTagText}>{item.tag}</Text>
                </View>
                <View style={styles.roleTextWrap}>
                  <Text style={styles.roleTitle}>{item.title}</Text>
                  <Text style={styles.roleDesc}>{item.desc}</Text>
                </View>
                <Text style={styles.chevron}>›</Text>
              </Pressable>
            ))}
          </View>
        </View>
      </ScrollView>
    );
  }

  // ---- VIEW 3: VERIFICATION PENDING (MEDICAL STORE / PROVIDER) ----
  if (view === 'pending') {
    const timeline = [
      { title: 'Documents received', meta: 'Today', status: 'Done', tone: 'done' as const },
      { title: 'Licence check', meta: 'Jiya One team', status: 'In review', tone: 'active' as const },
      { title: 'Account activation', meta: 'After approval', status: 'Waiting', tone: 'waiting' as const },
    ];

    return (
      <ScrollView contentContainerStyle={styles.outer} showsVerticalScrollIndicator={false}>
        <View style={styles.shell}>
          <Text style={styles.heading}>Verification pending</Text>
          <Text style={styles.subheading}>
            {role === 'PHARMACY'
              ? `${storeName || 'Your medical store'} has been submitted for review.`
              : `${orgName || 'Your organisation'} has been submitted for review.`}
          </Text>

          <View style={styles.timeline}>
            {timeline.map((step) => (
              <View key={step.title} style={styles.timelineRow}>
                <View
                  style={[
                    styles.timelineDot,
                    step.tone === 'done' && styles.timelineDotDone,
                    step.tone === 'active' && styles.timelineDotActive,
                  ]}
                />
                <View style={styles.timelineCopy}>
                  <Text style={styles.timelineTitle}>{step.title}</Text>
                  <Text style={styles.timelineMeta}>{step.meta}</Text>
                </View>
                <View
                  style={[
                    styles.statusPill,
                    step.tone === 'done' && styles.statusPillDone,
                    step.tone === 'active' && styles.statusPillActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      step.tone === 'done' && styles.statusPillTextDone,
                      step.tone === 'active' && styles.statusPillTextActive,
                    ]}
                  >
                    {step.status}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          <Text style={styles.pendingNote}>You will get an SMS when approved.</Text>

          <Pressable
            accessibilityRole="button"
            style={styles.secondaryBtn}
            onPress={() => setView('form')}
          >
            <Text style={styles.secondaryBtnText}>Edit submitted details</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            style={styles.ghostLink}
            onPress={() => setView('roles')}
          >
            <Text style={styles.ghostLinkText}>Choose another role</Text>
          </Pressable>
        </View>
      </ScrollView>
    );
  }

  // ---- VIEW 2: ROLE-SPECIFIC SIGN UP FORM ----
  return (
    <ScrollView contentContainerStyle={styles.outer} keyboardShouldPersistTaps="handled">
      <View style={styles.shell}>
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setError(null);
            setView('roles');
          }}
          style={styles.backLink}
        >
          <Text style={styles.backLinkText}>← Choose role</Text>
        </Pressable>

        {role === 'PATIENT' ? (
          <>
            <Text style={styles.heading}>Patient sign up</Text>
            <Text style={styles.subheading}>Enter your details to set up care reminders and records.</Text>

            <Text style={styles.label}>Full name</Text>
            <TextInput
              style={styles.input}
              value={fullName}
              onChangeText={setFullName}
              placeholder="Your full name"
              placeholderTextColor="#9CA3AF"
            />

            <Text style={styles.label}>Date of birth</Text>
            {Platform.OS === 'web'
              ? createElement('input', {
                  type: 'date',
                  value: dateOfBirth,
                  max: new Date().toISOString().slice(0, 10),
                  'aria-label': 'Date of birth',
                  onChange: (e: { target: { value: string } }) => setDateOfBirth(e.target.value),
                  style: {
                    fontFamily: `${fontFamilies.sans}, Inter, system-ui, sans-serif`,
                    border: '1.5px solid #E3E7EE',
                    borderRadius: 13,
                    backgroundColor: '#FAFBFD',
                    padding: '0 14px',
                    minHeight: accessibility.minTouchTarget,
                    height: accessibility.minTouchTarget,
                    fontSize: 15,
                    color: dateOfBirth ? brandColors.obsidian : '#9CA3AF',
                    width: '100%',
                    boxSizing: 'border-box',
                    outline: 'none',
                    cursor: 'pointer',
                  },
                })
              : (
                  <TextInput
                    style={styles.input}
                    value={dateOfBirth}
                    onChangeText={setDateOfBirth}
                    placeholder="YYYY-MM-DD (e.g. 1958-04-12)"
                    placeholderTextColor="#9CA3AF"
                    maxLength={10}
                  />
                )}

            <Text style={styles.label}>Mobile number</Text>
            <TextInput style={[styles.input, styles.inputReadonly]} value={phone} editable={false} />

            <Text style={styles.label}>Preferred language</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Select preferred language"
              style={styles.selectTrigger}
              onPress={() => {
                setLangSearch('');
                setLangModalOpen(true);
              }}
            >
              <View style={styles.selectValueWrap}>
                <Text style={styles.selectValue}>{selectedLanguage.name}</Text>
                {selectedLanguage.nativeName !== selectedLanguage.name ? (
                  <Text style={styles.selectSub}>{selectedLanguage.nativeName}</Text>
                ) : null}
              </View>
              <Text style={styles.selectChevron}>▾</Text>
            </Pressable>

            <Pressable style={styles.checkRow} onPress={() => setAgreed((v) => !v)}>
              <View style={[styles.checkbox, agreed && styles.checkboxActive]}>
                {agreed ? <Text style={styles.checkMark}>✓</Text> : null}
              </View>
              <Text style={styles.checkLabel}>I agree to the terms and privacy notice</Text>
            </Pressable>

            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View style={styles.footer}>{renderPrimaryButton('Complete sign up', () => void handleSubmit())}</View>
          </>
        ) : null}

        {role === 'GUARDIAN' ? (
          <>
            <Text style={styles.heading}>Family sign up</Text>
            <Text style={styles.subheading}>Request consent-based access to help someone you care for.</Text>

            <Text style={styles.label}>Your name</Text>
            <TextInput
              style={styles.input}
              value={guardianName}
              onChangeText={setGuardianName}
              placeholder="Your full name"
              placeholderTextColor="#9CA3AF"
            />

            <Text style={styles.label}>Mobile number</Text>
            <TextInput style={[styles.input, styles.inputReadonly]} value={phone} editable={false} />

            <Text style={styles.label}>Relationship to patient</Text>
            <View style={styles.chipWrap}>
              {RELATIONSHIPS.map((rel) => (
                <Pressable
                  key={rel}
                  style={[styles.chip, relationship === rel && styles.chipActive]}
                  onPress={() => setRelationship(rel)}
                >
                  <Text style={[styles.chipText, relationship === rel && styles.chipTextActive]}>
                    {rel}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Patient invite code</Text>
            <TextInput
              style={styles.input}
              value={inviteCode}
              onChangeText={setInviteCode}
              placeholder="Optional invite code"
              placeholderTextColor="#9CA3AF"
            />

            <Pressable style={styles.checkRow} onPress={() => setConsentAck((v) => !v)}>
              <View style={[styles.checkbox, consentAck && styles.checkboxActive]}>
                {consentAck ? <Text style={styles.checkMark}>✓</Text> : null}
              </View>
              <Text style={styles.checkLabel}>I will only see what the patient allows</Text>
            </Pressable>

            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View style={styles.footer}>{renderPrimaryButton('Request access', () => void handleSubmit())}</View>
          </>
        ) : null}

        {role === 'PHARMACY' ? (
          <>
            <Text style={styles.heading}>Store sign up</Text>
            <Text style={styles.subheading}>Submit your pharmacy details for verification.</Text>

            <Text style={styles.label}>Store name</Text>
            <TextInput
              style={styles.input}
              value={storeName}
              onChangeText={setStoreName}
              placeholder="e.g. Green Cross Medicals"
              placeholderTextColor="#9CA3AF"
            />

            <Text style={styles.label}>Drug licence number</Text>
            <TextInput
              style={styles.input}
              value={drugLicence}
              onChangeText={setDrugLicence}
              placeholder="Licence number"
              placeholderTextColor="#9CA3AF"
            />

            <Text style={styles.label}>Pharmacist name</Text>
            <TextInput
              style={styles.input}
              value={pharmacistName}
              onChangeText={setPharmacistName}
              placeholder="Registered pharmacist name"
              placeholderTextColor="#9CA3AF"
            />

            <Text style={styles.label}>Pharmacist registration number</Text>
            <TextInput
              style={styles.input}
              value={pharmacistReg}
              onChangeText={setPharmacistReg}
              placeholder="Registration number (optional)"
              placeholderTextColor="#9CA3AF"
            />

            <Text style={styles.label}>Address</Text>
            <TextInput
              style={styles.input}
              value={storeAddress}
              onChangeText={setStoreAddress}
              placeholder="Street, area, city"
              placeholderTextColor="#9CA3AF"
            />

            <Text style={styles.label}>PIN code</Text>
            <TextInput
              style={styles.input}
              value={pinCode}
              onChangeText={setPinCode}
              placeholder="560001"
              placeholderTextColor="#9CA3AF"
              keyboardType="number-pad"
              maxLength={6}
            />

            <Text style={styles.label}>Mobile</Text>
            <TextInput style={[styles.input, styles.inputReadonly]} value={phone} editable={false} />

            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="store@example.com"
              placeholderTextColor="#9CA3AF"
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Text style={styles.label}>Upload licence (PDF or photo)</Text>
            <Pressable
              accessibilityRole="button"
              style={[styles.uploadBox, licenceFile && styles.uploadBoxDone]}
              onPress={() =>
                openFilePicker(
                  (file) => {
                    setLicenceFile(file);
                    setError(null);
                  },
                  (msg) => setError(msg),
                )
              }
            >
              <Text style={[styles.uploadText, licenceFile && styles.uploadTextDone]}>
                {licenceFile
                  ? `✓ ${licenceFile.name} (${formatFileSize(licenceFile.size)})`
                  : 'Click to browse files (PDF or photo, max 10 MB)'}
              </Text>
              {licenceFile ? (
                <Text style={styles.uploadSub}>Click to choose a different file</Text>
              ) : null}
            </Pressable>

            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View
              style={{
                borderRadius: 14,
                borderWidth: 1,
                borderColor: '#FDBA74',
                backgroundColor: '#FFF7ED',
                padding: 12,
                gap: 4,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#9A3412' }}>
                Pharmacy Plan · 7-Day Free Trial
              </Text>
              <Text style={{ fontSize: 12, lineHeight: 17, color: '#7C2D12' }}>
                ₹499/month or ₹4,999/year (save ₹989/year). +18% GST calculated separately. No auto-charge after trial; payment setup pending.
              </Text>
            </View>
            <View style={styles.footer}>
              {renderPrimaryButton('Submit for verification', () => void handleSubmit())}
            </View>
          </>
        ) : null}

        {role === 'PROVIDER' ? (
          <>
            <Text style={styles.heading}>Provider sign up</Text>
            <Text style={styles.subheading}>Register your hospital, clinic, doctor profile, or lab.</Text>

            <Text style={styles.label}>Type</Text>
            <View style={styles.chipWrap}>
              {PROVIDER_TYPES.map((pt) => (
                <Pressable
                  key={pt.id}
                  style={[styles.chip, providerType === pt.id && styles.chipActive]}
                  onPress={() => setProviderType(pt.id)}
                >
                  <Text style={[styles.chipText, providerType === pt.id && styles.chipTextActive]}>
                    {pt.label}
                  </Text>
                </Pressable>
              ))}
            </View>

            <Text style={styles.label}>Organisation name</Text>
            <TextInput
              style={styles.input}
              value={orgName}
              onChangeText={setOrgName}
              placeholder="e.g. City Clinic"
              placeholderTextColor="#9CA3AF"
            />

            <Text style={styles.label}>Registration number</Text>
            <TextInput
              style={styles.input}
              value={regNumber}
              onChangeText={setRegNumber}
              placeholder="Registration number"
              placeholderTextColor="#9CA3AF"
            />

            <Text style={styles.label}>Admin name</Text>
            <TextInput
              style={styles.input}
              value={adminName}
              onChangeText={setAdminName}
              placeholder="Primary administrator"
              placeholderTextColor="#9CA3AF"
            />

            <Text style={styles.label}>Mobile</Text>
            <TextInput style={[styles.input, styles.inputReadonly]} value={phone} editable={false} />

            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              value={email}
              onChangeText={setEmail}
              placeholder="admin@example.com"
              placeholderTextColor="#9CA3AF"
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Text style={styles.label}>Upload certificate (PDF or photo)</Text>
            <Pressable
              accessibilityRole="button"
              style={[styles.uploadBox, certFile && styles.uploadBoxDone]}
              onPress={() =>
                openFilePicker(
                  (file) => {
                    setCertFile(file);
                    setError(null);
                  },
                  (msg) => setError(msg),
                )
              }
            >
              <Text style={[styles.uploadText, certFile && styles.uploadTextDone]}>
                {certFile
                  ? `✓ ${certFile.name} (${formatFileSize(certFile.size)})`
                  : 'Click to browse files (PDF or photo, max 10 MB)'}
              </Text>
              {certFile ? (
                <Text style={styles.uploadSub}>Click to choose a different file</Text>
              ) : null}
            </Pressable>

            {error ? <Text style={styles.error}>{error}</Text> : null}
            <View
              style={{
                borderRadius: 14,
                borderWidth: 1,
                borderColor: '#FDBA74',
                backgroundColor: '#FFF7ED',
                padding: 12,
                gap: 4,
              }}
            >
              <Text style={{ fontSize: 13, fontWeight: '700', color: '#9A3412' }}>
                Clinic, Lab & Hospital Plan · 7-Day Free Trial
              </Text>
              <Text style={{ fontSize: 12, lineHeight: 17, color: '#7C2D12' }}>
                ₹999/month or ₹9,999/year (save ₹1,989/year). +18% GST calculated separately. No auto-charge after trial; payment setup pending.
              </Text>
            </View>
            <View style={styles.footer}>
              {renderPrimaryButton('Submit for verification', () => void handleSubmit())}
            </View>
          </>
        ) : null}
      </View>

      {/* Searchable World Languages Dropdown Modal */}
      <Modal
        visible={langModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setLangModalOpen(false)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setLangModalOpen(false)}>
          <Pressable style={styles.modalCard} onPress={() => undefined}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select preferred language</Text>
              <Pressable onPress={() => setLangModalOpen(false)}>
                <Text style={styles.closeText}>Close</Text>
              </Pressable>
            </View>

            <TextInput
              placeholder="Search language (e.g. Hindi, Tamil, Spanish, Arabic)"
              placeholderTextColor="#9CA3AF"
              value={langSearch}
              onChangeText={setLangSearch}
              style={styles.searchInput}
              autoFocus
            />

            <FlatList
              data={filteredLanguages}
              keyExtractor={(item) => item.code}
              style={styles.langList}
              keyboardShouldPersistTaps="handled"
              ListEmptyComponent={
                <Text style={styles.emptyLangText}>No matching languages found.</Text>
              }
              renderItem={({ item }) => {
                const isSelected = item.code === selectedLanguage.code;
                return (
                  <Pressable
                    style={[styles.langOptionRow, isSelected && styles.langOptionSelected]}
                    onPress={() => {
                      setSelectedLanguage(item);
                      setLangModalOpen(false);
                    }}
                  >
                    <View style={styles.langOptionCopy}>
                      <Text style={[styles.langOptionName, isSelected && styles.langOptionNameSelected]}>
                        {item.name}
                      </Text>
                      {item.nativeName !== item.name ? (
                        <Text style={styles.langOptionNative}>{item.nativeName}</Text>
                      ) : null}
                    </View>
                    {isSelected ? <Text style={styles.langCheck}>✓</Text> : null}
                  </Pressable>
                );
              }}
            />
          </Pressable>
        </Pressable>
      </Modal>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  outer: {
    flexGrow: 1,
    backgroundColor: '#F6F7F9',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xl,
  },
  shell: {
    width: '100%',
    maxWidth: 468,
    backgroundColor: '#FFFFFF',
    borderRadius: 28,
    borderWidth: 1,
    borderColor: '#EAECEF',
    paddingHorizontal: 28,
    paddingVertical: 32,
    shadowColor: '#0F1115',
    shadowOffset: { width: 0, height: 14 },
    shadowOpacity: 0.06,
    shadowRadius: 28,
    elevation: 6,
  },
  backLink: { alignSelf: 'flex-start', paddingVertical: 4, marginBottom: 14 },
  backLinkText: {
    fontFamily: fontFamilies.display,
    fontSize: 14,
    fontWeight: '600',
    color: '#5F6672',
  },
  heading: {
    fontFamily: fontFamilies.display,
    fontSize: 26,
    fontWeight: '700',
    color: brandColors.obsidian,
    letterSpacing: -0.5,
  },
  subheading: {
    fontFamily: fontFamilies.sans,
    fontSize: 14.5,
    color: '#5F6672',
    marginTop: 5,
    marginBottom: 18,
    lineHeight: 20,
  },
  roleList: { gap: 10, marginTop: 4 },
  roleRowCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FAFBFD',
    borderWidth: 1,
    borderColor: '#ECEFF3',
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 15,
    gap: 13,
  },
  roleRowCardPressed: { backgroundColor: '#F3F4F6' },
  roleTag: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E5E9F0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  roleTagText: {
    fontFamily: fontFamilies.display,
    fontSize: 12,
    fontWeight: '600',
    color: '#4B5563',
  },
  roleTextWrap: { flex: 1 },
  roleTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 15.5,
    fontWeight: '600',
    color: brandColors.obsidian,
  },
  roleDesc: {
    fontFamily: fontFamilies.sans,
    fontSize: 13,
    color: '#6B7280',
    marginTop: 1,
  },
  chevron: {
    fontSize: 22,
    color: '#9CA3AF',
    paddingLeft: 4,
  },
  label: {
    fontFamily: fontFamilies.display,
    fontSize: 13,
    fontWeight: '600',
    color: brandColors.obsidian,
    marginTop: 14,
    marginBottom: 6,
  },
  input: {
    fontFamily: fontFamilies.sans,
    borderWidth: 1.5,
    borderColor: '#E3E7EE',
    borderRadius: 13,
    backgroundColor: '#FAFBFD',
    paddingHorizontal: 14,
    minHeight: accessibility.minTouchTarget,
    fontSize: 15,
    color: brandColors.obsidian,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as object) : {}),
  },
  inputReadonly: {
    backgroundColor: '#F2F4F7',
    color: '#6B7280',
  },
  selectTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1.5,
    borderColor: '#E3E7EE',
    borderRadius: 13,
    backgroundColor: '#FAFBFD',
    paddingHorizontal: 14,
    minHeight: accessibility.minTouchTarget,
  },
  selectValueWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  selectValue: {
    fontFamily: fontFamilies.sans,
    fontSize: 15,
    fontWeight: '500',
    color: brandColors.obsidian,
  },
  selectSub: {
    fontFamily: fontFamilies.sans,
    fontSize: 13.5,
    color: '#6B7280',
  },
  selectChevron: {
    fontSize: 14,
    color: '#6B7280',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 17, 21, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  modalCard: {
    width: '100%',
    maxWidth: 420,
    maxHeight: 500,
    backgroundColor: '#FFFFFF',
    borderRadius: 22,
    padding: 18,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  modalTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 17,
    fontWeight: '700',
    color: brandColors.obsidian,
  },
  closeText: {
    fontFamily: fontFamilies.display,
    fontSize: 14,
    fontWeight: '600',
    color: brandColors.pulseOrangeDeep,
  },
  searchInput: {
    fontFamily: fontFamilies.sans,
    borderWidth: 1,
    borderColor: '#DFE3EA',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: brandColors.obsidian,
    marginBottom: 10,
    ...(Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as object) : {}),
  },
  langList: {
    maxHeight: 340,
  },
  emptyLangText: {
    fontFamily: fontFamilies.sans,
    fontSize: 14,
    color: '#6B7280',
    textAlign: 'center',
    paddingVertical: 20,
  },
  langOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderRadius: 12,
  },
  langOptionSelected: {
    backgroundColor: '#FFF5EC',
  },
  langOptionCopy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  langOptionName: {
    fontFamily: fontFamilies.sans,
    fontSize: 15,
    color: brandColors.obsidian,
    fontWeight: '500',
  },
  langOptionNameSelected: {
    color: brandColors.pulseOrangeDeep,
    fontWeight: '600',
  },
  langOptionNative: {
    fontFamily: fontFamilies.sans,
    fontSize: 13.5,
    color: '#6B7280',
  },
  langCheck: {
    fontSize: 15,
    fontWeight: '700',
    color: brandColors.pulseOrangeDeep,
  },
  chipRow: { flexDirection: 'row', gap: 10 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#DCE2EA',
    backgroundColor: '#FAFBFD',
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 9,
  },
  chipActive: {
    borderColor: brandColors.pulseOrange,
    backgroundColor: '#FFF5EC',
  },
  chipText: {
    fontFamily: fontFamilies.display,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#4B5563',
  },
  chipTextActive: {
    color: brandColors.pulseOrangeDeep,
  },
  checkRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 18,
  },
  checkbox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: '#CBD2DC',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    borderColor: brandColors.pulseOrange,
    backgroundColor: brandColors.pulseOrange,
  },
  checkMark: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  checkLabel: {
    flex: 1,
    fontFamily: fontFamilies.sans,
    fontSize: 13.5,
    color: '#374151',
  },
  uploadBox: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#CBD2DC',
    borderRadius: 13,
    paddingVertical: 16,
    paddingHorizontal: 14,
    alignItems: 'center',
    backgroundColor: '#FAFBFD',
  },
  uploadBoxDone: {
    borderStyle: 'solid',
    borderColor: '#10B981',
    backgroundColor: '#ECFDF5',
  },
  uploadText: {
    fontFamily: fontFamilies.display,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#4B5563',
  },
  uploadTextDone: {
    color: '#065F46',
  },
  uploadSub: {
    fontFamily: fontFamilies.sans,
    fontSize: 12,
    color: '#047857',
    marginTop: 3,
  },
  timeline: { gap: 14, marginVertical: 8 },
  timelineRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FAFBFD',
    borderWidth: 1,
    borderColor: '#ECEFF3',
    borderRadius: 14,
    padding: 13,
  },
  timelineDot: {
    width: 10,
    height: 10,
    borderRadius: 999,
    backgroundColor: '#CBD2DC',
  },
  timelineDotDone: { backgroundColor: '#10B981' },
  timelineDotActive: { backgroundColor: brandColors.pulseOrange },
  timelineCopy: { flex: 1 },
  timelineTitle: {
    fontFamily: fontFamilies.display,
    fontSize: 14.5,
    fontWeight: '600',
    color: brandColors.obsidian,
  },
  timelineMeta: {
    fontFamily: fontFamilies.sans,
    fontSize: 12.5,
    color: '#6B7280',
    marginTop: 1,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: '#EEF1F6',
  },
  statusPillDone: { backgroundColor: '#ECFDF5' },
  statusPillActive: { backgroundColor: '#FFF5EC' },
  statusPillText: {
    fontFamily: fontFamilies.display,
    fontSize: 11.5,
    fontWeight: '600',
    color: '#6B7280',
  },
  statusPillTextDone: { color: '#065F46' },
  statusPillTextActive: { color: brandColors.pulseOrangeDeep },
  pendingNote: {
    fontFamily: fontFamilies.sans,
    fontSize: 13.5,
    color: '#5F6672',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 18,
  },
  secondaryBtn: {
    minHeight: accessibility.minTouchTarget,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#DCE2EA',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryBtnText: {
    fontFamily: fontFamilies.display,
    fontSize: 14.5,
    fontWeight: '600',
    color: brandColors.obsidian,
  },
  ghostLink: { alignItems: 'center', paddingVertical: 12 },
  ghostLinkText: {
    fontFamily: fontFamilies.display,
    fontSize: 13.5,
    fontWeight: '600',
    color: '#6B7280',
  },
  error: {
    fontFamily: fontFamilies.sans,
    color: lightTheme.danger,
    fontSize: 13.5,
    marginTop: 14,
  },
  footer: { marginTop: 22 },
  button: {
    minHeight: accessibility.minTouchTarget + 2,
    backgroundColor: brandColors.pulseOrange,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonDisabled: { opacity: 0.65 },
  buttonText: {
    fontFamily: fontFamilies.display,
    color: '#FFFFFF',
    fontSize: 15.5,
    fontWeight: '600',
  },
});
