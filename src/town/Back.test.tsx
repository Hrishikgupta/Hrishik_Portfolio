import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { vi } from 'vitest';
import App from '../App';
import * as mode from '../town-mode';

vi.mock('./Town', () => ({ default: ({ onClose, onFail }: { onClose: (to?: string) => void; onFail: () => void }) => <div role="dialog" aria-label="town"><button onClick={() => onClose('experience')}>list</button><button onClick={onFail}>break</button></div> }));
beforeEach(() => { vi.spyOn(mode, 'readDevice').mockReturnValue({ webgl: true, reducedMotion: false, saveData: false, connection: null, memoryGb: null }); history.replaceState(null, '', '/'); });
afterEach(() => vi.restoreAllMocks());
const start = async () => { render(<App />); await act(async () => {}); fireEvent.click(screen.getByRole('button', { name: 'Start riding' })); await act(async () => {}); };

test('Start riding opens the town, makes the page inert and adds #town; Back closes it', async () => {
  await start();
  expect(screen.getByRole('dialog', { name: 'town' })).toBeInTheDocument();
  expect(location.hash).toBe('#town');
  expect(document.querySelector('[inert]')).not.toBeNull();
  await act(async () => { history.back(); await new Promise(r => setTimeout(r, 30)); });
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'town' })).toBeNull());
  expect(document.querySelector('[inert]')).toBeNull();
});

test('Read as a list closes the town and lands on Experience', async () => {
  await start();
  await act(async () => { fireEvent.click(screen.getByText('list')); await new Promise(r => setTimeout(r, 30)); });
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'town' })).toBeNull());
  await waitFor(() => expect(location.hash).toBe('#experience'));
});

test('a failure closes the town and shows the note; the page stays usable', async () => {
  await start();
  await act(async () => { fireEvent.click(screen.getByText('break')); await new Promise(r => setTimeout(r, 30)); });
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'town' })).toBeNull());
  expect(screen.getByText('The town could not open on this device. Everything is on this page instead.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: "See my work" })).toBeInTheDocument();
});
