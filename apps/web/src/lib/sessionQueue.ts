export function queueGuessedRepeat<T extends { item: { id: string } }>(
  queue: readonly T[],
  current: T,
  guessed: boolean,
  repeatedIds: ReadonlySet<string>,
): { queue: T[]; repeatedIds: Set<string> } {
  const nextRepeated = new Set(repeatedIds);
  if (!guessed || nextRepeated.has(current.item.id)) {
    return { queue: [...queue], repeatedIds: nextRepeated };
  }
  nextRepeated.add(current.item.id);
  return { queue: [...queue, current], repeatedIds: nextRepeated };
}
