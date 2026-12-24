import { PerspectiveCamera, Vector3 } from 'three';
import { newCameraRig, stepCamera } from './camera';
import { newRider, rideTo, stepRider } from './ride';
import type { RideInput } from './ride';
import { TOWN_PLACES } from './layout';
import { dogGoal, stepDog, DOG_MIN } from './dog';
import type { DogState } from './dog';

const IDLE: RideInput = { forward: 0, turn: 0, drag: null, cameraYaw: 0 };
// the free part of each picture, in pixels: under the top bar and the message, above the row of places
const screens = [
  { name: '1280x800', w: 1280, h: 800, small: false, top: 115, bottom: 800 - 84 },
  { name: '390x844', w: 390, h: 844, small: true, top: 132, bottom: 844 - 72 },
  { name: '740x360', w: 740, h: 360, small: true, top: 103, bottom: 360 - 52 },
];

function follow(sc: typeof screens[number], from: { x: number; z: number }, to: typeof TOWN_PLACES[number]['id']) {
  const cam = newCameraRig(), view = new PerspectiveCamera(sc.w < 821 ? 62 : 50, sc.w / sc.h, 0.5, 420), v = new Vector3();
  let r = { ...newRider(), x: from.x, z: from.z };
  const g = dogGoal(r), d: DogState = { x: g.x, z: g.z, rot: r.heading };
  for (let i = 0; i < 120; i++) stepCamera(cam, { rider: r, card: null, small: sc.small, calm: false, dt: 1 / 60 }, i === 0);
  r = rideTo(r, to);
  let frames = 0, inside = 0, nearest = Infinity;
  for (let i = 0; i < 60 * 25 && r.path.length > 0; i++) {
    r = stepRider(r, IDLE, 1 / 60); stepCamera(cam, { rider: r, card: null, small: sc.small, calm: false, dt: 1 / 60 });
    stepDog(d, r, 1 / 60, false);
    nearest = Math.min(nearest, Math.hypot(d.x - r.x, d.z - r.z));
    view.position.set(cam.px, cam.py, cam.pz); view.lookAt(cam.ax, cam.ay, cam.az); view.updateMatrixWorld(); view.updateProjectionMatrix();
    const s = Math.sin(d.rot), c = Math.cos(d.rot); let ok = true;
    for (const [lx, ly, lz] of [[0, 0, -0.8], [0, 0, 0.8], [0, 1.9, -0.8], [0, 1.9, 0.8], [0.4, 0.9, 0], [-0.4, 0.9, 0]]) {
      v.set(d.x + lx * c + lz * s, ly, d.z - lx * s + lz * c).project(view);
      const px = (v.x + 1) / 2 * sc.w, py = (1 - v.y) / 2 * sc.h;
      if (v.z > 1 || px < 0 || px > sc.w || py < sc.top || py > sc.bottom) ok = false;
    }
    frames++; if (ok) inside++;
  }
  return { frames, inside, nearest, arrived: r.path.length === 0 };
}

test('the dog runs beside the scooter, to its right and level with the front or a little ahead', () => {
  const r = { ...newRider(), x: 5, z: 5, heading: 0.7 };
  const g = dogGoal(r), dx = g.x - r.x, dz = g.z - r.z;
  const right = Math.cos(r.heading) * dx - Math.sin(r.heading) * dz, ahead = -Math.sin(r.heading) * dx - Math.cos(r.heading) * dz;
  expect(right).toBeCloseTo(2.4, 5);
  expect(ahead).toBeGreaterThanOrEqual(0); expect(ahead).toBeLessThanOrEqual(1);
});

test('while riding between the places, straight and in turns, the whole dog is in the free part of the picture at least 90% of the time', () => {
  const stops = TOWN_PLACES.map(p => p.stop), starts = [...stops, { x: 0, z: 33 }];
  for (const sc of screens) {
    let frames = 0, inside = 0;
    for (const from of starts) for (const p of TOWN_PLACES) {
      if (Math.hypot(from.x - p.stop.x, from.z - p.stop.z) < 1) continue;
      const res = follow(sc, from, p.id);
      expect(res.arrived).toBe(true); expect(res.nearest).toBeGreaterThanOrEqual(DOG_MIN - 0.05);
      frames += res.frames; inside += res.inside;
    }
    expect(inside / frames, `${sc.name}: ${inside} of ${frames}`).toBeGreaterThanOrEqual(0.9);
  }
}, 60000);

