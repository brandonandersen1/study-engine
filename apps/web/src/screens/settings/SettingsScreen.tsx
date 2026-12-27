import { useEffect, useState } from 'react';
import { exportProgress, importProgress, resetProgress, writeSettings } from '../../db/db';
import type { StudySnapshot } from '../../lib/useStudy';
import { useAppStore } from '../../store';

export function SettingsScreen({ snapshot }: { snapshot: StudySnapshot }) {
  const bumpStats = useAppStore((state) => state.bumpStats);
  const [dailyGoal, setDailyGoal] = useState(String(snapshot.settings.dailyGoal));
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    setDailyGoal(String(snapshot.settings.dailyGoal));
  }, [snapshot.settings.dailyGoal]);

  return (
    <section className="mx-auto max-w-xl space-y-6 rounded border border-slate-300 bg-white px-6 py-5">
      <h2 className="text-2xl font-semibold">Settings</h2>
      {message !== null ? <p className="text-emerald-700">{message}</p> : null}
      {error !== null ? <p className="text-orange-700">{error}</p> : null}

      <label className="block text-sm">
        Daily goal
        <input
          className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
          type="number"
          min={1}
          value={dailyGoal}
          onChange={(event) => {
            setDailyGoal(event.target.value);
          }}
        />
      </label>
      <button
        type="button"
        className="rounded bg-[#3b82c4] px-4 py-2 text-white hover:bg-[#2f6ea8]"
        onClick={() => {
          const parsed = Number(dailyGoal);
          if (!Number.isInteger(parsed) || parsed < 1) {
            setError('Daily goal must be a whole number of at least 1.');
            return;
          }
          void writeSettings({ ...snapshot.settings, dailyGoal: parsed }).then(() => {
            setError(null);
            setMessage('Daily goal saved.');
            bumpStats();
          });
        }}
      >
        Save daily goal
      </button>

      <label className="block text-sm">
        Active pack
        <select
          className="mt-1 w-full rounded border border-slate-300 px-3 py-2"
          value={snapshot.pack.id}
          onChange={(event) => {
            void writeSettings({ ...snapshot.settings, activePack: event.target.value }).then(() => {
              setMessage('Active pack saved.');
              bumpStats();
            });
          }}
        >
          {snapshot.index.packs.map((pack) => (
            <option key={pack.id} value={pack.id}>
              {pack.name}
            </option>
          ))}
        </select>
      </label>

      <div className="space-y-2">
        <p className="text-sm font-medium">Progress</p>
        <button
          type="button"
          className="rounded border border-slate-300 px-4 py-2 hover:bg-slate-50"
          onClick={() => {
            void exportProgress().then((data) => {
              const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const link = document.createElement('a');
              link.href = url;
              link.download = 'study-engine-progress.json';
              link.click();
              URL.revokeObjectURL(url);
              setMessage('Progress exported.');
            });
          }}
        >
          Export progress
        </button>
        <label className="block text-sm">
          Import progress
          <input
            className="mt-1 block w-full text-sm"
            type="file"
            accept="application/json"
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file === undefined) {
                return;
              }
              void file
                .text()
                .then((text) => importProgress(JSON.parse(text) as unknown))
                .then(() => {
                  setError(null);
                  setMessage('Progress imported.');
                  bumpStats();
                })
                .catch((caught: unknown) => {
                  setMessage(null);
                  setError(caught instanceof Error ? caught.message : 'Could not import that file.');
                });
            }}
          />
        </label>
      </div>

      <div className="space-y-2 border-t border-slate-200 pt-4">
        {confirmReset ? (
          <div className="space-y-2">
            <p className="text-sm">Reset all progress for every pack? Settings stay in place.</p>
            <div className="flex gap-2">
              <button
                type="button"
                className="rounded bg-orange-600 px-4 py-2 text-white hover:bg-orange-700"
                onClick={() => {
                  void resetProgress().then(() => {
                    setConfirmReset(false);
                    setMessage('Progress reset.');
                    bumpStats();
                  });
                }}
              >
                Confirm reset
              </button>
              <button
                type="button"
                className="rounded border border-slate-300 px-4 py-2"
                onClick={() => {
                  setConfirmReset(false);
                }}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="rounded border border-orange-400 px-4 py-2 text-orange-700 hover:bg-orange-50"
            onClick={() => {
              setConfirmReset(true);
            }}
          >
            Reset progress
          </button>
        )}
      </div>
    </section>
  );
}
