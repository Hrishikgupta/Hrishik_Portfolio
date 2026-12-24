import { act, fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import Town from './Town';
import { jobs, places } from '../facts';
import { words } from './words';
import type { TownScene } from './scene';

let queue: ((t: number) => void)[] = [];
let now = 0;
beforeEach(() => { queue = []; now = 0; vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => { queue.push(cb); return queue.length; }); vi.stubGlobal('cancelAnimationFrame', () => { queue = []; }); });
afterEach(() => vi.unstubAllGlobals());
const tick = (frames = 1, ms = 50) => act(() => { for (let i = 0; i < frames; i++) { const q = queue; queue = []; now += ms; q.forEach(cb => cb(now)); } });

function fake(over: Partial<TownScene> = {}) {
  const scene = { draw: vi.fn(), cameraYaw: () => 0, pick: vi.fn(() => null), resize: vi.fn(), lowerQuality: vi.fn(), dispose: vi.fn(), stats: () => ({ calls: 0, triangles: 0, geometries: 0, textures: 0 }), ...over } as unknown as TownScene;
  return { scene, create: vi.fn(() => scene) };
}
function setup(over: Partial<TownScene> = {}) {
  const f = fake(over); const onClose = vi.fn(), onFail = vi.fn();
  const view = render(<Town calm={false} onClose={onClose} onFail={onFail} create={f.create} />);
  tick(2);
  return { ...f, onClose, onFail, view };
}
const place = (id: string) => places.find(p => p.id === id)!;
const ride = (name: string) => { fireEvent.click(screen.getByRole('button', { name: new RegExp(name) })); tick(1500, 16); };

test('shows the controls once the first picture is drawn', () => {
  setup();
  expect(screen.getByText('0 of 9 awake')).toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: words.readList }).length).toBe(1);
  for (const n of places.map(p => p.name)) expect(screen.getByRole('button', { name: new RegExp(n) })).toBeInTheDocument();
});

test('the Experience card shows both Amazon Now jobs, points 1 and 3, the result and a link to the full list', () => {
  const { onClose } = setup(); ride('Experience');
  expect(screen.getByText('1 of 9 awake')).toBeInTheDocument();
  const catalog = jobs.find(j => j.title === 'Catalog Lead')!;
  for (const j of jobs.filter(j => j.company === 'Amazon Now')) { expect(screen.getByText(new RegExp(j.title))).toBeInTheDocument(); expect(screen.getByText(j.dates)).toBeInTheDocument(); }
  expect(screen.getByText(catalog.points[0])).toBeInTheDocument(); expect(screen.getByText(catalog.points[2])).toBeInTheDocument(); expect(screen.queryByText(catalog.points[1])).toBeNull();
  expect(screen.getByText(place('experience').result)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: words.seeAll }));
  expect(onClose).toHaveBeenCalledWith('experience');
});

test('Clayworks and the puzzle show their facts; the puzzle card opens the puzzle in a dialog', () => {
  setup(); ride('Clayworks AI');
  const c = place('clayworks'); expect(screen.getByText(c.question)).toBeInTheDocument(); expect(screen.getByText(c.result)).toBeInTheDocument(); for (const t of c.story) expect(screen.getByText(t)).toBeInTheDocument();
  ride('Coffee puzzle');
  expect(screen.getByText(place('puzzle').result)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: words.playPuzzle }));
  expect(document.querySelector('dialog')).not.toBeNull();
  expect(screen.getByRole('button', { name: 'Show the best' })).toBeInTheDocument();
});

test('reaching a place twice counts once, and the last one says good morning', () => {
  setup(); ride('Experience'); ride('Clayworks AI'); ride('Experience');
  expect(screen.getByText('2 of 9 awake')).toBeInTheDocument();
  ride('Coffee puzzle');
  expect(screen.getByText('3 of 9 awake')).toBeInTheDocument();
  expect(screen.queryByText(words.allAwake)).toBeNull();
  for (const p of places.filter(p => !['experience', 'clayworks', 'puzzle'].includes(p.id))) ride(p.name);
  expect(screen.getByText('9 of 9 awake')).toBeInTheDocument();
  expect(screen.getAllByText(words.allAwake).length).toBeGreaterThan(0);
});

test('Escape closes the card, and riding away closes it too', () => {
  setup(); ride('Experience');
  expect(screen.getByRole('region', { name: 'Experience' })).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByRole('region', { name: 'Experience' })).toBeNull();
  ride('Clayworks AI');
  expect(screen.getByRole('region', { name: 'Clayworks AI' })).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'ArrowDown' }); tick(40);
  fireEvent.keyUp(window, { key: 'ArrowDown' });
  expect(screen.queryByRole('region', { name: 'Clayworks AI' })).toBeNull();
});

