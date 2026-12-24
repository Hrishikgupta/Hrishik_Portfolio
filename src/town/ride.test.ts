import { START, TOWN_PLACES, isRoad } from './layout';
import type { TownPlaceId } from './layout';
import { newRider, placeAt, rideTo, stepRider } from './ride';
import type { RideInput, Rider } from './ride';

const IDLE: RideInput = { forward: 0, turn: 0, drag: null, cameraYaw: 0 };
const DT = 1 / 60;
const PLACES = TOWN_PLACES.map(p => p.id);

function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const at = (x: number, z: number, heading = 0): Rider => ({ ...newRider(), x, z, heading });
const finite = (r: Rider) => [r.x, r.z, r.heading, r.speed].every(Number.isFinite);

/** Rides automatically; returns riding seconds taken, or fails the test if it leaves the road. */
function arrive(from: Rider, id: TownPlaceId): number {
  let r = rideTo(from, id);
  for (let i = 0; i < 20 * 60; i++) {
    r = stepRider(r, IDLE, DT);
    if (!isRoad(r.x, r.z) || !finite(r)) throw new Error(`left the road at ${r.x.toFixed(2)}, ${r.z.toFixed(2)} going to ${id}`);
    if (placeAt(r) === id && r.path.length === 0) return (i + 1) * DT;
  }
  throw new Error(`did not reach ${id} from ${from.x.toFixed(1)}, ${from.z.toFixed(1)}`);
}

test('a new rider starts at the start, heading towards -z, still', () => {
  const r = newRider(); expect([r.x, r.z, r.heading, r.speed, r.path, r.target]).toEqual([START.x, START.z, 0, 0, [], null]);
});

test('automatic routes reach every place from the start and from every stop, staying on the road', () => {
  for (const id of PLACES) arrive(newRider(), id);
  for (const p of TOWN_PLACES) for (const id of PLACES) arrive(at(p.stop.x, p.stop.z), id);
});

test('automatic routes work from 200 random road points', () => {
  const r = rng(11); let n = 0;
  while (n < 200) { const x = (r() * 2 - 1) * 38.6, z = (r() * 2 - 1) * 38.6; if (!isRoad(x, z)) continue; n++; for (const id of PLACES) arrive(at(x, z, r() * 6.28), id); }
});

test('placeAt names the place when the stop is within 3.6', () => {
  const p = TOWN_PLACES[0]; expect(placeAt(at(p.stop.x + 3, p.stop.z))).toBe(p.id); expect(placeAt(at(p.stop.x + 3.7, p.stop.z))).toBeNull(); expect(placeAt(newRider())).toBeNull();
});

function randomInput(r: () => number, prev: RideInput): RideInput {
  if (r() < 0.9) return prev;
  const drag = r() < 0.3 ? { dx: (r() * 2 - 1) * 150, dy: (r() * 2 - 1) * 150 } : null;
  return { forward: (Math.floor(r() * 3) - 1) as -1 | 0 | 1, turn: (Math.floor(r() * 3) - 1) as -1 | 0 | 1, drag, cameraYaw: r() * 6.28 - 3.14 };
}

test('60 seconds of random input never leaves the road, and every place is still reachable', () => {
  for (let seed = 1; seed <= 20; seed++) {
    const rand = rng(seed); let r = newRider(); let input = IDLE;
    for (let i = 0; i < 60 * 60; i++) {
      input = randomInput(rand, input); r = stepRider(r, input, DT);
      if (!finite(r) || !isRoad(r.x, r.z)) throw new Error(`seed ${seed}: bad state at step ${i}: ${r.x}, ${r.z}, ${r.speed}`);
    }
    for (const id of PLACES) arrive(r, id);
  }
});

test('riding straight into a block edge does not trap the scooter', () => {
  const cases: [number, number, number][] = [[9, 1, Math.PI], [9, 1, Math.PI + 0.3], [20.5, 9, Math.PI / 2 * 3], [-9, -1, Math.PI], [-38, 0, Math.PI / 2], [0, 38, Math.PI], [9, 19, 0]];
  for (const [x, z, heading] of cases) {
    let r = at(x, z, heading);
    for (let i = 0; i < 3 * 60; i++) r = stepRider(r, { ...IDLE, forward: 1 }, DT); // pin it against the edge
    const x0 = r.x, z0 = r.z;
    for (const turn of [1, -1] as const) {
      let q = r;
      for (let i = 0; i < 3 * 60; i++) q = stepRider(q, { ...IDLE, forward: 1, turn: i < 60 ? turn : 0 }, DT); // turn for one second, then ride on
      expect(Math.hypot(q.x - x0, q.z - z0), `case ${x},${z} turn ${turn}`).toBeGreaterThanOrEqual(5);
    }
  }
});

