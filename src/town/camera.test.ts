import { PerspectiveCamera, Vector3 } from 'three';
import { Batcher, seeded } from './batch';
import { addLandmarks } from './landmarks';
import { buildStreets } from './houses';
import { TOWN_PLACES, LANDMARK_TOP, isRoad, signScale } from './layout';
import { SIGN_HEIGHT } from './landmarks';
import { newCameraRig, stepCamera } from './camera';
import type { CameraRig } from './camera';
import { newRider, rideTo, stepRider } from './ride';
import type { RideInput } from './ride';

const b = new Batcher(); buildStreets(b, seeded(5)); addLandmarks(b);
const tall = b.solids.filter(s => s.maxY > 2.5);
const MARGIN = 0.9; // a little less than the keep-out space; the camera must never be inside a building by this much
const inside = (c: CameraRig) => b.solids.some(s => c.py > s.minY - MARGIN && c.py < s.maxY + MARGIN && c.px > s.minX - MARGIN && c.px < s.maxX + MARGIN && c.pz > s.minZ - MARGIN && c.pz < s.maxZ + MARGIN);
const IDLE: RideInput = { forward: 0, turn: 0, drag: null, cameraYaw: 0 };
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

test('at each of the three stops, with the card open, the camera is clear of every building', () => {
  for (const small of [false, true]) for (const p of TOWN_PLACES) {
    const cam = newCameraRig(); let r = rideTo({ ...newRider(), x: p.stop.x, z: p.stop.z }, p.id); r = { ...r, path: [], speed: 0 };
    for (let i = 0; i < 60 * 4; i++) { stepCamera(cam, { rider: r, card: p.id, small, calm: false, dt: 1 / 60 }, i === 0); expect(inside(cam), `${p.id} ${small}`).toBe(false); }
    expect(Math.hypot(cam.lx - p.at.x, cam.lz - p.at.z)).toBeLessThan(8); // and it is looking at the building
  }
});

test('calm motion cuts to the new view instead of gliding', () => {
  const cam = newCameraRig(); const r = { ...newRider(), x: -30, z: -30 };
  stepCamera(cam, { rider: r, card: null, small: false, calm: true, dt: 1 / 60 });
  expect(Math.hypot(cam.lx - r.x, cam.lz - r.z)).toBeLessThan(11);
});

test('road points are not inside the stand-off boxes either (the scooter itself is always visible)', () => {
  for (let x = -38; x <= 38; x += 2) for (let z = -38; z <= 38; z += 2) if (isRoad(x, z)) expect(b.solids.some(s => x > s.minX && x < s.maxX && z > s.minZ && z < s.maxZ)).toBe(false);
});

// ---- the scooter stays inside the middle of the picture while riding
const screens = [{ small: false, w: 1280, h: 720 }, { small: true, w: 390, h: 844 }];
function worstOffset(small: boolean, w: number, h: number, from: { x: number; z: number; heading?: number; id: string | null }, to: typeof TOWN_PLACES[number]['id']) {
  const cam = newCameraRig(), view = new PerspectiveCamera(small ? 62 : 50, w / h, 0.5, 420), v = new Vector3();
  let r = { ...newRider(), x: from.x, z: from.z, heading: from.heading ?? 0 };
  const open = from.id as typeof to | null;
  for (let i = 0; i < 180; i++) { stepCamera(cam, { rider: r, card: open, small, calm: false, dt: 1 / 60 }, i === 0); }
  r = rideTo(r, to); let worst = 0, at = 0;
  for (let i = 0; i < 60 * 20 && r.path.length > 0; i++) {
    r = stepRider(r, IDLE, 1 / 60); stepCamera(cam, { rider: r, card: null, small, calm: false, dt: 1 / 60 });
    view.position.set(cam.px, cam.py, cam.pz); view.lookAt(cam.ax, cam.ay, cam.az); view.updateMatrixWorld(); view.updateProjectionMatrix();
    const s = Math.sin(r.heading), c = Math.cos(r.heading);
    for (const [lx, ly, lz] of [[0, 0, -1], [0, 0, 1], [0, 3.1, 0.5], [0.5, 1.4, 0], [-0.5, 1.4, 0]]) {
      v.set(r.x + lx * c + lz * s, ly, r.z - lx * s + lz * c).project(view);
      const off = v.z > 1 ? 9 : Math.max(Math.abs(v.x), Math.abs(v.y));
      if (off > worst) { worst = off; at = i; }
    }
  }
  return { worst, at, arrived: r.path.length === 0 };
}
test('while riding between the places, the whole scooter stays inside the middle 80% of the picture', () => {
  const stops = TOWN_PLACES.map(p => ({ x: p.stop.x, z: p.stop.z, id: p.id as string | null, heading: 0 }));
  const starts = [...stops, { x: 0, z: 33, id: null, heading: 0 }];
  for (const sc of screens) for (const from of starts) for (const p of TOWN_PLACES) {
    if (from.id === p.id) continue;
    const { worst, at, arrived } = worstOffset(sc.small, sc.w, sc.h, from, p.id);
    expect(arrived, `${from.id} to ${p.id} arrives`).toBe(true);
    expect(worst, `${sc.small ? 'phone' : 'laptop'} ${from.id} to ${p.id}, frame ${at}`).toBeLessThanOrEqual(0.8);
  }
});

