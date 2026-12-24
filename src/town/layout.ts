// The shape of the town. Units are metres; x runs to the right, z towards the starting camera. No drawing here.
import type { PlaceId } from '../facts';
export type TownPlaceId = PlaceId;
export interface Point { x: number; z: number }

/** Street centre lines, used in both directions. */
export const LANES: readonly number[] = [-36, -18, 0, 18, 36];
/** Block centres, in both directions. */
export const BLOCKS: readonly number[] = [-27, -9, 9, 27];

export const ROAD_HALF_WIDTH = 2.9;
export const TOWN_LIMIT = 38.6;

const place = (id: TownPlaceId, x: number, z: number) => ({ id, at: { x, z } as Point, stop: { x, z: z + 9 } as Point });
export const TOWN_PLACES: readonly { id: TownPlaceId; at: Point; stop: Point }[] = [
  place('experience', 9, 9),
  place('clayworks', 9, -9),
  place('routes', 27, -27),
  place('jarvis', -9, -9),
  place('guardian', -27, -9),
  place('roadmaps', -27, -27),
  place('puzzle', -9, 9),
  place('story', -27, 27),
  place('talk', 27, 9),
];

/** Where the scooter starts, heading 0 (towards -z). */
export const START: Point = { x: 0, z: 33 };

const nearLane = (v: number) => LANES.some(l => Math.abs(v - l) < ROAD_HALF_WIDTH);

export function isRoad(x: number, z: number): boolean {
  return Math.abs(x) < TOWN_LIMIT && Math.abs(z) < TOWN_LIMIT && (nearLane(x) || nearLane(z));
}

/** Signs are drawn smaller on phones, where the picture is narrow. */
export const signScale = (small: boolean): number => (small ? 0.65 : 1);

/**
 * The ground the card views look across: a corridor from each camera spot (30 m to the left of the place, in the street in front)
 * to the building, and the spots where a camera stands (16, 24 and 30 m to the left). Houses and trees stay out of it so nothing
 * hides the building; low bushes may stand there. The rest of the town is as full as ever.
 */
const CORRIDOR = 5, SPOT = 6;
const nearSegment = (x: number, z: number, ax: number, az: number, bx: number, bz: number, r: number): boolean => {
  const dx = bx - ax, dz = bz - az, u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - (ax + dx * u), z - (az + dz * u)) < r;
};
export function inCardZone(x: number, z: number): boolean {
  return TOWN_PLACES.some(({ at, stop }) => x < at.x - 4.5 && (
    nearSegment(x, z, at.x - 30, stop.z, at.x, at.z, CORRIDOR) || [16, 24, 30].some(far => Math.hypot(x - (at.x - far), z - stop.z) < SPOT)));
}

/** Height (m) of the top of each place, with the sign and the moving parts; the card views keep it in the picture (a turbine blade tip may be lost). */
export const LANDMARK_TOP: Record<TownPlaceId, number> = {
  experience: 9.3, clayworks: 16.6, routes: 16.5, jarvis: 14.4, guardian: 12.2, roadmaps: 12.4, puzzle: 12.4, story: 12.2, talk: 11.4,
};

export type SurpriseId = 'dog' | 'chai' | 'kite';
/** Where each surprise is found, and how close the scooter must come. Automatic routes never pass the dog or the chai stall, but they always pass the kite on the way to Let's talk. */
export const SURPRISES: Readonly<Record<SurpriseId, { at: Point; within: number }>> = {
  dog: { at: { x: 9, z: -33.2 }, within: 5 },
  chai: { at: { x: 41.5, z: 27 }, within: 6 },
  kite: { at: { x: 20.5, z: 14.4 }, within: 5 },
};
