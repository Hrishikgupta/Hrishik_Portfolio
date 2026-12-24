// Collects the static shapes of the town as plain data, so they can be drawn as a few instanced batches
// and so the camera can be tested against the solid buildings. No drawing code here.
import type { TownPlaceId } from './layout';

export type Shape = 'box' | 'cyl' | 'roof' | 'ball' | 'leaf' | 'spike';
/** A colour, a window that belongs to a place, a street lamp bulb, or its halo. */
export type Look = string | { window: TownPlaceId } | 'bulb' | 'halo';

export interface Part { shape: Shape; look: Look; x: number; y: number; z: number; sx: number; sy: number; sz: number; ry: number; rx: number; rz: number }
export interface PartOptions { ry?: number; rx?: number; rz?: number; solid?: boolean }
export interface Solid { minX: number; maxX: number; minY: number; maxY: number; minZ: number; maxZ: number }

export function seeded(seed: number): () => number {
  return () => {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Batcher {
  readonly parts: Part[] = [];
  readonly solids: Solid[] = [];

  /** `solid` marks things the camera must stay out of (buildings). */
  add(shape: Shape, look: Look, x: number, y: number, z: number, sx: number, sy: number, sz: number, o: PartOptions = {}): void {
    const ry = o.ry ?? 0;
    this.parts.push({ shape, look, x, y, z, sx, sy, sz, ry, rx: o.rx ?? 0, rz: o.rz ?? 0 });
    if (!o.solid) return;
    const c = Math.abs(Math.cos(ry)), s = Math.abs(Math.sin(ry));
    const round = shape === 'cyl' || shape === 'ball';
    const ex = round ? sx / 2 : (c * sx + s * sz) / 2, ez = round ? sx / 2 : (s * sx + c * sz) / 2;
    this.solids.push({ minX: x - ex, maxX: x + ex, minY: y - sy / 2, maxY: y + sy / 2, minZ: z - ez, maxZ: z + ez });
  }
}
