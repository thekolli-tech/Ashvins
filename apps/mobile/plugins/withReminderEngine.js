const { withAndroidManifest } = require('expo/config-plugins');

/**
 * Expo Config Plugin: registers Jiya One native Android BroadcastReceivers
 * for AlarmManager reminders and boot/time/timezone/update recovery.
 */
module.exports = function withReminderEngine(config) {
  return withAndroidManifest(config, (modConfig) => {
    const app = modConfig.modResults.manifest.application?.[0];
    if (!app) return modConfig;

    // Security hardening: disallow ADB/cloud backup of local app data.
    app.$ = app.$ ?? {};
    app.$['android:allowBackup'] = 'false';

    app.receiver = app.receiver ?? [];

    const hasReceiver = (name) =>
      app.receiver.some((r) => r.$?.['android:name'] === name);

    const alarmReceiverName = 'com.genemax.ghealth.reminders.ReminderAlarmReceiver';
    if (!hasReceiver(alarmReceiverName)) {
      app.receiver.push({
        $: {
          'android:name': alarmReceiverName,
          'android:exported': 'false',
        },
      });
    }

    const bootReceiverName = 'com.genemax.ghealth.reminders.ReminderBootReceiver';
    if (!hasReceiver(bootReceiverName)) {
      app.receiver.push({
        $: {
          'android:name': bootReceiverName,
          'android:enabled': 'true',
          'android:exported': 'false',
        },
        'intent-filter': [
          {
            action: [
              { $: { 'android:name': 'android.intent.action.BOOT_COMPLETED' } },
              { $: { 'android:name': 'android.intent.action.TIME_SET' } },
              { $: { 'android:name': 'android.intent.action.TIMEZONE_CHANGED' } },
              { $: { 'android:name': 'android.intent.action.MY_PACKAGE_REPLACED' } },
            ],
          },
        ],
      });
    }

    return modConfig;
  });
};
