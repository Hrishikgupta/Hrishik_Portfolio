import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { vi } from 'vitest';
import Town from './Town';
import { milestones, person, places } from '../facts';
import { words } from './words';
import type { TownScene } from './scene';

let queue: ((t: number) => void)[] = [];
let now = 0;
beforeEach(() => { queue = []; now = 0; vi.stubGlobal('requestAnimationFrame', (cb: (t: number) => void) => { queue.push(cb); return queue.length; }); vi.stubGlobal('cancelAnimationFrame', () => { queue = []; }); });
afterEach(() => vi.unstubAllGlobals());
const tick = (frames = 1, ms = 50) => act(() => { for (let i = 0; i < frames; i++) { const q = queue; queue = []; now += ms; q.forEach(cb => cb(now)); } });
function setup(send = vi.fn(() => Promise.resolve())) {
  const scene = { draw: vi.fn(), cameraYaw: () => 0, pick: vi.fn(() => null), resize: vi.fn(), lowerQuality: vi.fn(), dispose: vi.fn(), stats: () => ({ calls: 0, triangles: 0, geometries: 0, textures: 0 }) } as unknown as TownScene;
  render(<Town calm={false} onClose={vi.fn()} onFail={vi.fn()} create={() => scene} send={send} />);
  tick(2);
  return { scene, send };
}
const ride = (name: string) => { fireEvent.click(screen.getByRole('button', { name: new RegExp(name) })); tick(1500, 16); };
const card = (name: string) => screen.getByRole('region', { name });

test.each(places.map(p => [p.name, p] as const))('the %s card shows its facts, its links, and the result last', (name, p) => {
  setup(); ride(name);
  const c = card(name);
  expect(within(c).getByText(p.question)).toBeInTheDocument();
  if (p.id !== 'experience') for (const t of p.story) expect(within(c).getByText(t)).toBeInTheDocument();
  if (p.badge) expect(within(c).getByText(p.badge)).toBeInTheDocument();
  if (p.builtWith) expect(within(c).getByText(`Built with ${p.builtWith.join(', ')}.`)).toBeInTheDocument();
  for (const l of p.links) {
    const a = within(c).getByRole('link', { name: l.label });
    expect(a).toHaveAttribute('href', l.href);
    expect(a).toHaveAttribute('target', '_blank');
  }
  const last = [...c.querySelectorAll('p, li')].filter(e => e.textContent?.trim()).at(-1)!;
  expect(last).toHaveTextContent(p.result);
});

test('My story shows milestones 1, 3 and 5; Let\'s talk shows the email link', () => {
  setup(); ride('My story');
  for (const i of [0, 2, 4]) expect(within(card('My story')).getByText(milestones[i])).toBeInTheDocument();
  expect(within(card('My story')).queryByText(milestones[1])).toBeNull();
  ride("Let's talk");
  expect(within(card("Let's talk")).getByRole('link', { name: person.email })).toHaveAttribute('href', `mailto:${person.email}`);
});

test('the message form opens in a dialog and keeps what was typed after it is closed and opened again', () => {
  const { scene } = setup(); ride("Let's talk");
  fireEvent.click(screen.getByRole('button', { name: words.writeMessage }));
  const box = screen.getByLabelText('Message') as HTMLTextAreaElement;
  fireEvent.change(box, { target: { value: 'A long message, half written' } });
  const before = (scene.draw as ReturnType<typeof vi.fn>).mock.calls.length;
  for (const key of ['w', 'a', 's', 'd', ' ', 'ArrowUp']) fireEvent.keyDown(box, { key });
  tick(20);
  expect((scene.draw as ReturnType<typeof vi.fn>).mock.calls.length).toBe(before); // the town rests, and nothing steered
  fireEvent.click(within(document.querySelector('dialog.town-message') as HTMLElement).getByRole('button', { name: words.close }));
  fireEvent.click(screen.getByRole('button', { name: words.writeMessage }));
  expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toBe('A long message, half written');
});

test('a failed send from the town shows the failure and keeps the message', async () => {
  const send = vi.fn(() => Promise.reject(new Error('no')));
  setup(send); ride("Let's talk");
  fireEvent.click(screen.getByRole('button', { name: words.writeMessage }));
  fireEvent.change(screen.getByLabelText('Your name'), { target: { value: 'Asha' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'asha@example.com' } });
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: 'Hello there' } });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Send message' })); });
  expect(screen.getByText(new RegExp(`Please email me at ${person.email}`))).toBeInTheDocument();
  expect((screen.getByLabelText('Message') as HTMLTextAreaElement).value).toBe('Hello there');
});

test('the end sign appears once, only after the ninth card is closed, and both buttons work', () => {
  setup();
  for (const p of places.slice(0, 8)) ride(p.name);
  expect(screen.queryByText(words.endText)).toBeNull();
  ride(places[8].name);
  expect(screen.getByText('9 of 9 awake')).toBeInTheDocument();
  expect(screen.queryByText(words.endText)).toBeNull();           // its card is still open
  fireEvent.click(within(card(places[8].name)).getByRole('button', { name: words.close }));
  expect(screen.getByRole('heading', { name: words.endHeading })).toBeInTheDocument();
  expect(screen.getByText(words.endText)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: words.keepRiding }));
  expect(screen.queryByText(words.endText)).toBeNull();
  ride('Experience'); fireEvent.click(within(card('Experience')).getByRole('button', { name: words.close }));
  expect(screen.queryByText(words.endText)).toBeNull();           // only once
});

test('Say hello rides to Let\'s talk and opens its card, also when already there', () => {
  setup();
  for (const p of places.filter(p => p.id !== 'talk')) ride(p.name);
  ride("Let's talk"); fireEvent.click(within(card("Let's talk")).getByRole('button', { name: words.close }));
  fireEvent.click(screen.getByRole('button', { name: words.sayHello })); tick(300, 16);
  expect(screen.queryByText(words.endText)).toBeNull();
  expect(card("Let's talk")).toBeInTheDocument();
});

test('the end sign takes focus, hides the good-morning message, and Escape closes it and returns focus to a place button', () => {
  setup();
  for (const p of places) ride(p.name);
  fireEvent.click(within(card(places[8].name)).getByRole('button', { name: words.close }));
  const head = screen.getByRole('heading', { name: words.endHeading });
  expect(head).toHaveFocus();
  expect(document.querySelector('.town-tip')).toHaveClass('gone');
  fireEvent.keyDown(window, { key: 'Escape' });
  expect(screen.queryByText(words.endText)).toBeNull();
  expect(document.activeElement).toHaveAttribute('data-place');
});

test('steering or riding to another place closes the end sign', () => {
  setup();
  for (const p of places) ride(p.name);
  fireEvent.click(within(card(places[8].name)).getByRole('button', { name: words.close }));
  fireEvent.keyDown(window, { key: 'ArrowUp' }); tick(3);
  fireEvent.keyUp(window, { key: 'ArrowUp' });
  expect(screen.queryByText(words.endText)).toBeNull();
});

test('the message dialog has a heading and a Close button in one row', () => {
  setup(); ride("Let's talk");
  fireEvent.click(screen.getByRole('button', { name: words.writeMessage }));
  const head = document.querySelector('.town-message-head')!;
  expect(within(head as HTMLElement).getByRole('heading', { name: words.writeMessage })).toBeInTheDocument();
  expect(within(head as HTMLElement).getByRole('button', { name: words.close })).toBeInTheDocument();
});
