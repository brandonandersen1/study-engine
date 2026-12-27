import type { DomainDetail, Lesson } from './packs';

export interface LessonGroup {
  id: string;
  name: string;
  lessons: Lesson[];
}

export function groupLessons(lessons: readonly Lesson[], domains: readonly DomainDetail[]): LessonGroup[] {
  const groups: LessonGroup[] = [];
  const reference = lessons.filter((lesson) => lesson.domain === undefined);
  if (reference.length > 0) {
    groups.push({ id: 'reference', name: 'Reference', lessons: reference });
  }
  for (const domain of domains) {
    const domainLessons = lessons.filter((lesson) => lesson.domain === domain.id);
    if (domainLessons.length > 0) {
      groups.push({ id: domain.id, name: domain.name, lessons: domainLessons });
    }
  }
  return groups;
}

export function lessonTitle(lesson: Lesson): string {
  return lesson.title ?? lesson.id;
}
