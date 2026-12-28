import { describe, expect, it } from 'vitest';
import type { Attempt } from '../db/db';
import type { PackDetail } from './packs';
import { pathDomains } from './path';

const pack: PackDetail = {
  id: 'demo',
  name: 'Demo',
  version: '1.0.0',
  format: 'mcq',
  durationMinutes: 60,
  passingScore: 70,
  domains: [
    { id: 'arch', name: 'Architecture', weight: 50 },
    { id: 'storage', name: 'Storage', weight: 50 },
  ],
  questions: [
    {
      id: 'q1',
      type: 'mcq',
      domain: 'arch',
      competency: 'rbac',
      prompt: 'Pick one',
      choices: ['a', 'b'],
      answer: 1,
      explanation: 'b',
    },
    {
      id: 'q2',
      type: 'mcq',
      domain: 'storage',
      competency: 'pv',
      prompt: 'Pick one',
      choices: ['a', 'b'],
      answer: 0,
      explanation: 'a',
    },
  ],
  flashcards: [],
  lessons: [],
  labs: [],
  questionCount: 2,
  flashcardCount: 0,
  labCount: 0,
  lessonCount: 0,
};

function attempt(itemId: string, correct: boolean, timestamp: number): Attempt {
  return {
    itemId,
    packId: 'demo',
    mode: 'category',
    correct,
    score: correct ? 1 : 0,
    timeTakenMs: 1000,
    timestamp,
  };
}

describe('pathDomains', () => {
  it('unlocks only the first domain until the previous one reaches 70%', () => {
    const locked = pathDomains(pack, [], false);
    expect(locked.map((row) => row.unlocked)).toEqual([true, false]);

    const stillLocked = pathDomains(pack, [attempt('q1', true, 1), attempt('q1', false, 2)], false);
    expect(stillLocked[1]?.unlocked).toBe(false);

    const unlocked = pathDomains(
      pack,
      [attempt('q1', true, 1), attempt('q1', true, 2), attempt('q1', true, 3)],
      false,
    );
    expect(unlocked[0]?.mastery).toBe(100);
    expect(unlocked[1]?.unlocked).toBe(true);
  });

  it('keeps later domains locked until every earlier domain is unlocked', () => {
    const three: PackDetail = {
      ...pack,
      domains: [
        { id: 'arch', name: 'Architecture', weight: 40 },
        { id: 'workloads', name: 'Workloads', weight: 30 },
        { id: 'storage', name: 'Storage', weight: 30 },
      ],
      questions: [
        ...pack.questions,
        {
          id: 'q3',
          type: 'mcq',
          domain: 'workloads',
          competency: 'pods',
          prompt: 'Pick one',
          choices: ['a', 'b'],
          answer: 0,
          explanation: 'a',
        },
      ],
    };
    const rows = pathDomains(three, [attempt('q3', true, 1)], false);
    expect(rows.map((row) => row.unlocked)).toEqual([true, false, false]);
  });

  it('unlocks every domain when the toggle is on', () => {
    expect(pathDomains(pack, [], true).every((row) => row.unlocked)).toBe(true);
  });
});