test('laptop card view: the whole scooter is visible in front of its building', () => {
  for (const p of TOWN_PLACES) {
    const cam = newCameraRig(), view = new PerspectiveCamera(50, 1280 / 720, 0.5, 420), v = new Vector3();
    const r = { ...newRider(), x: p.stop.x, z: p.stop.z };
    for (let i = 0; i < 300; i++) stepCamera(cam, { rider: r, card: p.id, small: false, calm: false, dt: 1 / 60 }, i === 0);
    view.position.set(cam.px, cam.py, cam.pz); view.lookAt(cam.ax, cam.ay, cam.az); view.updateMatrixWorld(); view.updateProjectionMatrix();
    // no building (walls plus about 2 m of roof) stands on the line from the camera to the scooter's head
    const hx = r.x, hy = 3, hz = r.z;
    for (const s of b.solids) {
      let t0 = 0, t1 = 1;
      for (const [o, d, lo, hi] of [[cam.px, hx - cam.px, s.minX, s.maxX], [cam.py, hy - cam.py, s.minY, s.maxY + 2], [cam.pz, hz - cam.pz, s.minZ, s.maxZ]]) {
        if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) t1 = -1; continue; }
        const a = (lo - o) / d, c = (hi - o) / d; t0 = Math.max(t0, Math.min(a, c)); t1 = Math.min(t1, Math.max(a, c));
      }
      expect(t0 >= t1, `${p.id} cam ${cam.px.toFixed(1)},${cam.py.toFixed(1)},${cam.pz.toFixed(1)}: a building hides the scooter (solid x ${s.minX}..${s.maxX}, z ${s.minZ}..${s.maxZ})`).toBe(true);
    }
    for (const [x, y, z] of [[0, 0, -1], [0, 0, 1], [0, 3.1, 0.5], [0.5, 1.4, 0], [p.at.x - p.stop.x, 4, p.at.z - p.stop.z]]) {
      v.set(r.x + x, y, r.z + z).project(view);
      expect(Math.max(Math.abs(v.x), Math.abs(v.y)), `${p.id} point ${x},${y},${z} at ${v.x.toFixed(2)},${v.y.toFixed(2)}`).toBeLessThanOrEqual(0.85);
    }
  }
});

