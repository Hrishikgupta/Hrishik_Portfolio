// Where the dog runs while it follows: beside the scooter, on its right, level with the front wheel or a little ahead,
// so the whole dog stays in the picture. Pure numbers, so it can be tested.
import type { Rider } from './ride';
import { LANES, TOWN_LIMIT } from './layout';

/** `side` is 1 for the scooter's right (the default) and -1 for its left; `via` is set while the dog crosses behind the scooter to the other side. */
export interface DogState { x: number; z: number; rot: number; side?: 1 | -1; via?: boolean; hold?: number }
/** Sideways distance to the right of the scooter (m), and how far ahead of its middle (m). */
export const DOG_SIDE = 2.4, DOG_AHEAD = 0.9, DOG_MIN = 2.1;

const turnTo = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

/** Houses begin about 3.85 m from the middle of a street; a spot within this distance of a street's middle is never inside one. */
export const STREET_REACH = 3.3;
const within = (v: number) => LANES.some(l => Math.abs(v - l) <= STREET_REACH);
/** Is the spot on a street (or its pavement), clear of the houses? */
export const onStreet = (x: number, z: number): boolean => Math.abs(x) <= TOWN_LIMIT + 0.7 && Math.abs(z) <= TOWN_LIMIT + 0.7 && (within(x) || within(z));

/** Level with the front wheel or a little ahead, on the given side (1 is the right), or just behind the scooter (side 0). */
export function dogGoal(r: Rider, side: -1 | 0 | 1 = 1): { x: number; z: number } {
  const s = Math.sin(r.heading), c = Math.cos(r.heading);
  if (side === 0) return { x: r.x + s * 2.6, z: r.z + c * 2.6 }; // behind: the heading's forward is (-sin, -cos)
  return { x: r.x + side * c * DOG_SIDE - s * DOG_AHEAD, z: r.z - side * s * DOG_SIDE - c * DOG_AHEAD };
}

/** Moves the dog one frame towards its place beside the scooter; returns how hard it is running (0 to 1). */
export function stepDog(d: DogState, r: Rider, dt: number, calm: boolean): number {
  const side = d.side ?? 1;
  d.hold = Math.max(0, (d.hold ?? 0) - dt);
  // When the place on one side is not on a street (it would be among the houses), the dog changes sides, passing behind the scooter.
  if (!d.via && d.hold === 0) {
    const mine = dogGoal(r, side), other = dogGoal(r, -side as -1 | 1);
    if (!onStreet(mine.x, mine.z) && onStreet(other.x, other.z)) {
      d.side = -side as -1 | 1; d.hold = 1.5;
      if (calm) { d.x = other.x; d.z = other.z; } else d.via = true;
    }
  }
  const sideNow = d.side ?? 1;
  if (d.via) { const b = dogGoal(r, 0); if (Math.hypot(b.x - d.x, b.z - d.z) < 1 || d.hold === 0) d.via = false; }
  const g = d.via ? dogGoal(r, 0) : dogGoal(r, sideNow);
  let dx = g.x - d.x, dz = g.z - d.z; const L = Math.hypot(dx, dz);
  let moving = 0;
  if (calm) { d.x = g.x; d.z = g.z; }
  else if (L > 0.3) {
    moving = Math.min(1, L);
    const m = Math.min(L, Math.min(24, 6 + L * 3.2) * dt);
    d.x += dx / L * m; d.z += dz / L * m;
    d.rot = turnTo(d.rot, Math.atan2(-dx, -dz), ease(9, dt));
  }
  // never inside the scooter
  dx = d.x - r.x; dz = d.z - r.z; const near = Math.hypot(dx, dz);
  if (near < DOG_MIN) { const k = near > 0.01 ? DOG_MIN / near : 1; d.x = r.x + (near > 0.01 ? dx * k : DOG_MIN); d.z = r.z + (near > 0.01 ? dz * k : 0); }
  return moving;
}
