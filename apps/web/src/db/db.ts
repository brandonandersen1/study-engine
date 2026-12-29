import Dexie, { type Table } from 'dexie';

export interface Attempt {
  id?: number;
  itemId: string;
  packId: string;
  mode: string;
  correct: boolean | null;
  score: number | null;
  guessed?: boolean;
  timeTakenMs: number;
  timestamp: number;
}

export interface SrsRecord {
  packId: string;
  itemId: string;
  ease: number;
  interval: number;
  repetitions: number;
  due: number;
}

export interface FlagRecord {
  packId: string;
  itemId: string;
  createdAt: number;
}

export interface NoteRecord {
  packId: string;
  itemId: string;
  body: string;
  updatedAt: number;
}

export interface SessionTaskScore {
  itemId: string;
  earned: number;
  total: number;
}

export interface ExamSession {
  id?: number;
  packId: string;
  mode: string;
  startedAt: number;
  finishedAt: number | null;
  tasks: SessionTaskScore[];
}

export interface SettingsRecord {
  id: 'settings';
  dailyGoal: number;
  activePack: string | null;
  theme: 'dark' | 'light';
  agentUrl: string;
  unlockAll: boolean;
  studyByPack: Record<string, StudySelectionRecord>;
}

export interface StudySelectionRecord {
  category: string;
  topic: string;
  type: string;
  status: string;
  count: string;
}

export const DEFAULT_SETTINGS: SettingsRecord = {
  id: 'settings',
  dailyGoal: 20,
  activePack: null,
  theme: 'light',
  agentUrl: 'http://127.0.0.1:7420',
  unlockAll: false,
  studyByPack: {},
};

export interface ProgressExport {
  version: 1;
  exportedAt: number;
  attempts: Attempt[];
  srs: SrsRecord[];
  flags: FlagRecord[];
  notes: NoteRecord[];
  sessions: ExamSession[];
  settings: SettingsRecord | null;
}

export class StudyDatabase extends Dexie {
  attempts!: Table<Attempt, number>;
  srs!: Table<SrsRecord, [string, string]>;
  flags!: Table<FlagRecord, [string, string]>;
  notes!: Table<NoteRecord, [string, string]>;
  sessions!: Table<ExamSession, number>;
  settings!: Table<SettingsRecord, string>;

  constructor() {
    // Keep the original database name so existing saved progress survives the rename to COE Forge.
    super('study-engine');
    this.version(1).stores({
      attempts: '++id, itemId, packId, timestamp',
      srs: 'itemId, due',
      flags: 'itemId',
      notes: 'itemId',
      sessions: '++id, packId, startedAt',
      settings: 'id',
    });
    this.version(2).stores({
      srs: null,
      flags: null,
      notes: null,
    });
    this.version(3).stores({
      srs: '[packId+itemId], packId, due',
      flags: '[packId+itemId], packId, itemId',
      notes: '[packId+itemId], packId, itemId',
    });
    this.version(4)
      .stores({
        srs: '[packId+itemId], packId, due',
        flags: '[packId+itemId], packId, itemId',
        notes: '[packId+itemId], packId, itemId',
      })
      .upgrade(async (tx) => {
        await tx
          .table('srs')
          .toCollection()
          .modify((record: { repetitions?: number }) => {
            if (typeof record.repetitions !== 'number') {
              record.repetitions = 0;
            }
          });
      });
  }
}

export const db = new StudyDatabase();

export async function readSettings(): Promise<SettingsRecord> {
  const stored = await db.settings.get('settings');
  if (stored === undefined) {
    return DEFAULT_SETTINGS;
  }
  return {
    ...DEFAULT_SETTINGS,
    ...stored,
    unlockAll: stored.unlockAll === true,
    studyByPack: stored.studyByPack ?? {},
  };
}

export async function writeSettings(settings: SettingsRecord): Promise<void> {
  await db.settings.put(settings);
}

export async function recordAttempt(attempt: Attempt): Promise<void> {
  await db.attempts.add(attempt);
}

export async function readSrs(packId: string, itemId: string): Promise<SrsRecord | undefined> {
  return db.srs.get([packId, itemId]);
}

