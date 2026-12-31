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
});