test('phone start: every sign is either wholly in the picture or wholly out of it, and Experience is readable', () => {
  const cam = newCameraRig(), view = new PerspectiveCamera(62, 390 / 844, 0.5, 420), v = new Vector3();
  const r = newRider();
  for (let i = 0; i < 120; i++) stepCamera(cam, { rider: r, card: null, small: true, calm: false, dt: 1 / 60 }, i === 0); // settled, as after a second
  view.position.set(cam.px, cam.py, cam.pz); view.lookAt(cam.ax, cam.ay, cam.az); view.updateMatrixWorld(); view.updateProjectionMatrix();
  for (const p of TOWN_PLACES) {
    const half = 4.5 * signScale(true), xs = [-half, half].map(dx => { v.set(p.at.x + dx, SIGN_HEIGHT[p.id], p.at.z).project(view); return v.x; });
    const inside = xs.filter(x => Math.abs(x) <= 0.9).length; // the same limit the scene uses to fade a sign
    expect(inside === 0 || inside === 2, `${p.id} sign is cut off: ${xs.map(x => x.toFixed(2))}`).toBe(true);
    if (p.id === 'experience') { v.set(p.at.x, SIGN_HEIGHT.experience, p.at.z).project(view); expect(Math.abs(v.y + 0.12), 'sign (with its top) in the picture').toBeLessThanOrEqual(0.9); expect(inside).toBe(2); for (const x of xs) expect(Math.abs(x), 'sign clear of the edges, so it is not faded out').toBeLessThanOrEqual(0.88); expect((xs[1] - xs[0]) / 2 * 390, 'sign width in px').toBeGreaterThan(95); }
  }
});

test('laptop card view: the scooter is clear of the card on the left of the picture, at all three places', () => {
  for (const p of TOWN_PLACES) {
    const cam = newCameraRig(), view = new PerspectiveCamera(50, 1280 / 800, 0.5, 420), v = new Vector3();
    const r = { ...newRider(), x: p.stop.x, z: p.stop.z };
    for (let i = 0; i < 300; i++) stepCamera(cam, { rider: r, card: p.id, small: false, calm: false, dt: 1 / 60 }, i === 0);
    view.position.set(cam.px, cam.py, cam.pz); view.lookAt(cam.ax, cam.ay, cam.az); view.updateMatrixWorld(); view.updateProjectionMatrix();
    for (const [x, y, z] of [[0, 0, -1], [0, 0, 1], [0, 3.1, 0], [0.5, 1.4, 0]]) {
      v.set(r.x + x, y, r.z + z).project(view);
      expect(v.x, `${p.id} ${x},${y},${z}`).toBeGreaterThan(-0.25); // the card covers the left 26rem (about 33% of 1280 px)
    }
  }
});

// ---- every road position, every heading: the view stays natural
test('standing still anywhere on the roads, facing any of 16 ways: no steep look-down and the whole scooter in the middle 80%', () => {
  const bad: string[] = [];
  for (const [small, w, h] of [[false, 1280, 720], [true, 390, 844]] as const) {
    const view = new PerspectiveCamera(small ? 62 : 50, w / h, 0.5, 420), v = new Vector3();
    for (let x = -36; x <= 36; x += 4) for (let z = -36; z <= 36; z += 4) {
      if (!isRoad(x, z)) continue;
      for (let k = 0; k < 16; k++) {
        const heading = k * Math.PI / 8, cam = newCameraRig(), r = { ...newRider(), x, z, heading };
        for (let i = 0; i < 90; i++) stepCamera(cam, { rider: r, card: null, small, calm: false, dt: 1 / 60 }, i === 0);
        const tag = `${small ? 'phone' : 'laptop'} at ${x},${z} heading ${k}`;
        const down = Math.atan2(cam.py - cam.ay, Math.hypot(cam.ax - cam.px, cam.az - cam.pz)) * 180 / Math.PI;
        if (down > 30) bad.push(`${tag}: looks down ${down.toFixed(0)} degrees`);
        view.position.set(cam.px, cam.py, cam.pz); view.lookAt(cam.ax, cam.ay, cam.az); view.updateMatrixWorld(); view.updateProjectionMatrix();
        const s = Math.sin(heading), c = Math.cos(heading); let worst = 0;
        for (const [lx, ly, lz] of [[0, 0, -1], [0, 0, 1], [0, 3.1, 0.5], [0.5, 1.4, 0], [-0.5, 1.4, 0]]) {
          v.set(x + lx * c + lz * s, ly, z - lx * s + lz * c).project(view);
          worst = Math.max(worst, v.z > 1 ? 9 : Math.max(Math.abs(v.x), Math.abs(v.y)));
        }
        if (worst > 0.8) bad.push(`${tag}: scooter reaches ${worst.toFixed(2)} of the picture`);
      }
    }
  }
  expect(bad.length, bad.slice(0, 8).join('\n')).toBe(0);
});

