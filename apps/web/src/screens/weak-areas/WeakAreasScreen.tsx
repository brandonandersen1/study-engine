import { Link } from 'react-router-dom';
import { StudySession } from '../../components/StudySession';
import { formatMastery } from '../../lib/mastery';
import { competencyStats } from '../../lib/stats';
import type { StudySnapshot } from '../../lib/useStudy';

export function WeakAreasScreen({ snapshot }: { snapshot: StudySnapshot }) {
  const rows = [...competencyStats(snapshot.pack, snapshot.attempts)].sort(
    (left, right) => left.mastery - right.mastery || left.competency.localeCompare(right.competency),
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl font-semibold">Weak Areas</h2>
        <Link to="/weak-areas/report" className="text-sky-700 hover:underline">
          Open printable report
        </Link>
      </div>
      <CompetencyTable rows={rows} />
    </div>
  );
}

export function CompetencyTable({
  rows,
}: {
  rows: ReturnType<typeof competencyStats>;
}) {
  return (
    <table className="w-full border-collapse bg-white text-sm">
      <thead>
        <tr className="bg-slate-100 text-left">
          <th className="px-3 py-2">Competency</th>
          <th className="px-3 py-2">Domain</th>
          <th className="px-3 py-2">Seen</th>
          <th className="px-3 py-2">Mastery</th>
          <th className="px-3 py-2" />
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.competency} className="border-t border-slate-200">
            <td className="px-3 py-2">{row.competency}</td>
            <td className="px-3 py-2">{row.domainName}</td>
            <td className="px-3 py-2">{row.seen}</td>
            <td className="px-3 py-2">{row.level === 'Not started' ? 'Not started' : formatMastery(row.mastery)}</td>
            <td className="px-3 py-2">
              <Link
                to={`/weak-areas/drill/${encodeURIComponent(row.competency)}`}
                className="inline-block rounded bg-[#3b82c4] px-3 py-1 text-white hover:bg-[#2f6ea8]"
              >
                Drill
              </Link>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function WeakDrillScreen({ snapshot, competency }: { snapshot: StudySnapshot; competency: string }) {
  const items = [
    ...snapshot.pack.questions
      .filter((question) => (question.competency ?? question.domain) === competency)
      .map((item) =>
        item.type === 'recite' ? { kind: 'recite' as const, item } : { kind: 'quiz' as const, item },
      ),
    ...snapshot.pack.flashcards
      .filter((card) => (card.competency ?? card.domain) === competency)
      .map((item) => ({ kind: 'flashcard' as const, item })),
  ];
  return (
    <StudySession
      packId={snapshot.pack.id}
      mode="weak"
      items={items}
      emptyText="No items found for that competency."
      backTo="/weak-areas"
    />
  );
}
