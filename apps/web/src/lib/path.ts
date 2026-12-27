import { masteryPercent } from './mastery';
import type { PackDetail } from './packs';
import type { Attempt } from '../db/db';
import { domainStats } from './stats';

export const PATH_UNLOCK_MASTERY = 70;

export interface PathDomain {
  domainId: string;
  name: string;
  mastery: number;
  unlocked: boolean;
}

export function pathDomains(
  pack: PackDetail,
  attempts: readonly Attempt[],
  unlockAll: boolean,
): PathDomain[] {
  const stats = domainStats(pack, attempts);
  const rows: PathDomain[] = [];
  for (const [index, domain] of pack.domains.entries()) {
    const current = stats.find((row) => row.domainId === domain.id);
    const previous = rows[index - 1];
    const unlocked =
      unlockAll ||
      index === 0 ||
      (previous !== undefined && previous.unlocked && previous.mastery >= PATH_UNLOCK_MASTERY);
    rows.push({
      domainId: domain.id,
      name: domain.name,
      mastery: current?.mastery ?? masteryPercent([]),
      unlocked,
    });
  }
  return rows;
}
