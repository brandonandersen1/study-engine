import type { Attempt } from '../db/db';
import { masteryLevel, masteryPercent, type MasteryLevel } from './mastery';
import type { PackDetail, QuizQuestion } from './packs';
import { quizItems } from './quiz';

export interface DomainStats {
  domainId: string;
  name: string;
  questions: number;
  attempted: number;
  correct: number;
  mastery: number;
  level: MasteryLevel;
}

export interface ExamStats {
  questions: number;
  attempted: number;
  correct: number;
  mastery: number;
  level: MasteryLevel;
}

const QUIZ_MODES = new Set([
  'full',
  'category',
  'review',
  'practice-missed',
  'review-flagged',
  'srs',
  'quick',
  'course',
  'weak',
  'path',
]);

export function quizAttempts(attempts: readonly Attempt[], packId: string): Attempt[] {
  return attempts.filter(
    (attempt) =>
      attempt.packId === packId && attempt.correct !== null && QUIZ_MODES.has(attempt.mode),
  );
}

export function studyAttempts(attempts: readonly Attempt[], packId: string): Attempt[] {
  return attempts.filter((attempt) => attempt.packId === packId && attempt.correct !== null);
}

export function domainStats(pack: PackDetail, attempts: readonly Attempt[]): DomainStats[] {
  const items = quizItems(pack.questions);
  const relevant = quizAttempts(attempts, pack.id);
  return pack.domains.map((domain) => {
    const domainItems = items.filter((item) => item.domain === domain.id);
    const ids = new Set(domainItems.map((item) => item.id));
    const domainAttempts = relevant.filter((attempt) => ids.has(attempt.itemId));
    const mastery = masteryPercent(
      domainAttempts.map((attempt) => ({
        correct: attempt.correct === true,
        timestamp: attempt.timestamp,
      })),
    );
    return {
      domainId: domain.id,
      name: domain.name,
      questions: domainItems.length,
      attempted: domainAttempts.length,
      correct: domainAttempts.filter((attempt) => attempt.correct === true).length,
      mastery,
      level: masteryLevel(mastery),
    };
  });
}

export function examStats(pack: PackDetail, attempts: readonly Attempt[]): ExamStats {
  const items = quizItems(pack.questions);
  const ids = new Set(items.map((item) => item.id));
  const relevant = quizAttempts(attempts, pack.id).filter((attempt) => ids.has(attempt.itemId));
  const mastery = masteryPercent(
    relevant.map((attempt) => ({
      correct: attempt.correct === true,
      timestamp: attempt.timestamp,
    })),
  );
  return {
    questions: items.length,
    attempted: relevant.length,
    correct: relevant.filter((attempt) => attempt.correct === true).length,
    mastery,
    level: masteryLevel(mastery),
  };
}

export function latestCorrectByItem(attempts: readonly Attempt[], packId: string): Map<string, boolean> {
  const latest = new Map<string, { correct: boolean; timestamp: number }>();
  for (const attempt of studyAttempts(attempts, packId)) {
    if (attempt.correct === null) {
      continue;
    }
    const previous = latest.get(attempt.itemId);
    if (previous === undefined || attempt.timestamp >= previous.timestamp) {
      latest.set(attempt.itemId, { correct: attempt.correct, timestamp: attempt.timestamp });
    }
  }
  const result = new Map<string, boolean>();
  for (const [itemId, value] of latest) {
    result.set(itemId, value.correct);
  }
  return result;
}

export interface CompetencyStats {
  competency: string;
  domainId: string;
  domainName: string;
  attempted: number;
  correct: number;
  mastery: number;
}

export function competencyStats(pack: PackDetail, attempts: readonly Attempt[]): CompetencyStats[] {
  const relevant = studyAttempts(attempts, pack.id);
  const groups = new Map<string, { domainId: string; itemIds: Set<string> }>();
  for (const question of pack.questions) {
    const competency = question.competency ?? question.domain;
    const group = groups.get(competency) ?? { domainId: question.domain, itemIds: new Set<string>() };
    group.itemIds.add(question.id);
    groups.set(competency, group);
  }
  for (const card of pack.flashcards) {
    const competency = card.competency ?? card.domain;
    const group = groups.get(competency) ?? { domainId: card.domain, itemIds: new Set<string>() };
    group.itemIds.add(card.id);
    groups.set(competency, group);
  }
  const domainNames = new Map(pack.domains.map((domain) => [domain.id, domain.name]));
  return [...groups.entries()].map(([competency, group]) => {
    const competencyAttempts = relevant.filter((attempt) => group.itemIds.has(attempt.itemId));
    const mastery = masteryPercent(
      competencyAttempts.map((attempt) => ({
        correct: attempt.correct === true,
        timestamp: attempt.timestamp,
      })),
    );
    return {
      competency,
      domainId: group.domainId,
      domainName: domainNames.get(group.domainId) ?? group.domainId,
      attempted: competencyAttempts.length,
      correct: competencyAttempts.filter((attempt) => attempt.correct === true).length,
      mastery,
    };
  });
}

export function questionById(items: readonly QuizQuestion[], itemId: string): QuizQuestion | undefined {
  return items.find((item) => item.id === itemId);
}
