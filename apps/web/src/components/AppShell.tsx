import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { writeSettings } from '../db/db';
import { formatStreak } from '../lib/progress';
import type { StudySnapshot } from '../lib/useStudy';
import { useAppStore } from '../store';

const NAV: { to: string; label: string; end?: boolean }[] = [
  { to: '/study', label: 'Study' },
  { to: '/', label: 'Dashboard', end: true },
  { to: '/exam/full', label: 'Full Exam' },
  { to: '/category-exam', label: 'Category Exam' },
  { to: '/course', label: 'Course' },
  { to: '/recite', label: 'Recite' },
  { to: '/path', label: 'Path' },
  { to: '/practice-missed', label: 'Practice Missed' },
  { to: '/review-flagged', label: 'Review Flagged' },
  { to: '/srs-review', label: 'SRS Review' },
  { to: '/flashcards', label: 'Flashcards' },
  { to: '/weak-areas', label: 'Weak Areas' },
  { to: '/quick-review', label: 'Quick Review' },
  { to: '/weak-areas/report', label: 'Weak Areas Report' },
  { to: '/settings', label: 'Settings' },
];

export function AppShell({
  snapshot,
  children,
}: {
  snapshot: StudySnapshot;
  children: ReactNode;
}) {
  const bumpStats = useAppStore((state) => state.bumpStats);
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const goal = snapshot.settings.dailyGoal;
  const goalPercent = goal <= 0 ? 0 : Math.min(100, (snapshot.attemptsToday / goal) * 100);

  const sidebar = (
    <aside className="flex h-full w-56 shrink-0 flex-col bg-[#0c2340] text-slate-100">
      <div className="px-4 pb-3 pt-4">
        <p className="flex items-center gap-2 text-lg font-semibold leading-tight">
          <img src="/icons/logo-64.png" alt="" width={32} height={32} className="h-8 w-8" />
          COE Forge
        </p>
        <label className="mt-3 block text-xs text-slate-300" htmlFor="pack-switcher">
          Pack
        </label>
        <select
          id="pack-switcher"
          className="mt-1 w-full rounded border border-slate-600 bg-[#123056] px-2 py-1 text-sm"
          value={snapshot.pack.id}
          onChange={(event) => {
            const packId = event.target.value;
            void writeSettings({ ...snapshot.settings, activePack: packId }).then(() => {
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
      </div>
      <nav className="flex-1 overflow-y-auto px-2 pb-3">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            onClick={() => {
              setMenuOpen(false);
            }}
            className={({ isActive }) =>
              `block rounded px-3 py-1.5 text-sm ${
                isActive ||
                (item.to === '/category-exam' && location.pathname.startsWith('/exam/category')) ||
                (item.to === '/course' && location.pathname.startsWith('/course/')) ||
                (item.to === '/weak-areas' && location.pathname.startsWith('/weak-areas/drill'))
                  ? 'bg-[#6d3d8f] text-white'
                  : 'text-slate-100 hover:bg-[#16365c]'
              }`
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>
      <div className="space-y-1 border-t border-slate-700 px-4 py-3 text-xs text-slate-200">
        <p>Total Questions: {snapshot.pack.questionCount}</p>
        <p>Domains: {snapshot.pack.domains.length}</p>
        <p>Missed Pool: {snapshot.missedPool}</p>
        <p className="text-amber-300">Streak: {formatStreak(snapshot.streak)}</p>
        <p>Daily Goal</p>
        <div className="h-2 overflow-hidden rounded bg-slate-700">
          <div className="h-full bg-sky-400" style={{ width: `${goalPercent}%` }} />
        </div>
        <p>
          {snapshot.attemptsToday}/{goal} questions
        </p>
        <p className="text-sky-300">SRS Due: {snapshot.srsDue}</p>
      </div>
    </aside>
  );

  return (
    <div className="flex min-h-screen bg-[#f4f6f8] text-slate-800">
      <div className={`${menuOpen ? 'fixed inset-0 z-40 flex' : 'hidden'} md:static md:flex`}>
        <div className="h-full">{sidebar}</div>
        {menuOpen ? (
          <button
            type="button"
            className="flex-1 bg-black/40 md:hidden"
            aria-label="Close menu"
            onClick={() => {
              setMenuOpen(false);
            }}
          />
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 bg-[#3b82c4] px-4 py-3 text-white md:justify-center md:px-6">
          <button
            type="button"
            className="rounded border border-white/40 px-2 py-1 text-sm md:hidden"
            onClick={() => {
              setMenuOpen(true);
            }}
          >
            Menu
          </button>
          <p className="min-w-0 flex-1 break-words text-center text-base font-semibold leading-tight md:flex-none md:text-lg">
            COE Forge - Where experts are made
          </p>
        </header>
        <main className="flex-1 overflow-auto p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}
