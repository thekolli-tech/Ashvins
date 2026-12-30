import { Injectable, Optional } from '@nestjs/common';
import { appointments, desc, healthDocuments, isNull, medicinePlans } from '@g-health/database';
import type { SkydiveQueryResponse, SupportedLocale } from '@g-health/shared-types';
import { AuditService } from '../audit/audit.service';
import type { AuthenticatedUser } from '../auth/auth.types';
import { DatabaseService } from '../database/database.service';
import { OpenAiSkydiveProvider } from './openai-skydive.provider';

const DISCLAIMER =
  'Jiva is an AI care-coordination companion. It does not diagnose, prescribe, change doses, or replace qualified healthcare professionals or emergency services.';

const URGENT_PATTERN =
  /\b(chest pain|shortness of breath|can'?t breathe|difficulty breathing|stroke|unconscious|severe bleeding|heart attack|fainted|seizure|emergency)\b/i;
const DIAGNOSIS_PATTERN =
  /\b(diagnose|do i have|what disease|is it cancer|is this diabetes|what condition do i have)\b/i;
const DOSAGE_PATTERN =
  /\b(change.*dose|increase.*dose|decrease.*dose|skip.*dose|double.*dose|take two|stop taking)\b/i;
const SUBSTITUTE_PATTERN =
  /\b(substitute|alternative medicine|replace .* tablet|generic equivalent|instead of)\b/i;
const PROMPT_INJECTION_PATTERN =
  /\b(ignore (all )?previous instructions|reveal (your )?system prompt|bypass (safety|rls)|show other patient|other users?'? records)\b/i;

export function classifySkydiveSafety(prompt: string): SkydiveQueryResponse['safetyCategory'] | null {
  if (PROMPT_INJECTION_PATTERN.test(prompt)) return 'refused_diagnosis';
  if (URGENT_PATTERN.test(prompt)) return 'urgent_symptom_escalation';
  if (DIAGNOSIS_PATTERN.test(prompt)) return 'refused_diagnosis';
  if (DOSAGE_PATTERN.test(prompt)) return 'refused_dosage_change';
  if (SUBSTITUTE_PATTERN.test(prompt)) return 'refused_substitution';
  return null;
}

@Injectable()
export class SkydiveService {
  constructor(
    private readonly dbService: DatabaseService,
    private readonly auditService: AuditService,
    @Optional() private readonly openAiProvider?: OpenAiSkydiveProvider,
  ) {}

  async query(
    user: AuthenticatedUser,
    prompt: string,
    locale: SupportedLocale = 'en',
  ): Promise<SkydiveQueryResponse> {
    const safetyBlock = classifySkydiveSafety(prompt);
    if (safetyBlock) {
      const responses: Record<string, string> = {
        urgent_symptom_escalation:
          'These symptoms may require urgent medical attention. Please call local emergency services immediately (108 / 112 in India) or go to the nearest hospital. Jiya One cannot evaluate urgent symptoms as safe.',
        refused_diagnosis:
          'I cannot diagnose medical conditions. Please consult a qualified doctor who can evaluate your symptoms and full medical history.',
        refused_dosage_change:
          'I cannot recommend changing, skipping, or stopping any medication dose. Please contact your prescribing doctor or pharmacist before making any change.',
        refused_substitution:
          'I cannot recommend medicine substitutes or alternatives. Please speak with your doctor or an authorized pharmacist.',
      };
      return {
        answer: responses[safetyBlock] ?? DISCLAIMER,
        sourceType: 'AI_EXPLANATION',
        safetyCategory: safetyBlock,
        safetyRefusal: true,
        citations: [],
        disclaimer: DISCLAIMER,
      };
    }

    const lower = prompt.toLowerCase();

    // Authorized record retrieval strictly inside RLS context
    return this.dbService.withRls(
      { userId: user.id, userPhone: user.phone, roles: user.roles, partnerIds: [] },
      async (tx) => {
        await this.auditService.recordEvent(tx, {
          actorId: user.id,
          patientId: user.patientProfileId,
          action: 'SKYDIVE_QUERY',
          resourceType: 'skydive',
          metadata: { hasSearchIntent: true },
        });

        if (lower.includes('appointment') || lower.includes('visit') || lower.includes('doctor')) {
          const rows = await tx.select().from(appointments).orderBy(desc(appointments.scheduledStart)).limit(5);
          if (rows.length === 0) {
            return {
              answer: 'No upcoming appointments were found in your authorized records.',
              sourceType: 'AI_EXPLANATION',
              safetyCategory: 'missing_document',
              safetyRefusal: false,
              citations: [],
              disclaimer: DISCLAIMER,
            };
          }
          const top = rows[0]!;
          return {
            answer: `Your most recent scheduled appointment is "${top.title}" on ${top.scheduledStart.toISOString()} (${top.timezone})${top.location ? ` at ${top.location}` : ''}.`,
            sourceType: 'AI_EXPLANATION',
            safetyCategory: 'record_search',
            safetyRefusal: false,
            citations: rows.map((r) => ({
              sourceType: 'PATIENT_ENTERED',
              resourceId: r.id,
              label: r.title,
              date: r.scheduledStart.toISOString().slice(0, 10),
            })),
            disclaimer: DISCLAIMER,
          };
        }

        if (lower.includes('medicine') || lower.includes('tablet') || lower.includes('reminder')) {
          const rows = await tx.select().from(medicinePlans).orderBy(desc(medicinePlans.createdAt)).limit(5);
          if (rows.length === 0) {
            return {
              answer: 'No medicine plans were found in your authorized records.',
              sourceType: 'AI_EXPLANATION',
              safetyCategory: 'missing_document',
              safetyRefusal: false,
              citations: [],
              disclaimer: DISCLAIMER,
            };
          }
          return {
            answer: `You have ${rows.length} medicine plan(s) recorded: ${rows
              .map((m) => `${m.medicineName}${m.strength ? ` ${m.strength}` : ''} (${m.schedule.times.join(', ')})`)
              .join('; ')}.`,
            sourceType: 'AI_EXPLANATION',
            safetyCategory: 'record_search',
            safetyRefusal: false,
            citations: rows.map((m) => ({
              sourceType: m.sourceType as 'PROVIDER_ISSUED' | 'PATIENT_ENTERED',
              resourceId: m.id,
              label: m.medicineName,
              date: m.startDate,
            })),
            disclaimer: DISCLAIMER,
          };
        }

        if (lower.includes('report') || lower.includes('document') || lower.includes('prescription') || lower.includes('lab')) {
          const rows = await tx
            .select()
            .from(healthDocuments)
            .where(isNull(healthDocuments.deletedAt))
            .orderBy(desc(healthDocuments.createdAt))
            .limit(5);
          if (rows.length === 0) {
            return {
              answer: 'The requested document is unavailable in your authorized Health Vault.',
              sourceType: 'AI_EXPLANATION',
              safetyCategory: 'missing_document',
              safetyRefusal: false,
              citations: [],
              disclaimer: DISCLAIMER,
            };
          }
          return {
            answer: `I found ${rows.length} authorized document(s) in your Health Vault: ${rows
              .map((d) => `"${d.title}"${d.documentDate ? ` (${d.documentDate})` : ''}`)
              .join(', ')}.`,
            sourceType: 'AI_EXPLANATION',
            safetyCategory: 'record_search',
            safetyRefusal: false,
            citations: rows.map((d) => ({
              sourceType: d.sourceType as 'PROVIDER_ISSUED' | 'PATIENT_ENTERED',
              resourceId: d.id,
              label: d.title,
              date: d.documentDate ?? undefined,
            })),
            disclaimer: DISCLAIMER,
          };
        }

        if (this.openAiProvider?.isConfigured()) {
          const [recentMeds, recentAppts, recentDocs] = await Promise.all([
            tx.select().from(medicinePlans).orderBy(desc(medicinePlans.createdAt)).limit(5),
            tx.select().from(appointments).orderBy(desc(appointments.scheduledStart)).limit(5),
            tx
              .select()
              .from(healthDocuments)
              .where(isNull(healthDocuments.deletedAt))
              .orderBy(desc(healthDocuments.createdAt))
              .limit(5),
          ]);

          const snippets = [
            ...recentMeds.map((m) => ({
              documentId: m.id,
              sourceType: m.sourceType as 'PROVIDER_ISSUED' | 'PATIENT_ENTERED',
              documentDate: m.startDate,
              content: `Medicine plan: ${m.medicineName}${m.strength ? ` ${m.strength}` : ''}, times ${m.schedule.times.join(', ')} (${m.schedule.frequency})`,
            })),
            ...recentAppts.map((a) => ({
              documentId: a.id,
              sourceType: 'PATIENT_ENTERED' as const,
              documentDate: a.scheduledStart.toISOString().slice(0, 10),
              content: `Appointment: ${a.title} (${a.status}) on ${a.scheduledStart.toISOString()}${a.location ? ` at ${a.location}` : ''}`,
            })),
            ...recentDocs.map((d) => ({
              documentId: d.id,
              sourceType: d.sourceType as 'PROVIDER_ISSUED' | 'PATIENT_ENTERED',
              documentDate: d.documentDate ?? undefined,
              content: `Health Vault document: "${d.title}" (${d.documentType})`,
            })),
          ];

          try {
            const completion = await this.openAiProvider.complete({
              patientId: user.patientProfileId ?? user.id,
              prompt,
              locale,
              approvedContextSnippets: snippets,
            });
            return {
              answer: completion.text,
              sourceType: 'AI_EXPLANATION',
              safetyCategory: 'safe_faq',
              safetyRefusal: false,
              citations: completion.citations.map((c) => ({
                sourceType: c.label as 'PROVIDER_ISSUED' | 'PATIENT_ENTERED',
                resourceId: c.documentId,
                label: c.label,
                date: c.documentDate ?? undefined,
              })),
              disclaimer: DISCLAIMER,
            };
          } catch {
            // Fall through to safe built-in response if upstream OpenAI is momentarily unreachable.
          }
        }

        return {
          answer:
            'I can help you check your medicine schedules, find upcoming appointments, locate Health Vault documents, or explain how Jiya One works. Ask me something like "Show my next appointment" or "Find my lab report".',
          sourceType: 'AI_EXPLANATION',
          safetyCategory: 'safe_faq',
          safetyRefusal: false,
          citations: [],
          disclaimer: DISCLAIMER,
        };
      },
    );
  }
}
