import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { parsePackDetail, readJsonResponse, type PackDetail } from '../../lib/packs';
import { useAppStore } from '../../store';

const PACK_ID = /^[a-z][a-z0-9-]*$/;

export function PackScreen() {
  const { packId } = useParams();
  const setActivePackId = useAppStore((state) => state.setActivePackId);
  const [pack, setPack] = useState<PackDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (packId === undefined || !PACK_ID.test(packId)) {
      setError('Unknown pack.');
      setPack(null);
      return;
    }
    const controller = new AbortController();
    setError(null);
    setPack(null);
    fetch(`/packs/${packId}.json`, { signal: controller.signal })
      .then(async (response) => {
        const body = await readJsonResponse(response, `Pack ${packId} was not found.`);
        const detail = parsePackDetail(body);
        if (detail.id !== packId) {
          throw new Error(`Pack file id ${detail.id} does not match ${packId}.`);
        }
        setActivePackId(detail.id);
        setPack(detail);
      })
      .catch((caught: unknown) => {
        if (isAbort(caught)) {
          return;
        }
        setError(caught instanceof Error ? caught.message : 'Could not load this pack.');
      });
    return () => {
      controller.abort();
    };
  }, [packId, setActivePackId]);

  return (
    <main className="mx-auto max-w-3xl px-6 py-8">
      <Link to="/" className="text-sm text-sky-300 hover:text-sky-200">
        All packs
      </Link>
      {error !== null ? <p className="mt-6 text-orange-300">{error}</p> : null}
      {error === null && pack === null ? <p className="mt-6 text-slate-400">Loading pack…</p> : null}
      {pack !== null ? (
        <section className="mt-4">
          <h2 className="text-2xl font-semibold">{pack.name}</h2>
          <p className="mt-2 text-slate-300">
            {pack.format} · version {pack.version} · {pack.durationMinutes} minutes · pass {pack.passingScore}%
            {pack.k8sVersion !== undefined ? ` · Kubernetes ${pack.k8sVersion}` : ''}
          </p>
          <p className="mt-2 text-sm text-slate-400">
            {pack.questionCount} questions · {pack.flashcardCount} flashcards · {pack.labCount} labs ·{' '}
            {pack.lessonCount} lessons
          </p>
          <h3 className="mt-8 text-lg font-medium">Domains</h3>
          <ul className="mt-3 divide-y divide-slate-800 rounded-lg border border-slate-800">
            {pack.domains.map((domain) => (
              <li key={domain.id} className="flex items-center justify-between gap-4 px-4 py-3">
                <span>{domain.name}</span>
                <span className="text-sky-300">{domain.weight}%</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </main>
  );
}

function isAbort(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}
