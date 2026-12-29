export type FlashcardRating = 'again' | 'hard' | 'good' | 'easy';

export interface SrsState {
  ease: number;
  interval: number;
  repetitions: number;
  due: number;
}

export const DEFAULT_EASE = 2.5;
export const MIN_EASE = 1.3;
const DAY_MS = 24 * 60 * 60 * 1000;

export function initialSrs(now: number): SrsState {
  return {
    ease: DEFAULT_EASE,
    interval: 0,
    repetitions: 0,
    due: now,
  };
}

export function qualityFromRating(rating: FlashcardRating): number {
  if (rating === 'again') {
    return 1;
  }
  if (rating === 'hard') {
    return 3;
  }
  if (rating === 'good') {
    return 4;
  }
  return 5;
}

export function qualityFromCorrect(correct: boolean, guessed = false): number {
  if (!correct) {
    return 1;
  }
  return guessed ? 3 : 4;
}

export function isDue(state: SrsState | undefined, now: number): boolean {
  return state === undefined || state.due <= now;
}

/** SM-2 review. Failed items stay due immediately so they reappear in SRS Review. */
export function reviewSrs(state: SrsState, quality: number, now: number): SrsState {
  const q = clampQuality(quality);
  const ease = nextEase(state.ease, q);
  if (q < 3) {
    return {
      ease,
      interval: 1,
      repetitions: 0,
      due: now,
    };
  }
  let interval: number;
  if (state.repetitions === 0) {
    interval = 1;
  } else if (state.repetitions === 1) {
    interval = 6;
  } else {
    interval = Math.max(1, Math.round(state.interval * ease));
  }
  return {
    ease,
    interval,
    repetitions: state.repetitions + 1,
    due: now + interval * DAY_MS,
  };
}

function nextEase(ease: number, quality: number): number {
  const next = ease + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  return Math.max(MIN_EASE, next);
}

function clampQuality(quality: number): number {
  if (!Number.isFinite(quality)) {
    return 0;
  }
  return Math.max(0, Math.min(5, Math.round(quality)));
}
