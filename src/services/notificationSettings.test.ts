import { describe, expect, it } from 'vitest';
import { DEFAULT_NOTIFICATION_SETTINGS, normalizeNotificationSettings } from './notificationSettings';

describe('notification settings', () => {
  it('keeps every notification opt-in by default', () => {
    expect(DEFAULT_NOTIFICATION_SETTINGS).toEqual({
      enabled: false,
      time: '21:00',
      prayerReminders: {
        Fajr: { enabled: false, time: '' },
        Dhuhr: { enabled: false, time: '' },
        Asr: { enabled: false, time: '' },
        Maghrib: { enabled: false, time: '' },
        Isha: { enabled: false, time: '' },
      },
      weeklySummaryEnabled: false,
      monthlySummaryEnabled: false,
    });
    expect(normalizeNotificationSettings(null)).toEqual(DEFAULT_NOTIFICATION_SETTINGS);
  });

  it('preserves saved choices while safely defaulting new reminder preferences', () => {
    expect(normalizeNotificationSettings({ enabled: true, time: '20:30' })).toEqual({
      enabled: true,
      time: '20:30',
      prayerReminders: DEFAULT_NOTIFICATION_SETTINGS.prayerReminders,
      weeklySummaryEnabled: false,
      monthlySummaryEnabled: false,
    });
  });
});
