import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import { useTheme } from '../../src/services/theme-context';
import { AppShell, DepthCard, StatusPill } from '../../src/components/AppShell';
import { JivaMascot, type JivaMood } from '../../src/components/JivaMascot';

interface Entry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  safety?: boolean;
}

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
      text: "Hi! I'm Jiva, your Ashvins AI care companion. Ask me about reminders, records, appointments, or how to navigate the app.",
    },
  ]);

  const handleAsk = async () => {
    const text = prompt.trim();
    if (text.length < 2 || loading) return;
    const nextEntries: Entry[] = [...entries, { id: `u-${Date.now()}`, role: 'user', text }];
    setEntries(nextEntries);
    setPrompt('');
    setLoading(true);
    setMood('thinking');

    try {
      const endpoint =
        Platform.OS === 'web'
          ? '/api/jiva'
          : `${process.env.EXPO_PUBLIC_API_BASE_URL ?? 'http://10.0.2.2:3000/api/v1'}/skydive/query`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          prompt: text,
          history: nextEntries.slice(-8).map((m) => ({ role: m.role, content: m.text })),
        }),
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
          { id: `a-${Date.now()}`, role: 'assistant', text: data.error ?? 'Unable to reach Jiva right now.' },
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
    }
  };

  return (
    <AppShell
      mode="patient"
      activeTab="home"
      title={t.skydive.title}
      subtitle={t.skydive.disclaimer}
      showJiva={false}
    >
      <DepthCard style={styles.heroCard}>
        <View style={styles.heroRow}>
          <JivaMascot mood={mood} size={74} float={false} />
          <View style={styles.heroCopy}>
            <StatusPill label="Live OpenAI Companion" tone="accent" />
            <Text style={[styles.heroTitle, { color: theme.text }]}>Ask Jiva</Text>
            <Text style={[styles.heroSub, { color: theme.textSecondary }]}>
              Plain-language help for care coordination — never diagnosis or prescriptions.
            </Text>
          </View>
        </View>
      </DepthCard>

      <DepthCard style={styles.chatCard}>
        {entries.map((entry) => {
          const isUser = entry.role === 'user';
          return (
            <View
              key={entry.id}
              style={[styles.msgRow, isUser ? styles.msgRight : styles.msgLeft]}
            >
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
            <ActivityIndicator size="small" color={brandColors.pulseOrange} />
            <Text style={[styles.typingText, { color: theme.textMuted }]}>Jiva is thinking…</Text>
          </View>
        ) : null}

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
      </DepthCard>
    </AppShell>
  );
}

const styles = StyleSheet.create({
  heroCard: { padding: 18 },
  heroRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  heroCopy: { flex: 1, gap: 4 },
  heroTitle: { fontFamily: fontFamilies.display, fontSize: 20, fontWeight: '700' },
  heroSub: { fontFamily: fontFamilies.sans, fontSize: 13.5, lineHeight: 19 },
  chatCard: { gap: 10 },
  msgRow: { flexDirection: 'row' },
  msgRight: { justifyContent: 'flex-end' },
  msgLeft: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '82%', paddingHorizontal: 14, paddingVertical: 10, borderRadius: 16 },
  bubbleUser: { backgroundColor: brandColors.pulseOrange, borderBottomRightRadius: 4 },
  bubbleText: { fontFamily: fontFamilies.sans, fontSize: 14, lineHeight: 20 },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  typingText: { fontFamily: fontFamilies.sans, fontSize: 13 },
  inputRow: { flexDirection: 'row', gap: 8, paddingTop: 12, marginTop: 6, borderTopWidth: 1, alignItems: 'center' },
  input: { flex: 1, minHeight: 44, borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, fontFamily: fontFamilies.sans, fontSize: 14 },
  sendBtn: { minHeight: 44, paddingHorizontal: 20, borderRadius: 999, backgroundColor: brandColors.pulseOrange, alignItems: 'center', justifyContent: 'center' },
  sendText: { fontFamily: fontFamilies.display, color: '#FFFFFF', fontSize: 14, fontWeight: '600' },
});