test('a lost window focus stops the scooter', () => {
  const { scene } = setup();
  const lastRider = () => (scene.draw as ReturnType<typeof vi.fn>).mock.calls.at(-1)![0].rider;
  fireEvent.keyDown(window, { key: 'ArrowUp' }); tick(20);
  const moving = lastRider().speed; expect(moving).toBeGreaterThan(1);
  fireEvent.blur(window); tick(120);
  expect(lastRider().speed).toBeLessThan(0.5);
});

test('pointercancel ends a drag', () => {
  const { scene, view } = setup();
  const canvas = view.container.querySelector('canvas')!;
  fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 100, clientY: 100 }); fireEvent.pointerMove(canvas, { pointerId: 1, clientX: 100, clientY: 20 }); tick(20);
  const lastRider = () => (scene.draw as ReturnType<typeof vi.fn>).mock.calls.at(-1)![0].rider;
  expect(lastRider().speed).toBeGreaterThan(1);
  fireEvent.pointerCancel(canvas, { pointerId: 1 }); tick(120);
  expect(lastRider().speed).toBeLessThan(0.5);
});

test('an error when creating, or when drawing, calls onFail once', () => {
  const onFail = vi.fn();
  render(<Town calm={false} onClose={() => {}} onFail={onFail} create={() => { throw new Error('no graphics'); }} />);
  expect(onFail).toHaveBeenCalledTimes(1);
});
test('an error while drawing calls onFail and disposes', () => {
  const { scene, onFail } = setup({ draw: vi.fn(() => { throw new Error('lost'); }) });
  tick(3);
  expect(onFail).toHaveBeenCalledTimes(1); expect(scene.dispose).toHaveBeenCalledTimes(1);
});

test('a lost graphics context calls onFail', () => {
  const { onFail, view } = setup();
  fireEvent(view.container.querySelector('canvas')!, new Event('webglcontextlost', { cancelable: true }));
  expect(onFail).toHaveBeenCalledTimes(1);
});

test('closing disposes once and no frame runs afterwards', () => {
  const { scene, view } = setup();
  const calls = (scene.draw as ReturnType<typeof vi.fn>).mock.calls.length;
  view.unmount(); tick(5);
  expect(scene.dispose).toHaveBeenCalledTimes(1);
  expect((scene.draw as ReturnType<typeof vi.fn>).mock.calls.length).toBe(calls);
});

test('the card has a Close button', () => {
  setup(); ride('Experience');
  fireEvent.click(screen.getByRole('button', { name: words.close }));
  expect(screen.queryByRole('region', { name: 'Experience' })).toBeNull();
});

test('steering closes the card at once', () => {
  setup(); ride('Clayworks AI');
  expect(screen.getByRole('region', { name: 'Clayworks AI' })).toBeInTheDocument();
  fireEvent.keyDown(window, { key: 'ArrowLeft' }); tick(1);
  expect(screen.queryByRole('region', { name: 'Clayworks AI' })).toBeNull();
});

test('focus stays inside the town when loading ends, and the tip is read only once', () => {
  const { view } = setup();
  expect(view.container.querySelector('.town')!.contains(document.activeElement)).toBe(true);
  expect(document.activeElement).not.toBe(document.body);
  expect(screen.getAllByText(/Use the arrow keys|Drag to ride/, { ignore: '[aria-hidden="true"]' })).toHaveLength(1);
});

test('a slow town first lowers its quality, then offers the list once; Keep riding dismisses it', () => {
  const { scene } = setup();
  tick(9, 600);
  expect(scene.lowerQuality).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(words.slow)).toBeNull();
  tick(8, 600);
  expect(scene.lowerQuality).toHaveBeenCalledTimes(1);
  expect(screen.getByText(words.slow)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: words.keepRiding }));
  expect(screen.queryByText(words.slow)).toBeNull();
  tick(20, 600);
  expect(screen.queryByText(words.slow)).toBeNull();
});

test('frames while the puzzle is open do not count as slow', () => {
  const { scene } = setup(); ride('Coffee puzzle');
  fireEvent.click(screen.getByRole('button', { name: words.playPuzzle }));
  const before = (scene.lowerQuality as ReturnType<typeof vi.fn>).mock.calls.length;
  tick(30, 600);
  expect((scene.lowerQuality as ReturnType<typeof vi.fn>).mock.calls.length).toBe(before);
  expect(screen.queryByText(words.slow)).toBeNull();
});

test('the frames box shows only in a build made for it', () => {
  const f = fake(); const { container, unmount } = render(<Town calm={false} onClose={() => {}} onFail={() => {}} create={f.create} />);
  tick(3);
  expect(container.querySelector('.town-fps')).toBeNull();
  unmount(); vi.stubEnv('VITE_SHOW_FPS', '1');
  const again = render(<Town calm={false} onClose={() => {}} onFail={() => {}} create={f.create} />); tick(20, 50);
  expect(again.container.querySelector('.town-fps')).toHaveTextContent(/fps/);
  expect(again.container.querySelector('.town-fps')).toHaveTextContent(/quality: normal/);
  vi.unstubAllEnvs();
});