// ---- the dog never stands among the houses ----
import { onStreet } from './dog';
import { isRoad } from './layout';

test('the dog changes sides when the right side is among the houses, passing behind the scooter, and does not flip back and forth', () => {
  // riding north (towards -z) along the right edge of the street at x = 0 means the dog's right is at x = 2.9 + 2.4 = 5.3: among houses
  let r = { ...newRider(), x: 2.9, z: 20, heading: 0 };
  const d: DogState = { x: 5.3, z: 20, rot: 0 };
  let flips = 0, last = d.side ?? 1, worst = 0, minToScooter = Infinity, crossedBehind = false;
  for (let i = 0; i < 60 * 12; i++) {
    r = { ...r, z: r.z - 5 / 60 };
    stepDog(d, r, 1 / 60, false);
    if ((d.side ?? 1) !== last) { flips++; last = d.side ?? 1; }
    minToScooter = Math.min(minToScooter, Math.hypot(d.x - r.x, d.z - r.z));
    if (d.via && d.z > r.z + 1) crossedBehind = true;
    if (!onStreet(d.x, d.z)) worst = Math.max(worst, Math.min(...[-36, -18, 0, 18, 36].map(l => Math.abs(d.x - l))));
  }
  expect(d.side).toBe(-1); expect(flips).toBe(1); expect(crossedBehind).toBe(true);
  expect(minToScooter).toBeGreaterThanOrEqual(DOG_MIN - 0.05);
  expect(d.x).toBeLessThan(r.x); // now on the left
});

test('by hand along both edges, round corners and at the outer edge of the town, the dog is never among the houses', () => {
  // a wobbly hand ride: sets of headings and edge offsets, ended at the town edge too
  const rides: { x: number; z: number; heading: number; dx: number; dz: number; turns?: number }[] = [];
  for (const edge of [-2.8, 2.8]) for (const lane of [-36, -18, 0, 18, 36]) {
    rides.push({ x: lane + edge, z: 30, heading: 0, dx: 0, dz: -5 });        // along a north-south street, one edge
    rides.push({ x: -30, z: lane + edge, heading: -Math.PI / 2, dx: 5, dz: 0 }); // along an east-west street
  }
  for (const ride of rides) {
    let r = { ...newRider(), x: ride.x, z: ride.z, heading: ride.heading };
    const g = dogGoal(r), d: DogState = { x: g.x, z: g.z, rot: r.heading };
    for (let i = 0; i < 60 * 12; i++) {
      r = { ...r, x: Math.max(-38.5, Math.min(38.5, r.x + ride.dx / 60)), z: Math.max(-38.5, Math.min(38.5, r.z + ride.dz / 60)) };
      if (!isRoad(r.x, r.z)) break;
      stepDog(d, r, 1 / 60, false);
      if (i > 120) expect(onStreet(d.x, d.z) || (Math.abs(d.x) > 38 || Math.abs(d.z) > 38), `ride ${JSON.stringify(ride)} step ${i}: dog at ${d.x.toFixed(1)}, ${d.z.toFixed(1)}`).toBe(true);
    }
  }
});

test('riding round corners with the dog, from every place to every other, keeps the dog on the streets', () => {
  const stops = [...TOWN_PLACES.map(p => p.stop), { x: 0, z: 33 }];
  let bad = 0, frames = 0;
  for (const from of stops) for (const p of TOWN_PLACES) {
    if (Math.hypot(from.x - p.stop.x, from.z - p.stop.z) < 1) continue;
    let r = rideTo({ ...newRider(), x: from.x, z: from.z }, p.id);
    const g = dogGoal(r), d: DogState = { x: g.x, z: g.z, rot: r.heading };
    for (let i = 0; i < 60 * 25 && r.path.length > 0; i++) {
      r = stepRider(r, IDLE, 1 / 60); stepDog(d, r, 1 / 60, false);
      frames++; if (!onStreet(d.x, d.z)) bad++;
    }
  }
  expect(bad / frames, `${bad} of ${frames} frames off the street`).toBe(0);
});
