// When a surprise is found. No drawing.
import { SURPRISES } from './layout';
import type { SurpriseId } from './layout';
import type { Rider } from './ride';

const ORDER: SurpriseId[] = ['dog', 'chai', 'kite'];

/** The first surprise not yet found that the scooter is close enough to, or null. */
export function findSurprise(r: Rider, found: ReadonlySet<SurpriseId>): SurpriseId | null {
  for (const id of ORDER) {
    if (found.has(id)) continue;
    const s = SURPRISES[id];
    if (Math.hypot(r.x - s.at.x, r.z - s.at.z) < s.within) return id;
  }
  return null;
}
