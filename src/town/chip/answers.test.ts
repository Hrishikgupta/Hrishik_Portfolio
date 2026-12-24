import { readFileSync } from 'node:fs';
import { answer } from './answers';
import { TOWN_PLACES } from '../layout';

import { table, ownCases } from './answers.cases';
const cases = table.flatMap(([topic, qs]) => qs.map(q => [topic, q] as const));

test.each(cases)('%s: %s', (topic, q) => {
  for (const v of [q, q.toUpperCase(), q.toLowerCase(), q.replace(/[?!.,']/g, '')]) expect(answer(v).topic, v.slice(0, 60)).toBe(topic);
});

// Wordings of my own, found by trying: Amazon and personal questions must never get a different answer by mistake.
test.each(ownCases)('my own wording, %s: %s', (topic, q) => { expect(answer(q).topic).toBe(topic); });

test('an answer about Amazon never comes from a topic other than job or internal', () => {
  const qs = ['amazon', 'Amazon sales', 'Hrishik at Amazon', 'what is amazon', 'Amazon Now', 'work at amazon', 'amazon java', 'amazon hackathon', 'amazon email', 'amazon project', 'amazon paper'];
  for (const q of qs) expect(['job', 'internal'], q).toContain(answer(q).topic);
});

test('rides: internal goes to Experience, unknown to the post box; every ride is a real place', () => {
  expect(answer('Amazon sales').ride).toBe('experience');
  expect(answer('asdf').ride).toBe('talk');
  const ids = TOWN_PLACES.map(p => p.id as string);
  for (const [, q] of cases) { const r = answer(q).ride; if (r) expect(ids).toContain(r); }
});

test('never throws, whatever the input', () => {
  for (const v of [undefined, null, 5, {}, [], '\u0000', '😀'.repeat(100), 'ä'.repeat(300)]) expect(() => answer(v as never)).not.toThrow();
});

test('every number in every answer is in facts.ts, and no answer says he, she, his, her or him', () => {
  const facts = readFileSync('src/facts.ts', 'utf8');
  const seen = new Set<string>();
  for (const [, q] of [...cases, ...ownCases.map(([t, x]) => [t, x] as const)]) {
    const a = answer(q); if (seen.has(a.topic)) continue; seen.add(a.topic);
    for (const n of a.text.match(/\d[\d.,]*\d|\d/g) ?? []) expect(facts, `${a.topic}: ${n}`).toContain(n);
    expect(a.text, a.topic).not.toMatch(/\b(he|she|his|her|him)\b/i);
  }
  expect(seen.size).toBe(24);
});
