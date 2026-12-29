import { describe, expect, it } from 'vitest';
import type { Attempt } from '../db/db';
import type { PackDetail } from './packs';
import {
  DEFAULT_STUDY_SELECTION,
  filterStudyItems,
  matchingStudyItems,
  topicsForCategory,
  withCategory,
  type StudySelection,
} from './studyFilter';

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
      competency: 'pv',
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
  flashcards: [
    {
      id: 'f1',
      domain: 'storage',
      competency: 'volumes',
      front: 'Front',
      back: 'Back',
    },
  ],
  lessons: [],
  labs: [],
  questionCount: 3,
  flashcardCount: 1,
  labCount: 0,
  lessonCount: 0,
};

function attempt(
  itemId: string,
  correct: boolean,
  timestamp: number,
  guessed = false,
): Attempt {
  return {
    itemId,
    packId: 'demo',
    mode: 'study',
    correct,
    guessed,
    score: correct ? 1 : 0,
    timeTakenMs: 1000,
    timestamp,
  };
}

function ids(selection: StudySelection, attempts: Attempt[] = []): string[] {
  return matchingStudyItems(pack, attempts, selection).map((entry) => entry.item.id);
}

describe('study filters', () => {
  it('filters by category, topic, and type', () => {
    expect(ids({ ...DEFAULT_STUDY_SELECTION, category: 'storage' })).toEqual(['q1', 'q2', 'f1']);
    expect(ids({ ...DEFAULT_STUDY_SELECTION, category: 'storage', topic: 'volumes' })).toEqual([
      'q1',
      'f1',
    ]);
    expect(ids({ ...DEFAULT_STUDY_SELECTION, type: 'questions' })).toEqual(['q1', 'q3']);
    expect(ids({ ...DEFAULT_STUDY_SELECTION, type: 'recite' })).toEqual(['q2']);
    expect(ids({ ...DEFAULT_STUDY_SELECTION, type: 'flashcards' })).toEqual(['f1']);
  });

  it('lists only topics that have items in the chosen category', () => {
    expect(topicsForCategory(pack, 'storage')).toEqual(['pv', 'volumes']);
    expect(topicsForCategory(pack, 'networking')).toEqual(['services']);
  });

  it('resets the topic when the category changes', () => {
    const next = withCategory(
      { ...DEFAULT_STUDY_SELECTION, category: 'storage', topic: 'volumes' },
      'networking',
    );
    expect(next).toMatchObject({ category: 'networking', topic: 'all' });
  });

  it('filters by mastery status and the missed pool', () => {
    const attempts = [
      attempt('q1', true, 1),
      attempt('q1', true, 2),
      attempt('q2', false, 3),
      attempt('q3', true, 4, true),
    ];
    expect(ids({ ...DEFAULT_STUDY_SELECTION, status: 'unseen' }, attempts)).toEqual(['f1']);
    expect(ids({ ...DEFAULT_STUDY_SELECTION, status: 'not-mastered' }, attempts)).toEqual([
      'q3',
      'q2',
      'f1',
    ]);
    expect(ids({ ...DEFAULT_STUDY_SELECTION, status: 'missed' }, attempts)).toEqual(['q3', 'q2']);
  });

  it('limits the session to the chosen count', () => {
    const many: PackDetail = {
      ...pack,
      questions: [
        ...pack.questions,
        ...Array.from({ length: 12 }, (_, index) => ({
          id: `extra-${index}`,
          type: 'mcq' as const,
          domain: 'storage',
          competency: 'volumes',
          prompt: 'Pick one',
          choices: ['a', 'b'],
          answer: 1,
          explanation: 'b',
        })),
      ],
    };
    expect(matchingStudyItems(many, [], DEFAULT_STUDY_SELECTION)).toHaveLength(16);
    expect(filterStudyItems(many, [], { ...DEFAULT_STUDY_SELECTION, count: '10' })).toHaveLength(10);
    expect(filterStudyItems(many, [], { ...DEFAULT_STUDY_SELECTION, count: 'all' })).toHaveLength(16);
  });

  it('returns no items when nothing matches', () => {
    expect(
      ids({
        ...DEFAULT_STUDY_SELECTION,
        category: 'networking',
        type: 'flashcards',
      }),
    ).toEqual([]);
  });
});
