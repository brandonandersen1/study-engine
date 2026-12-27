import { describe, expect, it } from 'vitest';
import type { QuizQuestion } from './packs';
import { buildFullExam, gradeMulti, itemsInDomain, quizItems } from './quiz';

const mcq: QuizQuestion = {
  id: 'q-mcq',
  type: 'mcq',
  domain: 'storage',
  competency: 'volumes',
  prompt: 'Pick one',
  choices: ['a', 'b'],
  answer: 1,
  explanation: 'b',
};

const multi: QuizQuestion = {
  id: 'q-multi',
  type: 'multi',
  domain: 'workloads',
  competency: 'probes',
  prompt: 'Pick all',
  choices: ['a', 'b', 'c'],
  answer: [0, 2],
  explanation: 'a and c',
};

describe('quizItems', () => {
  it('keeps mcq and multi and drops recite', () => {
    const items = quizItems([
      mcq,
      multi,
      {
        id: 'q-recite',
        type: 'recite',
        domain: 'workloads',
        prompt: 'Type the command',
        accept: ['^kubectl get pods$'],
      },
    ]);
    expect(items.map((item) => item.id)).toEqual(['q-mcq', 'q-multi']);
  });
});

describe('buildFullExam', () => {
  it('shuffles and caps the exam at 60 items', () => {
    const many = Array.from({ length: 70 }, (_, index) => ({
      ...mcq,
      id: `q-${index}`,
    }));
    const exam = buildFullExam(many, () => 0);
    expect(exam).toHaveLength(60);
    expect(new Set(exam.map((item) => item.id)).size).toBe(60);
  });
});

describe('itemsInDomain', () => {
  it('returns only that domain', () => {
    expect(itemsInDomain([mcq, multi], 'storage').map((item) => item.id)).toEqual(['q-mcq']);
  });
});

describe('gradeMulti', () => {
  it('requires every correct choice and no extras', () => {
    expect(gradeMulti([0, 2], [2, 0])).toBe(true);
    expect(gradeMulti([0, 2], [0])).toBe(false);
    expect(gradeMulti([0, 2], [0, 1, 2])).toBe(false);
  });
});
