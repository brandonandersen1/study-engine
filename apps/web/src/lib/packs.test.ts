import { describe, expect, it } from 'vitest';
import { parsePackDetail, parsePackIndex, readJsonResponse } from './packs';

describe('pack files', () => {
  it('reads an index and a compiled pack', () => {
    const index = parsePackIndex({
      packs: [
        {
          id: 'demo',
          name: 'Demo Exam',
          version: '1.0.0',
          format: 'mcq',
          questionCount: 2,
          flashcardCount: 1,
          labCount: 0,
          lessonCount: 0,
        },
      ],
    });
    expect(index.packs[0]?.name).toBe('Demo Exam');

    const detail = parsePackDetail({
      id: 'demo',
      name: 'Demo Exam',
      version: '1.0.0',
      format: 'performance',
      k8sVersion: '1.35',
      durationMinutes: 120,
      passingScore: 66,
      domains: [{ id: 'storage', name: 'Storage', weight: 100 }],
      questions: [
        {
          id: 'q1',
          type: 'mcq',
          domain: 'storage',
          competency: 'volumes',
          prompt: 'Pick one',
          choices: ['a', 'b'],
          answer: 1,
          explanation: 'b is correct',
        },
        {
          id: 'q2',
          type: 'recite',
          domain: 'storage',
          prompt: 'Type the command',
          accept: ['^kubectl get pv$'],
        },
      ],
      flashcards: [],
      labs: [],
      lessons: [],
    });
    expect(detail.questionCount).toBe(2);
    expect(detail.k8sVersion).toBe('1.35');
    expect(detail.domains[0]?.weight).toBe(100);
  });

  it('rejects an HTML body when a pack file is missing', async () => {
    const response = new Response('<!doctype html><html></html>', {
      status: 200,
      headers: { 'content-type': 'text/html' },
    });
    await expect(readJsonResponse(response, 'Pack nope was not found.')).rejects.toThrow(
      'Pack nope was not found.',
    );
  });

  it('rejects an index that is not a pack list', () => {
    expect(() => parsePackIndex({ packs: [{ id: 'demo' }] })).toThrow(/Pack summary name/);
    expect(() => parsePackDetail(null)).toThrow(/Pack file is not an object/);
  });
});
