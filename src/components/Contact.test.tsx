import { render, screen, fireEvent, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Contact } from './Contact';
import { person } from '../facts';

const values = { name: 'Test Person', email: 'test@example.com', company: 'Example Co', message: 'Hello there' };

async function fill(user: ReturnType<typeof userEvent.setup>, v: Partial<typeof values> = values) {
  if (v.name) await user.type(screen.getByLabelText('Your name'), v.name);
  if (v.email) await user.type(screen.getByLabelText('Email'), v.email);
  if (v.company) await user.type(screen.getByLabelText('Company or role (optional)'), v.company);
  if (v.message) await user.type(screen.getByLabelText('Message'), v.message);
}
const submit = () => screen.getByRole('button', { name: 'Send message' });

test('a filled form sends once with the exact values', async () => {
  const send = vi.fn().mockResolvedValue(undefined); const user = userEvent.setup();
  render(<Contact send={send} />); await fill(user); await user.click(submit());
  expect(send).toHaveBeenCalledTimes(1); expect(send).toHaveBeenCalledWith(values);
  await screen.findByText('Thank you. Your message is on its way.');
});

test('two fast clicks still send once', async () => {
  let done!: () => void; const send = vi.fn(() => new Promise<void>(r => { done = r; })); const user = userEvent.setup();
  render(<Contact send={send} />); await fill(user);
  const b = submit(); fireEvent.click(b); fireEvent.click(b);
  expect(send).toHaveBeenCalledTimes(1); done();
  await screen.findByText('Thank you. Your message is on its way.');
});

test('empty name, wrong email or empty message shows a message beside the field and does not send', async () => {
  const send = vi.fn().mockResolvedValue(undefined); const user = userEvent.setup();
  render(<Contact send={send} />); await user.click(submit());
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Your name')).toHaveAccessibleDescription(/name/i);
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(/email/i);
  expect(screen.getByLabelText('Message')).toHaveAccessibleDescription(/message/i);
  await user.type(screen.getByLabelText('Your name'), 'A'); await user.type(screen.getByLabelText('Email'), 'not-an-email'); await user.type(screen.getByLabelText('Message'), 'Hi');
  await user.click(submit());
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
  expect(screen.getByLabelText('Your name')).not.toHaveAttribute('aria-invalid', 'true');
});

test('success clears the form', async () => {
  const send = vi.fn().mockResolvedValue(undefined); const user = userEvent.setup();
  render(<Contact send={send} />); await fill(user); await user.click(submit());
  await screen.findByText('Thank you. Your message is on its way.');
  for (const l of ['Your name', 'Email', 'Company or role (optional)', 'Message']) expect(screen.getByLabelText(l)).toHaveValue('');
});

test('failure shows the email fallback and keeps everything typed', async () => {
  const send = vi.fn().mockRejectedValue(new Error('no')); const user = userEvent.setup();
  render(<Contact send={send} />); await fill(user); await user.click(submit());
  await screen.findByText(`That did not send. Please email me at ${person.email}.`);
  expect(screen.getByLabelText('Your name')).toHaveValue(values.name);
  expect(screen.getByLabelText('Email')).toHaveValue(values.email);
  expect(screen.getByLabelText('Company or role (optional)')).toHaveValue(values.company);
  expect(screen.getByLabelText('Message')).toHaveValue(values.message);
  expect(submit()).toBeEnabled();
});

test('fields are read-only while sending, so late typing is never lost', async () => {
  let done!: () => void; const send = vi.fn(() => new Promise<void>(r => { done = r; })); const user = userEvent.setup();
  render(<Contact send={send} />); await fill(user); await user.click(submit());
  for (const l of ['Your name', 'Email', 'Company or role (optional)', 'Message']) expect(screen.getByLabelText(l)).toHaveAttribute('readonly');
  await user.type(screen.getByLabelText('Message'), ' more');
  expect(screen.getByLabelText('Message')).toHaveValue(values.message);
  done(); await screen.findByText('Thank you. Your message is on its way.');
  expect(screen.getByLabelText('Message')).not.toHaveAttribute('readonly');
});

test('editing after a failure or a success removes the old message', async () => {
  const send = vi.fn().mockRejectedValueOnce(new Error('no')).mockResolvedValue(undefined); const user = userEvent.setup();
  render(<Contact send={send} />); await fill(user); await user.click(submit());
  await screen.findByText(/That did not send/);
  await user.type(screen.getByLabelText('Message'), '!');
  expect(screen.queryByText(/That did not send/)).toBeNull();
  await user.click(submit()); await screen.findByText('Thank you. Your message is on its way.');
  await user.type(screen.getByLabelText('Your name'), 'N');
  expect(screen.queryByText('Thank you. Your message is on its way.')).toBeNull();
});

describe('no answer from the server', () => {
  beforeEach(() => { vi.useFakeTimers({ shouldAdvanceTime: true }); });
  afterEach(() => { vi.useRealTimers(); });
  const wait = (ms: number) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
  const TOO_LONG = `This is taking too long. Your message may not have been sent. Please email me at ${person.email}.`;

  test('after 15 seconds the form unlocks, keeps the text and says so', async () => {
    const send = vi.fn(() => new Promise<void>(() => {})); const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Contact send={send} />); await fill(user); await user.click(submit());
    await wait(14000); expect(screen.queryByText(TOO_LONG)).toBeNull(); expect(screen.getByLabelText('Message')).toHaveAttribute('readonly');
    await wait(1500);
    expect(screen.getByText(TOO_LONG)).toBeInTheDocument();
    expect(screen.getByLabelText('Message')).not.toHaveAttribute('readonly');
    expect(screen.getByLabelText('Message')).toHaveValue(values.message);
    expect(submit()).toBeEnabled();
  });

  test('a late answer never clears text typed since', async () => {
    let done!: () => void; const send = vi.fn(() => new Promise<void>(r => { done = r; })); const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Contact send={send} />); await fill(user); await user.click(submit());
    await wait(16000);
    await user.type(screen.getByLabelText('Message'), ' and more');
    await act(async () => { done(); });
    expect(screen.getByLabelText('Message')).toHaveValue(`${values.message} and more`);
    expect(screen.queryByText('Thank you. Your message is on its way.')).toBeNull();
  });

  test('a late success with nothing typed since clears the form and says thank you', async () => {
    let done!: () => void; const send = vi.fn(() => new Promise<void>(r => { done = r; })); const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<Contact send={send} />); await fill(user); await user.click(submit());
    await wait(16000); await act(async () => { done(); });
    expect(screen.getByText('Thank you. Your message is on its way.')).toBeInTheDocument();
    expect(screen.getByLabelText('Message')).toHaveValue('');
  });
});

test('a field error disappears as soon as that field is valid, the others stay', async () => {
  const send = vi.fn().mockResolvedValue(undefined); const user = userEvent.setup();
  render(<Contact send={send} />); await user.click(submit());
  expect(screen.getByText('Please enter your name.')).toBeInTheDocument();
  await user.type(screen.getByLabelText('Your name'), 'A');
  expect(screen.queryByText('Please enter your name.')).toBeNull();
  expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument();
  await user.type(screen.getByLabelText('Email'), 'a@b');
  expect(screen.getByText('Please enter a valid email address.')).toBeInTheDocument();
  await user.type(screen.getByLabelText('Email'), '.co');
  expect(screen.queryByText('Please enter a valid email address.')).toBeNull();
  expect(screen.getByLabelText('Email')).not.toHaveAttribute('aria-invalid');
  expect(screen.getByText('Please write a message.')).toBeInTheDocument();
});
