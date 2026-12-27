import type { MultiQuestion, PackQuestion, QuizQuestion } from './packs';

export const FULL_EXAM_LIMIT = 60;

export function quizItems(questions: readonly PackQuestion[]): QuizQuestion[] {
  return questions.filter((question): question is QuizQuestion => {
    return question.type === 'mcq' || question.type === 'multi';
  });
}

export function itemsInDomain(questions: readonly QuizQuestion[], domainId: string): QuizQuestion[] {
  return questions.filter((question) => question.domain === domainId);
}

export function shuffleItems<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    const current = copy[index];
    const other = copy[swap];
    if (current === undefined || other === undefined) {
      continue;
    }
    copy[index] = other;
    copy[swap] = current;
  }
  return copy;
}

export function buildFullExam(
  questions: readonly QuizQuestion[],
  random: () => number = Math.random,
): QuizQuestion[] {
  return shuffleItems(questions, random).slice(0, FULL_EXAM_LIMIT);
}

export function gradeMcq(answer: number, selected: number | null): boolean {
  return selected === answer;
}

export function gradeMulti(answer: readonly number[], selected: readonly number[]): boolean {
  if (selected.length !== answer.length) {
    return false;
  }
  const expected = new Set(answer);
  return selected.every((choice) => expected.has(choice));
}

export function gradeQuestion(question: QuizQuestion, selected: readonly number[]): boolean {
  if (question.type === 'mcq') {
    return gradeMcq(question.answer, selected[0] ?? null);
  }
  return gradeMulti(question.answer, selected);
}

export function correctChoiceIndexes(question: QuizQuestion): number[] {
  return question.type === 'mcq' ? [question.answer] : [...question.answer];
}

export function isMultiQuestion(question: QuizQuestion): question is MultiQuestion {
  return question.type === 'multi';
}
