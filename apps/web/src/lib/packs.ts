export interface PackSummary {
  id: string;
  name: string;
  version: string;
  format: string;
  order?: number;
  questionCount: number;
  flashcardCount: number;
  labCount: number;
  lessonCount: number;
}

export interface PackIndex {
  packs: PackSummary[];
}

export interface DomainDetail {
  id: string;
  name: string;
  weight: number;
}

export interface McqQuestion {
  id: string;
  type: 'mcq';
  domain: string;
  competency: string;
  prompt: string;
  choices: string[];
  answer: number;
  explanation: string;
  docs?: string;
}

export interface MultiQuestion {
  id: string;
  type: 'multi';
  domain: string;
  competency: string;
  prompt: string;
  choices: string[];
  answer: number[];
  explanation: string;
  docs?: string;
}

export interface ReciteQuestion {
  id: string;
  type: 'recite';
  domain: string;
  competency?: string;
  prompt: string;
  accept: string[];
  explanation?: string;
  docs?: string;
}

export type QuizQuestion = McqQuestion | MultiQuestion;
export type PackQuestion = QuizQuestion | ReciteQuestion;

export interface Flashcard {
  id: string;
  domain: string;
  competency?: string;
  front: string;
  back: string;
  docs?: string;
}

export interface Lesson {
  id: string;
  title?: string;
  domain?: string;
  competency?: string;
  body: string;
}

export interface LabItem {
  id: string;
  domain: string;
  competency?: string;
}

export interface PackDetail {
  id: string;
  name: string;
  version: string;
  format: string;
  k8sVersion?: string;
  durationMinutes: number;
  passingScore: number;
  domains: DomainDetail[];
  questions: PackQuestion[];
  flashcards: Flashcard[];
  lessons: Lesson[];
  labs: LabItem[];
  questionCount: number;
  flashcardCount: number;
  labCount: number;
  lessonCount: number;
}

export async function readJsonResponse(response: Response, failureMessage: string): Promise<unknown> {
  if (!response.ok) {
    throw new Error(failureMessage);
  }
  const text = await response.text();
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new Error(failureMessage);
  }
}

export async function loadPackIndex(): Promise<PackIndex> {
  const response = await fetch('/packs/index.json');
  const body = await readJsonResponse(response, 'Compiled packs are missing. Run npm run compile.');
  return parsePackIndex(body);
}

export async function loadPack(packId: string): Promise<PackDetail> {
  const response = await fetch(`/packs/${packId}.json`);
  const body = await readJsonResponse(response, `Pack ${packId} was not found.`);
  const pack = parsePackDetail(body);
  if (pack.id !== packId) {
    throw new Error(`Pack file id ${pack.id} does not match ${packId}.`);
  }
  return pack;
}

export function parsePackIndex(value: unknown): PackIndex {
  const record = object(value, 'Pack index');
  return {
    packs: array(record, 'packs', 'Pack index').map((pack) => parseSummary(pack)),
  };
}

export function parsePackDetail(value: unknown): PackDetail {
  const record = object(value, 'Pack file');
  const k8sVersion = optionalString(record, 'k8sVersion', 'Pack file');
  const questions = array(record, 'questions', 'Pack file').map((question) => parseQuestion(question));
  const flashcards = array(record, 'flashcards', 'Pack file').map((card) => parseFlashcard(card));
  const lessons = array(record, 'lessons', 'Pack file').map((lesson) => parseLesson(lesson));
  const labs = array(record, 'labs', 'Pack file').map((lab) => parseLab(lab));
  return {
    id: requiredString(record, 'id', 'Pack file'),
    name: requiredString(record, 'name', 'Pack file'),
    version: requiredString(record, 'version', 'Pack file'),
    format: requiredString(record, 'format', 'Pack file'),
    ...(k8sVersion !== undefined ? { k8sVersion } : {}),
    durationMinutes: requiredNumber(record, 'durationMinutes', 'Pack file'),
    passingScore: requiredNumber(record, 'passingScore', 'Pack file'),
    domains: array(record, 'domains', 'Pack file').map((domain) => parseDomain(domain)),
    questions,
    flashcards,
    lessons,
    labs,
    questionCount: questions.length,
    flashcardCount: flashcards.length,
    labCount: labs.length,
    lessonCount: lessons.length,
  };
}

function parseQuestion(value: unknown): PackQuestion {
  const record = object(value, 'Question');
  const type = requiredString(record, 'type', 'Question');
  const docs = optionalString(record, 'docs', 'Question');
  const competency = optionalString(record, 'competency', 'Question');
  const explanation = optionalString(record, 'explanation', 'Question');
  if (type === 'mcq' || type === 'multi') {
    const base = {
      id: requiredString(record, 'id', 'Question'),
      domain: requiredString(record, 'domain', 'Question'),
      competency: requiredString(record, 'competency', 'Question'),
      prompt: requiredString(record, 'prompt', 'Question'),
      choices: stringArray(record, 'choices', 'Question'),
      explanation: requiredString(record, 'explanation', 'Question'),
      ...(docs !== undefined ? { docs } : {}),
    };
    if (type === 'mcq') {
      return { ...base, type: 'mcq', answer: requiredNumber(record, 'answer', 'Question') };
    }
    return { ...base, type: 'multi', answer: numberArray(record, 'answer', 'Question') };
  }
  if (type === 'recite') {
    return {
      id: requiredString(record, 'id', 'Question'),
      type: 'recite',
      domain: requiredString(record, 'domain', 'Question'),
      prompt: requiredString(record, 'prompt', 'Question'),
      accept: stringArray(record, 'accept', 'Question'),
      ...(competency !== undefined ? { competency } : {}),
      ...(explanation !== undefined ? { explanation } : {}),
      ...(docs !== undefined ? { docs } : {}),
    };
  }
  throw new Error(`Question type "${type}" is not supported`);
}