// ---- the card views fit the shape of the picture
const SHAPES = [
  { view: 'laptop', w: 1280, h: 800, fov: 50, cardRight: -1 + 2 * 432 / 1280 },
  { view: 'tablet', w: 820, h: 1180, fov: 62, cardRight: -1 + 2 * 432 / 820 },
  { view: 'short', w: 740, h: 360, fov: 62, cardRight: 0 },
] as const;
test('card views by the shape of the picture: building and scooter both visible and clear of the card, at all three places', () => {
  for (const sh of SHAPES) for (const p of TOWN_PLACES) {
    const cam = newCameraRig(), view = new PerspectiveCamera(sh.fov, sh.w / sh.h, 0.5, 420), v = new Vector3();
    const r = { ...newRider(), x: p.stop.x, z: p.stop.z };
    for (let i = 0; i < 300; i++) stepCamera(cam, { rider: r, card: p.id, small: sh.view !== 'laptop', view: sh.view, calm: false, dt: 1 / 60 }, i === 0);
    view.position.set(cam.px, cam.py, cam.pz); view.lookAt(cam.ax, cam.ay, cam.az); view.updateMatrixWorld(); view.updateProjectionMatrix();
    expect(inside(cam), `${sh.view} ${p.id} camera inside a building`).toBe(false);
    for (const [name, x, y, z] of [['scooter', p.stop.x, 0.2, p.stop.z], ['scooter head', p.stop.x, 3.1, p.stop.z], ['building', p.at.x, 3, p.at.z], ['building top', p.at.x, 7, p.at.z], ['landmark top', p.at.x, LANDMARK_TOP[p.id], p.at.z]] as const) {
      v.set(x, y, z).project(view);
      expect(v.z, `${sh.view} ${p.id} ${name} in front`).toBeLessThan(1);
      expect(v.x, `${sh.view} ${p.id} ${name} x ${v.x.toFixed(2)} is under the card`).toBeGreaterThan(sh.cardRight + 0.03);
      expect(v.x, `${sh.view} ${p.id} ${name} x`).toBeLessThan(0.9);
      expect(Math.abs(v.y), `${sh.view} ${p.id} ${name} y ${v.y.toFixed(2)}`).toBeLessThan(0.9);
    }
  }
});


