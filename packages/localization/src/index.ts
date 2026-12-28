import type { SupportedLocale } from '@g-health/shared-types';

export const messages = {
  en: {
    brand: {
      name: 'Jiya One',
      tagline: 'Care, connected.',
      poweredBy: 'Powered by Genemax',
    },
    home: {
      today: 'Today',
      medicines: 'Medicines',
      appointments: 'Appointments',
      reports: 'Health Vault',
      askSkydive: 'Ask Jiva',
      needHelp: 'Need Help',
      greeting: 'Your care, all in one place.',
      offlineNotice: 'You appear to be offline. Saved reminders remain available on this device.',
    },
    reminders: {
      safeTitle: 'Jiya One',
      safeBody: 'You have a scheduled reminder. Open Jiya One to view the details.',
      taken: 'Taken',
      skipped: 'Skipped',
      later: 'Later',
      missed: 'Missed',
      empty: 'No reminders scheduled right now.',
      forceStopNotice:
        'Note: Force-stopping Jiya One in Android settings can pause alarms until you reopen the app.',
    },
    medicines: {
      title: 'Medicines',
      add: 'Add medicine plan',
      empty: 'No medicine plans added yet.',
      providerIssued: 'Provider-issued',
      patientEntered: 'Patient-entered',
    },
    appointments: {
      title: 'Appointments',
      add: 'Add appointment',
      empty: 'No upcoming appointments.',
      cancel: 'Cancel',
    },
    vault: {
      title: 'Health Vault',
      empty: 'No health documents stored yet.',
      privateNotice: 'All records are stored privately and shared only with your explicit consent.',
    },
    skydive: {
      title: 'Ask Jiva',
      placeholder: 'Ask about your records, appointments, or app help…',
      send: 'Ask',
      disclaimer:
        'Jiva explains records and helps coordinate care. It does not diagnose, prescribe, or change doses.',
    },
    safety: {
      emergencyNotice:
        'Jiya One is not an emergency response service. Call local emergency services immediately in an urgent situation.',
      needHelpTitle: 'Need Help',
    },
    guardian: {
      title: 'Family Care',
      connectedPatients: 'Connected Patients',
      invitations: 'Invitations',
      carePlan: 'Shared Care Plan',
      checkins: 'Daily Check-ins',
      permissions: 'Sharing Permissions',
      settings: 'Settings',
      notShared: 'Not shared by patient',
      noPatients: 'No connected patients yet.',
      noteLabel: 'Guardian-entered note (not a provider instruction)',
      missedReminderNotice:
        'A missed reminder is not proof that medication was not taken. Check in kindly with the patient.',
    },
  },
  kn: {
    brand: {
      name: 'ಜಿಯಾ ಒನ್',
      tagline: 'ಆರೈಕೆ, ಸಂಪರ್ಕಿತ.',
      poweredBy: 'ಜೆನೆಮ್ಯಾಕ್ಸ್ ನಿಂದ ಚಾಲಿತ',
    },
    home: {
      today: 'ಇಂದು',
      medicines: 'ಔಷಧಗಳು',
      appointments: 'ಭೇಟಿಗಳು',
      reports: 'ಹೆಲ್ತ್ ವಾಲ್ಟ್',
      askSkydive: 'ಜೀವ ಕೇಳಿ',
      needHelp: 'ಸಹಾಯ ಬೇಕೇ',
      greeting: 'ನಿಮ್ಮ ಆರೈಕೆ, ಒಂದೇ ಸ್ಥಳದಲ್ಲಿ.',
      offlineNotice: 'ನೀವು ಆಫ್‌ಲೈನ್‌ನಲ್ಲಿದ್ದೀರಿ. ಉಳಿಸಿದ ಜ್ಞಾಪನೆಗಳು ಈ ಸಾಧನದಲ್ಲಿ ಲಭ್ಯವಿವೆ.',
    },
    reminders: {
      safeTitle: 'Jiya One',
      safeBody: 'ನಿಮಗೆ ನಿಗದಿತ ಜ್ಞಾಪನೆ ಇದೆ. ವಿವರಗಳನ್ನು ನೋಡಲು Jiya One ತೆರೆಯಿರಿ.',
      taken: 'ತೆಗೆದುಕೊಂಡೆ',
      skipped: 'ಬಿಟ್ಟುಬಿಟ್ಟೆ',
      later: 'ನಂತರ',
      missed: 'ತಪ್ಪಿದೆ',
      empty: 'ಈಗ ಯಾವುದೇ ಜ್ಞಾಪನೆಗಳಿಲ್ಲ.',
      forceStopNotice:
        'ಸೂಚನೆ: Android ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ Jiya One ಫೋರ್ಸ್-ಸ್ಟಾಪ್ ಮಾಡಿದರೆ ಅಲಾರಂಗಳು ನಿಲ್ಲಬಹುದು.',
    },
    medicines: {
      title: 'ಔಷಧಗಳು',
      add: 'ಔಷಧ ಯೋಜನೆ ಸೇರಿಸಿ',
      empty: 'ಇನ್ನೂ ಯಾವುದೇ ಔಷಧ ಯೋಜನೆಗಳಿಲ್ಲ.',
      providerIssued: 'ವೈದ್ಯರು ನೀಡಿದ್ದು',
      patientEntered: 'ರೋಗಿ ಸೇರಿಸಿದ್ದು',
    },
    appointments: {
      title: 'ಭೇಟಿಗಳು',
      add: 'ಭೇಟಿ ಸೇರಿಸಿ',
      empty: 'ಮುಂಬರುವ ಭೇಟಿಗಳಿಲ್ಲ.',
      cancel: 'ರದ್ದುಮಾಡಿ',
    },
    vault: {
      title: 'ಹೆಲ್ತ್ ವಾಲ್ಟ್',
      empty: 'ಇನ್ನೂ ಯಾವುದೇ ದಾಖಲೆಗಳಿಲ್ಲ.',
      privateNotice: 'ಎಲ್ಲಾ ದಾಖಲೆಗಳು ಖಾಸಗಿಯಾಗಿವೆ ಮತ್ತು ನಿಮ್ಮ ಒಪ್ಪಿಗೆಯಿಂದ ಮಾತ್ರ ಹಂಚಲಾಗುತ್ತದೆ.',
    },
    skydive: {
      title: 'ಜೀವ ಕೇಳಿ',
      placeholder: 'ನಿಮ್ಮ ವರದಿಗಳು, ಭೇಟಿಗಳು ಅಥವಾ ಆಪ್ ಸಹಾಯದ ಬಗ್ಗೆ ಕೇಳಿ…',
      send: 'ಕೇಳಿ',
      disclaimer:
        'ಜೀವ ದಾಖಲೆಗಳನ್ನು ವಿವರಿಸುತ್ತದೆ ಮತ್ತು ಆರೈಕೆಗೆ ಸಹಾಯ ಮಾಡುತ್ತದೆ. ಇದು ರೋಗನಿರ್ಣಯ ಅಥವಾ ಔಷಧ ಬದಲಾವಣೆ ಮಾಡುವುದಿಲ್ಲ.',
    },
    safety: {
      emergencyNotice:
        'ಜಿಯಾ ಒನ್ ತುರ್ತು ಸೇವೆ ಅಲ್ಲ. ತುರ್ತು ಪರಿಸ್ಥಿತಿಯಲ್ಲಿ ತಕ್ಷಣ ಸ್ಥಳೀಯ ತುರ್ತು ಸೇವೆಗೆ ಕರೆ ಮಾಡಿ.',
      needHelpTitle: 'ಸಹಾಯ ಬೇಕೇ',
    },
    guardian: {
      title: 'ಕುಟುಂಬ ಆರೈಕೆ',
      connectedPatients: 'ಸಂಪರ್ಕಿತ ರೋಗಿಗಳು',
      invitations: 'ಆಹ್ವಾನಗಳು',
      carePlan: 'ಹಂಚಿದ ಆರೈಕೆ ಯೋಜನೆ',
      checkins: 'ದೈನಂದಿನ ಚೆಕ್-ಇನ್',
      permissions: 'ಹಂಚಿಕೆ ಅನುಮತಿಗಳು',
      settings: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳು',
      notShared: 'ರೋಗಿಯಿಂದ ಹಂಚಲಾಗಿಲ್ಲ',
      noPatients: 'ಇನ್ನೂ ಯಾವುದೇ ಸಂಪರ್ಕಿತ ರೋಗಿಗಳಿಲ್ಲ.',
      noteLabel: 'ಪೋಷಕರು ಸೇರಿಸಿದ ಟಿಪ್ಪಣಿ (ವೈದ್ಯರ ಸೂಚನೆ ಅಲ್ಲ)',
      missedReminderNotice:
        'ತಪ್ಪಿದ ಜ್ಞಾಪನೆಯು ಔಷಧ ತೆಗೆದುಕೊಳ್ಳಲಿಲ್ಲ ಎಂಬುದಕ್ಕೆ ಪುರಾವೆಯಲ್ಲ. ರೋಗಿಯೊಂದಿಗೆ ದಯೆಯಿಂದ ವಿಚಾರಿಸಿ.',
    },
  },
} as const;

export type MessageCatalog = (typeof messages)['en'];

export function getMessages(locale: SupportedLocale = 'en') {
  return messages[locale] ?? messages.en;
}
