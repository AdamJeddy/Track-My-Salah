import { useState, useRef, useEffect } from 'react';
import { PRAYER_NAMES, type PrayerName } from '../models/PrayerRecord';
import { useTheme } from '../context/ThemeContext';
import {
  getAllRecords,
  importRecords,
  clearAllRecords,
  getGenderPreference,
  setGenderPreference,
  getBackupMetadata,
  setBackupMetadata,
  type BackupMetadata,
} from '../services/localStorageService';
import { exportToCSV, exportCSVFile, parseCSV, readFileAsText } from '../utils/exportUtils';
import {
  Moon,
  Sun,
  Download,
  Upload,
  Trash2,
  Github,
  Info,
  AlertTriangle,
  Users,
  BellRing,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import {
  getNotificationSettings,
  DEFAULT_NOTIFICATION_SETTINGS,
  notificationsPlatform,
  notificationsSupported as notificationSupportAvailable,
  requestNotificationPermission,
  updateNotificationSettings,
  type NotificationSettings,
} from '../services/notificationService';

export function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [gender, setGender] = useState<'male' | 'female' | null>(null);
  const [notificationSettings, setNotificationSettings] = useState<NotificationSettings>(DEFAULT_NOTIFICATION_SETTINGS);
  const [notificationLoading, setNotificationLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [notificationsSupported, setNotificationsSupported] = useState<boolean>(true);
  const [backupMetadata, setBackupMetadataState] = useState<BackupMetadata | null>(null);

  // Load gender preference on mount
  useEffect(() => {
    const loadGender = async () => {
      const savedGender = await getGenderPreference();
      setGender(savedGender);
    };
    const loadNotifications = async () => {
      try {
        const settings = await getNotificationSettings();
        setNotificationSettings(settings);
      } catch (error) {
        console.error('Failed to load notification settings:', error);
      }
    };
    const loadBackupMetadata = async () => {
      try {
        setBackupMetadataState(await getBackupMetadata());
      } catch (error) {
        console.error('Failed to load backup metadata:', error);
      }
    };

    setNotificationsSupported(notificationSupportAvailable);

    loadGender();
    loadNotifications();
    loadBackupMetadata();
  }, []);

  // Handle gender change
  const handleGenderChange = async (newGender: 'male' | 'female') => {
    try {
      await setGenderPreference(newGender);
      setGender(newGender);
      setMessage({ type: 'success', text: `Gender preference updated to ${newGender}` });
    } catch (error) {
      console.error('Failed to update gender:', error);
      setMessage({ type: 'error', text: 'Failed to update gender preference' });
    }
  };

  const requestNotificationAccess = async (): Promise<boolean> => {
    const permission = await requestNotificationPermission();
    if (permission === 'granted') return true;

    setMessage({
      type: 'error',
      text:
        notificationsPlatform === 'native'
          ? 'Notifications blocked. Please enable app notifications in Android settings.'
          : 'Notifications blocked. Please enable permissions in your browser.',
    });
    return false;
  };

  const handleNotificationToggle = async (enabled: boolean) => {
    setNotificationLoading(true);
    setMessage(null);

    try {
      if (enabled && !(await requestNotificationAccess())) return;
      const nextSettings: NotificationSettings = { ...notificationSettings, enabled };

      await updateNotificationSettings(nextSettings);
      setNotificationSettings(nextSettings);

      if (nextSettings.enabled) {
        setMessage({ type: 'success', text: 'Daily reminder enabled.' });
      } else {
        setMessage({ type: 'success', text: 'Daily reminder disabled.' });
      }
    } catch (error) {
      console.error('Failed to update notifications:', error);
      setMessage({ type: 'error', text: 'Could not update notification preference.' });
    } finally {
      setNotificationLoading(false);
    }
  };

  const handleNotificationTimeChange = async (time: string) => {
    setNotificationLoading(true);
    setMessage(null);

    try {
      const nextSettings: NotificationSettings = { ...notificationSettings, time };
      await updateNotificationSettings(nextSettings);
      setNotificationSettings(nextSettings);
      setMessage({ type: 'success', text: 'Reminder time updated.' });
    } catch (error) {
      console.error('Failed to update reminder time:', error);
      setMessage({ type: 'error', text: 'Could not update reminder time.' });
    } finally {
      setNotificationLoading(false);
    }
  };

  const handlePrayerReminderChange = async (
    prayer: PrayerName,
    changes: Partial<NotificationSettings['prayerReminders'][PrayerName]>,
  ) => {
    setNotificationLoading(true);
    setMessage(null);
    try {
      if (changes.enabled && !notificationSettings.prayerReminders[prayer].time) {
        setMessage({ type: 'error', text: `Choose a time for ${prayer} first.` });
        return;
      }
      if (changes.enabled && !notificationSettings.prayerReminders[prayer].enabled
        && !(await requestNotificationAccess())) return;
      const nextSettings: NotificationSettings = {
        ...notificationSettings,
        prayerReminders: {
          ...notificationSettings.prayerReminders,
          [prayer]: { ...notificationSettings.prayerReminders[prayer], ...changes },
        },
      };
      await updateNotificationSettings(nextSettings);
      setNotificationSettings(nextSettings);
      setMessage({
        type: 'success',
        text: changes.enabled === undefined
          ? `${prayer} reminder time updated.`
          : `${prayer} reminder ${changes.enabled ? 'enabled' : 'disabled'}.`,
      });
    } catch (error) {
      console.error(`Failed to update ${prayer} reminder:`, error);
      setMessage({ type: 'error', text: `Could not update ${prayer} reminder.` });
    } finally {
      setNotificationLoading(false);
    }
  };

  const handleWeeklySummaryToggle = async (enabled: boolean) => {
    setNotificationLoading(true);
    setMessage(null);
    try {
      if (enabled && !(await requestNotificationAccess())) return;
      const nextSettings: NotificationSettings = { ...notificationSettings, weeklySummaryEnabled: enabled };
      await updateNotificationSettings(nextSettings);
      setNotificationSettings(nextSettings);
      setMessage({ type: 'success', text: enabled ? 'Weekly insight enabled.' : 'Weekly insight disabled.' });
    } catch (error) {
      console.error('Failed to update weekly summary:', error);
      setMessage({ type: 'error', text: 'Could not update weekly insight.' });
    } finally {
      setNotificationLoading(false);
    }
  };

  const handleMonthlySummaryToggle = async (enabled: boolean) => {
    setNotificationLoading(true);
    setMessage(null);
    try {
      if (enabled && !(await requestNotificationAccess())) return;
      const nextSettings: NotificationSettings = { ...notificationSettings, monthlySummaryEnabled: enabled };
      await updateNotificationSettings(nextSettings);
      setNotificationSettings(nextSettings);
      setMessage({ type: 'success', text: enabled ? 'Monthly insight enabled.' : 'Monthly insight disabled.' });
    } catch (error) {
      console.error('Failed to update monthly summary:', error);
      setMessage({ type: 'error', text: 'Could not update monthly insight.' });
    } finally {
      setNotificationLoading(false);
    }
  };

  // Export handler
  const handleExport = async () => {
    setExporting(true);
    setMessage(null);
    
    try {
      const records = await getAllRecords();
      
      if (records.length === 0) {
        setMessage({ type: 'error', text: 'No records to export' });
        return;
      }
      
      const csv = exportToCSV(records);
      const filename = `trackmysalah_export_${new Date().toISOString().split('T')[0]}.csv`;
      const exportResult = await exportCSVFile(csv, filename);
      const nextBackupMetadata: BackupMetadata = {
        createdAt: new Date().toISOString(),
        recordCount: records.length,
        destination: exportResult.mode === 'saved' ? 'Documents/TrackMySalah' : 'Downloads',
      };
      await setBackupMetadata(nextBackupMetadata);
      setBackupMetadataState(nextBackupMetadata);
      
      if (exportResult.mode === 'saved') {
        setMessage({ type: 'success', text: `Exported ${records.length} records to Documents/TrackMySalah` });
      } else {
        setMessage({ type: 'success', text: `Downloaded ${records.length} records` });
      }
    } catch (error) {
      console.error('Export failed:', error);
      setMessage({ type: 'error', text: 'Export failed. Please try again.' });
    } finally {
      setExporting(false);
    }
  };

  // Import handler
  const handleImportClick = () => {
    fileInputRef.current?.click();
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    
    setImporting(true);
    setMessage(null);
    
    try {
      const content = await readFileAsText(file);
      const records = parseCSV(content);
      
      if (records.length === 0) {
        setMessage({ type: 'error', text: 'No valid records found in file' });
        return;
      }
      
      const imported = await importRecords(records);
      setMessage({ type: 'success', text: `Imported ${imported} records` });
    } catch (error) {
      console.error('Import failed:', error);
      setMessage({ type: 'error', text: 'Import failed. Please check your file format.' });
    } finally {
      setImporting(false);
      // Reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  // Clear data handler
  const handleClearData = async () => {
    try {
      await clearAllRecords();
      setMessage({ type: 'success', text: 'Prayer and make-up records cleared' });
      setShowClearConfirm(false);
    } catch (error) {
      console.error('Clear failed:', error);
      setMessage({ type: 'error', text: 'Failed to clear data' });
    }
  };

  return (
    <div className="min-h-full pb-20">
      <div className="max-w-lg mx-auto px-4 py-4 space-y-4">
        {/* Header */}
        <div className="text-center">
          <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Settings</h1>
          <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
            Customize your experience
          </p>
        </div>

        {/* Message */}
        {message && (
          <div
            role={message.type === 'error' ? 'alert' : 'status'}
            className={`fixed bottom-24 left-4 right-4 z-50 mx-auto max-w-lg p-4 rounded-xl shadow-lg border ${
              message.type === 'success'
                ? 'bg-green-50 dark:bg-green-950 border-green-200 dark:border-green-800 text-green-700 dark:text-green-400'
                : 'bg-red-50 dark:bg-red-950 border-red-200 dark:border-red-800 text-red-700 dark:text-red-400'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <span>{message.text}</span>
              <button type="button" onClick={() => setMessage(null)} aria-label="Dismiss message" className="shrink-0 underline">
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* Appearance Section */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
            <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Appearance
            </h2>
          </div>
          
          <button
            onClick={toggleTheme}
            className="w-full flex items-center justify-between p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
          >
            <div className="flex items-center gap-3">
              {theme === 'dark' ? (
                <Moon className="w-5 h-5 text-primary-600 dark:text-primary-400" />
              ) : (
                <Sun className="w-5 h-5 text-primary-600 dark:text-primary-400" />
              )}
              <div className="text-left">
                <p className="font-medium text-gray-900 dark:text-white">Dark Mode</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  {theme === 'dark' ? 'Currently on' : 'Currently off'}
                </p>
              </div>
            </div>
            <div
              className={`w-12 h-6 rounded-full p-1 transition-colors ${
                theme === 'dark' ? 'bg-primary-600' : 'bg-gray-200'
              }`}
            >
              <div
                className={`w-4 h-4 rounded-full bg-white transition-transform ${
                  theme === 'dark' ? 'translate-x-6' : ''
                }`}
              />
            </div>
          </button>
        </div>

        {/* Preferences Section */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
            <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Preferences
            </h2>
          </div>
          
          <div className="p-4 space-y-4">
            <div className="flex items-center gap-3 mb-3">
              <Users className="w-5 h-5 text-primary-600 dark:text-primary-400" />
              <div>
                <p className="font-medium text-gray-900 dark:text-white">Gender</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Affects available prayer status options
                </p>
              </div>
            </div>
            
            <div className="flex gap-3">
              <button
                onClick={() => handleGenderChange('male')}
                className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
                  gender === 'male'
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                }`}
              >
                Male
              </button>
              <button
                onClick={() => handleGenderChange('female')}
                className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors ${
                  gender === 'female'
                    ? 'bg-primary-600 text-white'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-gray-600'
                }`}
              >
                Female
              </button>
            </div>

            <div className="h-px bg-gray-200 dark:bg-gray-700" />

            <div className="flex items-center gap-3 mb-3">
              <BellRing className="w-5 h-5 text-primary-600 dark:text-primary-400" />
              <div>
                <p className="font-medium text-gray-900 dark:text-white">Daily check-in reminder</p>
                <p className="text-sm text-gray-500 dark:text-gray-400">
                  Get a daily nudge to log your prayers
                </p>
              </div>
            </div>

            {!notificationsSupported && (
              <p className="text-sm text-red-600 dark:text-red-400">
                Notifications are not supported on this device or runtime.
              </p>
            )}

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <button
                onClick={() => handleNotificationToggle(!notificationSettings.enabled)}
                disabled={!notificationsSupported || notificationLoading}
                className={`flex-1 py-2 px-4 rounded-lg font-medium transition-colors text-left sm:text-center border ${
                  notificationSettings.enabled
                    ? 'bg-primary-600 text-white border-primary-600'
                    : 'bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-600 hover:bg-gray-200 dark:hover:bg-gray-600'
                } disabled:opacity-50`}
              >
                {notificationSettings.enabled ? 'Disable reminder' : 'Enable reminder'}
              </button>

              <div className="flex items-center gap-2 sm:w-40">
                <Clock className="w-4 h-4 text-gray-500 dark:text-gray-400" />
                <input
                  type="time"
                  value={notificationSettings.time}
                  onChange={(e) => handleNotificationTimeChange(e.target.value)}
                  disabled={!notificationSettings.enabled || notificationLoading}
                  className="flex-1 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 px-3 py-2 text-sm text-gray-900 dark:text-white disabled:opacity-50"
                />
              </div>
            </div>

            <div className="space-y-3 border-t border-gray-200 pt-4 dark:border-gray-700">
              <div>
                <h3 className="font-medium text-gray-900 dark:text-white">Prayer reminders</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">Choose a reminder time for each prayer. Times are set manually and do not adjust by location.</p>
              </div>
              {PRAYER_NAMES.map((prayer) => {
                const reminder = notificationSettings.prayerReminders[prayer];
                return (
                  <div key={prayer} className="flex items-center justify-between gap-3 rounded-lg bg-gray-50 p-3 dark:bg-gray-700/40">
                    <div className="min-w-0">
                      <label htmlFor={`reminder-${prayer}`} className="text-sm font-medium text-gray-900 dark:text-white">{prayer}</label>
                      <div className="mt-1 flex items-center gap-2">
                        <Clock className="h-4 w-4 text-gray-500 dark:text-gray-400" aria-hidden="true" />
                        <input
                          id={`reminder-${prayer}`}
                          type="time"
                          value={reminder.time}
                          onChange={(event) => void handlePrayerReminderChange(prayer, { time: event.target.value })}
                          disabled={!notificationsSupported || notificationLoading}
                          className="rounded-md border border-gray-300 bg-white px-2 py-1 text-sm text-gray-900 dark:border-gray-600 dark:bg-gray-800 dark:text-white disabled:opacity-50"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={reminder.enabled}
                      aria-label={`${prayer} reminder`}
                      onClick={() => void handlePrayerReminderChange(prayer, { enabled: !reminder.enabled })}
                      disabled={!notificationsSupported || notificationLoading}
                      className={`relative h-6 w-11 shrink-0 rounded-full p-1 transition-colors ${
                        reminder.enabled ? 'bg-primary-600' : 'bg-gray-300 dark:bg-gray-600'
                      } disabled:opacity-50`}
                    >
                      <span className={`block h-4 w-4 rounded-full bg-white transition-transform ${reminder.enabled ? 'translate-x-5' : ''}`} />
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Weekly summary toggle */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">Weekly insight</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">Every Friday: on-time rate, strongest prayer, and recent direction</p>
              </div>
              <button
                onClick={() => handleWeeklySummaryToggle(!notificationSettings.weeklySummaryEnabled)}
                disabled={!notificationsSupported || notificationLoading}
                role="switch"
                aria-checked={notificationSettings.weeklySummaryEnabled}
                aria-label="Weekly insight notifications"
                className={`w-12 h-6 rounded-full p-1 transition-colors ${
                  notificationSettings.weeklySummaryEnabled ? 'bg-primary-600' : 'bg-gray-200 dark:bg-gray-600'
                } disabled:opacity-50`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white transition-transform ${
                    notificationSettings.weeklySummaryEnabled ? 'translate-x-6' : ''
                  }`}
                />
              </button>
            </div>

            {/* Monthly summary toggle */}
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-900 dark:text-white">Monthly insight</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">On the 1st: your previous month with a month-over-month comparison</p>
              </div>
              <button
                onClick={() => handleMonthlySummaryToggle(!notificationSettings.monthlySummaryEnabled)}
                disabled={!notificationsSupported || notificationLoading}
                role="switch"
                aria-checked={notificationSettings.monthlySummaryEnabled}
                aria-label="Monthly insight notifications"
                className={`w-12 h-6 rounded-full p-1 transition-colors ${
                  notificationSettings.monthlySummaryEnabled ? 'bg-primary-600' : 'bg-gray-200 dark:bg-gray-600'
                } disabled:opacity-50`}
              >
                <div
                  className={`w-4 h-4 rounded-full bg-white transition-transform ${
                    notificationSettings.monthlySummaryEnabled ? 'translate-x-6' : ''
                  }`}
                />
              </button>
            </div>

            <p className="text-xs text-gray-500 dark:text-gray-400">
              {notificationsPlatform === 'native'
                ? 'On Android, reminders use the native local notification system.'
                : 'On web, reminders can only fire while the app is open. Keep the tab or PWA open to receive daily and prayer reminders.'}
            </p>
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
            <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              Data Management
            </h2>
          </div>

          <div className="flex items-start gap-3 border-b border-gray-100 p-4 dark:border-gray-700" role="status">
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary-600 dark:text-primary-400" />
            <div>
              <p className="font-medium text-gray-900 dark:text-white">
                {backupMetadata ? 'Latest backup is recorded' : 'No backup recorded yet'}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                {backupMetadata
                  ? `${new Date(backupMetadata.createdAt).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · ${backupMetadata.recordCount} record${backupMetadata.recordCount === 1 ? '' : 's'} · ${backupMetadata.destination}`
                  : 'Export a CSV copy so your prayer history can be restored if this device is lost or reset.'}
              </p>
            </div>
          </div>
          
          {/* Export */}
          <button
            onClick={handleExport}
            disabled={exporting}
            className="w-full flex items-center gap-3 p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors border-b border-gray-100 dark:border-gray-700 disabled:opacity-50"
          >
            <Download className="w-5 h-5 text-primary-600 dark:text-primary-400" />
            <div className="text-left">
              <p className="font-medium text-gray-900 dark:text-white">
                {exporting ? 'Exporting...' : 'Export Data (CSV)'}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Download your prayer records
              </p>
            </div>
          </button>
          
          {/* Import */}
          <button
            onClick={handleImportClick}
            disabled={importing}
            className="w-full flex items-center gap-3 p-4 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors border-b border-gray-100 dark:border-gray-700 disabled:opacity-50"
          >
            <Upload className="w-5 h-5 text-primary-600 dark:text-primary-400" />
            <div className="text-left">
              <p className="font-medium text-gray-900 dark:text-white">
                {importing ? 'Importing...' : 'Import Data (CSV)'}
              </p>
              <p className="text-sm text-gray-500 dark:text-gray-400">
                Restore from a previous export
              </p>
            </div>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            onChange={handleFileChange}
            className="hidden"
          />
          
          {/* Clear Data */}
          <button
            onClick={() => setShowClearConfirm(true)}
            className="w-full flex items-center gap-3 p-4 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors text-red-600 dark:text-red-400"
          >
            <Trash2 className="w-5 h-5" />
            <div className="text-left">
              <p className="font-medium">Clear Prayer Records</p>
              <p className="text-sm opacity-70">
                Permanently delete prayer history and make-up records
              </p>
            </div>
          </button>
        </div>

        {/* About Section */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
            <h2 className="text-sm font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              About
            </h2>
          </div>
          
          <div className="p-4 space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 bg-primary-100 dark:bg-primary-900/30 rounded-xl flex items-center justify-center">
                <span className="text-2xl">🕌</span>
              </div>
              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white">TrackMySalah</h3>
                <p className="text-sm text-gray-500 dark:text-gray-400">Version 0.5.0 Beta</p>
              </div>
            </div>
            
            <p className="text-sm text-gray-600 dark:text-gray-400">
              A simple, privacy-focused Progressive Web App to help you track your daily prayers.
              All data is stored locally on your device.
            </p>
            
            <a
              href="https://github.com/AdamJeddy/Track-My-Salah"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 text-sm text-primary-600 dark:text-primary-400 hover:underline"
            >
              <Github className="w-4 h-4" />
              View on GitHub
            </a>
          </div>
        </div>

        {/* Privacy Notice */}
        <div className="flex items-start gap-3 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-xl">
          <Info className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-blue-700 dark:text-blue-300">
            Your data never leaves your device. TrackMySalah uses local storage only - 
            no accounts, no servers, complete privacy.
          </p>
        </div>
      </div>

      {/* Clear Confirmation Modal */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-sm w-full p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-red-600 dark:text-red-400" />
              </div>
              <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                Clear Prayer Records?
              </h3>
            </div>
            
            <p className="text-sm text-gray-600 dark:text-gray-400 mb-6">
              This will permanently delete your prayer history and make-up records. Your app preferences will remain. This action cannot be undone.
              Consider exporting your data first.
            </p>
            
            <div className="flex gap-3">
              <button
                onClick={() => setShowClearConfirm(false)}
                className="flex-1 px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleClearData}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
              >
                Delete All
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

}