// ---- the camera glides: it never jumps relative to the scooter, and its direction is the real view direction
const deg = 180 / Math.PI;
function simulate(small: boolean, drive: (i: number, r: ReturnType<typeof newRider>, cam: CameraRig) => RideInput, frames: number, seed = 1) {
  const cam = newCameraRig(); let r = newRider();
  const worst = { move: 0, turn: 0, yawGap: 0, down: 0 }; let prev: { rx: number; ry: number; rz: number; dir: number } | null = null;
  for (let i = 0; i < frames; i++) {
    r = stepRider(r, drive(i, r, cam), 1 / 60); stepCamera(cam, { rider: r, card: null, small, calm: false, dt: 1 / 60 }, i === 0);
    const rel = { rx: cam.px - r.x, ry: cam.py, rz: cam.pz - r.z }, dir = Math.atan2(-(cam.ax - cam.px), -(cam.az - cam.pz));
    if (prev && i > 2) {
      worst.move = Math.max(worst.move, Math.hypot(rel.rx - prev.rx, rel.ry - prev.ry, rel.rz - prev.rz));
      worst.turn = Math.max(worst.turn, Math.abs(Math.atan2(Math.sin(dir - prev.dir), Math.cos(dir - prev.dir))) * deg);
    }
    const nearStart = Math.hypot(r.x - 0, r.z - 33) < 6.5; // the phone's first view is deliberately turned a little towards the nearest place
    if (i > 2 && !nearStart) { worst.yawGap = Math.max(worst.yawGap, Math.abs(Math.atan2(Math.sin(dir - cam.yaw), Math.cos(dir - cam.yaw))) * deg); worst.down = Math.max(worst.down, Math.atan2(cam.py - cam.ay, Math.hypot(cam.ax - cam.px, cam.az - cam.pz)) * deg); }
    prev = { ...rel, dir };
  }
  void seed; return worst;
}
const rides: [string, (seed: number) => (i: number, r: ReturnType<typeof newRider>, cam: CameraRig) => RideInput][] = [
  ['keys', seed => { const R = rng(seed); let inp: RideInput = IDLE; return (i, _r, cam) => { if (i % 25 === 0) inp = { forward: (Math.floor(R() * 3) - 1) as -1 | 0 | 1, turn: (Math.floor(R() * 3) - 1) as -1 | 0 | 1, drag: null, cameraYaw: cam.yaw }; return { ...inp, cameraYaw: cam.yaw }; }; }],
  ['U-turns', () => (i, _r, cam) => ({ forward: 1, turn: Math.floor(i / 70) % 2 === 0 ? 1 : 0, drag: null, cameraYaw: cam.yaw })],
  ['dragging', seed => { const R = rng(seed); let d = { dx: 0, dy: -60 }; return (i, _r, cam) => { if (i % 40 === 0) d = { dx: (R() - 0.5) * 220, dy: (R() - 0.5) * 220 }; return { forward: 0, turn: 0, drag: d, cameraYaw: cam.yaw }; }; }],
];
test.each(rides)('riding by %s: the camera never moves more than 0.7 m relative to the scooter, the view never turns more than 3 degrees a frame, and it looks where it says', (_n, make) => {
  for (const small of [false, true]) for (let seed = 1; seed <= 4; seed++) {
    const w = simulate(small, make(seed), 60 * 60);
    const tag = `${small ? 'phone' : 'laptop'} seed ${seed}`;
    expect(w.move, `${tag} camera jump`).toBeLessThanOrEqual(0.7);
    expect(w.turn, `${tag} view turn`).toBeLessThanOrEqual(3);
    expect(w.yawGap, `${tag} view direction vs cameraYaw`).toBeLessThanOrEqual(2);
    expect(w.down, `${tag} look-down`).toBeLessThanOrEqual(30);
  }
});
test('automatic rides between the places glide too', () => {
  for (const small of [false, true]) for (const from of TOWN_PLACES) for (const to of TOWN_PLACES) {
    if (from.id === to.id) continue;
    const cam = newCameraRig(); let r = rideTo({ ...newRider(), x: from.stop.x, z: from.stop.z }, to.id); let prev: number[] | null = null; let moved = 0, turned = 0, prevDir = 0;
    for (let i = 0; i < 60 * 20 && r.path.length > 0; i++) {
      r = stepRider(r, IDLE, 1 / 60); stepCamera(cam, { rider: r, card: null, small, calm: false, dt: 1 / 60 }, i === 0);
      const rel = [cam.px - r.x, cam.py, cam.pz - r.z], dir = Math.atan2(-(cam.ax - cam.px), -(cam.az - cam.pz));
      if (prev && i > 2) { moved = Math.max(moved, Math.hypot(rel[0] - prev[0], rel[1] - prev[1], rel[2] - prev[2])); turned = Math.max(turned, Math.abs(Math.atan2(Math.sin(dir - prevDir), Math.cos(dir - prevDir))) * deg); }
      prev = rel; prevDir = dir;
    }
    expect(moved, `${from.id} to ${to.id}`).toBeLessThanOrEqual(0.7); expect(turned, `${from.id} to ${to.id}`).toBeLessThanOrEqual(3);
  }
});
test('going to and from a card is one smooth glide: no frame over 1.5 m', () => {
  for (const small of [false, true]) for (const p of TOWN_PLACES) {
    const cam = newCameraRig(); let r = rideTo({ ...newRider(), x: 0, z: 33 }, p.id); let card: typeof p.id | null = null; let prev: number[] | null = null, worst = 0, back = false;
    for (let i = 0; i < 60 * 40; i++) {
      r = stepRider(r, IDLE, 1 / 60);
      if (r.path.length === 0 && !back) { card = p.id; if (i > 0 && (card as string | null) && cam.mode === 'card' && cam.glide === 0 && i % 600 === 0) back = true; }
      if (back) card = null;
      stepCamera(cam, { rider: r, card, small, calm: false, dt: 1 / 60, view: small ? 'phone' : 'laptop' }, i === 0);
      const rel = [cam.px - r.x, cam.py, cam.pz - r.z];
      if (prev && i > 2) worst = Math.max(worst, Math.hypot(rel[0] - prev[0], rel[1] - prev[1], rel[2] - prev[2]));
      prev = rel;
      if (back && cam.mode === 'ride' && cam.glide === 0) break;
    }
    expect(worst, `${p.id} ${small}`).toBeLessThanOrEqual(1.5);
  }
});

