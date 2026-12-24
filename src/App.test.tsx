import { render, screen } from '@testing-library/react';
import App from './App';
import { person, places, jobs, moreProjects } from './facts';

const sees = (t: string) => expect(screen.getAllByText(t).length).toBeGreaterThan(0);
test('first screen shows name, line and all proof', () => { render(<App />); expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(person.name); sees(person.line); for (const p of person.proof) { sees(p.big); sees(p.small); } });
test('every place is a section showing its question and result', () => { const { container } = render(<App />); for (const p of places) { const s = container.querySelector(`section#${p.id}`)!; expect(s).toHaveTextContent(p.question); expect(s).toHaveTextContent(p.result); } });
test('every job and point is shown', () => { render(<App />); for (const j of jobs) for (const t of j.points) sees(t); });
test('a Resume link opens the file in a new tab, and there is no riding button yet', () => {
  render(<App />);
  const link = screen.getByRole('link', { name: /resume/i });
  expect(link).toHaveAttribute('href', expect.stringMatching(/Hrishik_Resume\.pdf$/)); expect(link).toHaveAttribute('target', '_blank'); expect(link.getAttribute('rel')).toContain('noopener');
  expect(screen.queryByRole('link', { name: /start riding/i })).toBeNull(); expect(screen.queryByRole('button', { name: /start riding/i })).toBeNull();
});

test('all eight additional projects are shown with their tools', () => {
  render(<App />);
  expect(moreProjects).toHaveLength(8);
  expect(screen.getByRole('heading', { name: 'Additional projects' })).toBeInTheDocument();
  for (const m of moreProjects) { sees(m.name); sees(m.text); sees(m.tools); }
});
test('the words "side project" appear nowhere', () => {
  const { container } = render(<App />);
  expect(container.textContent).not.toMatch(/side project/i);
});
