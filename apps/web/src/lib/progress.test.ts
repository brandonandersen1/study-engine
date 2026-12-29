import { describe, expect, it } from 'vitest';
import { attemptsOnDay, formatStreak, missedItemIds, streakDays } from './progress';

describe('streakDays', () => {
  it('counts back from today when today has an attempt', () => {
    const now = new Date(2026, 11, 5, 15).getTime();
    const yesterday = new Date(2026, 11, 4, 9).getTime();
    const twoDaysAgo = new Date(2026, 11, 3, 9).getTime();
    expect(streakDays([now, yesterday, twoDaysAgo], now)).toBe(3);
  });

  it('keeps yesterday’s streak alive when today is still empty', () => {
    const now = new Date(2026, 11, 5, 8).getTime();
    const yesterday = new Date(2026, 11, 4, 20).getTime();
    expect(streakDays([yesterday], now)).toBe(1);
  });

  it('is zero after a missed day', () => {
    const now = new Date(2026, 11, 5, 8).getTime();
    const twoDaysAgo = new Date(2026, 11, 3, 20).getTime();
    expect(streakDays([twoDaysAgo], now)).toBe(0);
  });
});

describe('formatStreak', () => {
  it('uses the singular label for one day', () => {
    expect(formatStreak(1)).toBe('1 day');
    expect(formatStreak(0)).toBe('0 days');
    expect(formatStreak(2)).toBe('2 days');
  });
});

describe('attemptsOnDay', () => {
  it('counts only the local calendar day', () => {
    const now = new Date(2026, 11, 5, 18).getTime();
    const earlier = new Date(2026, 11, 5, 1).getTime();
    const previous = new Date(2026, 11, 4, 23).getTime();
    expect(attemptsOnDay([now, earlier, previous], now)).toBe(2);
  });
});

describe('missedItemIds', () => {
  it('includes items whose latest attempt was wrong', () => {
    const latest = new Map([
      ['a', { correct: false }],
      ['b', { correct: true }],
    ]);
    expect(missedItemIds(['a', 'b', 'c'], latest)).toEqual(['a']);
  });

  it('includes items whose latest attempt was guessed, even when correct', () => {
    const latest = new Map([
      ['a', { correct: true, guessed: true }],
      ['b', { correct: true, guessed: false }],
    ]);
    expect(missedItemIds(['a', 'b'], latest)).toEqual(['a']);
  });
});
