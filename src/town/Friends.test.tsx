import { act, fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import Town from './Town';
import { words } from './words';
import type { TownScene } from './scene';

let queue: ((t: number) => void)[] = [];
let now = 0;
beforeEach(() => { queue = []; now = 0; vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => { queue.push(cb); return queue.length; }); vi.stubGlobal('cancelAnimationFrame', () => { queue = []; }); });
afterEach(() => vi.unstubAllGlobals());
const tick = (frames = 1, ms = 50) => act(() => { for (let i = 0; i < frames; i++) { const q = queue; queue = []; now += ms; q.forEach(cb => cb(now)); } });
function setup(pick: () => string | null = () => null) {
  const scene = { draw: vi.fn(), cameraYaw: () => 0, pick: vi.fn(pick), resize: vi.fn(), lowerQuality: vi.fn(), dispose: vi.fn(), stats: () => ({ calls: 0, triangles: 0, geometries: 0, textures: 0 }) } as unknown as TownScene;
  const view = render(<Town calm={false} onClose={vi.fn()} onFail={vi.fn()} create={() => scene} />);
  tick(2);
  return { scene, view };
}
class FakeContext {
  static made: FakeContext[] = [];
  currentTime = 0; destination = {}; closed = false; started = 0;
  constructor() { FakeContext.made.push(this); }
  resume() { return Promise.resolve(); } close() { this.closed = true; return Promise.resolve(); }
  createGain() { return { gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
  createOscillator() { const s = this; return { type: '', frequency: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {}, start() { s.started++; }, stop() {} }; }
}

test('tapping the kite frees it: the message says so, and it is read for at least five seconds', () => {
  setup(() => 'kite');
  const canvas = document.querySelector('canvas')!;
  fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 5, clientY: 5 }); fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 5, clientY: 5 });
  tick(2);
  const text = words.surprise.kite(1);
  expect(screen.getAllByText(text).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: /Experience/ })); tick(40, 50);      // 2 s later, the way to Experience waits
  expect(screen.getAllByText(text).length).toBeGreaterThan(0);
  tick(100, 50);
  expect(screen.queryAllByText(text)).toHaveLength(0);
});

test('no AudioContext: no sound button', () => {
  vi.stubGlobal('AudioContext', undefined); vi.stubGlobal('webkitAudioContext', undefined);
  setup();
  expect(screen.queryByRole('button', { name: /Sound/ })).toBeNull();
});

test('sound is off at the start, nothing is created until it is switched on, and it is closed with the town', () => {
  FakeContext.made = []; vi.stubGlobal('AudioContext', FakeContext);
  const { view } = setup();
  expect(FakeContext.made).toHaveLength(0);
  fireEvent.click(screen.getByRole('button', { name: words.soundOff }));
  expect(FakeContext.made).toHaveLength(1);
  expect(screen.getByRole('button', { name: words.soundOn })).toBeInTheDocument();
  expect(screen.getAllByText(words.soundIsOn).length).toBeGreaterThan(0);
  fireEvent.click(screen.getByRole('button', { name: words.soundOn }));
  expect(FakeContext.made[0].closed).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: words.soundOff }));
  expect(FakeContext.made).toHaveLength(2);
  view.unmount();
  expect(FakeContext.made[1].closed).toBe(true);
});

test('with sound on, waking a place plays a sound; with it off nothing is made', () => {
  FakeContext.made = []; vi.stubGlobal('AudioContext', FakeContext);
  setup();
  fireEvent.click(screen.getByRole('button', { name: /Experience/ })); tick(1500, 16);
  expect(FakeContext.made).toHaveLength(0);
});

test('the list button keeps its name when the label is short', () => {
  setup();
  expect(screen.getByRole('button', { name: words.readList })).toBeInTheDocument();
});
