import { describe, expect, it } from 'vitest';
import { barTone, formatChartMastery, masteryLevel, masteryPercent } from './mastery';

function attempts(results: boolean[]): { correct: boolean; timestamp: number }[] {
  return results.map((correct, index) => ({ correct, timestamp: index + 1 }));
}

describe('masteryPercent', () => {
  it('is zero with no attempts', () => {
    expect(masteryPercent([])).toBe(0);
  });

  it('is correct over attempted when there are at most 10 attempts', () => {
    expect(masteryPercent(attempts([true, true, false, true]))).toBe(75);
  });

  it('weights the last 10 attempts double', () => {
    const history = attempts([
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      false,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
      true,
    ]);
    // Older 0/10 plus recent 10/10 counted twice: 20 / 30.
    expect(masteryPercent(history)).toBeCloseTo((20 / 30) * 100);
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
