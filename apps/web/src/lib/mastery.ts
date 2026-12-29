import type { FlashcardRating } from './srs';

export type MasteryLevel = 'Weak' | 'Fair' | 'Good' | 'Mastered';

export type DisplayLevel = MasteryLevel | 'Not started';

export type BarTone = 'green' | 'blue' | 'orange';

export type ItemStatus = 'Unseen' | 'Learning' | 'Mastered';

export type ScoredKind = 'question' | 'flashcard' | 'lab';

export interface MasteryAttempt {
  correct: boolean | null;
  timestamp: number;
  score?: number | null;
  rating?: FlashcardRating;
  guessed?: boolean;
}

export interface ItemAttemptResult {
  correct: boolean;
  guessed?: boolean;
}

export interface ScoredItemHistory {
  id: string;
  kind: ScoredKind;
  attempts: readonly MasteryAttempt[];
}

export interface MasterySummary {
  total: number;
  seen: number;
  mastered: number;
  coverage: number;
  accuracy: number;
  mastery: number;
}

const LAB_PASS = 0.8;

/** Good and Easy count as correct. Again and Hard count as wrong. */
export function flashcardRatingCorrect(rating: FlashcardRating): boolean {
  return rating === 'good' || rating === 'easy';
}

export function attemptIsCorrect(kind: ScoredKind, attempt: MasteryAttempt): boolean {
  if (kind === 'flashcard') {
    if (attempt.rating !== undefined) {
      return flashcardRatingCorrect(attempt.rating);
    }
    if (attempt.score === 4 || attempt.score === 5) {
      return true;
    }
    if (attempt.score === 3) {
      return false;
    }
    if (attempt.score === 1 && attempt.correct === false) {
      return false;
    }
    return attempt.correct === true;
  }
  if (kind === 'lab') {
    return (attempt.score ?? 0) >= LAB_PASS;
  }
  return attempt.correct === true;
}

export function itemStatus(results: readonly ItemAttemptResult[]): ItemStatus {
  if (results.length === 0) {
    return 'Unseen';
  }
  const last = results.at(-1);
  const previous = results.at(-2);
  const lastProvesMastery = last?.correct === true && last.guessed !== true;
  return lastProvesMastery && previous?.correct === true ? 'Mastered' : 'Learning';
}

export function itemStatusFromHistory(item: ScoredItemHistory): ItemStatus {
  return itemStatus(attemptResults(item));
}

function attemptResults(item: ScoredItemHistory): ItemAttemptResult[] {
  const ordered = [...item.attempts].sort((left, right) => left.timestamp - right.timestamp);
  return ordered.map((attempt) => ({
    correct: attemptIsCorrect(item.kind, attempt),
    guessed: attempt.guessed === true,
  }));
}

export function summarizeMastery(items: readonly ScoredItemHistory[]): MasterySummary {
  let seen = 0;
  let mastered = 0;
  let correctAttempts = 0;
  let allAttempts = 0;
  for (const item of items) {
    const results = attemptResults(item);
    const status = itemStatus(results);
    if (status !== 'Unseen') {
      seen += 1;
    }
    if (status === 'Mastered') {
      mastered += 1;
    }
    allAttempts += results.length;
    correctAttempts += results.filter((result) => result.correct).length;
  }
  const total = items.length;
  return {
    total,
    seen,
    mastered,
    coverage: percent(seen, total),
    accuracy: percent(correctAttempts, allAttempts),
    mastery: percent(mastered, total),
  };
}

export function masteryLevel(percentValue: number): MasteryLevel {
  if (percentValue >= 90) {
    return 'Mastered';
  }
  if (percentValue >= 75) {
    return 'Good';
  }
  if (percentValue >= 60) {
    return 'Fair';
  }
  return 'Weak';
}

export function displayLevel(seen: number, mastery: number): DisplayLevel {
  if (seen === 0) {
    return 'Not started';
  }
  return masteryLevel(mastery);
}

export function barTone(percentValue: number): BarTone {
  if (percentValue >= 85) {
    return 'green';
  }
  if (percentValue >= 70) {
    return 'blue';
  }
  return 'orange';
}

export function formatMastery(percentValue: number): string {
  return `${percentValue.toFixed(1)}%`;
}

/** Chart labels drop a trailing .0 so 83.0 reads as 83%. */
export function formatChartMastery(percentValue: number): string {
  const rounded = Math.round(percentValue * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}

export function formatMasteryChartLabel(mastery: number, seen: number, total: number): string {
  return `${formatChartMastery(mastery)} mastered (${seen} of ${total} seen)`;
}

function percent(part: number, total: number): number {
  if (total === 0) {
    return 0;
  }
  return (part / total) * 100;
}
