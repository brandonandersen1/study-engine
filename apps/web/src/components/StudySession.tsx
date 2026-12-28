import { useState } from 'react';
import { Link } from 'react-router-dom';
import { FlashcardCard } from './FlashcardCard';
import { QuizCard } from './QuizCard';
import { ReciteCard } from './ReciteCard';
import type { ReviewItem } from '../lib/review';
import { qualityFromRating, type FlashcardRating } from '../lib/srs';
import { recordStudyResult } from '../lib/study';
import { useAppStore } from '../store';

export function StudySession({
  packId,
  mode,
  items,
  emptyText,
  backTo,
}: {
  packId: string;
  mode: string;
  items: ReviewItem[];
  emptyText: string;
  backTo: string;
}) {
  const bumpStats = useAppStore((state) => state.bumpStats);
  const [sessionItems] = useState(items);
  const [index, setIndex] = useState(0);
  const [startedAt, setStartedAt] = useState(() => Date.now());
  const [correctCount, setCorrectCount] = useState(0);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = sessionItems[index];

  if (sessionItems.length === 0) {
    return (
      <section className="rounded border border-slate-300 bg-white px-6 py-8">
        <p>{emptyText}</p>
        <Link to={backTo} className="mt-4 inline-block text-sky-700 hover:underline">
          Back
        </Link>
      </section>
    );
  }

  if (done) {
    return (
      <section className="mx-auto max-w-3xl rounded border border-slate-300 bg-white px-6 py-5">
        <h2 className="text-2xl font-semibold">Session complete</h2>
        <p className="mt-3">
          {correctCount}/{sessionItems.length} marked correct
        </p>
        <Link to={backTo} className="mt-4 inline-block text-sky-700 hover:underline">
          Back
        </Link>
      </section>
    );
  }

  if (current === undefined) {
    return <p>Item not found.</p>;
  }

  async function save(correct: boolean, quality?: number): Promise<void> {
    if (current === undefined) {
      return;
    }
    try {
      await recordStudyResult({
        packId,
        itemId: current.item.id,
        mode,
        correct,
        score: quality ?? (correct ? 1 : 0),
        timeTakenMs: Date.now() - startedAt,
        ...(quality !== undefined ? { quality } : {}),
      });
      bumpStats();
      if (correct) {
        setCorrectCount((count) => count + 1);
      }
      if (index + 1 >= sessionItems.length) {
        setDone(true);
        return;
      }
      setIndex((value) => value + 1);
      setStartedAt(Date.now());
      setError(null);
    } catch (caught: unknown) {
      setError(caught instanceof Error ? caught.message : 'Could not save this answer.');
    }
  }

  return (
    <section className="mx-auto max-w-3xl rounded border border-slate-300 bg-white px-6 py-5">
      <p className="text-sm text-slate-600">
        Item {index + 1} of {sessionItems.length}
      </p>
      <div className="mt-3 h-2 overflow-hidden rounded bg-slate-200">
        <div
          className="h-full bg-[#3b82c4]"
          style={{ width: `${((index + 1) / sessionItems.length) * 100}%` }}
        />
      </div>
      <div className="mt-5">
        {current.kind === 'quiz' ? (
          <QuizCard
            packId={packId}
            question={current.item}
            onSubmit={(correct) => {
              void save(correct);
            }}
          />
        ) : null}
        {current.kind === 'recite' ? (
          <ReciteCard
            key={current.item.id}
            question={current.item}
            onSubmit={(correct) => {
              void save(correct);
            }}
          />
        ) : null}
        {current.kind === 'flashcard' ? (
          <FlashcardCard
            card={current.item}
            onRate={(rating: FlashcardRating) => {
              void save(rating === 'good' || rating === 'easy', qualityFromRating(rating));
            }}
          />
        ) : null}
      </div>
      {error !== null ? <p className="mt-4 text-orange-700">{error}</p> : null}
    </section>
  );
}
