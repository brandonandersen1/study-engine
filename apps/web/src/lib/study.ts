import { recordAttempt, readSrs, writeSrs, type Attempt } from '../db/db';
import { initialSrs, qualityFromCorrect, reviewSrs } from './srs';

export async function recordStudyResult(input: {
  packId: string;
  itemId: string;
  mode: string;
  correct: boolean;
  score: number;
  timeTakenMs: number;
  quality?: number;
}): Promise<Attempt> {
  const timestamp = Date.now();
  const attempt: Attempt = {
    itemId: input.itemId,
    packId: input.packId,
    mode: input.mode,
    correct: input.correct,
    score: input.score,
    timeTakenMs: input.timeTakenMs,
    timestamp,
  };
  await recordAttempt(attempt);
  const existing = await readSrs(input.packId, input.itemId);
  const current = existing ?? { packId: input.packId, itemId: input.itemId, ...initialSrs(timestamp) };
  const next = reviewSrs(
    {
      ease: current.ease,
      interval: current.interval,
      repetitions: current.repetitions,
      due: current.due,
    },
    input.quality ?? qualityFromCorrect(input.correct),
    timestamp,
  );
  await writeSrs({
    packId: input.packId,
    itemId: input.itemId,
    ease: next.ease,
    interval: next.interval,
    repetitions: next.repetitions,
    due: next.due,
  });
  return attempt;
}
