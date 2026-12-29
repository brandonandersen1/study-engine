import { describe, expect, it } from 'vitest';
import {
  barTone,
  formatChartMastery,
  itemStatus,
  itemStatusFromHistory,
  masteryLevel,
  summarizeMastery,
  type ScoredItemHistory,
} from './mastery';

function question(id: string, results: boolean[]): ScoredItemHistory {
  return {
    id,
    kind: 'question',
    attempts: results.map((correct, index) => ({ correct, timestamp: index + 1 })),
  };
}

describe('summarizeMastery', () => {
  it('treats two correct attempts out of 24 items as coverage, not mastery', () => {
    const items = Array.from({ length: 24 }, (_, index) => question(`q-${index}`, index < 2 ? [true] : []));
    const summary = summarizeMastery(items);
    expect(Math.round(summary.coverage * 10) / 10).toBe(8.3);
    expect(summary.accuracy).toBe(100);
    expect(summary.mastery).toBe(0);
  });
});

function result(correct: boolean, guessed = false): { correct: boolean; guessed: boolean } {
  return { correct, guessed };
}

describe('itemStatus', () => {
  it('is Mastered only when the last two attempts are both correct', () => {
    expect(itemStatus([result(false), result(true), result(true)])).toBe('Mastered');
    expect(itemStatus([result(true), result(true), result(false)])).toBe('Learning');
    expect(itemStatus([])).toBe('Unseen');
    expect(itemStatus([result(true)])).toBe('Learning');
  });

  it('requires the last attempt to be correct and not guessed', () => {
    expect(itemStatus([result(true, true), result(true)])).toBe('Mastered');
    expect(itemStatus([result(true), result(true, true)])).toBe('Learning');
    expect(itemStatus([result(false), result(true, true), result(true)])).toBe('Mastered');
    expect(itemStatus([result(true, true)])).toBe('Learning');
  });

  it('treats old attempts with no guessed field as unguessed', () => {
    expect(
      itemStatusFromHistory({
        id: 'q1',
        kind: 'question',
        attempts: [
          { correct: true, timestamp: 1 },
          { correct: true, timestamp: 2 },
        ],
      }),
    ).toBe('Mastered');
  });

  it('counts two Good flashcard ratings as Mastered', () => {
    expect(
      itemStatusFromHistory({
        id: 'card',
        kind: 'flashcard',
        attempts: [
          { correct: true, rating: 'good', timestamp: 1 },
          { correct: true, rating: 'good', timestamp: 2 },
        ],
      }),
    ).toBe('Mastered');
  });

  it('counts Hard as wrong and a lab as correct at 0.8', () => {
    expect(
      itemStatusFromHistory({
        id: 'card',
        kind: 'flashcard',
        attempts: [
          { correct: false, rating: 'hard', timestamp: 1 },
          { correct: false, rating: 'hard', timestamp: 2 },
        ],
      }),
    ).toBe('Learning');
    expect(
      itemStatusFromHistory({
        id: 'lab',
        kind: 'lab',
        attempts: [
          { correct: false, score: 0.8, timestamp: 1 },
          { correct: false, score: 1, timestamp: 2 },
        ],
      }),
    ).toBe('Mastered');
  });
});

describe('masteryLevel', () => {
  it('uses the spec cutoffs', () => {
    expect(masteryLevel(59.9)).toBe('Weak');
    expect(masteryLevel(60)).toBe('Fair');
    expect(masteryLevel(74)).toBe('Fair');
    expect(masteryLevel(75)).toBe('Good');
    expect(masteryLevel(89)).toBe('Good');
    expect(masteryLevel(90)).toBe('Mastered');
  });
});

describe('barTone', () => {
  it('colors bars green at 85, blue from 70, and orange below 70', () => {
    expect(barTone(85)).toBe('green');
    expect(barTone(84.9)).toBe('blue');
    expect(barTone(70)).toBe('blue');
    expect(barTone(69.9)).toBe('orange');
  });
});

describe('formatChartMastery', () => {
  it('drops a trailing .0 on whole percents', () => {
    expect(formatChartMastery(83)).toBe('83%');
    expect(formatChartMastery(83.3)).toBe('83.3%');
  });
});
