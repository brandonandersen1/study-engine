import { useEffect, useState } from 'react';
import { db, readSettings, writeSettings, type Attempt, type SettingsRecord } from '../db/db';
import { useAppStore } from '../store';
import { loadPack, loadPackIndex, type PackDetail, type PackIndex } from './packs';
import { attemptsOnDay, missedItemIds, streakDays } from './progress';
import { latestCorrectByItem } from './stats';
import { quizItems } from './quiz';

export interface StudySnapshot {
  index: PackIndex;
  pack: PackDetail;
  settings: SettingsRecord;
  attempts: Attempt[];
  missedPool: number;
  streak: number;
  attemptsToday: number;
  srsDue: number;
}

export function useStudy(): {
  snapshot: StudySnapshot | null;
  error: string | null;
  reload: () => void;
} {
  const statsVersion = useAppStore((state) => state.statsVersion);
  const [snapshot, setSnapshot] = useState<StudySnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    let cancelled = false;
    async function load(): Promise<void> {
      try {
        const index = await loadPackIndex();
        const settings = await readSettings();
        const packId = settings.activePack ?? index.packs[0]?.id;
        if (packId === undefined) {
          throw new Error('No exam packs are installed.');
        }
        if (settings.activePack !== packId) {
          await writeSettings({ ...settings, activePack: packId });
        }
        const pack = await loadPack(packId);
        const attempts = await db.attempts.where('packId').equals(packId).toArray();
        const now = Date.now();
        const srsRows = await db.srs.where('packId').equals(packId).toArray();
        const latest = latestCorrectByItem(attempts, packId);
        const missedPool = missedItemIds(
          quizItems(pack.questions).map((item) => item.id),
          latest,
        ).length;
        if (cancelled) {
          return;
        }
        setError(null);
        setSnapshot({
          index,
          pack,
          settings: { ...settings, activePack: packId },
          attempts,
          missedPool,
          streak: streakDays(
            attempts.map((attempt) => attempt.timestamp),
            now,
          ),
          attemptsToday: attemptsOnDay(
            attempts.map((attempt) => attempt.timestamp),
            now,
          ),
          srsDue: srsRows.filter((row) => row.due <= now).length,
        });
      } catch (caught: unknown) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : 'Could not load study data.');
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [statsVersion, reloadToken]);

  return {
    snapshot,
    error,
    reload: () => {
      setReloadToken((token) => token + 1);
    },
  };
}
