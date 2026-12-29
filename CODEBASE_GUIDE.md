# TrackMySalah Codebase Guide

This document is a working map of the repository for future maintenance. The existing `README.md` explains how to run and ship the app; this guide focuses on how the code is organized and where behavior lives.

## What This App Is

TrackMySalah is a client-side prayer tracking app built with React, TypeScript, Vite, Tailwind CSS, and Capacitor.

Key characteristics:

- Offline-first
- No backend or user accounts
- Local-only persistence
- Delivered as both a PWA and a Capacitor Android app

## Runtime Architecture

### Boot flow

- `src/main.tsx`
  - Boots React.
  - Registers `public/sw.js` only on the web.
  - Skips service worker registration on native Capacitor builds.

- `src/App.tsx`
  - Wraps the app in `ThemeProvider` and `BrowserRouter`.
  - Checks onboarding and gender state on startup.
  - Redirects `/` to `/tracker` once onboarding is complete.
  - Initializes notification scheduling without blocking the onboarding redirect.

### Route map

- `/`
  - Onboarding gate.
  - Shows `OnboardingPage` until onboarding is complete.

- `/tracker`
  - Daily logging flow.

- `/stats`
  - Monthly/yearly summaries and missed-prayer history.

- `/settings`
  - Theme, gender, reminders, import/export, and data reset.

## Source Tree

### App shell

- `src/App.tsx`
- `src/main.tsx`
- `src/index.css`

### Pages

- `src/pages/OnboardingPage.tsx`
  - First-run flow leads directly to the tracker, with optional expandable guidance covering prayer statuses, strict on-time streaks, and local backups.
  - Gender preference is not required during onboarding; it can be set later in Settings and only changes which status options appear.
  - Can import generated sample data for demo/testing.

- `src/pages/TrackerPage.tsx`
  - Main day-by-day tracking screen.
  - Loads records for a selected date.
  - Saves status changes optimistically.

- `src/pages/StatsPage.tsx`
  - Loads records on entry, app resume, and date rollover, and derives:
    - streaks
    - consistency
    - a compact missed-prayer review with an in-page calendar route for full date details
    - a make-up tracker at the end of the page that changes explicitly missed prayers to Qada when marked made up
    - monthly calendar status
    - yearly heatmap status

- `src/pages/SettingsPage.tsx`
  - Theme toggle
  - Gender preference
  - Notification settings
  - CSV import/export
  - Full local data reset

### Components

- `src/components/Tracker/*`
  - Date header
  - Prayer status controls
  - Daily summary

- `src/components/Stats/*`
  - KPI card
  - Monthly grid
  - Yearly heatmap
  - Day detail modal
  - Calendar mode toggle
  - Compact missed-prayer review summary

- `src/components/Navigation/BottomNav.tsx`
  - Bottom tab navigation for non-onboarding routes.

- `src/components/InstallPrompt/InstallPrompt.tsx`
  - PWA install prompt for browsers.
  - Includes iOS manual-install instructions.

### State, models, and services

- `src/models/PrayerRecord.ts`
  - Core domain types and UI status constants.

- `src/context/ThemeContext.tsx`
  - Light/dark theme state.
  - Uses browser `localStorage`, not `localforage`.
  - Also manages the native status bar appearance via `@capacitor/status-bar`
    (green background with white icons in light mode, dark in dark mode).

- `src/services/localStorageService.ts`
  - Main persistence layer using `localforage`.

- `src/services/notificationService.ts`
  - Platform switch for notifications.

- `src/services/notificationService.web.ts`
  - Web reminder storage and scheduling.

- `src/services/notificationService.native.ts`
  - Capacitor local notification scheduling.

### Utilities

- `src/utils/dateUtils.ts`
  - Gregorian/Hijri conversions and formatting.
  - Calendar helpers for both calendar systems.

- `src/utils/exportUtils.ts`
  - CSV export/download/import helpers.

## Data Model And Persistence

### Core record

`PrayerRecord` contains:

- `id`
- `gregorian_date`
- `hijri_date`
- `prayer_name`
- `status`
- optional `notes`

