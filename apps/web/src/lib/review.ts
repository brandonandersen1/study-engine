import type { Attempt, FlagRecord, SrsRecord } from '../db/db';
import type { Flashcard, PackDetail, PackQuestion, QuizQuestion } from './packs';
import { quizItems, shuffleItems } from './quiz';
import { isDue } from './srs';
import { competencyStats, latestCorrectByItem } from './stats';
import { missedItemIds } from './progress';

export type ReviewItem =
  | { kind: 'quiz'; item: QuizQuestion }
  | { kind: 'recite'; item: PackQuestion & { type: 'recite' } }
  | { kind: 'flashcard'; item: Flashcard };

export function packReviewItems(pack: PackDetail): ReviewItem[] {
  return [
    ...quizItems(pack.questions).map((item) => ({ kind: 'quiz' as const, item })),
    ...pack.questions
      .filter((question): question is PackQuestion & { type: 'recite' } => question.type === 'recite')
      .map((item) => ({ kind: 'recite' as const, item })),
    ...pack.flashcards.map((item) => ({ kind: 'flashcard' as const, item })),
  ];
}

export function dueReviewItems(
  pack: PackDetail,
  srs: readonly SrsRecord[],
  now: number,
): ReviewItem[] {
  const byId = new Map(srs.map((row) => [row.itemId, row]));
  return packReviewItems(pack).filter((entry) => {
    const record = byId.get(entry.item.id);
    if (record === undefined) {
      return false;
    }
    return isDue(
      {
        ease: record.ease,
        interval: record.interval,
        repetitions: record.repetitions,
        due: record.due,
      },
      now,
    );
  });
}

export function missedReviewItems(pack: PackDetail, attempts: readonly Attempt[]): ReviewItem[] {
  const latest = latestCorrectByItem(attempts, pack.id);
  const missed = new Set(
    missedItemIds(
      packReviewItems(pack).map((entry) => entry.item.id),
      latest,
    ),
  );
  return packReviewItems(pack).filter((entry) => missed.has(entry.item.id));
}

export function flaggedReviewItems(pack: PackDetail, flags: readonly FlagRecord[]): ReviewItem[] {
  const flagged = new Set(flags.map((flag) => flag.itemId));
  return packReviewItems(pack).filter((entry) => flagged.has(entry.item.id));
}

export function quickReviewItems(
  pack: PackDetail,
  attempts: readonly Attempt[],
  srs: readonly SrsRecord[],
  now: number,
  random: () => number = Math.random,
): ReviewItem[] {
  const due = dueReviewItems(pack, srs, now);
  const weakIds = new Set(
    competencyStats(pack, attempts)
      .filter((row) => row.attempted > 0 && row.mastery < 70)
      .map((row) => row.competency),
  );
  const weak = packReviewItems(pack).filter((entry) => {
    const competency =
      entry.kind === 'flashcard'
        ? (entry.item.competency ?? entry.item.domain)
        : (entry.item.competency ?? entry.item.domain);
    return weakIds.has(competency);
  });
  const seen = new Set<string>();
  const mixed: ReviewItem[] = [];
  for (const entry of shuffleItems([...due, ...weak], random)) {
    if (seen.has(entry.item.id)) {
      continue;
    }
    seen.add(entry.item.id);
    mixed.push(entry);
    if (mixed.length === 10) {
      break;
    }
  }
  if (mixed.length < 10) {
    for (const entry of shuffleItems(packReviewItems(pack), random)) {
      if (seen.has(entry.item.id)) {
        continue;
      }
      seen.add(entry.item.id);
      mixed.push(entry);
      if (mixed.length === 10) {
        break;
      }
    }
  }
  return mixed;
}

export function findReviewItem(pack: PackDetail, itemId: string): ReviewItem | undefined {
  return packReviewItems(pack).find((entry) => entry.item.id === itemId);
}