// ---- leaving a card: one smooth sweep, never a sudden change
const VIEWS = [['laptop', false, 1280, 800, 50], ['tablet', true, 820, 1180, 62], ['short', true, 740, 360, 62], ['phone', true, 390, 844, 62]] as const;
test.each([0.5, 3])('riding on automatically after %s s at a card: the camera\'s step relative to the scooter changes by at most 0.2 m a frame, never exceeds 1.8 m, and the scooter stays in the picture', wait => {
  for (const [view, small, w, h, fov] of VIEWS) for (const from of TOWN_PLACES) for (const to of TOWN_PLACES) {
    if (from.id === to.id) continue;
    for (const press of [false, true]) {
      const cam = newCameraRig(), pic = new PerspectiveCamera(fov, w / h, 0.5, 420), v = new Vector3();
      let r = { ...newRider(), x: from.stop.x, z: from.stop.z }; let card: typeof from.id | null = from.id; let step = [0, 0, 0], prev: number[] | null = null, worstAccel = 0, worstStep = 0, worstPic = 0;
      for (let i = 0; i < 60 * (wait + 7); i++) {
        const t = i / 60;
        if (Math.abs(t - wait) < 1 / 120) { card = null; r = rideTo(r, to.id); }
        if (press && Math.abs(t - (wait + 0.7)) < 1 / 120) { const other = TOWN_PLACES.find(p => p.id !== from.id && p.id !== to.id)!; r = rideTo(r, other.id); }
        r = stepRider(r, IDLE, 1 / 60); stepCamera(cam, { rider: r, card, small, calm: false, dt: 1 / 60, view }, i === 0);
        const rel = [cam.px - r.x, cam.py, cam.pz - r.z];
        if (prev && i > 2) { const s = rel.map((q, k) => q - prev![k]); worstStep = Math.max(worstStep, Math.hypot(...s)); if (i > 3) worstAccel = Math.max(worstAccel, Math.hypot(s[0] - step[0], s[1] - step[1], s[2] - step[2])); step = s; }
        prev = rel;
        if (t > wait) { pic.position.set(cam.px, cam.py, cam.pz); pic.lookAt(cam.ax, cam.ay, cam.az); pic.updateMatrixWorld(); pic.updateProjectionMatrix(); v.set(r.x, 1.5, r.z).project(pic); worstPic = Math.max(worstPic, v.z > 1 ? 9 : Math.max(Math.abs(v.x), Math.abs(v.y))); }
      }
      const tag = `${view} ${from.id} to ${to.id}${press ? ' pressing another mid-glide' : ''}`;
      expect(worstAccel, `${tag}: sudden change`).toBeLessThanOrEqual(0.2);
      expect(worstStep, `${tag}: step`).toBeLessThanOrEqual(1.8);
      expect(worstPic, `${tag}: scooter in the picture`).toBeLessThan(1);
    }
  }
});

