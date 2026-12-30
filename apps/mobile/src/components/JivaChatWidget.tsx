import { useRef, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { brandColors, fontFamilies } from '@g-health/design-tokens';
import { getFirebaseAuth } from '../services/firebase';
import { getNativeIdToken } from '../services/native-phone-auth';
import { useTheme } from '../services/theme-context';
import { JivaMascot, type JivaMood } from './JivaMascot';
import { PulseBeacon } from './Motion';

function answerGuestQuestion(text: string): { answer: string; mood: JivaMood; safety?: boolean } {
  const lower = text.toLowerCase();
  if (/(chest pain|can'?t breathe|difficulty breathing|shortness of breath|stroke|unconscious|severe bleeding|emergency)/i.test(lower)) {
    return {
      answer:
        'These symptoms may require urgent medical attention. Please call 108 or 112 in India immediately or go to the nearest hospital. Jiya One is not an emergency service.',
      mood: 'worried',
      safety: true,
    };
  }
  if (lower.includes('consent') || lower.includes('vault') || lower.includes('privacy')) {
    return {
      answer:
        'Health Vault keeps your medical documents private in encrypted cloud storage with zero public links. Guardians and partners can only view what you explicitly allow, and you can revoke access anytime inside Family Sharing & Consent.',
      mood: 'reassuring',
    };
  }
  if (lower.includes('reminder') || lower.includes('medicine') || lower.includes('upcoming')) {
    return {
      answer:
        'Sign in using Login / Sign up to view your personal reminders and medicine schedule. All lock-screen notifications stay private and only show generic "Jiya One" text.',
      mood: 'happy',
    };
  }
  if (lower.includes('doctor') || lower.includes('visit') || lower.includes('appointment') || lower.includes('prepare')) {
    return {
      answer:
        'Here are helpful questions to bring to your doctor:\n• What is the purpose of each prescribed medicine?\n• Are there any side effects I should watch for?\n• When should I schedule my next follow-up?\n\nSign in to attach notes to your appointments.',
      mood: 'cheerful',
    };
  }
  return {
    answer:
      'Please tap Login / Sign up to ask questions about your personal care records. I can explain Jiya One features right now, and I never diagnose or prescribe.',
    mood: 'calm',
  };
}

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  safety?: boolean;
}

const STARTER_PROMPTS = [
  'Find my upcoming reminders',
  'Explain how Health Vault consent works',
  'Prepare questions for my doctor',
];

const AURA_COLORS: Record<JivaMood, string> = {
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

export function JivaChatWidget() {
  const { theme } = useTheme();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [mood, setMood] = useState<JivaMood>('excited');
  const [voiceNote, setVoiceNote] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        "Hi! I'm Jiva, your Jiya One care companion. I can explain app features, organize visits, or search authorized records. (I never diagnose or prescribe.)",
    },
  ]);
  const scrollRef = useRef<ScrollView | null>(null);

  const handleVoiceHint = () => {
    setVoiceNote('Voice dictation uses device microphone services when enabled in the native Android build.');
    setTimeout(() => setVoiceNote(null), 4000);
  };

  const sendMessage = async (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text || loading) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      content: text,
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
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

      // On native Android when signed out, answer general product/safety questions locally
      // instead of sending an unauthenticated request that returns raw "Unauthorized".
      if (Platform.OS !== 'web' && !token) {
        const reply = answerGuestQuestion(text);
        setMood(reply.mood);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: reply.answer,
            safety: reply.safety,
          },
        ]);
        return;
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
                history: nextMessages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
              }
            : { prompt: text, locale: 'en' },
        ),
      });

      const data = (await res.json().catch(() => ({}))) as {
        answer?: string;
        message?: string;
        error?: string;
        mood?: JivaMood;
        safetyRefusal?: boolean;
      };

      if (res.status === 401) {
        const reply = answerGuestQuestion(text);
        setMood(reply.mood);
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content: reply.answer,
            safety: reply.safety,
          },
        ]);
        return;
      }

      if (!res.ok || !data.answer) {
        setMood('worried');
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content:
              data.message ??
              data.error ??
              `I couldn't reach Jiva right now (HTTP ${res.status}). Please try again in a moment.`,
          },
        ]);
        return;
      }

      setMood(data.mood ?? (data.safetyRefusal ? 'worried' : 'reassuring'));
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: data.answer!,
          safety: Boolean(data.safetyRefusal),
        },
      ]);
    } catch {
      setMood('worried');
      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: "I'm having trouble connecting right now. Please check your internet and try again.",
        },
      ]);
    } finally {
      setLoading(false);
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  };

  const aura = AURA_COLORS[mood];

  if (!open) {
    return (
      <View style={styles.fabWrap}>
        <JivaMascot
          mood={mood}
          size={62}
          label="Ask Jiva"
          onPress={() => setOpen(true)}
        />
      </View>
    );
  }

  return (
    <View
      style={[
        styles.panel,
        {
          backgroundColor: theme.surface,
          borderColor: theme.border,
        },
        Platform.OS === 'web'
          ? ({
              boxShadow: theme.isDark
                ? `0 24px 60px rgba(0, 0, 0, 0.58), 0 0 0 1px ${aura}30`
                : `0 24px 60px rgba(15, 17, 21, 0.16), 0 0 0 1px ${aura}28`,
            } as unknown as object)
          : undefined,
      ]}
    >
      {/* State-Aware Presence Header */}
      <View style={[styles.header, { borderBottomColor: theme.border }]}>
        <View style={styles.headerLeft}>
          <View style={[styles.auraRing, { borderColor: `${aura}55`, backgroundColor: `${aura}14` }]}>
            <JivaMascot mood={mood} size={38} float={false} />
          </View>
          <View>
            <View style={styles.titleRow}>
              <Text style={[styles.headerTitle, { color: theme.text }]}>Jiva</Text>
              <PulseBeacon color={aura} size={6} />
            </View>
            <Text style={[styles.headerSub, { color: theme.textMuted }]}>
              {loading ? 'Processing safely…' : mood === 'worried' ? 'Safety notice' : 'Jiya One AI Companion'}
            </Text>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close Jiva chat"
          onPress={() => setOpen(false)}
          style={[styles.closeBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
        >
          <Text style={[styles.closeText, { color: theme.textSecondary }]}>✕</Text>
        </Pressable>
      </View>

      {/* Messages */}
      <ScrollView
        ref={scrollRef}
        style={styles.messagesScroll}
        contentContainerStyle={styles.messagesContent}
        showsVerticalScrollIndicator={false}
      >
        {messages.map((m) => {
          const isUser = m.role === 'user';
          return (
            <View
              key={m.id}
              style={[styles.msgRow, isUser ? styles.msgRowUser : styles.msgRowAssistant]}
            >
              <View
                style={[
                  styles.bubble,
                  isUser
                    ? styles.bubbleUser
                    : [
                        styles.bubbleAssistant,
                        {
                          backgroundColor: m.safety ? 'rgba(239, 68, 68, 0.10)' : theme.surfaceAlt,
                          borderColor: m.safety ? 'rgba(239, 68, 68, 0.35)' : theme.border,
                        },
                      ],
                ]}
              >
                <Text style={[styles.bubbleText, { color: isUser ? '#FFFFFF' : theme.text }]}>
                  {m.content}
                </Text>
              </View>
            </View>
          );
        })}

        {loading ? (
          <View style={styles.typingRow}>
            <ActivityIndicator size="small" color={aura} />
            <Text style={[styles.typingText, { color: theme.textMuted }]}>Jiva is thinking…</Text>
          </View>
        ) : null}

        {messages.length <= 1 ? (
          <View style={styles.chipsWrap}>
            {STARTER_PROMPTS.map((prompt) => (
              <Pressable
                key={prompt}
                onPress={() => void sendMessage(prompt)}
                style={[styles.chip, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
              >
                <Text style={[styles.chipText, { color: theme.textSecondary }]}>{prompt}</Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>

      {voiceNote ? (
        <Text style={[styles.voiceNote, { color: theme.textMuted, backgroundColor: theme.surfaceAlt }]}>
          {voiceNote}
        </Text>
      ) : null}

      {/* Input Bar with Voice Button */}
      <View style={[styles.inputBar, { borderTopColor: theme.border }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Voice input"
          onPress={handleVoiceHint}
          style={[styles.micBtn, { backgroundColor: theme.surfaceAlt, borderColor: theme.border }]}
        >
          <Text style={[styles.micText, { color: theme.textSecondary }]}>◎</Text>
        </Pressable>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask Jiva anything…"
          placeholderTextColor={theme.textMuted}
          onSubmitEditing={() => void sendMessage()}
          returnKeyType="send"
          style={[
            styles.input,
            { backgroundColor: theme.inputBg, borderColor: theme.border, color: theme.text },
            Platform.OS === 'web' ? ({ outlineStyle: 'none' } as unknown as object) : undefined,
          ]}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send message"
          disabled={loading || !input.trim()}
          onPress={() => void sendMessage()}
          style={[styles.sendBtn, (!input.trim() || loading) && styles.sendBtnDisabled]}
        >
          <Text style={styles.sendText}>→</Text>
        </Pressable>
      </View>

      <Text style={[styles.disclaimer, { color: theme.textMuted }]}>
        Not a diagnostic service. Call 108/112 in emergencies.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fabWrap: { position: 'absolute', right: 16, bottom: 78, zIndex: 40 },
  panel: {
    position: 'absolute',
    right: 20,
    bottom: 84,
    width: 364,
    maxWidth: '92%',
    height: 492,
    maxHeight: '78%',
    borderRadius: 24,
    borderWidth: 1,
    overflow: 'hidden',
    zIndex: 50,
    elevation: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderBottomWidth: 1,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  auraRing: {
    width: 44,
    height: 44,
    borderRadius: 999,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  headerTitle: { fontFamily: fontFamilies.display, fontSize: 16, fontWeight: '700' },
  headerSub: { fontFamily: fontFamilies.sans, fontSize: 11.5 },
  closeBtn: {
    width: 32,
    height: 32,
    borderRadius: 999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { fontSize: 13, fontWeight: '700' },
  messagesScroll: { flex: 1 },
  messagesContent: { padding: 14, gap: 10 },
  msgRow: { flexDirection: 'row' },
  msgRowUser: { justifyContent: 'flex-end' },
  msgRowAssistant: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '84%', paddingHorizontal: 13, paddingVertical: 9, borderRadius: 16 },
  bubbleUser: { backgroundColor: brandColors.pulseOrange, borderBottomRightRadius: 4 },
  bubbleAssistant: { borderWidth: 1, borderBottomLeftRadius: 4 },
  bubbleText: { fontFamily: fontFamilies.sans, fontSize: 13.5, lineHeight: 19 },
  typingRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 4 },
  typingText: { fontFamily: fontFamilies.sans, fontSize: 12.5 },
  chipsWrap: { gap: 7, marginTop: 4 },
  chip: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipText: { fontFamily: fontFamilies.sans, fontSize: 12.5, fontWeight: '500' },
  voiceNote: { fontFamily: fontFamilies.sans, fontSize: 11.5, paddingHorizontal: 14, paddingVertical: 6 },
  inputBar: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingTop: 10, paddingBottom: 6, borderTopWidth: 1 },
  micBtn: { width: 38, height: 38, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  micText: { fontSize: 15, fontWeight: '700' },
  input: { flex: 1, minHeight: 38, borderRadius: 999, borderWidth: 1, paddingHorizontal: 14, fontFamily: fontFamilies.sans, fontSize: 13.5 },
  sendBtn: { width: 38, height: 38, borderRadius: 999, backgroundColor: brandColors.pulseOrange, alignItems: 'center', justifyContent: 'center' },
  sendBtnDisabled: { opacity: 0.45 },
  sendText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  disclaimer: { fontFamily: fontFamilies.sans, fontSize: 10.5, textAlign: 'center', paddingBottom: 8, paddingHorizontal: 12 },
});