test('steering, riding or dragging during an automatic route cancels it', () => {
  const planned = rideTo(newRider(), 'clayworks');
  expect(planned.path.length).toBeGreaterThan(0); expect(planned.target).toBe('clayworks');
  const still = stepRider(planned, IDLE, DT); expect(still.path.length).toBeGreaterThan(0); expect(still.target).toBe('clayworks');
  for (const input of [{ ...IDLE, turn: 1 as const }, { ...IDLE, turn: -1 as const }, { ...IDLE, forward: 1 as const }, { ...IDLE, forward: -1 as const }, { ...IDLE, drag: { dx: 40, dy: 0 } }]) {
    const r = stepRider(planned, input, DT); expect(r.path).toEqual([]); expect(r.target).toBeNull();
  }
  expect(stepRider(planned, { ...IDLE, drag: { dx: 3, dy: 2 } }, DT).path.length).toBeGreaterThan(0); // a tap is not a drag
});

test('stepRider returns a new rider and never changes the old one', () => {
  const r = rideTo(newRider(), 'puzzle'); const copy = JSON.parse(JSON.stringify(r));
  const next = stepRider(r, { ...IDLE, forward: 1 }, DT);
  expect(r).toEqual(copy); expect(next).not.toBe(r);
});

test('a long frame moves no further than the 0.05 s cap', () => {
  for (const input of [{ ...IDLE, forward: 1 as const }, { ...IDLE, forward: -1 as const, turn: 1 as const }]) {
    let r = newRider(); for (let i = 0; i < 90; i++) r = stepRider(r, input, DT);
    const a = stepRider(r, input, 5), b = stepRider(r, input, 0.05);
    expect(Math.hypot(a.x - r.x, a.z - r.z)).toBeLessThanOrEqual(Math.hypot(b.x - r.x, b.z - r.z) + 1e-9);
  }
});

test('speeds: 16 riding, 6 backwards, up to 17 automatic', () => {
  let f = newRider(); for (let i = 0; i < 150; i++) f = stepRider(f, { ...IDLE, forward: 1 }, DT);
  expect(f.speed).toBeGreaterThan(15); expect(f.speed).toBeLessThanOrEqual(16.0001);
  let b = at(0, 0); for (let i = 0; i < 120; i++) b = stepRider(b, { ...IDLE, forward: -1 }, DT);
  expect(b.speed).toBeLessThan(-4); expect(b.speed).toBeGreaterThanOrEqual(-6.0001);
  let a = rideTo(at(-36, -36), 'puzzle'), top = 0; for (let i = 0; i < 600; i++) { a = stepRider(a, IDLE, DT); top = Math.max(top, a.speed); }
  expect(top).toBeGreaterThan(12); expect(top).toBeLessThanOrEqual(17.0001);
});

test('dragging points the scooter the way it is dragged, and a longer drag is faster', () => {
  const short = (() => { let r = at(0, 0); for (let i = 0; i < 90; i++) r = stepRider(r, { ...IDLE, drag: { dx: 0, dy: -30 }, cameraYaw: 0 }, DT); return r; })();
  const long = (() => { let r = at(0, 0); for (let i = 0; i < 90; i++) r = stepRider(r, { ...IDLE, drag: { dx: 0, dy: -300 }, cameraYaw: 0 }, DT); return r; })();
  expect(long.speed).toBeGreaterThan(short.speed * 2);
  let right = at(0, 0); for (let i = 0; i < 120; i++) right = stepRider(right, { ...IDLE, drag: { dx: 100, dy: 0 }, cameraYaw: 0 }, DT);
  expect(Math.sin(right.heading)).toBeLessThan(-0.9); // heading pi/2 would be left; a drag to the right turns the other way
  let turned = at(0, 0); for (let i = 0; i < 120; i++) turned = stepRider(turned, { ...IDLE, drag: { dx: 100, dy: 0 }, cameraYaw: Math.PI / 2 }, DT);
  expect(Math.cos(turned.heading)).toBeGreaterThan(0.9); // the camera is turned, so "right on screen" turns with it
});

test('after the key is released the scooter comes to a complete stop, not an endless crawl', () => {
  let r = newRider();
  for (let i = 0; i < 120; i++) r = stepRider(r, { forward: 1, turn: 0, drag: null, cameraYaw: 0 }, 1 / 60);
  for (let i = 0; i < 60 * 5; i++) r = stepRider(r, { forward: 0, turn: 0, drag: null, cameraYaw: 0 }, 1 / 60);
  expect(r.speed).toBe(0);
});
