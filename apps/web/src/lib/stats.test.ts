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
  it('counts only mcq and multi items', () => {
    const stats = examStats(pack, [attempt('q1', true, 1), attempt('q2', true, 2)]);
    expect(stats.questions).toBe(2);
    expect(stats.attempted).toBe(1);
    expect(stats.correct).toBe(1);
    expect(stats.mastery).toBe(100);
    expect(stats.level).toBe('Mastered');
  });
});

describe('domainStats', () => {
  it('reports zero mastery before any quiz attempts', () => {
    const rows = domainStats(pack, []);
    expect(rows[0]).toMatchObject({
      domainId: 'storage',
      questions: 1,
      attempted: 0,
      mastery: 0,
      level: 'Weak',
    });
  });
});
