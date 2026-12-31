import type {
  AppointmentView,
  HealthDocumentView,
  MedicinePlanView,
} from '@g-health/shared-types';

export interface UnifiedHistoryItem {
  id: string;
  kind: 'medicine' | 'appointment' | 'document';
  title: string;
  subtitle: string;
  timestamp: string;
  status: string;
}

/**
 * Merges authorized patient medicines, appointments, and Health Vault documents
 * into a single reverse-chronological care history timeline.
 */
export function buildUnifiedHistoryTimeline(params: {
  medicines: readonly MedicinePlanView[];
  appointments: readonly AppointmentView[];
  documents: readonly HealthDocumentView[];
}): UnifiedHistoryItem[] {
  const items: UnifiedHistoryItem[] = [];

  for (const m of params.medicines) {
    items.push({
      id: `med-${m.id}`,
      kind: 'medicine',
      title: m.medicineName,
      subtitle: [m.strength, m.instructions].filter(Boolean).join(' · ') || 'Medicine plan',
      timestamp: m.createdAt,
      status: m.isActive ? 'active' : 'paused',
    });
  }

  for (const a of params.appointments) {
    items.push({
      id: `apt-${a.id}`,
      kind: 'appointment',
      title: a.title,
      subtitle: `${a.appointmentType}${a.location ? ` · ${a.location}` : ''}`,
      timestamp: a.scheduledStart,
      status: a.status,
    });
  }

  for (const d of params.documents) {
    items.push({
      id: `doc-${d.id}`,
      kind: 'document',
      title: d.title,
      subtitle: `${d.documentType.replace('_', ' ')}${d.providerName ? ` · ${d.providerName}` : ''}`,
      timestamp: d.documentDate ? `${d.documentDate}T00:00:00.000Z` : d.createdAt,
      status: d.uploadStatus,
    });
  }

  return items.sort((a, b) => {
    const ta = new Date(a.timestamp).getTime();
    const tb = new Date(b.timestamp).getTime();
    return (Number.isNaN(tb) ? 0 : tb) - (Number.isNaN(ta) ? 0 : ta);
  });
}
