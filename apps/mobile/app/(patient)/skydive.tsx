import { useRef, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import { getFirebaseAuth } from '../../src/services/firebase';
import { getNativeIdToken } from '../../src/services/native-phone-auth';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, StatusPill } from '../../src/components/AppShell';
import { JivaMascot, type JivaMood } from '../../src/components/JivaMascot';
import { PulseBeacon } from '../../src/components/Motion';

interface Entry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  safety?: boolean;
}

const CONTEXT_PILLS = [
  'What can Jiya One help me with?',
  'How do medicine reminders stay private?',
  'Prepare questions for my doctor visit',
  'How do I share records with family?',
];

const AURA: Record<JivaMood, string> = {
  excited: '#FF6B00',
  happy: '#FF8A00',
  thinking: '#F59E0B',
  reassuring: '#10B981',
  worried: '#EF4444',
  calm: '#0EA5E9',
  cheerful: '#FF6B00',
  surprised: '#6366F1',
  winking: '#FF7A1A',
};

export default function AskJivaScreen() {
  const t = getMessages('en');
  const { theme } = useTheme();
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [mood, setMood] = useState<JivaMood>('excited');
  const [entries, setEntries] = useState<Entry[]>([
    {
      id: 'intro',
      role: 'assistant',
      text: "Hello! I'm Jiva, your Jiya One AI care companion. I can explain app workflows, help organize doctor visits, and explain medical terms plainly — never diagnosis or prescriptions.",
    },
  ]);
  const scrollRef = useRef<ScrollView | null>(null);

  const handleAsk = async (raw?: string) => {
    const text = (raw ?? prompt).trim();
    if (text.length < 2 || loading) return;
    const nextEntries: Entry[] = [...entries, { id: `u-${Date.now()}`, role: 'user', text }];
    setEntries(nextEntries);
    setPrompt('');
    setLoading(true);
    setMood('thinking');

    try {
      let token: string | null = null;
      try {
        const webUser = getFirebaseAuth()?.currentUser;
        token = webUser ? await webUser.getIdToken() : Platform.OS !== 'web' ? await getNativeIdToken(false) : null;
      } catch {
        token = null;
      }
      const endpoint =
        Platform.OS === 'web'
          ? '/api/jiva'
          : `${process.env.EXPO_PUBLIC_API_BASE_URL ?? 'https://jiya-one-api.onrender.com/api/v1'}/skydive/query`;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (token) {
        headers.Authorization = `Bearer ${token}`;
      }
      const res = await fetch(endpoint, {
        method: 'POST',
        headers,
        body: JSON.stringify(
          Platform.OS === 'web'
            ? {
                message: text,
                prompt: text,
                history: nextEntries.slice(-8).map((m) => ({ role: m.role, content: m.text })),
              }
            : { prompt: text, locale: 'en' },
        ),
      });
      const data = (await res.json().catch(() => ({}))) as {
        answer?: string;
        error?: string;
        mood?: JivaMood;
        safetyRefusal?: boolean;
      };
      if (!res.ok || !data.answer) {
        setMood('worried');
        setEntries((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            text: data.error ?? `Unable to reach Jiva right now (HTTP ${res.status}).`,
          },
        ]);
        return;
      }
      setMood(data.mood ?? (data.safetyRefusal ? 'worried' : 'reassuring'));
      setEntries((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: data.answer!, safety: Boolean(data.safetyRefusal) },
      ]);
    } catch {
      setMood('worried');
      setEntries((prev) => [
        ...prev,
        { id: `a-${Date.now()}`, role: 'assistant', text: 'Unable to reach Jiva right now. Please try again.' },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  const aura = AURA[mood];

  return (
    <AppShell
      mode="patient"
      activeTab="home"
      title={t.skydive.title}
      subtitle={t.skydive.disclaimer}
      showJiva={false}
    >
      {/* Immersive State-Aware Hero Presence */}
      <View
        style={[
          styles.presenceStage,
          { backgroundColor: theme.surface, borderColor: `${aura}40` },
          Platform.OS === 'web'
            ? ({
                backgroundImage: `radial-gradient(500px circle at 15% 50%, ${aura}16, transparent 62%)`,
              } as unknown as object)
            : undefined,
        ]}
      >
        <View style={[styles.auraCircle, { borderColor: `${aura}55`, backgroundColor: `${aura}14` }]}>
          <JivaMascot mood={mood} size={74} float={true} />
        </View>
        <View style={styles.presenceCopy}>
          <View style={styles.stateRow}>
            <PulseBeacon color={aura} size={7} />
            <StatusPill
              label={loading ? 'Thinking…' : mood === 'worried' ? 'Safety Notice' : 'Ready'}
              tone={loading ? 'warning' : mood === 'worried' ? 'danger' : 'success'}
            />
          </View>
          <Text style={[styles.presenceTitle, { color: theme.text }]}>Jiva Care Companion</Text>
          <Text style={[styles.presenceSub, { color: theme.textSecondary }]}>
            Backed by OpenAI with deterministic medical safety guardrails.
          </Text>
        </View>
      </View>

      {/* Contextual Suggestion Pills */}
      <View style={styles.pillRow}>
        {CONTEXT_PILLS.map((q) => (
          <Pressable
            key={q}
            onPress={() => void handleAsk(q)}
            style={[styles.pill, { backgroundColor: theme.surface, borderColor: theme.border }]}
          >
            <Text style={[styles.pillText, { color: theme.textSecondary }]}>{q}</Text>
          </Pressable>
        ))}
      </View>

      {/* Conversation Stream */}
      <View style={[styles.streamShell, { backgroundColor: theme.surface, borderColor: theme.border }]}>
        <ScrollView
          ref={scrollRef}
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {entries.map((entry) => {
            const isUser = entry.role === 'user';
            return (
              <View key={entry.id} style={[styles.msgRow, isUser ? styles.msgRight : styles.msgLeft]}>
                <View
                  style={[
                    styles.bubble,
                    isUser
                      ? styles.bubbleUser
                      : {
                          backgroundColor: entry.safety ? 'rgba(239,68,68,0.10)' : theme.surfaceAlt,
                          borderColor: entry.safety ? 'rgba(239,68,68,0.35)' : theme.border,
                          borderWidth: 1,
                        },
                  ]}
                >
                  <Text style={[styles.bubbleText, { color: isUser ? '#FFFFFF' : theme.text }]}>
                    {entry.text}
                  </Text>
                </View>
              </View>
            );
          })}
          {loading ? (
            <View style={styles.typing}>
              <ActivityIndicator size="small" color={aura} />
              <Text style={[styles.typingText, { color: theme.textMuted }]}>Jiva is thinking…</Text>
            </View>
          ) : null}
        </ScrollView>

        <View style={[styles.inputRow, { borderTopColor: theme.border }]}>
          <TextInput
            value={prompt}
            onChangeText={setPrompt}
            placeholder={t.skydive.placeholder}
            placeholderTextColor={theme.textMuted}
            onSubmitEditing={() => void handleAsk()}
            style={[
              styles.input,
              { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text },
              Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as object) : undefined,
            ]}
          />
          <Pressable
            accessibilityRole="button"
            disabled={loading || !prompt.trim()}
            onPress={() => void handleAsk()}
            style={[styles.sendBtn, (!prompt.trim() || loading) && { opacity: 0.5 }]}
          >
            <Text style={styles.sendText}>{t.skydive.send}</Text>
          </Pressable>
        </View>
      </View>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  presenceStage: { flexDirection: 'row', alignItems: 'center', gap: 16, borderWidth: 1, borderRadius: 24, padding: 18 },
  auraCircle: { width: 88, height: 88, borderRadius: 999, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  presenceCopy: { flex: 1, gap: 4 },
  stateRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  presenceTitle: { fontFamily: fontFamilies.display, fontSize: 20, fontWeight: '700' },
  presenceSub: { fontFamily: fontFamilies.sans, fontSize: 13.5, lineHeight: 19 },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 13, paddingVertical: 8 },
  pillText: { fontFamily: fontFamilies.sans, fontSize: 12.5, fontWeight: '500' },
  streamShell: { borderWidth: 1, borderRadius: 22, overflow: 'hidden' },
  scroll: { maxHeight: 360 },
  scrollContent: { padding: 16, gap: 10 },
  msgRow: { flexDirection: 'row' },
  msgRight: { justifyContent: 'flex-end' },
  msgLeft: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '82%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
  bubbleUser: { backgroundColor: brandColors.pulseOrange, borderBottomRightRadius: 4 },
  bubbleText: { fontFamily: fontFamilies.sans, fontSize: 14, lineHeight: 20 },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  typingText: { fontFamily: fontFamilies.sans, fontSize: 13 },
  inputRow: { flexDirection: 'row', gap: 8, padding: 12, borderTopWidth: 1, alignItems: 'center' },
  input: { flex: 1, minHeight: 44, borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, fontFamily: fontFamilies.sans, fontSize: 14 },
  sendBtn: { minHeight: 44, paddingHorizontal: 22, borderRadius: 999, backgroundColor: brandColors.pulseOrange, alignItems: 'center', justifyContent: 'center' },
  sendText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
});
