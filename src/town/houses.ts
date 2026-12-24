// Streets, blocks, houses, trees, lamps and hills. Pure data: no drawing code.
import './colour';
import { BLOCKS, LANES, TOWN_PLACES, inCardZone } from './layout';
import type { TownPlaceId } from './layout';
import { Batcher } from './batch';

const WALL = ['#ffb199', '#ffe2b8', '#f7f0e3', '#8fd0cb', '#f4a3ad', '#ffd06b', '#b6cdf0'];
const ROOF = ['#d9512f', '#0f7175', '#c43d57', '#3b5a8c', '#e08a1e'];

export function nearestPlace(x: number, z: number): TownPlaceId {
  let best = TOWN_PLACES[0];
  for (const p of TOWN_PLACES) if (Math.hypot(p.at.x - x, p.at.z - z) < Math.hypot(best.at.x - x, best.at.z - z)) best = p;
  return best.id;
}

export interface Neighbour { x: number; z: number; phase: number; place: TownPlaceId; shirt: string }

function tree(b: Batcher, R: () => number, x: number, z: number, s = 1): void {
  b.add('cyl', '#7a5240', x, 0.8 * s, z, 0.35 * s, 1.6 * s, 0.35 * s);
  if (R() < 0.3) b.add('spike', '#2f8f6b', x, 2.7 * s, z, 2 * s, 3.2 * s, 2 * s);
  else {
    b.add('leaf', R() < 0.5 ? '#3fa36c' : '#59b56a', x, 2.6 * s, z, 2.3 * s, 2.4 * s, 2.3 * s, { ry: R() * 3 });
    b.add('leaf', '#7ac96f', x + 0.5 * s, 3.2 * s, z + 0.3 * s, 1.4 * s, 1.4 * s, 1.4 * s, { ry: R() * 3 });
  }
}

function house(b: Batcher, R: () => number, x: number, z: number, ry: number, big: boolean): void {
  const w = 3.5 + R() * 0.8, d = 3.3, h = (big ? 4.4 : 2.6) + R() * 1.6, wall = WALL[(R() * 7) | 0], place = nearestPlace(x, z);
  const sin = Math.sin(ry), cos = Math.cos(ry);
  const at = (a: number, c: number): [number, number] => [x + a * cos + c * sin, z - a * sin + c * cos];
  b.add('box', wall, x, h / 2 + 0.2, z, w, h, d, { ry, solid: true });
  if (R() < 0.7) b.add('roof', ROOF[(R() * 5) | 0], x, h + 0.95, z, w + 0.7, 1.6, d + 0.7, { ry, solid: true });
  else {
    b.add('box', '#f7f0e3', x, h + 0.35, z, w + 0.3, 0.35, d + 0.3, { ry, solid: true });
    const [tx, tz] = at(0.8, -0.4);
    b.add('cyl', '#2f4f66', tx, h + 1.05, tz, 1, 1.1, 1);
  }
  for (let y = 1.7; y < h; y += 1.5) {
    for (const a of [-w * 0.27, w * 0.27]) {
      let [qx, qz] = at(a, d / 2 + 0.03); b.add('box', { window: place }, qx, y, qz, 0.75, 0.8, 0.08, { ry });
      [qx, qz] = at(a, -d / 2 - 0.03); b.add('box', { window: place }, qx, y, qz, 0.75, 0.8, 0.08, { ry });
    }
  }
  const [dx, dz] = at(0, d / 2 + 0.05);
  b.add('box', '#6d3f35', dx, 0.95, dz, 0.8, 1.5, 0.1, { ry });
}

/** A low hedge: stands where a house or tree would block a card view. Under 1.5 m tall. */
const bush = (b: Batcher, x: number, z: number) => b.add('leaf', '#59b56a', x, 0.65, z, 2.6, 1.3, 2.2);

/** Roads, blocks, houses, trees, lamps and distant hills. The three places get their own pad and corner trees. */
const isPuzzle = (x: number, z: number) => TOWN_PLACES.some(p => p.id === 'puzzle' && p.at.x === x && p.at.z === z);