export async function writeSrs(record: SrsRecord): Promise<void> {
  await db.srs.put(record);
}

export async function listSrs(packId: string): Promise<SrsRecord[]> {
  return db.srs.where('packId').equals(packId).toArray();
}

export async function listFlags(packId: string): Promise<FlagRecord[]> {
  return db.flags.where('packId').equals(packId).toArray();
}

export async function setFlag(packId: string, itemId: string, flagged: boolean): Promise<void> {
  if (flagged) {
    await db.flags.put({ packId, itemId, createdAt: Date.now() });
    return;
  }
  await db.flags.delete([packId, itemId]);
}

export async function isFlagged(packId: string, itemId: string): Promise<boolean> {
  const flag = await db.flags.get([packId, itemId]);
  return flag !== undefined;
}

export async function exportProgress(): Promise<ProgressExport> {
  const [attempts, srs, flags, notes, sessions, settings] = await Promise.all([
    db.attempts.toArray(),
    db.srs.toArray(),
    db.flags.toArray(),
    db.notes.toArray(),
    db.sessions.toArray(),
    db.settings.get('settings'),
  ]);
  return {
    version: 1,
    exportedAt: Date.now(),
    attempts,
    srs,
    flags,
    notes,
    sessions,
    settings: settings ?? null,
  };
}

export async function importProgress(value: unknown): Promise<void> {
  const data = parseProgressExport(value);
  await db.transaction('rw', [db.attempts, db.srs, db.flags, db.notes, db.sessions, db.settings], async () => {
    await Promise.all([
      db.attempts.clear(),
      db.srs.clear(),
      db.flags.clear(),
      db.notes.clear(),
      db.sessions.clear(),
      db.settings.clear(),
    ]);
    if (data.attempts.length > 0) {
      await db.attempts.bulkAdd(data.attempts);
    }
    if (data.srs.length > 0) {
      await db.srs.bulkAdd(data.srs);
    }
    if (data.flags.length > 0) {
      await db.flags.bulkAdd(data.flags);
    }
    if (data.notes.length > 0) {
      await db.notes.bulkAdd(data.notes);
    }
    if (data.sessions.length > 0) {
      await db.sessions.bulkAdd(data.sessions);
    }
    if (data.settings !== null) {
      await db.settings.put(data.settings);
    }
  });
}

export async function resetProgress(): Promise<void> {
  await db.transaction('rw', db.attempts, db.srs, db.flags, db.notes, db.sessions, async () => {
    await Promise.all([
      db.attempts.clear(),
      db.srs.clear(),
      db.flags.clear(),
      db.notes.clear(),
      db.sessions.clear(),
    ]);
  });
}

function parseProgressExport(value: unknown): ProgressExport {
  if (!isRecord(value) || value.version !== 1) {
    throw new Error('Progress file is not a COE Forge export.');
  }
  return {
    version: 1,
    exportedAt: typeof value.exportedAt === 'number' ? value.exportedAt : Date.now(),
    attempts: recordArray(value.attempts, 'attempts').map(parseAttempt),
    srs: recordArray(value.srs, 'srs').map(parseSrs),
    flags: recordArray(value.flags, 'flags').map(parseFlag),
    notes: recordArray(value.notes, 'notes').map(parseNote),
    sessions: recordArray(value.sessions, 'sessions').map(parseSession),
    settings: value.settings === null || value.settings === undefined ? null : parseSettings(value.settings),
  };
}

function parseAttempt(value: unknown): Attempt {
  const record = asRecord(value, 'Attempt');
  const attempt: Attempt = {
    itemId: requiredString(record, 'itemId'),
    packId: requiredString(record, 'packId'),
    mode: requiredString(record, 'mode'),
    correct: nullableBoolean(record.correct),
    score: nullableNumber(record.score),
    timeTakenMs: requiredNumber(record, 'timeTakenMs'),
    timestamp: requiredNumber(record, 'timestamp'),
  };
  if (typeof record.id === 'number') {
    attempt.id = record.id;
  }
  if (typeof record.guessed === 'boolean') {
    attempt.guessed = record.guessed;
  }
  return attempt;
}

