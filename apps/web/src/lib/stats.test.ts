import { describe, expect, it } from 'vitest';
import type { Attempt } from '../db/db';
import type { PackDetail } from './packs';
import { domainStats, examStats } from './stats';

const pack: PackDetail = {
  id: 'demo',
  name: 'Demo',
  version: '1.0.0',
  format: 'mcq',
  durationMinutes: 60,
  passingScore: 70,
  domains: [
    { id: 'storage', name: 'Storage', weight: 50 },
    { id: 'networking', name: 'Networking', weight: 50 },
  ],
  questions: [
    {
      id: 'q1',
      type: 'mcq',
      domain: 'storage',
      competency: 'volumes',
      prompt: 'Pick one',
      choices: ['a', 'b'],
      answer: 1,
      explanation: 'b',
    },
    {
      id: 'q2',
      type: 'recite',
      domain: 'storage',
      prompt: 'Type it',
      accept: ['^ok$'],
    },
    {
      id: 'q3',
      type: 'multi',
      domain: 'networking',
      competency: 'services',
      prompt: 'Pick all',
      choices: ['a', 'b'],
      answer: [0],
      explanation: 'a',
    },
  ],
  flashcards: [],
  lessons: [],
  labs: [],
  questionCount: 3,
  flashcardCount: 0,
  labCount: 0,
  lessonCount: 0,
};

function attempt(itemId: string, correct: boolean, timestamp: number): Attempt {
  return {
    itemId,
    packId: 'demo',
    mode: 'full',
    correct,
    score: correct ? 1 : 0,
    timeTakenMs: 1000,
    timestamp,
  };
}

describe('examStats', () => {
  it('counts scored items and requires two correct attempts to master one', () => {
    const stats = examStats(pack, [attempt('q1', true, 1), attempt('q2', true, 2)]);
    expect(stats.items).toBe(3);
    expect(stats.seen).toBe(2);
    expect(stats.mastered).toBe(0);
    expect(stats.accuracy).toBe(100);
    expect(stats.mastery).toBe(0);
    expect(stats.level).toBe('Weak');
  });

  it('does not master an item whose latest correct attempt was guessed', () => {
    const stats = examStats(pack, [
      attempt('q1', true, 1),
      { ...attempt('q1', true, 2), guessed: true },
    ]);
    expect(stats.mastered).toBe(0);
    expect(stats.accuracy).toBe(100);
  });
});

describe('domainStats', () => {
  it('reports Not started before any attempts', () => {
    const rows = domainStats(pack, []);
    expect(rows[0]).toMatchObject({
      domainId: 'storage',
      items: 2,
      seen: 0,
      mastery: 0,
      level: 'Not started',
    });
  });
});
