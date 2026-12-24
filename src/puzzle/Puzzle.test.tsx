import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Puzzle } from './Puzzle';
import { makeTown, averageWalk, START_CARTS } from './logic';

const map = () => screen.getByRole('application');
const corner = () => Number(/Corner (\d+)/.exec(screen.getByText(/^Corner \d+$/).textContent!)![1]);

async function goTo(user: ReturnType<typeof userEvent.setup>, target: number) {
  map().focus();
  const tc = target % 10, tr = Math.floor(target / 10);
  for (let guard = 0; guard < 30 && corner() !== target; guard++) {
    const c = corner(), cc = c % 10, cr = Math.floor(c / 10);
    await user.keyboard(cc < tc ? '{ArrowRight}' : cc > tc ? '{ArrowLeft}' : cr < tr ? '{ArrowDown}' : '{ArrowUp}');
  }
  expect(corner()).toBe(target);
}

test('starts with 3.2 and a hidden best', () => {
  render(<Puzzle />);
  expect(screen.getByText('3.2')).toBeInTheDocument();
  expect(screen.getByText('?')).toBeInTheDocument();
});

test('Show the best shows 2.1', async () => {
  const user = userEvent.setup(); render(<Puzzle />);
  await user.click(screen.getByRole('button', { name: 'Show the best' }));
  expect(await screen.findByText('2.1')).toBeInTheDocument();
});

test('with a cart picked up, Show the best asks for all three and hides the best', async () => {
  const user = userEvent.setup(); render(<Puzzle />);
  await goTo(user, 12); await user.keyboard('{Enter}');
  await user.click(screen.getByRole('button', { name: 'Show the best' }));
  expect(screen.getByText('Place all three carts first.')).toBeInTheDocument();
  expect(screen.getByText('?')).toBeInTheDocument();
});

test('Try again returns to 3.2', async () => {
  const user = userEvent.setup(); render(<Puzzle />);
  await goTo(user, 12); await user.keyboard('{Enter}');
  expect(screen.queryByText('3.2')).toBeNull();
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(screen.getByText('3.2')).toBeInTheDocument();
});

test('New town changes the town and hides the best', async () => {
  const user = userEvent.setup(); render(<Puzzle />);
  await user.click(screen.getByRole('button', { name: 'Show the best' }));
  await screen.findByText('2.1');
  await user.click(screen.getByRole('button', { name: 'New town' }));
  const t = makeTown(8);
  expect(screen.getByText(averageWalk(t.distances, START_CARTS)!.toFixed(1))).toBeInTheDocument();
  expect(screen.getByText('?')).toBeInTheDocument();
  expect(screen.queryByText('2.1')).toBeNull();
});

test('placing carts at 21, 25 and 58 with the keyboard finds the best answer', async () => {
  const user = userEvent.setup(); render(<Puzzle />);
  for (const c of [21, 25, 58]) { await goTo(user, c); await user.keyboard('{Enter}'); }
  await user.click(screen.getByRole('button', { name: 'Show the best' }));
  expect(await screen.findByText('You found the best answer. Nicely done.')).toBeInTheDocument();
});

test('arrow keys do not scroll the page, but Tab is left alone', async () => {
  const user = userEvent.setup(); render(<Puzzle />);
  map().focus();
  const down = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
  map().dispatchEvent(down); expect(down.defaultPrevented).toBe(true);
  const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
  map().dispatchEvent(tab); expect(tab.defaultPrevented).toBe(false);
  await user.tab();
  expect(map()).not.toHaveFocus();
});

test('moving a cart while the answer is pending cancels that answer', async () => {
  const { fireEvent } = await import('@testing-library/react');
  render(<Puzzle />);
  fireEvent.click(screen.getByRole('button', { name: /Show the best/ }));
  fireEvent.keyDown(map(), { key: 'Enter' }); // moves a cart
  await new Promise(r => setTimeout(r, 150));
  expect(screen.getByText('?')).toBeInTheDocument();
  expect(screen.queryByText(/minutes away|Nicely done|Working/)).toBeNull();
  expect(screen.getByRole('button', { name: 'Show the best' })).toBeEnabled();
});