test('a tip fades out after about 5 seconds, and a new message brings it back; the screen reader text stays', () => {
  vi.useFakeTimers(); try {
    const { view } = setup();
    const tipEl = () => view.container.querySelector('.town-tip')!;
    expect(tipEl().className).not.toContain('gone');
    act(() => { vi.advanceTimersByTime(5200); });
    expect(tipEl().className).toContain('gone');
    expect(screen.getAllByText(/Use the arrow keys|Drag to ride/).length).toBeGreaterThan(0);
    expect(view.container.querySelector('[role="status"].sr-only')).toHaveTextContent(/arrow keys|Drag to ride/);
    fireEvent.click(screen.getByRole('button', { name: /Experience/ }));
    expect(tipEl().className).not.toContain('gone');
  } finally { vi.useRealTimers(); }
});

test('arriving at a place that is already awake says where you are, not that you are on the way', () => {
  setup(); ride('Experience'); ride('Clayworks AI'); ride('Experience');
  const status = document.querySelector('[role="status"].sr-only')!;
  expect(status).toHaveTextContent('You are at Experience');
  expect(status).not.toHaveTextContent('On the way');
});

test('pressing the button of the place you are riding towards keeps riding; the card opens on arrival only', () => {
  const { scene } = setup();
  const last = () => (scene.draw as ReturnType<typeof vi.fn>).mock.calls.at(-1)![0].rider;
  fireEvent.click(screen.getByRole('button', { name: /Clayworks AI/ })); tick(30, 16);
  const left = last().path.length;
  fireEvent.click(screen.getByRole('button', { name: /Clayworks AI/ })); tick(1, 16);
  expect(last().target).toBe('clayworks');
  expect(last().path.length).toBeLessThanOrEqual(left);
  expect(screen.queryByRole('region', { name: 'Clayworks AI' })).toBeNull();
  tick(1500, 16);
  expect(screen.getByRole('region', { name: 'Clayworks AI' })).toBeInTheDocument();
});

test('closing a card moves focus to that place\'s button, not to the page', () => {
  setup(); ride('Clayworks AI');
  fireEvent.click(screen.getByRole('button', { name: words.close }));
  expect(document.activeElement).toBe(screen.getByRole('button', { name: /Clayworks AI/ }));
});

test('the Experience card puts a comma before the dates', () => {
  setup(); ride('Experience');
  expect(screen.getByRole('region', { name: 'Experience' })).toHaveTextContent('Business Analyst, Amazon Now, Dec 2026 to present');
});

test('the counter has a short form for narrow screens and the full words for screen readers', () => {
  const { view } = setup();
  expect(view.container.querySelector('.town-count [aria-hidden="true"]')).toHaveTextContent('0 of 9');
  expect(view.container.querySelector('.town-count .sr-only')).toHaveTextContent('0 of 9 awake');
});

test('arriving while the chat is open wakes the place but keeps the chat; the card opens when the chat is closed', () => {
  setup();
  fireEvent.click(screen.getByRole('button', { name: /Experience/ })); tick(5, 16);
  fireEvent.click(screen.getByRole('button', { name: words.askChip })); tick(1, 16);
  tick(1500, 16);
  expect(screen.getByText('1 of 9 awake')).toBeInTheDocument();
  expect(screen.getByRole('region', { name: words.chipHeading })).toBeInTheDocument();
  expect(screen.queryByRole('region', { name: 'Experience' })).toBeNull();
  const chat = screen.getByRole('region', { name: words.chipHeading });
  fireEvent.click(chat.querySelector('button')!); tick(1, 16); // Close is the chat's first button
  expect(screen.queryByRole('region', { name: words.chipHeading })).toBeNull();
  expect(screen.getByRole('region', { name: 'Experience' })).toBeInTheDocument();
});

test('the end sign waits while the chat is open', () => {
  setup();
  for (const p of places.filter(p => p.id !== 'talk')) ride(p.name);
  fireEvent.click(screen.getByRole('button', { name: /Let's talk/ })); tick(5, 16);
  fireEvent.click(screen.getByRole('button', { name: words.askChip })); tick(1, 16); tick(1500, 16);
  expect(screen.getByText('9 of 9 awake')).toBeInTheDocument();
  expect(screen.queryByText(words.endHeading)).toBeNull();
  const chat = screen.getByRole('region', { name: words.chipHeading });
  fireEvent.click(chat.querySelector('button')!); tick(1, 16);
  fireEvent.click(screen.getByRole('button', { name: words.close })); tick(1, 16);
  expect(screen.getByText(words.endHeading)).toBeInTheDocument();
});
