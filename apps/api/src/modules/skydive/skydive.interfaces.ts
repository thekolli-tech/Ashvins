import type { DataSourceType, SupportedLocale } from '@g-health/shared-types';

export interface SkydiveCompletionRequest {
  patientId: string;
  locale: SupportedLocale;
  prompt: string;
  approvedContextSnippets: Array<{
    sourceType: DataSourceType;
    documentId?: string;
    documentDate?: string;
    content: string;
  }>;
}

export interface SkydiveCompletionResponse {
  text: string;
  sourceType: 'AI_EXPLANATION';
  citations: Array<{
    documentId?: string;
    documentDate?: string;
    label: string;
  }>;
  safetyRefusal: boolean;
}

/** Provider-independent LLM interface for Skydive. */
export interface SkydiveLlmProvider {
  readonly name: string;
  complete(request: SkydiveCompletionRequest): Promise<SkydiveCompletionResponse>;
}

/** Deferred STT interface — Android speech services will plug in when enabled. */
export interface SpeechToTextProvider {
  readonly name: string;
  transcribe(audioBuffer: Uint8Array, locale: SupportedLocale): Promise<string>;
}

/** Deferred TTS interface — Android speech services will plug in when enabled. */
export interface TextToSpeechProvider {
  readonly name: string;
  synthesize(text: string, locale: SupportedLocale): Promise<Uint8Array>;
}
