import { render } from './entry-server';
import { person, places, jobs } from './facts';

test('server render contains the content', () => {
  const html = render();
  expect(html).toContain(person.name);
  expect(html).toContain(person.email);
  for (const p of places) expect(html).toContain(p.result);
  for (const j of jobs) for (const t of j.points) expect(html).toContain(t);
});