// ---- nothing hides a building from its own card views (the camera stands to its left, or above and behind on a phone)
const CARD_VIEWS = [{ view: 'laptop', small: false }, { view: 'tablet', small: true }, { view: 'short', small: true }, { view: 'phone', small: true }] as const;
test('at all nine stops and in all four card views: the camera is clear of buildings, and nothing over 1.5 m tall stands in the line to the building', () => {
  const bad: string[] = [];
  for (const { view, small } of CARD_VIEWS) for (const p of TOWN_PLACES) {
    const cam = newCameraRig(), r = { ...rideTo({ ...newRider(), x: p.stop.x, z: p.stop.z }, p.id), path: [], speed: 0 };
    for (let i = 0; i < 60 * 4; i++) stepCamera(cam, { rider: r, card: p.id, small, calm: false, dt: 1 / 60, view }, i === 0);
    const tag = `${p.id} ${view}`;
    if (inside(cam)) bad.push(`${tag}: camera inside a building`);
    // walk the line from the camera to the middle of the building
    const ty = 4, steps = 160;
    for (let k = 1; k < steps; k++) {
      const u = k / steps, x = cam.px + (p.at.x - cam.px) * u, y = cam.py + (ty - cam.py) * u, z = cam.pz + (p.at.z - cam.pz) * u;
      const hit = b.parts.find(q => {
        if (q.look === 'halo' || Math.hypot(q.x - p.at.x, q.z - p.at.z) < 6.5) return false;                     // the building itself
        if (q.y + q.sy / 2 < 1.5 || q.y - q.sy / 2 > y || q.y + q.sy / 2 < y) return false; // low things, and things the line passes over or under
        if (q.shape === 'cyl' || q.shape === 'ball' || q.shape === 'leaf' || q.shape === 'spike') return Math.hypot(q.x - x, q.z - z) < Math.max(q.sx, q.sz) / 2;
        const c = Math.cos(q.ry), n = Math.sin(q.ry), dx = x - q.x, dz = z - q.z;   // a box, turned about the up axis
        return Math.abs(dx * c - dz * n) < q.sx / 2 && Math.abs(dx * n + dz * c) < q.sz / 2;
      });
      if (hit) { bad.push(`${tag}: a ${hit.shape} at ${hit.x.toFixed(1)},${hit.z.toFixed(1)} is in the way`); break; }
    }
  }
  expect(bad, bad.join('\n')).toEqual([]);
});

// ---- phone: the whole landmark is between the message below the top bar and the card (46% of the height)
test('phone card view: the top of every place is in the free part of the picture', () => {
  for (const p of TOWN_PLACES) {
    const cam = newCameraRig(), view = new PerspectiveCamera(62, 390 / 844, 0.5, 420), v = new Vector3();
    const r = { ...newRider(), x: p.stop.x, z: p.stop.z };
    for (let i = 0; i < 300; i++) stepCamera(cam, { rider: r, card: p.id, small: true, view: 'phone', calm: false, dt: 1 / 60 }, i === 0);
    view.position.set(cam.px, cam.py, cam.pz); view.lookAt(cam.ax, cam.ay, cam.az); view.updateMatrixWorld(); view.updateProjectionMatrix();
    expect(inside(cam), `phone ${p.id} camera inside a building`).toBe(false);
    for (const dx of [-2, 0, 2]) {
      v.set(p.at.x + dx, LANDMARK_TOP[p.id], p.at.z).project(view);
      expect(v.z, `phone ${p.id} in front`).toBeLessThan(1);
      expect(v.y, `phone ${p.id} top y ${v.y.toFixed(2)} is under the message bar`).toBeLessThan(0.66);
      expect(v.y, `phone ${p.id} top y ${v.y.toFixed(2)} is under the card`).toBeGreaterThan(0.0);
      expect(Math.abs(v.x), `phone ${p.id} top x`).toBeLessThan(0.95);
    }
  }
});
