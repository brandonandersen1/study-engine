import { describe, expect, it } from 'vitest';
import { queueGuessedRepeat } from './sessionQueue';

const first = { item: { id: 'q1' } };
const second = { item: { id: 'q2' } };

describe('queueGuessedRepeat', () => {
  it('brings a guessed item back once at the end of the session', () => {
    const afterGuess = queueGuessedRepeat([first, second], first, true, new Set());
    expect(afterGuess.queue.map((entry) => entry.item.id)).toEqual(['q1', 'q2', 'q1']);

    const afterRepeatGuess = queueGuessedRepeat(afterGuess.queue, first, true, afterGuess.repeatedIds);
    expect(afterRepeatGuess.queue.map((entry) => entry.item.id)).toEqual(['q1', 'q2', 'q1']);
  });

  it('leaves the queue unchanged when the answer was not guessed', () => {
    const next = queueGuessedRepeat([first, second], first, false, new Set());
    expect(next.queue.map((entry) => entry.item.id)).toEqual(['q1', 'q2']);
  });
});
