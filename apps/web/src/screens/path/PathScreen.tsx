import { Link } from 'react-router-dom';
import { writeSettings } from '../../db/db';
import { formatMastery } from '../../lib/mastery';
import { pathDomains } from '../../lib/path';
import type { StudySnapshot } from '../../lib/useStudy';
import { useAppStore } from '../../store';

export function PathScreen({ snapshot }: { snapshot: StudySnapshot }) {
  const bumpStats = useAppStore((state) => state.bumpStats);
  const rows = pathDomains(snapshot.pack, snapshot.attempts, snapshot.settings.unlockAll);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Path</h2>
        <label className="flex items-center gap-2 text-sm">
          <input
            type="checkbox"
            checked={snapshot.settings.unlockAll}
            onChange={(event) => {
              void writeSettings({ ...snapshot.settings, unlockAll: event.target.checked }).then(() => {
                bumpStats();
              });
            }}
          />
          Unlock all domains
        </label>
      </div>
      <p className="text-sm text-slate-600">
        Domains unlock in order when the previous domain reaches 70% mastery.
      </p>
      <ol className="space-y-3">
        {rows.map((row, index) => (
          <li key={row.domainId} className="rounded border border-slate-300 bg-white px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-semibold">
                  {index + 1}. {row.name}
                </p>
                <p className="text-sm text-slate-600">Mastery {formatMastery(row.mastery)}</p>
              </div>
              {row.unlocked ? (
                <Link
                  to={`/exam/category/${row.domainId}`}
                  className="rounded bg-[#3b82c4] px-3 py-1 text-white hover:bg-[#2f6ea8]"
                >
                  Start Exam
                </Link>
              ) : (
                <span className="text-sm text-slate-500">Locked</span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
