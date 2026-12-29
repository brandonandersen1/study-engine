import type { Attempt } from '../db/db';
import type { PackDetail } from './packs';
import { missedItemIds } from './progress';
import { packReviewItems, type ReviewItem } from './review';
import { itemStatusById, latestAttemptByItem } from './stats';

export type StudyType = 'questions' | 'recite' | 'flashcards' | 'mixed';
export type StudyStatus = 'all' | 'not-mastered' | 'unseen' | 'missed';
export type StudyCount = '10' | '20' | '50' | 'all';

export interface StudySelection {
  category: string;
  topic: string;
  type: StudyType;
  status: StudyStatus;
  count: StudyCount;
}

export const DEFAULT_STUDY_SELECTION: StudySelection = {
  category: 'all',
  topic: 'all',
  type: 'mixed',
  status: 'all',
  count: '10',
};

const STUDY_TYPES = new Set<StudyType>(['questions', 'recite', 'flashcards', 'mixed']);
const STUDY_STATUSES = new Set<StudyStatus>(['all', 'not-mastered', 'unseen', 'missed']);
const STUDY_COUNTS = new Set<StudyCount>(['10', '20', '50', 'all']);

export function parseStudySelection(value: {
  category: string;
  topic: string;
  type: string;
  status: string;
  count: string;
} | undefined): StudySelection {
  if (value === undefined) {
    return DEFAULT_STUDY_SELECTION;
  }
  return {
    category: value.category.length > 0 ? value.category : 'all',
    topic: value.topic.length > 0 ? value.topic : 'all',
    type: STUDY_TYPES.has(value.type as StudyType) ? (value.type as StudyType) : 'mixed',
    status: STUDY_STATUSES.has(value.status as StudyStatus) ? (value.status as StudyStatus) : 'all',
    count: STUDY_COUNTS.has(value.count as StudyCount) ? (value.count as StudyCount) : '10',
  };
}

export function topicsForCategory(pack: PackDetail, category: string): string[] {
  const topics = new Set<string>();
  for (const entry of packReviewItems(pack)) {
    if (category !== 'all' && entry.item.domain !== category) {
      continue;
    }
    topics.add(entry.item.competency ?? entry.item.domain);
  }
  return [...topics].sort((left, right) => left.localeCompare(right));
}

export function withCategory(selection: StudySelection, category: string): StudySelection {
  return { ...selection, category, topic: 'all' };
}

export function matchingStudyItems(
  pack: PackDetail,
  attempts: readonly Attempt[],
  selection: StudySelection,
): ReviewItem[] {
  const statuses = itemStatusById(pack, attempts);
  const missed = new Set(
    missedItemIds(
      packReviewItems(pack).map((entry) => entry.item.id),
      latestAttemptByItem(attempts, pack.id),
    ),
  );
  return packReviewItems(pack).filter((entry) => {
    if (selection.category !== 'all' && entry.item.domain !== selection.category) {
      return false;
    }
    const topic = entry.item.competency ?? entry.item.domain;
    if (selection.topic !== 'all' && topic !== selection.topic) {
      return false;
    }
    if (!matchesType(entry, selection.type)) {
      return false;
    }
    const status = statuses.get(entry.item.id) ?? 'Unseen';
    if (selection.status === 'not-mastered') {
      return status !== 'Mastered';
    }
    if (selection.status === 'unseen') {
      return status === 'Unseen';
    }
    if (selection.status === 'missed') {
      return missed.has(entry.item.id);
    }
    return true;
  });
}

export function filterStudyItems(
  pack: PackDetail,
  attempts: readonly Attempt[],
  selection: StudySelection,
): ReviewItem[] {
  const matched = matchingStudyItems(pack, attempts, selection);
  if (selection.count === 'all') {
    return matched;
  }
  return matched.slice(0, Number(selection.count));
}

function matchesType(entry: ReviewItem, type: StudyType): boolean {
  if (type === 'mixed') {
    return true;
  }
  if (type === 'questions') {
    return entry.kind === 'quiz';
  }
  if (type === 'recite') {
    return entry.kind === 'recite';
  }
  return entry.kind === 'flashcard';
}
