import { PRAYER_NAMES, type PrayerName } from '../models/PrayerRecord';

export interface PrayerReminderSettings {
  enabled: boolean;
  time: string;
}

export interface NotificationSettings {
  enabled: boolean;
  time: string;
  prayerReminders: Record<PrayerName, PrayerReminderSettings>;
  weeklySummaryEnabled: boolean;
  monthlySummaryEnabled: boolean;
}

const DEFAULT_PRAYER_REMINDER: PrayerReminderSettings = { enabled: false, time: '' };

const DEFAULT_PRAYER_REMINDERS = Object.fromEntries(
  PRAYER_NAMES.map((prayer) => [prayer, { ...DEFAULT_PRAYER_REMINDER }]),
) as Record<PrayerName, PrayerReminderSettings>;

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  enabled: false,
  time: '21:00',
  prayerReminders: DEFAULT_PRAYER_REMINDERS,
  weeklySummaryEnabled: false,
  monthlySummaryEnabled: false,
};

export function normalizeNotificationSettings(
  stored: (Partial<Omit<NotificationSettings, 'prayerReminders'>> & {
    prayerReminders?: Partial<Record<PrayerName, Partial<PrayerReminderSettings>>>;
  }) | null | undefined,
): NotificationSettings {
  if (!stored) return DEFAULT_NOTIFICATION_SETTINGS;

  return {
    enabled: stored.enabled ?? DEFAULT_NOTIFICATION_SETTINGS.enabled,
    time: stored.time || DEFAULT_NOTIFICATION_SETTINGS.time,
    prayerReminders: Object.fromEntries(PRAYER_NAMES.map((prayer) => [
      prayer,
      {
        enabled: stored.prayerReminders?.[prayer]?.enabled ?? false,
        time: stored.prayerReminders?.[prayer]?.time ?? DEFAULT_PRAYER_REMINDER.time,
      },
    ])) as Record<PrayerName, PrayerReminderSettings>,
    weeklySummaryEnabled: stored.weeklySummaryEnabled ?? DEFAULT_NOTIFICATION_SETTINGS.weeklySummaryEnabled,
    monthlySummaryEnabled: stored.monthlySummaryEnabled ?? DEFAULT_NOTIFICATION_SETTINGS.monthlySummaryEnabled,
  };
}