function parseSrs(value: unknown): SrsRecord {
  const record = asRecord(value, 'SRS record');
  return {
    packId: requiredString(record, 'packId'),
    itemId: requiredString(record, 'itemId'),
    ease: requiredNumber(record, 'ease'),
    interval: requiredNumber(record, 'interval'),
    repetitions: typeof record.repetitions === 'number' ? record.repetitions : 0,
    due: requiredNumber(record, 'due'),
  };
}

function parseFlag(value: unknown): FlagRecord {
  const record = asRecord(value, 'Flag');
  return {
    packId: requiredString(record, 'packId'),
    itemId: requiredString(record, 'itemId'),
    createdAt: requiredNumber(record, 'createdAt'),
  };
}

function parseNote(value: unknown): NoteRecord {
  const record = asRecord(value, 'Note');
  return {
    packId: requiredString(record, 'packId'),
    itemId: requiredString(record, 'itemId'),
    body: requiredString(record, 'body'),
    updatedAt: requiredNumber(record, 'updatedAt'),
  };
}

function parseSession(value: unknown): ExamSession {
  const record = asRecord(value, 'Session');
  const session: ExamSession = {
    packId: requiredString(record, 'packId'),
    mode: requiredString(record, 'mode'),
    startedAt: requiredNumber(record, 'startedAt'),
    finishedAt: record.finishedAt === null ? null : requiredNumber(record, 'finishedAt'),
    tasks: recordArray(record.tasks, 'tasks').map((task) => {
      const item = asRecord(task, 'Session task');
      return {
        itemId: requiredString(item, 'itemId'),
        earned: requiredNumber(item, 'earned'),
        total: requiredNumber(item, 'total'),
      };
    }),
  };
  if (typeof record.id === 'number') {
    session.id = record.id;
  }
  return session;
}

function parseSettings(value: unknown): SettingsRecord {
  const record = asRecord(value, 'Settings');
  const theme = record.theme === 'dark' ? 'dark' : 'light';
  return {
    id: 'settings',
    dailyGoal: requiredNumber(record, 'dailyGoal'),
    activePack: record.activePack === null ? null : requiredString(record, 'activePack'),
    theme,
    agentUrl: requiredString(record, 'agentUrl'),
    unlockAll: record.unlockAll === true,
    studyByPack: parseStudyByPack(record.studyByPack),
  };
}

function parseStudyByPack(value: unknown): Record<string, StudySelectionRecord> {
  if (value === undefined || value === null) {
    return {};
  }
  const record = asRecord(value, 'Study selections');
  const result: Record<string, StudySelectionRecord> = {};
  for (const [packId, entry] of Object.entries(record)) {
    if (!isRecord(entry)) {
      continue;
    }
    if (
      typeof entry.category !== 'string' ||
      typeof entry.topic !== 'string' ||
      typeof entry.type !== 'string' ||
      typeof entry.status !== 'string' ||
      typeof entry.count !== 'string'
    ) {
      continue;
    }
    result[packId] = {
      category: entry.category,
      topic: entry.topic,
      type: entry.type,
      status: entry.status,
      count: entry.count,
    };
  }
  return result;
}

function recordArray(value: unknown, label: string): unknown[] {
  if (!Array.isArray(value)) {
    throw new Error(`Progress file ${label} must be an array.`);
  }
  return value;
}

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) {
    throw new Error(`${label} is not an object.`);
  }
  return value;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function requiredString(record: Record<string, unknown>, key: string): string {
  const value = record[key];
  if (typeof value !== 'string') {
    throw new Error(`${key} must be a string.`);
  }
  return value;
}

function requiredNumber(record: Record<string, unknown>, key: string): number {
  const value = record[key];
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`${key} must be a number.`);
  }
  return value;
}

function nullableBoolean(value: unknown): boolean | null {
  if (value === null) {
    return null;
  }
  if (typeof value !== 'boolean') {
    throw new Error('correct must be a boolean or null.');
  }
  return value;
}

function nullableNumber(value: unknown): number | null {
  if (value === null) {
    return null;
  }
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error('score must be a number or null.');
  }
  return value;
}
