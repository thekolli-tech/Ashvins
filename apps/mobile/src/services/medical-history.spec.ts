import type {
  AppointmentView,
  HealthDocumentView,
  MedicinePlanView,
} from '@g-health/shared-types';
import { buildUnifiedHistoryTimeline } from './medical-history';

describe('buildUnifiedHistoryTimeline', () => {
  it('merges medicines, appointments, and documents in reverse-chronological order', () => {
    const medicines = [
      {
        id: 'm1',
        medicineName: 'Amlodipine',
        strength: '5mg',
        instructions: '1 tablet morning',
        isActive: true,
        createdAt: '2026-12-20T08:00:00.000Z',
      },
    ] as unknown as MedicinePlanView[];

    const appointments = [
      {
        id: 'a1',
        title: 'Cardiology Review',
        appointmentType: 'consultation',
        location: 'City Clinic',
        scheduledStart: '2026-12-30T10:30:00.000Z',
        status: 'confirmed',
      },
    ] as unknown as AppointmentView[];

    const documents = [
      {
        id: 'd1',
        title: 'Lipid Profile',
        documentType: 'lab_report',
        providerName: 'Apex Lab',
        documentDate: '2026-12-25',
        createdAt: '2026-12-25T09:00:00.000Z',
        uploadStatus: 'uploaded',
      },
    ] as unknown as HealthDocumentView[];

    const timeline = buildUnifiedHistoryTimeline({ medicines, appointments, documents });
    expect(timeline.map((i) => i.id)).toEqual(['apt-a1', 'doc-d1', 'med-m1']);
    expect(timeline[0]?.subtitle).toBe('consultation · City Clinic');
    expect(timeline[1]?.subtitle).toBe('lab report · Apex Lab');
    expect(timeline[2]?.subtitle).toBe('5mg · 1 tablet morning');
  });

  it('handles empty inputs gracefully', () => {
    expect(buildUnifiedHistoryTimeline({ medicines: [], appointments: [], documents: [] })).toEqual([]);
  });
});
