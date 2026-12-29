import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Download, Flame, ListChecks, Sparkles } from 'lucide-react';
import { importRecords, setOnboardingStatus } from '../services/localStorageService';
import { PRAYER_NAMES, PrayerRecord, PrayerStatus } from '../models/PrayerRecord';
import { addDays, getTodayGregorian, gregorianToHijri } from '../utils/dateUtils';

const FIRST_WEEK_STEPS = [
  {
    icon: ListChecks,
    title: 'Log honestly',
    desc: 'Prayed or Jamah count as on time. Qada means made up later, Missed means missed, and Excused removes a prayer from that day’s requirement.',
    color: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-100',
  },
  {
    icon: Flame,
    title: 'Strict on-time streaks',
    desc: 'A streak grows only when every required prayer is Prayed or Jamah. Qada, missed, and past unrecorded prayers break it; fully excused days are neutral.',
    color: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-100',
  },
  {
    icon: Download,
    title: 'Keep a local backup',
    desc: 'After your first few entries, use Settings → Export Data (CSV). The app will show when your latest backup was made.',
    color: 'bg-purple-100 text-purple-800 dark:bg-purple-900/40 dark:text-purple-100',
  },
];

const SAMPLE_STATUSES: PrayerStatus[] = ['Prayed', 'Jamah', 'Prayed', 'Missed', 'Prayed', 'Excused'];

function buildSampleData(): PrayerRecord[] {
  const today = getTodayGregorian();
  const sampleRecords: PrayerRecord[] = [];

  for (let i = 0; i < 14; i++) {
    const date = addDays(today, -i);
    PRAYER_NAMES.forEach((prayer, idx) => {
      const status = SAMPLE_STATUSES[(i + idx) % SAMPLE_STATUSES.length] as PrayerStatus;
      sampleRecords.push({
        id: `${date}-${prayer}`,
        gregorian_date: date,
        hijri_date: gregorianToHijri(date),
        prayer_name: prayer,
        status,
      });
    });
  }

  return sampleRecords;
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const proceedToTracker = async (importSample = false) => {
    try {
      setLoading(true);
      if (importSample) {
        const records = buildSampleData();
        await importRecords(records);
      }
      await setOnboardingStatus(true);
      navigate('/tracker');
    } finally {
      setLoading(false);
    }
  };

  const handleGetStarted = () => {
    void proceedToTracker();
  };

  const handleSampleData = async () => {
    await proceedToTracker(true);
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 text-white">
      <div className="max-w-lg mx-auto px-6 py-10 space-y-6">
        {/* Hero */}
        <div className="flex flex-col items-center text-center space-y-4">
          <div className="w-20 h-20 rounded-full bg-emerald-600/90 flex items-center justify-center shadow-lg shadow-emerald-800/40">
            <CheckCircle2 className="w-12 h-12 text-white" />
          </div>
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight">TrackMySalah</h1>
            <p className="text-slate-300 text-base">Start today, one prayer at a time</p>
          </div>
        </div>

        {/* Actions */}
        <div className="space-y-3 pt-2">
          <button
            onClick={handleGetStarted}
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 active:scale-[0.99] transition text-base font-semibold shadow-lg shadow-emerald-900/40 disabled:opacity-60"
          >
            Get Started
          </button>
          <button
            onClick={handleSampleData}
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-white/10 hover:bg-white/15 active:scale-[0.99] transition text-base font-semibold text-white border border-white/10 disabled:opacity-60"
          >
            {loading ? 'Loading...' : 'View with Sample Data'}
          </button>
        </div>

        <details className="group rounded-xl border border-white/10 bg-slate-800/40">
          <summary className="cursor-pointer list-none px-4 py-3 text-center text-sm font-medium text-slate-200 [&::-webkit-details-marker]:hidden">
            How tracking works
            <span className="ml-2 text-slate-400 transition-transform group-open:inline-block group-open:rotate-180" aria-hidden="true">⌄</span>
          </summary>
          <section aria-labelledby="first-week-title" className="space-y-3 border-t border-white/10 p-4">
            <div className="text-center">
              <h2 id="first-week-title" className="text-lg font-semibold text-white">A few helpful details</h2>
              <p className="mt-1 text-sm text-slate-300">You can start tracking now and come back to these any time.</p>
            </div>

            <div className="space-y-3">
              {FIRST_WEEK_STEPS.map((item, index) => (
                <div
                  key={item.title}
                  className="flex gap-4 rounded-xl border border-white/5 bg-slate-800/60 p-4"
                >
                  <div className={`relative flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-xl ${item.color}`}>
                    <item.icon className="h-6 w-6 stroke-[1.5]" />
                    <span className="absolute -right-1 -top-1 flex h-5 w-5 items-center justify-center rounded-full bg-slate-700 text-xs font-bold text-white">
                      {index + 1}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <h3 className="font-semibold text-white">{item.title}</h3>
                    <p className="text-sm leading-relaxed text-slate-300">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </details>

        {/* Footer */}
        <div className="text-center text-sm text-slate-400 flex items-center justify-center gap-2">
          <Sparkles className="w-4 h-4" />
          <span>Made with care for the Muslim community</span>
        </div>
      </div>

    </div>
  );
}
