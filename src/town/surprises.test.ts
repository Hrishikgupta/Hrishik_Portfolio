import { findSurprise } from './surprises';
import { newMessages } from './messages';
import { SURPRISES, TOWN_PLACES, START } from './layout';
import type { SurpriseId } from './layout';
import { newRider, rideTo, stepRider } from './ride';
import type { RideInput, Rider } from './ride';

const IDLE: RideInput = { forward: 0, turn: 0, drag: null, cameraYaw: 0 };
const none = new Set<SurpriseId>();

function ride(from: Rider, to: Parameters<typeof rideTo>[1]): Rider[] {
  let r = rideTo(from, to); const out = [r];
  for (let i = 0; i < 60 * 40 && (r.path.length > 0 || r.target); i++) { r = stepRider(r, IDLE, 1 / 60); out.push(r); }
  return out;
}
const stops = TOWN_PLACES.map(p => ({ ...newRider(), x: p.stop.x, z: p.stop.z }));
const starts = [newRider(), ...stops];

test('over every automatic route, the dog and the chai stall are never found', () => {
  for (const from of starts) for (const p of TOWN_PLACES) for (const r of ride(from, p.id)) {
    const f = findSurprise(r, new Set<SurpriseId>(['kite']));
    expect(f, `${from.x},${from.z} to ${p.id} at ${r.x.toFixed(1)},${r.z.toFixed(1)}`).toBeNull();
  }
});

test('the kite is always found on the way to Let\'s talk', () => {
  for (const from of starts) {
    if (from.x === TOWN_PLACES.find(p => p.id === 'talk')!.stop.x && from.z === TOWN_PLACES.find(p => p.id === 'talk')!.stop.z) continue;
    expect(ride(from, 'talk').some(r => findSurprise(r, none) === 'kite'), `from ${from.x},${from.z}`).toBe(true);
  }
});

test('each surprise is found once', () => {
  const found = new Set<SurpriseId>();
  for (const id of ['dog', 'chai', 'kite'] as const) {
    const at = SURPRISES[id].at, r = { ...newRider(), x: at.x, z: at.z };
    expect(findSurprise(r, found)).toBe(id); found.add(id);
    expect(findSurprise(r, found)).toBeNull();
  }
});

// A short scripted ride per surprise, along the street that passes it.
const SCRIPT = { dog: { x: -3, z: -36, heading: -Math.PI / 2 }, chai: { x: 36, z: 18, heading: Math.PI }, kite: { x: 18, z: 30, heading: 0 } } as const;
test.each(['dog', 'chai', 'kite'] as const)('the %s can be reached by steering', id => {
  let r: Rider = { ...newRider(), ...SCRIPT[id] };
  let hit = false;
  for (let i = 0; i < 60 * 8 && !hit; i++) { r = stepRider(r, { ...IDLE, forward: 1 }, 1 / 60); hit = findSurprise(r, none) === id; }
  expect(hit).toBe(true);
});
void START;

test('a surprise shows for five seconds; an arrival one second later waits, then shows', () => {
  const m = newMessages();
  m.say('Surprise 1 of 3.', 'surprise'); m.tick(1); m.say('Experience is awake', 'info');
  expect(m.current()).toBe('Surprise 1 of 3.');
  m.tick(3.9); expect(m.current()).toBe('Surprise 1 of 3.');
  m.tick(0.2); expect(m.current()).toBe('Experience is awake');
});

test('other messages replace each other at once, and only the latest waiting one is kept', () => {
  const m = newMessages();
  m.say('a', 'info'); m.say('b', 'info'); expect(m.current()).toBe('b');
  m.say('S', 'surprise'); m.say('c', 'info'); m.say('d', 'info');
  m.tick(5.1); expect(m.current()).toBe('d');
});

test('two surprises in a row are both read', () => {
  const m = newMessages();
  m.say('one', 'surprise'); m.say('two', 'surprise');
  m.tick(5.1); expect(m.current()).toBe('two');
  m.tick(4); expect(m.current()).toBe('two');
});