export function buildStreets(b: Batcher, R: () => number): Neighbour[] {
  const unseen = new Batcher();
  b.add('box', '#7fb77e', 0, -0.55, 0, 520, 1, 520);
  b.add('box', '#4b566b', 0, -0.02, 0, 79, 0.1, 79);
  for (const l of LANES) {
    for (let i = -38; i < 38; i += 3) {
      if (LANES.every(k => Math.abs(k - i) > 4)) {
        b.add('box', '#f3ead2', l, 0.05, i, 0.22, 0.03, 1.5);
        b.add('box', '#f3ead2', i, 0.05, l, 1.5, 0.03, 0.22);
      }
    }
  }
  for (const bx of BLOCKS) {
    for (const bz of BLOCKS) {
      const isPlace = TOWN_PLACES.some(p => p.at.x === bx && p.at.z === bz);
      b.add('box', isPlace ? (isPuzzle(bx, bz) ? '#4fae5e' : '#f0e2c4') : '#d9d3c6', bx, 0.1, bz, 11.6, 0.35, 11.6);
      if (isPlace) { for (const [a, c] of [[-5, -5], [5, -5], [-5, 4.6], [5, 4.6]]) tree(b, R, bx + a, bz + c, 0.72); continue; }
      if (R() < 0.22) { for (let i = 0; i < 7; i++) { const x = bx - 4 + R() * 8, z = bz - 4 + R() * 8; const inZone = inCardZone(x, z); tree(inZone ? unseen : b, R, x, z, 0.9 + R() * 0.5); if (inZone && i % 2) bush(b, x, z); } continue; }
      for (const [a, c, r] of [[-3, -3, Math.PI], [3, -3, Math.PI], [-3, 3, 0], [3, 3, 0]]) {
        const inZone = inCardZone(bx + a, bz + c), out = inZone ? unseen : b;   // drawn with the same random numbers either way, so the rest of the town stays as it was
        if (inZone) bush(b, bx + a, bz + c);
        if (R() < 0.86) house(out, R, bx + a, bz + c, r, R() < 0.4); else tree(out, R, bx + a, bz + c, 1.2);
      }
    }
  }
  for (let i = 0; i < 150; i++) {
    const a = R() * 6.283, r = 48 + R() * 70, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.max(Math.abs(x), Math.abs(z)) < 44) continue;
    const inZone = inCardZone(x, z), out = inZone ? unseen : b;
    if (inZone) bush(b, x, z);
    if (R() < 0.2 && r < 80) house(out, R, x, z, ((R() * 4) | 0) * 1.5708, false); else tree(out, R, x, z, 1 + R() * 0.8);
  }
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * 6.283 + R() * 0.2, s = 40 + R() * 46;
    b.add('leaf', i % 2 ? '#5a9d86' : '#6fb08d', Math.cos(a) * 160, -3, Math.sin(a) * 160, s * 1.7, s * 0.62, s * 1.5, { ry: R() * 3 });
  }
  for (const x of LANES) {
    for (const z of LANES) {
      const lx = x + 3.8 * (x > 0 ? -1 : 1), lz = z + 3.8 * (z > 0 ? -1 : 1);
      b.add('cyl', '#2f4358', lx, 2.1, lz, 0.16, 4.2, 0.16);
      b.add('ball', 'bulb', lx, 4.35, lz, 0.36, 0.36, 0.36);
      b.add('ball', 'halo', lx, 4.35, lz, 2, 2, 2);
    }
  }
  const folk: Neighbour[] = [];
  for (let i = 0; i < 30; i++) {
    const l = LANES[(R() * 5) | 0], o = (R() < 0.5 ? -1 : 1) * 3.35, t = -30 + R() * 60;
    const x = i % 2 ? l + o : t, z = i % 2 ? t : l + o;
    folk.push({ x, z, phase: R() * 9, place: nearestPlace(x, z), shirt: WALL[i % 7] });
  }
  return folk;
}
