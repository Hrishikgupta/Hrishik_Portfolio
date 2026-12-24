import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import Town from '../Town';
import { words } from '../words';
import { SUGGESTED, answer } from './answers';
import type { TownScene } from '../scene';

let queue: ((t: number) => void)[] = [];
let now = 0;
beforeEach(() => { queue = []; now = 0; vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => { queue.push(cb); return queue.length; }); vi.stubGlobal('cancelAnimationFrame', () => { queue = []; }); });
afterEach(() => vi.unstubAllGlobals());
const tick = (frames = 1, ms = 50) => act(() => { for (let i = 0; i < frames; i++) { const q = queue; queue = []; now += ms; q.forEach(cb => cb(now)); } });
function setup(pick: () => string | null = () => null) {
  const scene = { draw: vi.fn(), cameraYaw: () => 0, pick: vi.fn(pick), resize: vi.fn(), lowerQuality: vi.fn(), dispose: vi.fn(), stats: () => ({ calls: 0, triangles: 0, geometries: 0, textures: 0 }) } as unknown as TownScene;
  render(<Town calm={false} onClose={vi.fn()} onFail={vi.fn()} create={() => scene} />);
  tick(2);
  return scene;
}
const ride = (name: string) => { fireEvent.click(screen.getByRole('button', { name: new RegExp(name) })); tick(1500, 16); };
const openChip = () => fireEvent.click(screen.getByRole('button', { name: words.askChip }));
const chat = () => screen.getByRole('region', { name: words.chipHeading });
const type = (q: string) => { fireEvent.change(screen.getByRole("textbox", { name: words.chipLabel }), { target: { value: q } }); fireEvent.click(screen.getByRole('button', { name: words.chipSend })); };

test('Ask Chip opens the panel with the heading, the first bubble, the suggestions and the small print', () => {
  setup(); openChip();
  expect(within(chat()).getByRole('heading', { name: words.chipHeading })).toBeInTheDocument();
  expect(screen.getByText(words.chipFirst)).toBeInTheDocument();
  expect(screen.getByText(words.chipSmall)).toBeInTheDocument();
  for (const q of SUGGESTED) expect(screen.getByRole('button', { name: q })).toBeInTheDocument();
  expect(screen.getByRole("textbox", { name: words.chipLabel })).toHaveFocus();            // not a touch screen: the text box
});

test('a question gets its answer, announced in a polite log; a suggestion works too; the input is limited to 160 characters', () => {
  setup(); openChip();
  expect(screen.getByRole("textbox", { name: words.chipLabel })).toHaveAttribute('maxlength', '160');
  fireEvent.click(screen.getByRole('button', { name: SUGGESTED[1] }));
  expect(screen.getByText(answer(SUGGESTED[1]).text)).toBeInTheDocument();
  expect(screen.getByRole('log')).toHaveAttribute('aria-live', 'polite');
});

test('text is shown as text, never as HTML', () => {
  setup(); openChip(); type('<img src=x onerror=alert(1)>');
  expect(screen.getByText('<img src=x onerror=alert(1)>')).toBeInTheDocument();
  expect(document.querySelector('.town img')).toBeNull();
});

test('typing w, a, s, d, space and arrows in the box never steers the scooter', () => {
  const scene = setup(); ride('Experience'); openChip();
  const box = screen.getByRole("textbox", { name: words.chipLabel });
  for (const key of ['w', 'a', 's', 'd', ' ', 'ArrowUp', 'ArrowLeft']) fireEvent.keyDown(box, { key });
  tick(30);
  const last = (scene.draw as ReturnType<typeof vi.fn>).mock.calls.at(-1)![0];
  expect(Math.abs(last.rider.speed)).toBeLessThan(0.5);
  expect(screen.getByRole('region', { name: words.chipHeading })).toBeInTheDocument();
});

test('an answer with a place offers "Ride to ...", which rides there and closes the chat', () => {
  setup(); openChip(); type('Tell me about the IEEE paper');
  fireEvent.click(screen.getByRole('button', { name: words.rideTo('Greener routes') }));
  expect(screen.queryByRole('region', { name: words.chipHeading })).toBeNull();
  tick(1500, 16);
  expect(screen.getByRole('region', { name: 'Greener routes' })).toBeInTheDocument();
});

test('one panel at a time: the chat closes a card, and arriving or steering closes the chat', () => {
  setup(); ride('Experience');
  expect(screen.getByRole('region', { name: 'Experience' })).toBeInTheDocument();
  openChip();
  expect(screen.queryByRole('region', { name: 'Experience' })).toBeNull();
  expect(chat()).toBeInTheDocument();
  ride('Clayworks AI');
  expect(screen.queryByRole('region', { name: words.chipHeading })).toBeNull();
  openChip();
  fireEvent.keyDown(window, { key: 'ArrowUp' }); tick(5); fireEvent.keyUp(window, { key: 'ArrowUp' });
  expect(screen.queryByRole('region', { name: words.chipHeading })).toBeNull();
});

test('Escape closes the chat and puts the focus back on Ask Chip; the conversation is still there when it opens again', () => {
  setup(); openChip(); type('hi');
  fireEvent.keyDown(screen.getByRole("textbox", { name: words.chipLabel }), { key: 'Escape' });
  expect(screen.queryByRole('region', { name: words.chipHeading })).toBeNull();
  expect(screen.getByRole('button', { name: words.askChip })).toHaveFocus();
  openChip();
  expect(screen.getByText(answer('hi').text)).toBeInTheDocument();
});

test('Chip on the scooter opens the chat when tapped', () => {
  const scene = setup(() => 'chip');
  const canvas = document.querySelector('canvas')!;
  fireEvent.pointerDown(canvas, { pointerId: 1, clientX: 10, clientY: 10 }); fireEvent.pointerUp(canvas, { pointerId: 1, clientX: 10, clientY: 10 });
  expect(scene.pick).toHaveBeenCalled();
  expect(chat()).toBeInTheDocument();
});

test('on a touch screen the focus goes to the heading', () => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('pointer: coarse'), media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }));
  setup(); openChip();
  expect(screen.getByRole('heading', { name: words.chipHeading })).toHaveFocus();
});

test('suggestions already asked disappear, the small print only shows before the first question, and the label is a placeholder', () => {
  setup(); openChip();
  expect(screen.getByRole('textbox', { name: words.chipLabel })).toHaveAttribute('placeholder', words.chipLabel);
  fireEvent.click(screen.getByRole('button', { name: SUGGESTED[0] }));
  expect(screen.queryByText(words.chipSmall)).toBeNull();
  expect(screen.queryByRole('button', { name: SUGGESTED[0] })).toBeNull();
  expect(screen.getByRole('button', { name: SUGGESTED[1] })).toBeInTheDocument();
});
