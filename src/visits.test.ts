import { countVisits } from './visits';

const scripts = (d: Document) => [...d.querySelectorAll('script[src*="cloudflareinsights"]')] as HTMLScriptElement[];
const fresh = () => document.implementation.createHTMLDocument('t');

test('on the live address one beacon script is added, with the exact token and spa off', () => {
  const d = fresh(); countVisits('hrishikgupta.github.io', d);
  const [s] = scripts(d); expect(scripts(d)).toHaveLength(1);
  expect(s.type).toBe('module'); expect(s.src).toBe('https://static.cloudflareinsights.com/beacon.min.js');
  expect(JSON.parse(s.getAttribute('data-cf-beacon')!)).toEqual({ token: 'dbccace534184a99b4e2c9bf9db73851', spa: false });
});
test('nothing is added on localhost or any other host', () => {
  for (const host of ['localhost', '127.0.0.1', 'example.com', 'hrishikgupta.github.io.evil.com', '']) { const d = fresh(); countVisits(host, d); expect(scripts(d)).toHaveLength(0); }
});
test('calling twice adds one script', () => { const d = fresh(); countVisits('hrishikgupta.github.io', d); countVisits('hrishikgupta.github.io', d); expect(scripts(d)).toHaveLength(1); });
test('a blocked script leaves the page as it was, and never throws', () => {
  const d = fresh(), before = d.documentElement.outerHTML; countVisits('hrishikgupta.github.io', d);
  expect(() => scripts(d)[0].dispatchEvent(new Event('error'))).not.toThrow();
  expect(d.documentElement.outerHTML).toBe(before);
});
test('a broken document does not make it throw', () => { expect(() => countVisits('hrishikgupta.github.io', {} as Document)).not.toThrow(); });
