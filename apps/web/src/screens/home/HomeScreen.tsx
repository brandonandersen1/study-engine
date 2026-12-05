import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { parsePackIndex, readJsonResponse, type PackIndex } from '../../lib/packs';

export function HomeScreen() {
  const [index, setIndex] = useState<PackIndex | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/packs/index.json', { signal: controller.signal })
      .then(async (response) => {
        const body = await readJsonResponse(
          response,
          'Compiled packs are missing. Run npm run compile.',
        );
        setIndex(parsePackIndex(body));
      })
      .catch((caught: unknown) => {
        if (isAbort(caught)) {
          return;
        }
        setError(caught instanceof Error ? caught.message : 'Could not load packs.');
      });
    return () => {
      controller.abort();
    };
  }, []);

  return (
    <main className="mx-auto max-w-3xl px-6 py-8">
      <h2 className="text-2xl font-semibold">Exam packs</h2>
      <p className="mt-2 text-slate-300">
        Packs are compiled from YAML. Open one to see its domains.
      </p>
      {error !== null ? <p className="mt-6 text-orange-300">{error}</p> : null}
      {error === null && index === null ? <p className="mt-6 text-slate-400">Loading packs…</p> : null}
      {index !== null ? (
        <ul className="mt-6 space-y-3">
          {index.packs.map((pack) => (
            <li key={pack.id}>
              <Link
                to={`/packs/${pack.id}`}
                className="block rounded-lg border border-slate-800 bg-slate-900 px-4 py-4 hover:border-sky-600"
              >
                <span className="block text-lg font-medium">{pack.name}</span>
                <span className="mt-1 block text-sm text-slate-400">
                  {pack.format} · {pack.version} · {pack.questionCount} questions · {pack.flashcardCount}{' '}
                  flashcards · {pack.labCount} labs
                </span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
    </main>
  );
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
