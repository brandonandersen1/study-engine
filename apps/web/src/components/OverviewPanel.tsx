import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type { Attempt } from '../db/db';
import { barTone, formatMastery, formatMasteryChartLabel } from '../lib/mastery';
import type { PackDetail } from '../lib/packs';
import { domainStats, examStats, type DomainStats } from '../lib/stats';

type SortKey = 'name' | 'items' | 'seen' | 'mastered' | 'accuracy' | 'mastery';

const BAR_CLASS = {
  green: 'bg-emerald-500',
  blue: 'bg-sky-500',
  orange: 'bg-orange-400',
} as const;

export function OverviewPanel({ pack, attempts }: { pack: PackDetail; attempts: readonly Attempt[] }) {
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const exam = examStats(pack, attempts);
  const domains = domainStats(pack, attempts);
  const rows = useMemo(() => sortDomains(domains, sortKey), [domains, sortKey]);

  return (
    <div className="space-y-5">
      <section className="rounded border border-sky-100 bg-[#e7f3fb] px-6 py-5 text-center">
        <h2 className="text-xl font-semibold">Full Exam Mastery</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 lg:grid-cols-6">
          <Stat label="Items" value={String(exam.items)} />
          <Stat label="Seen" value={String(exam.seen)} />
          <Stat label="Mastered" value={String(exam.mastered)} />
          <Stat label="Accuracy" value={formatMastery(exam.accuracy)} />
          <Stat label="Mastery" value={formatMastery(exam.mastery)} accent />
          <Stat label="Level" value={exam.level} accent />
        </div>
        <Link
          to="/exam/full"
          className="mt-4 inline-block rounded bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          Start Full Exam
        </Link>
      </section>

      <section className="rounded border border-slate-300 bg-white px-6 py-5">
        <h2 className="text-center text-xl font-semibold">Category Mastery Chart</h2>
        <ul className="mt-4 space-y-2">
          {domains.map((domain) => (
            <li key={domain.domainId} className="grid grid-cols-1 items-center gap-2 text-sm sm:grid-cols-[minmax(0,14rem)_1fr_minmax(12rem,auto)] sm:gap-3">
              <span className="truncate text-slate-600 sm:text-right">{domain.name}</span>
              <div className="h-3 overflow-hidden rounded bg-slate-200">
                <div
                  className={`h-full ${BAR_CLASS[barTone(domain.mastery)]}`}
                  style={{ width: `${domain.mastery}%` }}
                />
              </div>
              <span className="text-slate-600">
                {formatMasteryChartLabel(domain.mastery, domain.seen, domain.items)}
              </span>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <div className="mb-2 flex justify-end">
          <label className="text-sm text-slate-600">
            Sort by:{' '}
            <select
              className="rounded border border-slate-300 bg-white px-2 py-1"
              value={sortKey}
              onChange={(event) => {
                setSortKey(event.target.value as SortKey);
              }}
            >
              <option value="name">Category Name</option>
              <option value="items">Items</option>
              <option value="seen">Seen</option>
              <option value="mastered">Mastered</option>
              <option value="accuracy">Accuracy %</option>
              <option value="mastery">Mastery %</option>
            </select>
          </label>
        </div>
        <div className="overflow-x-auto">
        <table className="w-full min-w-[36rem] border-collapse bg-white text-sm">
          <thead>
            <tr className="bg-slate-100 text-left">
              <th className="px-3 py-2">Category</th>
              <th className="px-3 py-2">Items</th>
              <th className="px-3 py-2">Seen</th>
              <th className="px-3 py-2">Mastered</th>
              <th className="px-3 py-2">Accuracy %</th>
              <th className="px-3 py-2">Mastery %</th>
              <th className="px-3 py-2" />
            </tr>
          </thead>
          <tbody>
            {rows.map((domain) => (
              <tr key={domain.domainId} className="border-t border-slate-200">
                <td className="px-3 py-2">{domain.name}</td>
                <td className="px-3 py-2">{domain.items}</td>
                <td className="px-3 py-2">{domain.seen}</td>
                <td className="px-3 py-2">{domain.mastered}</td>
                <td className="px-3 py-2">{formatMastery(domain.accuracy)}</td>
                <td className="px-3 py-2">{formatMastery(domain.mastery)}</td>
                <td className="px-3 py-2">
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to={`/study?category=${domain.domainId}`}
                      className="inline-block rounded bg-emerald-600 px-3 py-1 text-white hover:bg-emerald-700"
                    >
                      Study
                    </Link>
                    {domain.quizItems > 0 ? (
                      <Link
                        to={`/exam/category/${domain.domainId}`}
                        className="inline-block rounded bg-[#3b82c4] px-3 py-1 text-white hover:bg-[#2f6ea8]"
                      >
                        Start Exam
                      </Link>
                    ) : (
                      <span className="text-slate-400">No quiz items</span>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value, accent = false }: { label: string; value: string; accent?: boolean }) {
  return (
    <div>
      <p className="text-slate-500">{label}</p>
      <p className={`text-lg font-semibold ${accent ? 'text-sky-700' : ''}`}>{value}</p>
    </div>
  );
}

function sortDomains(domains: DomainStats[], sortKey: SortKey): DomainStats[] {
  const copy = [...domains];
  copy.sort((left, right) => {
    if (sortKey === 'name') {
      return left.name.localeCompare(right.name);
    }
    return right[sortKey] - left[sortKey];
  });
  return copy;
}
