import { competencyStats } from '../../lib/stats';
import type { StudySnapshot } from '../../lib/useStudy';
import { CompetencyTable } from './WeakAreasScreen';

export function WeakAreasReportScreen({ snapshot }: { snapshot: StudySnapshot }) {
  const rows = [...competencyStats(snapshot.pack, snapshot.attempts)].sort(
    (left, right) => left.mastery - right.mastery || left.competency.localeCompare(right.competency),
  );

  return (
    <div className="space-y-4">
      <div className="print-hidden flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Weak Areas Report</h2>
        <button
          type="button"
          className="rounded bg-[#3b82c4] px-4 py-2 text-white hover:bg-[#2f6ea8]"
          onClick={() => {
            window.print();
          }}
        >
          Print
        </button>
      </div>
      <p className="text-sm text-slate-600">
        {snapshot.pack.name} · generated {new Date().toLocaleString()}
      </p>
      <CompetencyTable rows={rows} />
    </div>
  );
}