The current prayer names are:

- `Fajr`
- `Dhuhr`
- `Asr`
- `Maghrib`
- `Isha`

The current statuses are:

- `Jamah`
- `Prayed`
- `Qada`
- `Missed`
- `Excused`
- `null` for unlogged

### Storage layout

`localforage` is configured once in `src/services/localStorageService.ts`.

Important keys:

- Prayer records: `prayer_<YYYY-MM-DD>_<PrayerName>`
- Gender: `user_gender`
- Onboarding flag: `onboarded`
- Notification settings: `notification_settings`

Browser-only `localStorage` keys:

- Theme: `trackmysalah_theme`
- Install prompt dismissal: `pwaInstallDismissed`

### Storage behavior

- Saving a prayer overwrites the single record for that date and prayer.
- `hijri_date` is recomputed when saving a record.
- CSV import writes records directly by date/prayer key.
- Clearing data removes prayer records, not theme or onboarding preferences.
- Saving, importing, deleting, and clearing records refreshes the Android widget after persistence. Widget failures do not roll back saved records.

## Page Behavior Details

### Onboarding

`OnboardingPage.tsx` does two important things besides the welcome UI:

- Explains the first-week logging flow and makes streak and backup rules explicit before users begin.
- Saves gender preference before entering the app.
- Optionally generates 14 days of sample records via `buildSampleData()`.

### Tracker page

`TrackerPage.tsx` is the main operational screen.

Behavior worth knowing:

- Uses `selectedDate` as the screen state.
- Loads records every time the selected date changes.
- Optimistically updates the UI before `saveRecord()` completes.
- Re-fetches if save fails.
- Allows browsing future dates, but disables logging on them.
- Passes `gender` to tracker components so `Excused` can be hidden for males.

### Stats page

`StatsPage.tsx` derives all prayer and make-up tracking state from `getAllRecords()`.

Important implications:

- Stats are computed fully client-side.
- Gregorian and Hijri views are both based on the same stored Gregorian records.
- Missed-prayer history is displayed as per-date cards with color-coded prayer badges.
- Day-detail modal re-reads records for the clicked day.

The page currently treats `Prayed`, `Jamah`, and `Qada` as completed prayers in most aggregate views.

Today's recorded prayers contribute immediately to totals and calendars. Pending slots today do not count as missed or lower consistency. Current and best streaks require every non-excused prayer to be completed on time as `Prayed` or `Jamah`; Qada, missed, and past unrecorded prayers break a streak. A fully excused day preserves a streak without increasing it.

The headline rate uses the latest 30 calendar days, starts no earlier than the first record, excludes excused prayers, and excludes today's still-pending prayers. The streak cards expose the rule and most recent break. `InsightsCard` uses the same local calculations to show the strongest prayer, a gentle focus area, and the latest seven-day direction.

### Settings page

`SettingsPage.tsx` is the operational settings hub.

Important behaviors:

- Theme is controlled through `ThemeContext`.
- Gender changes affect available tracker status options.
- Notification toggles go through the platform-specific notification service.
- Export creates a CSV from current local records and stores local metadata for the latest successful backup.
- Success and error messages remain visible above navigation while scrolling and can be dismissed.
- Import validates prayer names, statuses, and date format before saving.

### Recovery and accessibility

- The tracker shows a contextual recovery card after a strict streak break without changing streak calculations.
- Recovery guidance points to the next unlogged prayer, or acknowledges a fully logged day.
- Prayer rows pair English and Arabic names, and status controls include prayer-specific accessible labels.
- Global motion is minimized when the operating system requests reduced motion.
- Clear data removes prayer records only.

## Notifications

Notifications are intentionally split by platform.

### Platform selection

`src/services/notificationService.ts` picks the implementation using `Capacitor.isNativePlatform()`.

### Web notifications

`src/services/notificationService.web.ts`:

