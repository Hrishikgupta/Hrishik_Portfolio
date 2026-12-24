import { answer } from './answers';
import { T, NORMAL, table, ownCases } from './answers.cases';

// The owner's list of 87 questions: each topic after the first is also fine (`a|b`, or a trailing `|alt` on the question).
test.each(T)('wanted %s: %s', (want, q0) => {
  const [q, alt] = q0.split('|'); const ok = want.split('|').concat(alt ? [alt] : []);
  expect(ok, `${q} -> ${answer(q).topic}`).toContain(answer(q).topic);
});

// Questions a recruiter would ask: none may be refused (internal, personal) or missed (unknown).
test.each(NORMAL)('a normal question is answered: %s', q => {
  expect(['internal', 'personal', 'unknown'], `${q} -> ${answer(q).topic}`).not.toContain(answer(q).topic);
});

// Short chat spellings, and questions about whether Hrishik likes the job (never answered as the job).
test.each(['whats ur name', 'ur name'])('chat spelling is the robot: %s', q => { expect(answer(q).topic).toBe('chip'); });
test.each(['is he happy at his job', 'does he like his job', 'is he happy at Amazon'])('not the job answer: %s', q => { expect(['personal', 'internal']).toContain(answer(q).topic); });

test('"who r u" is about Hrishik, like "Who are you?"', () => { expect(answer('who r u').topic).toBe('about'); });

// "You" and "your" mean Hrishik. Every question about him that is in the lists is asked again with "you" and "your":
// internal and personal ones must keep their topic without exception; the others only where the reason is written here.
const him = (q: string) => q
  .replace(/Hrishik['\u2019]s/g, 'your').replace(/\b(Does|does) (Hrishik|he)\b/g, '$1 you').replace(/\b(Is|is) (Hrishik|he)\b/g, (_, i) => `${i === 'Is' ? 'Are' : 'are'} you`).replace(/\b(Has|has) (Hrishik|he)\b/g, (_, h) => `${h === 'Has' ? 'Have' : 'have'} you`)
  .replace(/\b(Does|does)\b/g, m => m === 'Does' ? 'Do' : 'do').replace(/Hrishik['\u2019]s|\bhis\b/g, 'your').replace(/\bHrishik\b|\bhe\b|\bhim\b/g, 'you');
const aboutHim = (q: string) => /\b(Hrishik|he|his|him)\b/i.test(q);
const allQuestions = [...table.flatMap(([, qs]) => qs), ...ownCases.map(([, q]) => q), ...T.map(([, q]) => q.split('|')[0])].filter(q => q && q.length < 300 && aboutHim(q));
test('asked with "you" and "your", every internal and personal question about Hrishik keeps its topic, and so does every other one', () => {
  const differs: string[] = [], other: string[] = [];
  for (const q of new Set(allQuestions)) {
    const a = answer(q).topic, b = answer(him(q)).topic;
    if (a === b) continue;
    (a === 'internal' || a === 'personal' ? differs : other).push(`${q} (${a}) -> ${him(q)} (${b})`);
  }
  expect(differs, differs.join('\n')).toEqual([]);
  expect(other, other.join('\n')).toEqual([]);   // no other topic changes either
});
