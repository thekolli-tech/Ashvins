import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { accessibility, brandColors, lightTheme, spacing, typography } from '@g-health/design-tokens';
import { getMessages } from '@g-health/localization';
import type { SkydiveQueryResponse } from '@g-health/shared-types';
import { mobileApiClient } from '../../src/services/api';
import { JivaMascot, type JivaMood } from '../../src/components/JivaMascot';

export default function SkydiveScreen() {
  const t = getMessages('en');
  const [prompt, setPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [response, setResponse] = useState<SkydiveQueryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleAsk = async () => {
    if (prompt.trim().length < 2) return;
    setLoading(true);
    setError(null);
    try {
      const res = await mobileApiClient.askSkydive(prompt.trim(), 'en');
      setResponse(res);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Unable to reach Jiva right now.');
    } finally {
      setLoading(false);
    }
  };

  const jivaMood: JivaMood = loading
    ? 'thinking'
    : error
      ? 'worried'
      : response
        ? response.safetyRefusal
          ? 'worried'
          : 'reassuring'
        : 'happy';

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.headerRow}>
        <JivaMascot mood={jivaMood} size={68} float={true} />
        <View style={styles.headerCopy}>
          <Text style={styles.title}>{t.skydive.title}</Text>
          <Text style={styles.disclaimer}>{t.skydive.disclaimer}</Text>
        </View>
      </View>

      <TextInput
        style={styles.input}
        placeholder={t.skydive.placeholder}
        placeholderTextColor="#8B95A5"
        value={prompt}
        onChangeText={setPrompt}
        multiline
      />

      <Pressable style={styles.askBtn} disabled={loading} onPress={() => void handleAsk()}>
        {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.askText}>{t.skydive.send}</Text>}
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      {response ? (
        <View style={[styles.card, response.safetyRefusal && styles.cardAlert]}>
          <Text style={styles.answer}>{response.answer}</Text>
          {response.citations.map((c, idx) => (
            <Text key={idx} style={styles.citation}>
              Source: {c.label} {c.date ? `(${c.date})` : ''} · {c.sourceType}
            </Text>
          ))}
        </View>
      ) : null}

      <Pressable style={styles.backBtn} onPress={() => router.back()}>
        <Text style={styles.backText}>Back</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: lightTheme.background, padding: spacing.lg, paddingTop: spacing.xxl },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  headerCopy: { flex: 1 },
  title: { fontSize: typography.fontSize.headline, fontWeight: '700', color: brandColors.obsidian },
  disclaimer: { fontSize: typography.fontSize.caption, color: lightTheme.textSecondary, marginTop: spacing.xs, lineHeight: 18 },
  input: { backgroundColor: lightTheme.surface, borderWidth: 1.5, borderColor: lightTheme.border, borderRadius: 12, padding: spacing.md, minHeight: 88, fontSize: typography.fontSize.body, color: brandColors.obsidian, textAlignVertical: 'top' },
  askBtn: { marginTop: spacing.md, minHeight: accessibility.minTouchTarget, backgroundColor: brandColors.pulseOrange, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  askText: { color: '#FFFFFF', fontSize: typography.fontSize.bodyLarge, fontWeight: '700' },
  error: { color: lightTheme.danger, fontSize: typography.fontSize.body, marginTop: spacing.md },
  card: { marginTop: spacing.lg, backgroundColor: lightTheme.surface, borderRadius: 14, borderWidth: 1, borderColor: lightTheme.border, padding: spacing.md },
  cardAlert: { borderColor: lightTheme.danger, backgroundColor: '#FEF2F2' },
  answer: { fontSize: typography.fontSize.bodyLarge, color: brandColors.obsidian, lineHeight: 24 },
  citation: { fontSize: typography.fontSize.caption, color: lightTheme.textSecondary, marginTop: spacing.sm },
  backBtn: { marginTop: spacing.xl, minHeight: accessibility.minTouchTarget, justifyContent: 'center', alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: lightTheme.border, backgroundColor: lightTheme.surface },
  backText: { fontSize: typography.fontSize.body, fontWeight: '600', color: brandColors.obsidian },
});
