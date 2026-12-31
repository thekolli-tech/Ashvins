import fs from 'node:fs';
import path from 'node:path';

describe('AndroidManifest.xml security hardening', () => {
  const manifestPath = path.resolve(
    __dirname,
    '../../android/app/src/main/AndroidManifest.xml',
  );
  const manifest = fs.readFileSync(manifestPath, 'utf8');

  it('disables Android backup (allowBackup="false")', () => {
    expect(manifest).toContain('android:allowBackup="false"');
    expect(manifest).not.toContain('android:allowBackup="true"');
  });

  it('keeps reminder receivers and FileProvider non-exported', () => {
    expect(manifest).toMatch(/ReminderAlarmReceiver"[^>]*android:exported="false"/);
    expect(manifest).toMatch(/ReminderBootReceiver"[^>]*android:exported="false"/);
    expect(manifest).toMatch(/FileProvider"[^>]*android:exported="false"/);
  });

  it('explicitly removes dangerous storage and overlay permissions', () => {
    expect(manifest).toContain('READ_EXTERNAL_STORAGE" tools:node="remove"');
    expect(manifest).toContain('WRITE_EXTERNAL_STORAGE" tools:node="remove"');
    expect(manifest).toContain('SYSTEM_ALERT_WINDOW" tools:node="remove"');
  });

  it('withReminderEngine plugin enforces allowBackup="false" during Expo prebuild', () => {
    jest.doMock('expo/config-plugins', () => ({
      withAndroidManifest: (cfg: unknown, mutator: (c: unknown) => unknown) => mutator(cfg),
    }));
    const withReminderEngine = require('../../plugins/withReminderEngine') as (c: {
      modResults: { manifest: { application: Array<{ $: Record<string, string>; receiver: unknown[] }> } };
    }) => {
      modResults: { manifest: { application: Array<{ $: Record<string, string>; receiver: unknown[] }> } };
    };
    const result = withReminderEngine({
      modResults: {
        manifest: {
          application: [{ $: { 'android:allowBackup': 'true' }, receiver: [] }],
        },
      },
    });
    const app = result.modResults.manifest.application[0]!;
    expect(app.$['android:allowBackup']).toBe('false');
    expect(app.receiver).toHaveLength(2);
    jest.dontMock('expo/config-plugins');
  });
});
