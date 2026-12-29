import type { Attempt } from '../db/db';
import {
  displayLevel,
  itemStatusFromHistory,
  summarizeMastery,
  type DisplayLevel,
  type ItemStatus,
  type MasteryAttempt,
  type ScoredItemHistory,
  type ScoredKind,
} from './mastery';
import type { FlashcardRating } from './srs';
import type { Flashcard, LabItem, PackDetail, PackQuestion, QuizQuestion } from './packs';
import { quizItems } from './quiz';

export interface DomainStats {
  domainId: string;
  name: string;
  items: number;
  seen: number;
  mastered: number;
  quizItems: number;
  accuracy: number;
  mastery: number;
  level: DisplayLevel;
}

export interface ExamStats {
  items: number;
  seen: number;
  mastered: number;
  accuracy: number;
  mastery: number;
  level: DisplayLevel;
}

export function studyAttempts(attempts: readonly Attempt[], packId: string): Attempt[] {
  return attempts.filter((attempt) => attempt.packId === packId && attempt.correct !== null);
}

export function domainStats(pack: PackDetail, attempts: readonly Attempt[]): DomainStats[] {
  const histories = scoredHistories(pack, attempts);
  return pack.domains.map((domain) => {
    const domainItems = histories.filter((item) => item.domainId === domain.id);
    const summary = summarizeMastery(domainItems);
    return {
      domainId: domain.id,
      name: domain.name,
      items: summary.total,
      seen: summary.seen,
      mastered: summary.mastered,
      quizItems: quizItems(pack.questions).filter((item) => item.domain === domain.id).length,
      accuracy: summary.accuracy,
      mastery: summary.mastery,
      level: displayLevel(summary.seen, summary.mastery),
    };
  });
}

export function examStats(pack: PackDetail, attempts: readonly Attempt[]): ExamStats {
  const summary = summarizeMastery(scoredHistories(pack, attempts));
  return {
    items: summary.total,
    seen: summary.seen,
    mastered: summary.mastered,
    accuracy: summary.accuracy,
    mastery: summary.mastery,
    level: displayLevel(summary.seen, summary.mastery),
  };
}

export interface LatestAttempt {
  correct: boolean;
  guessed: boolean;
}

export function itemStatusById(pack: PackDetail, attempts: readonly Attempt[]): Map<string, ItemStatus> {
  const statuses = new Map<string, ItemStatus>();
  for (const item of scoredHistories(pack, attempts)) {
    statuses.set(item.id, itemStatusFromHistory(item));
  }
  return statuses;
}

export function latestAttemptByItem(
  attempts: readonly Attempt[],
  packId: string,
): Map<string, LatestAttempt> {
  const latest = new Map<string, LatestAttempt & { timestamp: number }>();
  for (const attempt of studyAttempts(attempts, packId)) {
    if (attempt.correct === null) {
      continue;
    }
    const previous = latest.get(attempt.itemId);
    if (previous === undefined || attempt.timestamp >= previous.timestamp) {
      latest.set(attempt.itemId, {
        correct: attempt.correct,
        guessed: attempt.guessed === true,
        timestamp: attempt.timestamp,
      });
    }
  }
  const result = new Map<string, LatestAttempt>();
  for (const [itemId, value] of latest) {
    result.set(itemId, { correct: value.correct, guessed: value.guessed });
  }
  return result;
}

export interface CompetencyStats {
  competency: string;
  domainId: string;
  domainName: string;
  seen: number;
  mastery: number;
  level: DisplayLevel;
}

export function competencyStats(pack: PackDetail, attempts: readonly Attempt[]): CompetencyStats[] {
  const histories = scoredHistories(pack, attempts);
  const groups = new Map<string, { domainId: string; items: ScoredItemHistory[] }>();
  for (const item of histories) {
    const group = groups.get(item.competency) ?? { domainId: item.domainId, items: [] };
    group.items.push(item);
    groups.set(item.competency, group);
  }
  const domainNames = new Map(pack.domains.map((domain) => [domain.id, domain.name]));
  return [...groups.entries()].map(([competency, group]) => {
    const summary = summarizeMastery(group.items);
    return {
      competency,
      domainId: group.domainId,
      domainName: domainNames.get(group.domainId) ?? group.domainId,
      seen: summary.seen,
      mastery: summary.mastery,
      level: displayLevel(summary.seen, summary.mastery),
    };
  });
}

interface TaggedHistory extends ScoredItemHistory {
  domainId: string;
  competency: string;
}

function scoredHistories(pack: PackDetail, attempts: readonly Attempt[]): TaggedHistory[] {
  const relevant = studyAttempts(attempts, pack.id);
  const byItem = new Map<string, Attempt[]>();
  for (const attempt of relevant) {
    const list = byItem.get(attempt.itemId) ?? [];
    list.push(attempt);
    byItem.set(attempt.itemId, list);
  }
  const items: TaggedHistory[] = [
    ...pack.questions.map((question) => historyFor(question.id, 'question', question, byItem)),
    ...pack.flashcards.map((card) => historyFor(card.id, 'flashcard', card, byItem)),
    ...pack.labs.map((lab) => historyFor(lab.id, 'lab', lab, byItem)),
  ];
  return items;
}

function historyFor(
  id: string,
  kind: ScoredKind,
  source: PackQuestion | Flashcard | LabItem,
  byItem: Map<string, Attempt[]>,
): TaggedHistory {
  const competency = source.competency ?? source.domain;
  return {
    id,
    kind,
    domainId: source.domain,
    competency,
    attempts: (byItem.get(id) ?? []).map((attempt) => toMasteryAttempt(kind, attempt)),
  };
}

function toMasteryAttempt(kind: ScoredKind, attempt: Attempt): MasteryAttempt {
  const rating = kind === 'flashcard' ? flashcardRating(attempt) : undefined;
  return {
    correct: attempt.correct,
    timestamp: attempt.timestamp,
    score: attempt.score,
    guessed: attempt.guessed === true,
    ...(rating !== undefined ? { rating } : {}),
  };
}

function flashcardRating(attempt: Attempt): FlashcardRating | undefined {
  if (attempt.score === 5) {
    return 'easy';
  }
  if (attempt.score === 4) {
    return 'good';
  }
  if (attempt.score === 3) {
    return 'hard';
  }
  if (attempt.score === 1 && attempt.correct === false) {
    return 'again';
  }
  return undefined;
}

export function questionById(items: readonly QuizQuestion[], itemId: string): QuizQuestion | undefined {
  return items.find((item) => item.id === itemId);
}
