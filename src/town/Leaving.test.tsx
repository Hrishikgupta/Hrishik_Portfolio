import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import App from '../App';
import * as mode from '../town-mode';

// The town module is replaced by a stub that can be slow or can fail to load.
const state = vi.hoisted(() => ({ delay: 0, fail: false }));
vi.mock('./Town', async () => {
  if (state.fail) throw new Error('download failed');
  if (state.delay) await new Promise(r => setTimeout(r, state.delay));
  return { default: ({ onClose }: { onClose: (to?: string) => void }) => <div role="dialog" aria-label="town"><button onClick={() => onClose('experience')}>list</button></div> };
});
beforeEach(async () => {
  state.delay = 0; state.fail = false;
  vi.resetModules();
  vi.spyOn(mode, 'readDevice').mockReturnValue({ webgl: true, reducedMotion: false, saveData: false, connection: null, memoryGb: null });
  history.replaceState(null, '', '/');
  await new Promise(r => setTimeout(r, 60)); // let any history movement from the previous test settle
});
afterEach(() => vi.restoreAllMocks());
const boot = async () => { render(<App />); await act(async () => {}); };
const start = async () => { await boot(); fireEvent.click(screen.getByRole('button', { name: 'Start riding' })); };
const gone = () => waitFor(() => expect(screen.queryByRole('dialog', { name: 'town' })).toBeNull());

test('a download that fails closes the town, shows the note, and leaves the whole page', async () => {
  state.fail = true;
  await start();
  await waitFor(() => expect(screen.getByText(/could not open on this device/)).toBeInTheDocument());
  expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'See my work' })).toBeInTheDocument();
  await waitFor(() => expect(document.querySelector('[inert]')).toBeNull());
});

test('a slow download shows the loading view at once, with Read as a list', async () => {
  state.delay = 400;
  await start();
  expect(screen.getByText('Getting the scooter ready')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Read as a list' }));
  await waitFor(() => expect(screen.queryByText('Getting the scooter ready')).toBeNull());
  await waitFor(() => expect(location.hash).toBe('#experience'));
});

test('opening a link that ends in #town shows the normal page, and Back and Read as a list still close the town', async () => {
  history.replaceState(null, '', '/#town');
  await boot();
  expect(location.hash).toBe('');
  expect(screen.queryByRole('dialog', { name: 'town' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Start riding' })); await screen.findByRole('dialog', { name: 'town' });
  await act(async () => { history.back(); }); await gone();
  fireEvent.click(screen.getByRole('button', { name: 'Start riding' })); await screen.findByRole('dialog', { name: 'town' });
  fireEvent.click(screen.getByText('list')); await gone();
});

test('Forward after Back does not leave #town in the address or open the town', async () => {
  await start(); await screen.findByRole('dialog', { name: 'town' });
  await act(async () => { history.back(); }); await gone();
  await act(async () => { history.forward(); await new Promise(r => setTimeout(r, 50)); });
  expect(screen.queryByRole('dialog', { name: 'town' })).toBeNull();
  expect(location.hash).not.toBe('#town');
});

test('after leaving, focus is back on the button that opened the town', async () => {
  render(<App />); await act(async () => {});
  const btn = screen.getByRole('button', { name: 'Start riding' }); btn.focus(); fireEvent.click(btn);
  await screen.findByRole('dialog', { name: 'town' });
  await act(async () => { history.back(); }); await gone();
  await waitFor(() => expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Start riding' })));
});
