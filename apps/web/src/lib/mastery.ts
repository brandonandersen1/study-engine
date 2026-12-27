export type MasteryLevel = 'Weak' | 'Fair' | 'Good' | 'Mastered';

export type BarTone = 'green' | 'blue' | 'orange';

export interface AttemptResult {
  correct: boolean;
  timestamp: number;
}

/** Correct over attempted, with the last 10 attempts weighted double. */
export function masteryPercent(attempts: readonly AttemptResult[]): number {
  if (attempts.length === 0) {
    return 0;
  }
  const ordered = [...attempts].sort((left, right) => left.timestamp - right.timestamp);
  const recent = ordered.slice(-10);
  const older = ordered.slice(0, -10);
  const recentCorrect = recent.filter((attempt) => attempt.correct).length;
  const olderCorrect = older.filter((attempt) => attempt.correct).length;
  const weightedCorrect = olderCorrect + recentCorrect * 2;
  const weightedTotal = older.length + recent.length * 2;
  return (weightedCorrect / weightedTotal) * 100;
}

export function masteryLevel(percent: number): MasteryLevel {
  if (percent >= 90) {
    return 'Mastered';
  }
  if (percent >= 75) {
    return 'Good';
  }
  if (percent >= 60) {
    return 'Fair';
  }
  return 'Weak';
}

export function barTone(percent: number): BarTone {
  if (percent >= 85) {
    return 'green';
  }
  if (percent >= 70) {
    return 'blue';
  }
  return 'orange';
}

export function formatMastery(percent: number): string {
  return `${percent.toFixed(1)}%`;
}

/** Chart labels drop a trailing .0 so 83.0 reads as 83%. */
export function formatChartMastery(percent: number): string {
  const rounded = Math.round(percent * 10) / 10;
  return Number.isInteger(rounded) ? `${rounded}%` : `${rounded.toFixed(1)}%`;
}