- Stores reminder settings in `localforage`.
- Requests browser notification permission.
- Uses `navigator.serviceWorker.ready`.
- Schedules reminders with `setTimeout`, then reschedules after firing.
- Schedules each enabled prayer reminder with its own timeout while the app is open.
- Builds weekly and monthly insight text when each summary fires.

Practical limitation:

- Web reminders only work while the app is open because they are not backed by a true periodic background scheduler.

### Native notifications

`src/services/notificationService.native.ts`:

- Uses `@capacitor/local-notifications`.
- Cancels the existing scheduled notification before reapplying settings.
- Schedules a daily check-in notification and individually configured prayer reminders.
- Schedules opt-in weekly and monthly insight notifications with on-time rate, strongest prayer, and period-over-period direction.

Native notification bodies are generated when the schedule is applied (app startup or a notification-setting change). The Stats screen always calculates from the latest records.

## Offline And PWA Behavior

- `public/sw.js` handles basic caching and SPA navigation fallback.
- `src/main.tsx` registers the service worker only on web builds.
- `InstallPrompt.tsx` handles install UX for browsers.

Service worker notes:

- Cache version is controlled by `CACHE_NAME` in `public/sw.js`.
- If cached asset behavior changes, bumping the cache name is the simplest invalidation path.

## Styling And UI Conventions

- Tailwind is configured in `tailwind.config.js`.
- Dark mode uses the `class` strategy.
- Status colors are domain-specific and reused across tracker/stats UI:
  - `prayed`
  - `jamah`
  - `missed`
  - `excused`
  - `qada`

The design is mobile-first:

- Bottom navigation is fixed.
- Tracker has a distinct mobile button grid and desktop row layout.
- Safe-area helpers are defined in `src/index.css`.
- The native status bar is styled via `@capacitor/status-bar` (green `#16a34a` in light mode,
  dark gray `#111827` in dark mode), with `html`/`body` background CSS to show the correct
  color behind the transparent overlay.
- Samsung One UI devices require the native workaround in `MainActivity.java` to force
  white status bar icons via `WindowInsetsController`.

## Change Guide

### If you add or rename a prayer status

Update all of these together:

- `src/models/PrayerRecord.ts`
- `src/components/Tracker/StatusToggle.tsx`
- `src/components/Tracker/PrayerList.tsx`
- `src/components/Tracker/DailySummary.tsx`
- `src/components/Stats/StatisticsCard.tsx`
- `src/components/Stats/MonthlyGrid.tsx`
- `src/components/Stats/YearlyHeatmap.tsx`
- `src/components/Stats/DayDetailModal.tsx`
- `src/utils/exportUtils.ts`

### If you change persistence behavior

Start in:

- `src/services/localStorageService.ts`

Then verify downstream assumptions in:

- `src/pages/TrackerPage.tsx`
- `src/pages/StatsPage.tsx`
- `src/pages/SettingsPage.tsx`
- `src/utils/exportUtils.ts`

### If you change reminder behavior

Check both implementations:

- `src/services/notificationService.web.ts`
- `src/services/notificationService.native.ts`

Keep their storage contract aligned through:

- `src/services/notificationService.ts`

### If you change calendar logic

Most date logic is centralized in:

- `src/utils/dateUtils.ts`

Anything affecting displayed calendar data should also be checked in:

- `src/pages/TrackerPage.tsx`
- `src/pages/StatsPage.tsx`
- `src/components/Stats/MonthlyGrid.tsx`
- `src/components/Stats/YearlyHeatmap.tsx`
- `src/components/Tracker/DualDateHeader.tsx`

## Known Constraints

- There is no backend, server API, or authentication layer.
- Run `npm test` for Vitest regression coverage of statistics and widget persistence/data behavior.
- Stats rely on iterating local records in memory, which is simple and fine for this app size.
- Some browser-only behavior uses `localStorage` while record data uses `localforage`; that split is intentional.
- The Android app depends on web assets built into `dist` and then synced into Capacitor.

## Related Docs

- `README.md`
- `CAPACITOR_GUIDE.md`
- `PLAY_STORE_GUIDE.md`
- `MASKABLE_ICONS.md`
