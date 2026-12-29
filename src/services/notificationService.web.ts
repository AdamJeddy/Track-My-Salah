import localforage from 'localforage';
import { getAllRecords } from './localStorageService';
import { buildNotificationInsight } from '../utils/notificationInsights';
import {
  normalizeNotificationSettings,
  type NotificationSettings,
} from './notificationSettings';
import { PRAYER_NAMES, type PrayerName } from '../models/PrayerRecord';

export type { NotificationSettings } from './notificationSettings';

const SETTINGS_KEY = 'notification_settings';
export async function getNotificationSettings(): Promise<NotificationSettings> {
  const stored = await localforage.getItem<Partial<NotificationSettings>>(SETTINGS_KEY);
  return normalizeNotificationSettings(stored);
}

export async function saveNotificationSettings(settings: NotificationSettings): Promise<void> {
  await localforage.setItem(SETTINGS_KEY, settings);
}

export async function requestNotificationPermission(): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  if (Notification.permission === 'default') {
    return Notification.requestPermission();
  }
  return Notification.permission;
}

let dailyTimeout: number | null = null;
let weeklyTimeout: number | null = null;
let monthlyTimeout: number | null = null;
const prayerTimeouts: Partial<Record<PrayerName, number>> = {};

function clearAllTimeouts() {
  [dailyTimeout, weeklyTimeout, monthlyTimeout, ...Object.values(prayerTimeouts)].forEach((t) => {
    if (t !== null) window.clearTimeout(t);
  });
  dailyTimeout = null;
  weeklyTimeout = null;
  monthlyTimeout = null;
  PRAYER_NAMES.forEach((prayer) => { delete prayerTimeouts[prayer]; });
}

function getNextDelayMs(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  const now = new Date();
  const target = new Date();
  target.setHours(hours ?? 21, minutes ?? 0, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 1);
  }
  return target.getTime() - now.getTime();
}

function getMsUntilNextFriday(h: number, m: number): number {
  const now = new Date();
  const target = new Date();
  target.setHours(h, m, 0, 0);
  const daysUntil = (5 - now.getDay() + 7) % 7; // 5 = Friday
  if (daysUntil === 0 && target.getTime() <= now.getTime()) {
    target.setDate(target.getDate() + 7);
  } else {
    target.setDate(target.getDate() + daysUntil);
  }
  return target.getTime() - now.getTime();
}

function getMsUntilNextFirstOfMonth(h: number, m: number): number {
  const now = new Date();
  const target = new Date(now.getFullYear(), now.getMonth(), 1, h, m, 0, 0);
  if (target.getTime() <= now.getTime()) {
    target.setMonth(target.getMonth() + 1);
  }
  return target.getTime() - now.getTime();
}

async function buildSummaryBody(period: 'weekly' | 'monthly'): Promise<string | null> {
  const records = await getAllRecords();
  if (records.length === 0) return null;
  return buildNotificationInsight(records, period);
}

async function showReminder(registration: ServiceWorkerRegistration) {
  try {
    await registration.showNotification('Daily reminder', {
      body: 'Log your prayers for today.',
      icon: '/android-chrome-192x192.png',
      badge: '/android-chrome-192x192.png',
      tag: 'daily-prayer-reminder',
    });
  } catch (error) {
    console.error('Notification show failed:', error);
  }
}

async function showPrayerReminder(registration: ServiceWorkerRegistration, prayer: PrayerName) {
  try {
    await registration.showNotification(`${prayer} reminder`, {
      body: `If you’ve prayed, log ${prayer} in TrackMySalah.`,
      icon: '/android-chrome-192x192.png',
      badge: '/android-chrome-192x192.png',
      tag: `prayer-reminder-${prayer.toLowerCase()}`,
    });
  } catch (error) {
    console.error(`${prayer} reminder failed:`, error);
  }
}

async function showSummaryNotification(
  registration: ServiceWorkerRegistration,
  period: 'weekly' | 'monthly',
) {
  try {
    const body = (await buildSummaryBody(period))
      || 'Your prayer insight is ready. Open the app to view it.';
    const title = period === 'weekly' ? 'Weekly prayer insight' : 'Monthly prayer insight';
    await registration.showNotification(title, {
      body,
      icon: '/android-chrome-192x192.png',
      badge: '/android-chrome-192x192.png',
      tag: `${period}-prayer-summary`,
    });
  } catch (error) {
    console.error('Summary notification failed:', error);
  }
}

export async function applyNotificationScheduler(settings: NotificationSettings): Promise<void> {
  clearAllTimeouts();

  if (typeof window === 'undefined') return;
  if (!('Notification' in window)) return;
  if (!('serviceWorker' in navigator)) return;
  if (Notification.permission !== 'granted') return;

  const [hours, minutes] = settings.time.split(':').map(Number);
  const h = hours ?? 21;
  const m = minutes ?? 0;

  const registration = await navigator.serviceWorker.ready;

  // Daily reminder
  if (settings.enabled) {
    const scheduleDaily = () => {
      const delay = getNextDelayMs(settings.time);
      dailyTimeout = window.setTimeout(async () => {
        await showReminder(registration);
        scheduleDaily();
      }, delay);
    };
    scheduleDaily();
  }

  PRAYER_NAMES.forEach((prayer) => {
    const reminder = settings.prayerReminders[prayer];
    if (!reminder.enabled || !/^\d{2}:\d{2}$/.test(reminder.time)) return;
    const schedulePrayer = () => {
      prayerTimeouts[prayer] = window.setTimeout(async () => {
        await showPrayerReminder(registration, prayer);
        schedulePrayer();
      }, getNextDelayMs(reminder.time));
    };
    schedulePrayer();
  });

  // Weekly summary (Friday)
  if (settings.weeklySummaryEnabled) {
    const scheduleWeekly = () => {
      const delay = getMsUntilNextFriday(h, m);
      weeklyTimeout = window.setTimeout(async () => {
        await showSummaryNotification(registration, 'weekly');
        scheduleWeekly();
      }, delay);
    };
    scheduleWeekly();
  }

  // Monthly summary (1st of month)
  if (settings.monthlySummaryEnabled) {
    const scheduleMonthly = () => {
      const delay = getMsUntilNextFirstOfMonth(h, m);
      monthlyTimeout = window.setTimeout(async () => {
        await showSummaryNotification(registration, 'monthly');
        scheduleMonthly();
      }, delay);
    };
    scheduleMonthly();
  }
}

export async function updateNotificationSettings(settings: NotificationSettings): Promise<void> {
  await saveNotificationSettings(settings);
  await applyNotificationScheduler(settings);
}
