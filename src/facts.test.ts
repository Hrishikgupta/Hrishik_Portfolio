import { person, jobs, places, resumeUrl } from './facts';

const ids = places.map(p => p.id);
test('nine places, each once', () => { expect(ids).toHaveLength(9); expect(new Set(ids).size).toBe(9); });
test('every place has a question and a result', () => { for (const p of places) { expect(p.question).not.toBe(''); expect(p.result).not.toBe(''); } });
test('private projects have no links', () => { for (const id of ['jarvis', 'guardian', 'clayworks', 'experience']) expect(places.find(p => p.id === id)!.links).toEqual([]); });
test('links are https', () => { for (const l of places.flatMap(p => p.links)) expect(l.href).toMatch(/^https:\/\//); });
test('the resume is the file in public/, under the site address', () => { expect(resumeUrl).toBe(import.meta.env.BASE_URL + 'Hrishik_Resume.pdf'); });
test('no phone number and no percentages in jobs', () => { const t = JSON.stringify({ person, jobs }); expect(t).not.toMatch(/\+91|\d{10}/); expect(JSON.stringify(jobs)).not.toMatch(/%/); });
