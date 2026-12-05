export interface PackSummary {
  id: string;
  name: string;
  version: string;
  format: string;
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

export interface PackDetail {
  id: string;
  name: string;
  version: string;
  format: string;
  k8sVersion?: string;
  durationMinutes: number;
  passingScore: number;
  domains: DomainDetail[];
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

export function parsePackIndex(value: unknown): PackIndex {
  const record = object(value, 'Pack index');
  return {
    packs: array(record, 'packs', 'Pack index').map((pack) => parseSummary(pack)),
  };
}

export function parsePackDetail(value: unknown): PackDetail {
  const record = object(value, 'Pack file');
  const k8sVersion = optionalString(record, 'k8sVersion', 'Pack file');
  return {
    id: requiredString(record, 'id', 'Pack file'),
    name: requiredString(record, 'name', 'Pack file'),
    version: requiredString(record, 'version', 'Pack file'),
    format: requiredString(record, 'format', 'Pack file'),
    ...(k8sVersion !== undefined ? { k8sVersion } : {}),
    durationMinutes: requiredNumber(record, 'durationMinutes', 'Pack file'),
    passingScore: requiredNumber(record, 'passingScore', 'Pack file'),
    domains: array(record, 'domains', 'Pack file').map((domain) => parseDomain(domain)),
    questionCount: array(record, 'questions', 'Pack file').length,
    flashcardCount: array(record, 'flashcards', 'Pack file').length,
    labCount: array(record, 'labs', 'Pack file').length,
    lessonCount: array(record, 'lessons', 'Pack file').length,
  };
}

function parseSummary(value: unknown): PackSummary {
  const record = object(value, 'Pack summary');
  return {
    id: requiredString(record, 'id', 'Pack summary'),
    name: requiredString(record, 'name', 'Pack summary'),
    version: requiredString(record, 'version', 'Pack summary'),
    format: requiredString(record, 'format', 'Pack summary'),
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

function array(record: Record<string, unknown>, key: string, label: string): unknown[] {
  const value = record[key];
  if (!Array.isArray(value)) {
    throw new Error(`${label} ${key} must be an array`);
  }
  return value;
}
