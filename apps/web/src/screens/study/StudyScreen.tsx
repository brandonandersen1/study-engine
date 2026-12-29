import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { StudySession } from '../../components/StudySession';
import { writeSettings } from '../../db/db';
import { shuffleItems } from '../../lib/quiz';
import type { ReviewItem } from '../../lib/review';
import {
  matchingStudyItems,
  parseStudySelection,
  topicsForCategory,
  withCategory,
  type StudyCount,
  type StudySelection,
  type StudyStatus,
  type StudyType,
} from '../../lib/studyFilter';
import type { StudySnapshot } from '../../lib/useStudy';
import { useAppStore } from '../../store';

export function StudyScreen({ snapshot }: { snapshot: StudySnapshot }) {
  const bumpStats = useAppStore((state) => state.bumpStats);
  const [searchParams, setSearchParams] = useSearchParams();
  const categoryParam = searchParams.get('category');
  const saved = parseStudySelection(snapshot.settings.studyByPack[snapshot.pack.id]);
  const [selection, setSelection] = useState<StudySelection>(() =>
    categoryParam !== null && snapshot.pack.domains.some((domain) => domain.id === categoryParam)
      ? withCategory(saved, categoryParam)
      : saved,
  );
  const [sessionItems, setSessionItems] = useState<ReviewItem[] | null>(null);
  const [sessionKey, setSessionKey] = useState(0);
  const snapshotRef = useRef(snapshot);
  snapshotRef.current = snapshot;
  const categoryParamRef = useRef(categoryParam);
  categoryParamRef.current = categoryParam;

  useEffect(() => {
    const current = snapshotRef.current;
    const nextSaved = parseStudySelection(current.settings.studyByPack[current.pack.id]);
    const requested = categoryParamRef.current;
    const next =
      requested !== null && current.pack.domains.some((domain) => domain.id === requested)
        ? withCategory(nextSaved, requested)
        : nextSaved;
    setSelection(next);
    setSessionItems(null);
  }, [snapshot.pack.id]);

  const topics = topicsForCategory(snapshot.pack, selection.category);
  const matches = useMemo(
    () => matchingStudyItems(snapshot.pack, snapshot.attempts, selection),
    [snapshot.pack, snapshot.attempts, selection],
  );

  function saveSelection(next: StudySelection): void {
    setSelection(next);
    void writeSettings({
      ...snapshot.settings,
      studyByPack: { ...snapshot.settings.studyByPack, [snapshot.pack.id]: next },
    }).then(() => {
      bumpStats();
    });
  }

  function startSession(nextSelection: StudySelection): void {
    const pool = matchingStudyItems(snapshot.pack, snapshot.attempts, nextSelection);
    const shuffled = shuffleItems(pool);
    const limited =
      nextSelection.count === 'all' ? shuffled : shuffled.slice(0, Number(nextSelection.count));
    setSessionItems(limited);
    setSessionKey((value) => value + 1);
  }

  if (sessionItems !== null) {
    return (
      <StudySession
        key={sessionKey}
        packId={snapshot.pack.id}
        mode="study"
        items={sessionItems}
        emptyText="No items match this selection."
        backTo="/study"
        onStudyAgain={() => {
          startSession(selection);
        }}
        onChangeSelection={() => {
          setSessionItems(null);
        }}
      />
    );
  }

  return (
    <section className="mx-auto max-w-xl space-y-4 rounded border border-slate-300 bg-white px-6 py-5">
      <h2 className="text-2xl font-semibold">Study</h2>
      <FilterSelect
        label="Category"
        value={selection.category}
        onChange={(category) => {
          if (categoryParam !== null) {
            setSearchParams({});
          }
          saveSelection(withCategory(selection, category));
        }}
        options={[
          { value: 'all', label: 'All categories' },
          ...snapshot.pack.domains.map((domain) => ({ value: domain.id, label: domain.name })),
        ]}
      />
      <FilterSelect
        label="Topic"
        value={topics.includes(selection.topic) ? selection.topic : 'all'}
        onChange={(topic) => {
          saveSelection({ ...selection, topic });
        }}
        options={[
          { value: 'all', label: 'All topics' },
          ...topics.map((topic) => ({ value: topic, label: topic })),
        ]}
      />
      <FilterSelect
        label="Type"
        value={selection.type}
        onChange={(type) => {
          saveSelection({ ...selection, type: type as StudyType });
        }}
        options={[
          { value: 'questions', label: 'Questions' },
          { value: 'recite', label: 'Command drills' },
          { value: 'flashcards', label: 'Flashcards' },
          { value: 'mixed', label: 'Mixed' },
        ]}
      />
      <FilterSelect
        label="Items"
        value={selection.status}
        onChange={(status) => {
          saveSelection({ ...selection, status: status as StudyStatus });
        }}
        options={[
          { value: 'all', label: 'All' },
          { value: 'not-mastered', label: 'Not mastered' },
          { value: 'unseen', label: 'Unseen' },
          { value: 'missed', label: 'Missed or guessed' },
        ]}
      />
      <FilterSelect
        label="How many"
        value={selection.count}
        onChange={(count) => {
          saveSelection({ ...selection, count: count as StudyCount });
        }}
        options={[
          { value: '10', label: '10' },
          { value: '20', label: '20' },
          { value: '50', label: '50' },
          { value: 'all', label: 'All' },
        ]}
      />
      <p className="text-sm text-slate-600">
        {matches.length} {matches.length === 1 ? 'item matches' : 'items match'}
      </p>
      {matches.length === 0 ? (
        <p className="text-sm text-orange-700">No items match this selection.</p>
      ) : null}
      <button
        type="button"
        className="rounded bg-emerald-600 px-4 py-2 text-white hover:bg-emerald-700 disabled:bg-slate-300"
        disabled={matches.length === 0}
        onClick={() => {
          startSession(selection);
        }}
      >
        Start
      </button>
    </section>
  );
}

function FilterSelect({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
}) {
  return (
    <label className="block text-sm">
      {label}
      <select
        className="mt-1 w-full rounded border border-slate-300 bg-white px-3 py-2"
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
        }}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
