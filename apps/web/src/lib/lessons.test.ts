import { describe, expect, it } from 'vitest';
import { groupLessons } from './lessons';

describe('groupLessons', () => {
  it('puts lessons with no domain under Reference and keeps file order', () => {
    const groups = groupLessons(
      [
        { id: 'l-00', title: 'Corrections', body: '' },
        { id: 'l-01', title: 'Architecture', domain: 'arch', body: '' },
        { id: 'l-02', title: 'kubectl', domain: 'arch', body: '' },
        { id: 'l-03', title: 'Pods', domain: 'workloads', body: '' },
        { id: 'l-15', title: 'Tips', body: '' },
      ],
      [
        { id: 'arch', name: 'Architecture', weight: 50 },
        { id: 'workloads', name: 'Workloads', weight: 50 },
      ],
    );
    expect(groups.map((group) => group.name)).toEqual(['Reference', 'Architecture', 'Workloads']);
    expect(groups[0]?.lessons.map((lesson) => lesson.id)).toEqual(['l-00', 'l-15']);
    expect(groups[1]?.lessons.map((lesson) => lesson.id)).toEqual(['l-01', 'l-02']);
  });
});
