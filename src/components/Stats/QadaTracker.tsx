import { useState } from 'react';
import { RotateCcw } from 'lucide-react';
import type { PrayerName, PrayerRecord } from '../../models/PrayerRecord';
import { getCompactGregorianDate } from '../../utils/dateUtils';

interface QadaTrackerProps {
  missedRecords: PrayerRecord[];
  onMarkAsQada: (missedDate: string, prayer: PrayerName) => Promise<void>;
}

export function QadaTracker({ missedRecords, onMarkAsQada }: QadaTrackerProps) {
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const keyFor = (date: string, prayer: PrayerName) => `${date}_${prayer}`;

  const handleMarkAsQada = async (date: string, prayer: PrayerName) => {
    const key = keyFor(date, prayer);
    setBusyKey(key);
    setError(null);
    try {
      await onMarkAsQada(date, prayer);
    } catch (cause) {
      console.error('Could not mark prayer as Qada:', cause);
      setError('Could not update this prayer. Please try again.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <section id="qada-tracker" className="scroll-mt-4 space-y-3 rounded-xl bg-white p-4 shadow-sm dark:bg-gray-800" aria-labelledby="qada-tracker-title">
      <div>
        <h2 id="qada-tracker-title" className="text-lg font-semibold text-gray-900 dark:text-white">Make-up tracker</h2>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Prayers marked Missed appear here. When you make one up, mark it as Qada to update its status in your history.
        </p>
      </div>

      <div className="rounded-lg bg-gray-50 px-3 py-3 text-center dark:bg-gray-700/50">
        <p className="text-xl font-bold text-gray-900 dark:text-white">{missedRecords.length}</p>
        <p className="text-xs text-gray-600 dark:text-gray-300">Marked missed</p>
      </div>

      {error && <p role="alert" className="text-sm text-red-600 dark:text-red-400">{error}</p>}

      {missedRecords.length === 0 ? (
        <p className="rounded-lg bg-gray-50 p-3 text-sm text-gray-600 dark:bg-gray-700/50 dark:text-gray-300">
          No prayers are currently marked Missed.
        </p>
      ) : (
        <details className="rounded-lg border border-gray-200 dark:border-gray-700">
          <summary className="cursor-pointer px-3 py-3 text-sm font-semibold text-gray-900 dark:text-white">
            Missed prayers ({missedRecords.length})
          </summary>
          <ul className="divide-y divide-gray-100 dark:divide-gray-700">
            {missedRecords.map((item) => {
              const key = keyFor(item.gregorian_date, item.prayer_name);
              return (
                <li key={key} className="flex items-center justify-between gap-3 px-3 py-3">
                  <div>
                    <p className="text-sm font-medium text-gray-900 dark:text-white">{item.prayer_name}</p>
                    <p className="text-xs text-gray-500 dark:text-gray-400">Missed {getCompactGregorianDate(item.gregorian_date)}</p>
                  </div>
                  <button
                    type="button"
                    disabled={busyKey === key}
                    onClick={() => void handleMarkAsQada(item.gregorian_date, item.prayer_name)}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary-600 px-3 py-2 text-xs font-semibold text-white hover:bg-primary-700 disabled:opacity-60"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    Mark as Qada
                  </button>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </section>
  );
}
