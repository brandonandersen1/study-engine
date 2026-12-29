import { describe, expect, it } from 'vitest';
import {
  initialSrs,
  isDue,
  qualityFromCorrect,
  qualityFromRating,
  reviewSrs,
} from './srs';

const DAY_MS = 24 * 60 * 60 * 1000;

describe('quality mapping', () => {
  it('maps flashcard ratings and quiz results onto SM-2 quality', () => {
    expect(qualityFromRating('again')).toBe(1);
    expect(qualityFromRating('hard')).toBe(3);
    expect(qualityFromRating('good')).toBe(4);
    expect(qualityFromRating('easy')).toBe(5);
    expect(qualityFromCorrect(true)).toBe(4);
    expect(qualityFromCorrect(true, true)).toBe(3);
    expect(qualityFromCorrect(false)).toBe(1);
    expect(qualityFromCorrect(false, true)).toBe(1);
  });
});

describe('reviewSrs', () => {
  it('schedules the first successful review for one day later', () => {
    const now = 1_000_000;
    const next = reviewSrs(initialSrs(now), 4, now);
    expect(next.repetitions).toBe(1);
    expect(next.interval).toBe(1);
    expect(next.due).toBe(now + DAY_MS);
    expect(next.ease).toBeCloseTo(2.5);
  });

  it('uses a six day interval after the second success', () => {
    const now = 1_000_000;
    const first = reviewSrs(initialSrs(now), 4, now);
    const second = reviewSrs(first, 5, now + DAY_MS);
    expect(second.repetitions).toBe(2);
    expect(second.interval).toBe(6);
    expect(second.due).toBe(now + DAY_MS + 6 * DAY_MS);
    expect(second.ease).toBeGreaterThan(2.5);
  });

  it('resets repetitions and keeps failed items due immediately', () => {
    const now = 5_000_000;
    const learned = reviewSrs(reviewSrs(initialSrs(now), 4, now), 4, now + DAY_MS);
    const failed = reviewSrs(learned, 1, now + 2 * DAY_MS);
    expect(failed.repetitions).toBe(0);
    expect(failed.interval).toBe(1);
    expect(failed.due).toBe(now + 2 * DAY_MS);
    expect(failed.ease).toBeLessThan(learned.ease);
    expect(failed.ease).toBeGreaterThanOrEqual(1.3);
  });

  it('never drops ease below 1.3', () => {
    let state = initialSrs(0);
    for (let index = 0; index < 20; index += 1) {
      state = reviewSrs(state, 0, index);
    }
    expect(state.ease).toBe(1.3);
  });
});

describe('isDue', () => {
  it('treats unseen items and overdue records as due', () => {
    expect(isDue(undefined, 10)).toBe(true);
    expect(isDue({ ease: 2.5, interval: 1, repetitions: 1, due: 10 }, 10)).toBe(true);
    expect(isDue({ ease: 2.5, interval: 1, repetitions: 1, due: 11 }, 10)).toBe(false);
  });
});