function parseFlashcard(value: unknown): Flashcard {
  const record = object(value, 'Flashcard');
  const competency = optionalString(record, 'competency', 'Flashcard');
  const docs = optionalString(record, 'docs', 'Flashcard');
  return {
    id: requiredString(record, 'id', 'Flashcard'),
    domain: requiredString(record, 'domain', 'Flashcard'),
    front: requiredString(record, 'front', 'Flashcard'),
    back: requiredString(record, 'back', 'Flashcard'),
    ...(competency !== undefined ? { competency } : {}),
    ...(docs !== undefined ? { docs } : {}),
  };
}

function parseLab(value: unknown): LabItem {
  const record = object(value, 'Lab');
  const competency = optionalString(record, 'competency', 'Lab');
  return {
    id: requiredString(record, 'id', 'Lab'),
    domain: requiredString(record, 'domain', 'Lab'),
    ...(competency !== undefined ? { competency } : {}),
  };
}

function parseLesson(value: unknown): Lesson {
  const record = object(value, 'Lesson');
  const title = optionalString(record, 'title', 'Lesson');
  const domain = optionalString(record, 'domain', 'Lesson');
  const competency = optionalString(record, 'competency', 'Lesson');
  const body = record.body;
  if (typeof body !== 'string') {
    throw new Error('Lesson body must be a string');
  }
  return {
    id: requiredString(record, 'id', 'Lesson'),
    body,
    ...(title !== undefined ? { title } : {}),
    ...(domain !== undefined ? { domain } : {}),
    ...(competency !== undefined ? { competency } : {}),
  };
}

function parseSummary(value: unknown): PackSummary {
  const record = object(value, 'Pack summary');
  const order = optionalNumber(record, 'order', 'Pack summary');
  return {
    id: requiredString(record, 'id', 'Pack summary'),
    name: requiredString(record, 'name', 'Pack summary'),
    version: requiredString(record, 'version', 'Pack summary'),
    format: requiredString(record, 'format', 'Pack summary'),
    ...(order !== undefined ? { order } : {}),
    questionCount: requiredNumber(record, 'questionCount', 'Pack summary'),
    flashcardCount: requiredNumber(record, 'flashcardCount', 'Pack summary'),
    labCount: requiredNumber(record, 'labCount', 'Pack summary'),
    lessonCount: requiredNumber(record, 'lessonCount', 'Pack summary'),
  };
}

function parseDomain(value: unknown): DomainDetail {
  const record = object(value, 'Domain');
  return {
    id: requiredString(record, 'id', 'Domain'),
    name: requiredString(record, 'name', 'Domain'),
    weight: requiredNumber(record, 'weight', 'Domain'),
  };
}

function object(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error(`${label} is not an object`);
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredString(record: Record<string, unknown>, key: string, label: string): string {
  const value = record[key];
  if (typeof value !== 'string' || value.length === 0) {
    throw new Error(`${label} ${key} must be a string`);
  }
  return value;
}

function optionalString(
  record: Record<string, unknown>,
  key: string,
  label: string,
): string | undefined {
  if (!(key in record) || record[key] === undefined) {
    return undefined;
  }
  return requiredString(record, key, label);
}

function requiredNumber(record: Record<string, unknown>, key: string, label: string): number {
  const value = record[key];
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`${label} ${key} must be a number`);
  }
  return value;
}

function optionalNumber(
  record: Record<string, unknown>,
  key: string,
  label: string,
): number | undefined {
  if (!(key in record) || record[key] === undefined) {
    return undefined;
  }
  return requiredNumber(record, key, label);
}

function array(record: Record<string, unknown>, key: string, label: string): unknown[] {
  const value = record[key];
  if (!Array.isArray(value)) {
    throw new Error(`${label} ${key} must be an array`);
  }
  return value;
}

function stringArray(record: Record<string, unknown>, key: string, label: string): string[] {
  return array(record, key, label).map((item, index) => {
    if (typeof item !== 'string' || item.length === 0) {
      throw new Error(`${label} ${key}[${index}] must be a string`);
    }
    return item;
  });
}

function numberArray(record: Record<string, unknown>, key: string, label: string): number[] {
  return array(record, key, label).map((item, index) => {
    if (typeof item !== 'number' || Number.isNaN(item)) {
      throw new Error(`${label} ${key}[${index}] must be a number`);
    }
    return item;
  });
}
