// Where the camera goes: straight behind the scooter while riding, in front of a building when its card is open.
// Pure numbers, so it can be tested. While riding the camera never moves for buildings: whatever is in the way is made see-through
// (see seethrough.ts), so the view only ever turns smoothly with the scooter.
import { START, TOWN_PLACES, LANDMARK_TOP } from './layout';
import type { TownPlaceId } from './layout';
import type { Rider } from './ride';

export interface CameraRig { px: number; py: number; pz: number; lx: number; ly: number; lz: number; yaw: number;
  /** How fast the view is turning (radians a second), so it starts and stops smoothly. */
  yawSpeed: number;
  /** How far behind the scooter the camera stands: a little further when faster, changing smoothly. */
  back: number;
  /** Seconds left of a glide between the riding view and a card view. */
  glide: number; mode: 'ride' | 'card';
  /** Where the picture is actually aimed (the smoothed look point). */
  ax: number; ay: number; az: number;
  from?: { ang: number; rad: number; h: number; view: number; pitch: number; dAng: number; dView: number } }
export type CardView = 'phone' | 'tablet' | 'laptop' | 'short';
export interface CameraInput { rider: Rider; card: TownPlaceId | null; small: boolean; calm: boolean; dt: number; view?: CardView }

export const newCameraRig = (): CameraRig => ({ px: 0, py: 9, pz: 44, lx: 0, ly: 2.6, lz: 24, yaw: 0, yawSpeed: 0, back: 12, glide: 0, mode: 'ride', ax: 0, ay: 2.6, az: 24 });

const START_PAN = 3.4;       // phones: sideways shift of the first view
const MAX_TURN = 150 * Math.PI / 180; // the view never turns faster than this (radians a second)
const GLIDE_SECONDS = 2;
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Advances the camera by one frame. `fresh` jumps straight to the target (first frame, after a long pause, or calm motion). */
export function stepCamera(c: CameraRig, i: CameraInput, fresh = false): void {
  const { rider: r, small } = i, dt = Math.min(i.dt, 0.05);
  const place = i.card ? TOWN_PLACES.find(p => p.id === i.card) : undefined;
  const cardOpen = !!place && Math.abs(r.speed) < 0.6;
  const mode = cardOpen ? 'card' : 'ride';
  if (fresh) { c.mode = mode; c.glide = 0; c.from = undefined; }
  if (mode !== c.mode) { c.mode = mode; c.glide = GLIDE_SECONDS;
    // remember the present view relative to the scooter; the glide blends from it to the (moving) new view
    const view = Math.atan2(c.px - c.lx, c.pz - c.lz), ang = Math.atan2(c.px - r.x, c.pz - r.z);
    c.from = { ang, rad: Math.hypot(c.px - r.x, c.pz - r.z), h: c.py, view, pitch: Math.atan2(c.py - c.ly, Math.hypot(c.px - c.lx, c.pz - c.lz)), dAng: NaN, dView: NaN }; }
  c.glide = Math.max(0, c.glide - dt);

  // the riding view's direction: the view turns after the scooter, with a smooth start and a smooth end
  const turn = wrap(r.heading - c.yaw);
  if (fresh || i.calm) { c.yaw += turn; c.yawSpeed = 0; }
  else {
    const want = Math.max(-MAX_TURN, Math.min(MAX_TURN, turn * 4));
    c.yawSpeed += (want - c.yawSpeed) * ease(12, dt);
    c.yaw += c.yawSpeed * dt;
  }

  let px: number, py: number, pz: number, lx: number, ly: number, lz: number;
  if (cardOpen && place) {
    const { x, z } = place.at;
    const view = i.view ?? (small ? 'phone' : 'laptop');
    if (view === 'phone') {
      // a tall place is seen from further back and higher, aimed so that its top clears the message bar
      const high = Math.max(0, LANDMARK_TOP[place.id] - 8);
      py = 13 + high * 0.6; pz = z + 25 + high * 1.2; px = x; lx = x; ly = -1.5 + high * 0.55; lz = z;
    }
    else {
      // Stand in the street beside the scooter, always from the left, and look across at the building.
      // The card sits on the left of the picture, so the view is aimed to leave the building and scooter on the right of it.
      const high = Math.max(0, LANDMARK_TOP[place.id] - 8);   // a tall place is seen from further away, and aimed higher
      const far = view === 'tablet' ? 30 : 16 + Math.min(8, high * (view === 'laptop' ? 1.2 : 0.6));
      px = x - far; py = (view === 'laptop' ? 5.5 : 6) + (view === 'tablet' ? 0 : high * 0.15); pz = place.stop.z; lx = x;
      ly = 2 + (view === 'tablet' ? 0 : high * 0.5); lz = z + (view === 'laptop' ? 3 : view === 'short' ? -3 : -1.7);
    }
  } else {
    const wantBack = 12 + Math.abs(r.speed) * 0.16;
    c.back = fresh || i.calm ? wantBack : c.back + (wantBack - c.back) * ease(4, dt);
    const back = c.back, sin = Math.sin(c.yaw), cos = Math.cos(c.yaw), ahead = 9;
    px = r.x + sin * back; py = small ? 7.4 : 6.2; pz = r.z + cos * back;
    lx = r.x - sin * ahead; ly = small ? 3.2 : 2.8; lz = r.z - cos * ahead;
    // phones: at the very start, look a little towards the nearest place so its sign can be read; the shift fades as the scooter leaves
    if (small) { const away = Math.hypot(r.x - START.x, r.z - START.z), pan = Math.max(0, 1 - away / 6); lx += START_PAN * pan; ly += 0.4 * pan; }
  }
  const f = c.from;
  if (!fresh && !i.calm && c.glide > 0 && f) {
    const q = 1 - c.glide / GLIDE_SECONDS, w = q * q * (3 - 2 * q), mix = (a: number, b: number) => a + (b - a) * w;
    const ang = Math.atan2(px - r.x, pz - r.z), view = Math.atan2(px - lx, pz - lz), far = Math.hypot(px - lx, pz - lz);
    // turn the same way round for the whole glide, also when the target itself is turning
    f.dView = Number.isNaN(f.dView) ? wrap(view - f.view) : f.dView + wrap(view - f.view - f.dView);
    f.dAng = Number.isNaN(f.dAng) ? f.dView + wrap(ang - f.ang - f.dView) : f.dAng + wrap(ang - f.ang - f.dAng);
    const a = f.ang + f.dAng * w, v = f.view + f.dView * w, rad = mix(f.rad, Math.hypot(px - r.x, pz - r.z)), pitch = mix(f.pitch, Math.atan2(py - ly, far));
    px = r.x + Math.sin(a) * rad; pz = r.z + Math.cos(a) * rad; py = mix(f.h, py);
    lx = px - Math.sin(v) * far; lz = pz - Math.cos(v) * far; ly = py - Math.tan(pitch) * far;
  }
  c.px = px; c.py = py; c.pz = pz; c.lx = lx; c.ly = ly; c.lz = lz;
  c.ax = lx; c.ay = ly; c.az = lz;
}
