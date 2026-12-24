import { vi } from 'vitest';
import { openSound, soundSupported, NOTES, LENGTH, NOTE_PEAK } from './sound';

class FakeContext {
  static made: FakeContext[] = [];
  currentTime = 0; destination = {}; closed = false; played = 0;
  constructor() { FakeContext.made.push(this); }
  resume() { return Promise.resolve(); }
  close() { this.closed = true; return Promise.resolve(); }
  createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
  createOscillator() { const self = this; return { type: '', frequency: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {}, start() { self.played++; }, stop() {} }; }
}
beforeEach(() => { FakeContext.made = []; });
afterEach(() => vi.unstubAllGlobals());

test('without an AudioContext there is no sound and no error', () => {
  vi.stubGlobal('AudioContext', undefined); vi.stubGlobal('webkitAudioContext', undefined);
  expect(soundSupported()).toBe(false); expect(openSound()).toBeNull();
});

test('nothing is created until sound is opened, and close() closes the context for good', () => {
  vi.stubGlobal('AudioContext', FakeContext);
  expect(FakeContext.made).toHaveLength(0);
  const s = openSound()!; expect(FakeContext.made).toHaveLength(1);
  s.play('wake'); expect(FakeContext.made[0].played).toBe(1);
  s.close(); expect(FakeContext.made[0].closed).toBe(true);
  s.play('surprise'); expect(FakeContext.made[0].played).toBe(1);   // nothing after closing
  expect(() => s.close()).not.toThrow();
});

test('a hidden tab plays nothing', () => {
  vi.stubGlobal('AudioContext', FakeContext);
  const s = openSound()!; Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  s.play('allAwake'); expect(FakeContext.made[0].played).toBe(0);
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  s.play('allAwake'); expect(FakeContext.made[0].played).toBeGreaterThan(0);
});

test('two sounds never play on top of each other', () => {
  vi.stubGlobal('AudioContext', FakeContext);
  const s = openSound()!; s.play('wake'); const first = FakeContext.made[0].played; s.play('surprise');
  expect(FakeContext.made[0].played).toBe(first);
  FakeContext.made[0].currentTime = 5; s.play('surprise'); expect(FakeContext.made[0].played).toBeGreaterThan(first);
});

test('a context that cannot be made gives null, not an error', () => {
  vi.stubGlobal('AudioContext', class { constructor() { throw new Error('no'); } });
  expect(openSound()).toBeNull();
});

test('every sound is loud enough to hear, never too loud together, and lasts long enough', () => {
  for (const id of Object.keys(NOTES) as (keyof typeof NOTES)[]) {
    const notes = NOTES[id];
    expect(Math.max(...notes.map(n => n.vol ?? NOTE_PEAK)), `${id} peak`).toBeGreaterThanOrEqual(0.25);
    for (const n of notes) { const at = (t: number) => notes.filter(m => t >= m.at && t < m.at + m.len).reduce((a, m) => a + (m.vol ?? NOTE_PEAK), 0); expect(at(n.at + 0.001), `${id} together`).toBeLessThanOrEqual(0.8); }
    expect(LENGTH[id], `${id} length`).toBeCloseTo(Math.max(...notes.map(n => n.at + n.len)), 5);
  }
  for (const n of [...NOTES.wake, ...NOTES.surprise]) expect(n.len).toBeGreaterThanOrEqual(0.4);
  expect(LENGTH.allAwake).toBeGreaterThanOrEqual(1.8); expect(LENGTH.allAwake).toBeLessThanOrEqual(2.2);
});

test('no bark note goes below 300 Hz, because phone speakers barely play it', () => {
  for (const n of NOTES.bark) { expect(n.f).toBeGreaterThanOrEqual(300); expect(n.to ?? n.f).toBeGreaterThanOrEqual(300); }
});

test('a paused context is resumed when a sound is played', () => {
  class Paused extends FakeContext { state = 'suspended'; resumed = 0; resume() { this.resumed++; return Promise.resolve(); } }
  vi.stubGlobal('AudioContext', Paused);
  const s = openSound()!; const c = FakeContext.made[0] as Paused; const before = c.resumed;
  s.play('wake'); expect(c.resumed).toBeGreaterThan(before);
});
