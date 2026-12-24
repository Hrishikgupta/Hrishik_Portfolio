// How the scooter moves, by hand or along an automatic route. Pure functions: no drawing, no side effects.
import { LANES, ROAD_HALF_WIDTH, START, TOWN_PLACES, isRoad } from './layout';
import type { Point, TownPlaceId } from './layout';

export interface Rider { x: number; z: number; heading: number; speed: number; path: Point[]; target: TownPlaceId | null }
/** forward 1 = ride, -1 = reverse; turn 1 = left, -1 = right; drag in screen pixels; cameraYaw is the camera's heading. */
export interface RideInput { forward: -1 | 0 | 1; turn: -1 | 0 | 1; drag: { dx: number; dy: number } | null; cameraYaw: number }

const TOP_SPEED = 16, TOP_REVERSE = 6, AUTO_SPEED = 17, DRAG_SPEED = 15;
const DRAG_DEADZONE = 14, DRAG_FULL = 110;
const MAX_DT = 0.05;
const ARRIVE_WITHIN = 0.7, PLACE_WITHIN = 3.6;
const TURN_RATE = 2.5;
const MIN_STEERING = 0.6;  // a little steering even at a standstill, so the scooter can never be stuck against an edge

const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const turnToward = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k;
const nearestLane = (v: number) => LANES.reduce((a, b) => (Math.abs(b - v) < Math.abs(a - v) ? b : a));
const onVerticalRoad = (x: number) => Math.abs(x - nearestLane(x)) < ROAD_HALF_WIDTH;

export const newRider = (): Rider => ({ x: START.x, z: START.z, heading: 0, speed: 0, path: [], target: null });

/** Plans an automatic route that stays on the road: along streets, never across a block. */
export function rideTo(r: Rider, id: TownPlaceId): Rider {
  const stop = TOWN_PLACES.find(p => p.id === id)!.stop;
  const path: Point[] = [];
  if (Math.abs(r.z - stop.z) >= ROAD_HALF_WIDTH) {
    if (onVerticalRoad(r.x)) path.push({ x: r.x, z: stop.z });          // along this street to the stop's street
    else { const lx = nearestLane(r.x); path.push({ x: lx, z: r.z }, { x: lx, z: stop.z }); } // to the nearest crossing first
  }
  path.push({ x: stop.x, z: stop.z });
  return { ...r, path, target: id };
}

export function placeAt(r: Rider): TownPlaceId | null {
  const p = TOWN_PLACES.find(q => Math.hypot(q.stop.x - r.x, q.stop.z - r.z) < PLACE_WITHIN);
  return p ? p.id : null;
}

export function stepRider(r: Rider, input: RideInput, dtIn: number): Rider {
  const dt = Math.min(MAX_DT, Math.max(0, Number.isFinite(dtIn) ? dtIn : 0));
  const drag = input.drag && Math.hypot(input.drag.dx, input.drag.dy) > DRAG_DEADZONE ? input.drag : null;
  const byHand = input.forward !== 0 || input.turn !== 0 || drag !== null;
  if (r.path.length > 0 && !byHand) return followRoute(r, dt);

  let { heading, speed } = r;
  let want: number;
  if (drag) {
    const strength = Math.min(1, Math.hypot(drag.dx, drag.dy) / DRAG_FULL);
    heading = turnToward(heading, input.cameraYaw + Math.atan2(-drag.dx, -drag.dy), ease(4, dt));
    want = DRAG_SPEED * strength;
  } else {
    want = input.forward > 0 ? TOP_SPEED : input.forward < 0 ? -TOP_REVERSE : 0;
    const grip = Math.max(MIN_STEERING, Math.min(1, Math.abs(speed) / 6));
    heading += input.turn * TURN_RATE * dt * grip * (speed < -0.5 ? -1 : 1);
  }
  speed += (want - speed) * ease(want !== 0 ? 2.6 : 3.4, dt);
  if (want === 0 && Math.abs(speed) < 0.05) speed = 0; // a complete stop, not an endless crawl

  let { x, z } = r;
  const nx = x - Math.sin(heading) * speed * dt, nz = z - Math.cos(heading) * speed * dt;
  if (isRoad(nx, nz)) { x = nx; z = nz; }
  else {
    // Against the edge of a block: slide along it, and slow to the speed it really moves at.
    if (isRoad(nx, z)) x = nx; else if (isRoad(x, nz)) z = nz;
    const moved = dt > 0 ? Math.hypot(x - r.x, z - r.z) / dt : 0;
    speed = moved === 0 ? speed * -0.25 : Math.sign(speed) * Math.min(Math.abs(speed), moved);
  }
  return { x, z, heading, speed, path: [], target: byHand ? null : r.target };
}

function followRoute(r: Rider, dt: number): Rider {
  const [next, ...rest] = r.path;
  const dx = next.x - r.x, dz = next.z - r.z, dist = Math.hypot(dx, dz);
  if (dist < ARRIVE_WITHIN) return rest.length === 0 ? { ...r, x: next.x, z: next.z, speed: 0, path: [], target: null } : { ...r, path: rest };
  const heading = turnToward(r.heading, Math.atan2(-dx, -dz), ease(9, dt));
  const cruise = rest.length === 0 ? Math.min(AUTO_SPEED, dist * 2.2 + 2) : AUTO_SPEED; // slow down before the stop
  const speed = r.speed + (cruise - r.speed) * ease(5, dt);
  const m = Math.min(dist, Math.max(0, speed) * dt);
  const x = r.x + (dx / dist) * m, z = r.z + (dz / dist) * m;
  if (!isRoad(x, z)) return { ...r, speed: 0 }; // never leave the road, whatever happens
  return { x, z, heading, speed, path: r.path, target: r.target };
}
