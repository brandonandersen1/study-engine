import Dexie, { type Table } from 'dexie';

export interface Attempt {
  id?: number;
  itemId: string;
  packId: string;
  mode: string;
  correct: boolean | null;
  score: number | null;
  timeTakenMs: number;
  timestamp: number;
}

export interface SrsRecord {
  itemId: string;
  ease: number;
  interval: number;
  due: number;
}

export interface FlagRecord {
  itemId: string;
  createdAt: number;
}

export interface NoteRecord {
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
}

export class StudyDatabase extends Dexie {
  attempts!: Table<Attempt, number>;
  srs!: Table<SrsRecord, string>;
  flags!: Table<FlagRecord, string>;
  notes!: Table<NoteRecord, string>;
  sessions!: Table<ExamSession, number>;
  settings!: Table<SettingsRecord, string>;

  constructor() {
    super('study-engine');
    this.version(1).stores({
      attempts: '++id, itemId, packId, timestamp',
      srs: 'itemId, due',
      flags: 'itemId',
      notes: 'itemId',
      sessions: '++id, packId, startedAt',
      settings: 'id',
    });
  }
}

export const db = new StudyDatabase();
