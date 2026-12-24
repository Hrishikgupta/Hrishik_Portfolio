import { act, fireEvent, render, screen } from '@testing-library/react';
import { vi } from 'vitest';
import { FirstScreen } from './FirstScreen';
import * as mode from '../town-mode';

const dev = (m: 'offer' | 'quiet' | 'none') => vi.spyOn(mode, 'readDevice').mockReturnValue({ webgl: m !== 'none', reducedMotion: m === 'quiet', saveData: false, connection: null, memoryGb: null });
const loads = vi.hoisted(() => ({ n: 0 }));
vi.mock('../town/Town', () => { loads.n++; return { default: () => null }; });
afterEach(() => vi.restoreAllMocks());
const settle = async () => { vi.useFakeTimers(); await act(async () => { await vi.advanceTimersByTimeAsync(2000); }); vi.useRealTimers(); }; // the device check waits until the page is quiet
const show = async () => { render(<FirstScreen onRide={() => {}} />); await act(async () => {}); };

test('offer: Start riding and See my work, with the hint', async () => {
  dev('offer'); await show();
  expect(screen.getByRole('button', { name: 'Start riding' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'See my work' })).toBeInTheDocument();
  expect(screen.queryByRole('link', { name: "Let's talk" })).toBeNull();
  expect(screen.getByText('My town is still asleep. Hop on and help me wake it up!')).toBeInTheDocument();
});
test('quiet: today\'s buttons plus Try the town anyway', async () => {
  dev('quiet'); await show();
  expect(screen.getByRole('link', { name: 'See my work' })).toBeInTheDocument();
  expect(screen.getByRole('link', { name: "Let's talk" })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Try the town anyway' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Start riding' })).toBeNull();
});
test('none: nothing changes', async () => {
  dev('none'); await show();
  expect(screen.getByRole('link', { name: "Let's talk" })).toBeInTheDocument();
  expect(screen.queryByRole('button')).toBeNull();
});

test('the button is there as soon as scripts run, and the town starts downloading when it is pointed at', async () => {
  dev('offer'); await show();
  expect(screen.getByRole('button', { name: 'Start riding' })).toBeInTheDocument();
  expect(loads.n).toBe(0);
  fireEvent.pointerEnter(screen.getByRole('button', { name: 'Start riding' })); await act(async () => {});
  expect(loads.n).toBe(1);
});
