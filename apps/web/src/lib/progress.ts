export function localDayKey(timestamp: number): string {
  const date = new Date(timestamp);
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function attemptsOnDay(timestamps: readonly number[], now: number): number {
  const today = localDayKey(now);
  return timestamps.filter((timestamp) => localDayKey(timestamp) === today).length;
}

export function formatStreak(days: number): string {
  return days === 1 ? '1 day' : `${days} days`;
}

/** Consecutive days with at least one attempt, ending today or yesterday. */
export function streakDays(timestamps: readonly number[], now: number): number {
  const days = new Set(timestamps.map((timestamp) => localDayKey(timestamp)));
  const cursor = new Date(now);
  if (!days.has(localDayKey(cursor.getTime()))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  let streak = 0;
  while (days.has(localDayKey(cursor.getTime()))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

export function missedItemIds(
  itemIds: readonly string[],
  latest: ReadonlyMap<string, { correct: boolean; guessed?: boolean }>,
): string[] {
  return itemIds.filter((itemId) => {
    const attempt = latest.get(itemId);
    return attempt !== undefined && (attempt.correct === false || attempt.guessed === true);
  });
}
