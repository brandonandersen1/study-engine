import { Link } from 'react-router-dom';
import { OverviewPanel } from '../../components/OverviewPanel';
import { formatStreak } from '../../lib/progress';
import { domainStats } from '../../lib/stats';
import type { StudySnapshot } from '../../lib/useStudy';

export function DashboardScreen({ snapshot }: { snapshot: StudySnapshot }) {
  const remaining = Math.max(0, snapshot.settings.dailyGoal - snapshot.attemptsToday);
  const started = domainStats(snapshot.pack, snapshot.attempts).filter((domain) => domain.seen > 0);
  const weakest = [...started].sort(
    (left, right) => left.mastery - right.mastery || left.name.localeCompare(right.name),
  )[0];

  return (
    <div className="space-y-5">
      <h2 className="text-center text-2xl font-semibold">Dashboard</h2>
      <div className="grid gap-4 md:grid-cols-3">
        <SummaryCard label="Streak" value={formatStreak(snapshot.streak)} />
        <SummaryCard
          label="Daily goal"
          value={`${snapshot.attemptsToday}/${snapshot.settings.dailyGoal}`}
        />
        <SummaryCard label="SRS due" value={String(snapshot.srsDue)} />
      </div>
      <section className="rounded border border-slate-300 bg-white px-5 py-4">
        <h3 className="font-semibold">Next suggested action</h3>
        <p className="mt-2 text-sm text-slate-600">{nextActionText(snapshot, remaining, weakest?.name)}</p>
        <div className="mt-3">{nextActionLink(snapshot, weakest?.domainId)}</div>
      </section>
      <OverviewPanel pack={snapshot.pack} attempts={snapshot.attempts} />
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded border border-slate-300 bg-white px-4 py-3">
      <p className="text-sm text-slate-500">{label}</p>
      <p className="mt-1 text-xl font-semibold">{value}</p>
    </div>
  );
}

function nextActionText(
  snapshot: StudySnapshot,
  remaining: number,
  weakestName: string | undefined,
): string {
  if (snapshot.attempts.length === 0) {
    return 'Start a full exam to begin tracking mastery.';
  }
  if (snapshot.missedPool > 0) {
    return `${snapshot.missedPool} missed ${snapshot.missedPool === 1 ? 'item is' : 'items are'} waiting in the missed pool.`;
  }
  if (remaining > 0) {
    return `${remaining} more ${remaining === 1 ? 'question' : 'questions'} will meet today’s goal.`;
  }
  if (weakestName !== undefined) {
    return `Your lowest mastery domain is ${weakestName}.`;
  }
  return 'Keep reviewing to hold your streak.';
}

function nextActionLink(snapshot: StudySnapshot, weakestDomainId: string | undefined) {
  if (snapshot.attempts.length === 0) {
    return (
      <Link className="text-sky-700 hover:underline" to="/exam/full">
        Start Full Exam
      </Link>
    );
  }
  if (snapshot.missedPool > 0) {
    return (
      <Link className="text-sky-700 hover:underline" to="/practice-missed">
        Practice Missed
      </Link>
    );
  }
  if (weakestDomainId !== undefined) {
    return (
      <Link className="text-sky-700 hover:underline" to={`/exam/category/${weakestDomainId}`}>
        Drill weakest domain
      </Link>
    );
  }
  return (
    <Link className="text-sky-700 hover:underline" to="/category-exam">
      Open Category Exam
    </Link>
  );
}
