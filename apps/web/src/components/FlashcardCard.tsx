import { useEffect, useState } from 'react';
import type { Flashcard } from '../lib/packs';
import type { FlashcardRating } from '../lib/srs';

const RATINGS: { id: FlashcardRating; label: string; className: string }[] = [
  { id: 'again', label: 'Again', className: 'bg-orange-500 hover:bg-orange-600' },
  { id: 'hard', label: 'Hard', className: 'bg-amber-500 hover:bg-amber-600' },
  { id: 'good', label: 'Good', className: 'bg-sky-600 hover:bg-sky-700' },
  { id: 'easy', label: 'Easy', className: 'bg-emerald-600 hover:bg-emerald-700' },
];

export function FlashcardCard({
  card,
  onRate,
}: {
  card: Flashcard;
  onRate: (rating: FlashcardRating) => void;
}) {
  const [flipped, setFlipped] = useState(false);

  useEffect(() => {
    setFlipped(false);
  }, [card.id]);

  useEffect(() => {
    function onKey(event: KeyboardEvent): void {
      if (event.code === 'Space') {
        event.preventDefault();
        setFlipped((current) => !current);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  return (
    <div className="space-y-4">
      <button
        type="button"
        className="min-h-48 w-full rounded border border-slate-300 bg-white px-6 py-8 text-left shadow-sm"
        onClick={() => {
          setFlipped((current) => !current);
        }}
      >
        <p className="text-xs uppercase tracking-wide text-slate-500">{flipped ? 'Back' : 'Front'}</p>
        <p className="mt-3 whitespace-pre-wrap text-lg">{flipped ? card.back : card.front}</p>
        <p className="mt-4 text-sm text-slate-500">Tap or press Space to flip</p>
      </button>
      {flipped ? (
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {RATINGS.map((rating) => (
            <button
              key={rating.id}
              type="button"
              className={`rounded px-3 py-2 text-white ${rating.className}`}
              onClick={() => {
                onRate(rating.id);
              }}
            >
              {rating.label}
            </button>
          ))}
        </div>
      ) : null}
      {card.docs !== undefined && flipped ? (
        <a className="text-sm text-sky-700 hover:underline" href={card.docs} target="_blank" rel="noreferrer">
          Docs
        </a>
      ) : null}
    </div>
  );
}
