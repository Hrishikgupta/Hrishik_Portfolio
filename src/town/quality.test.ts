import { watchFrames } from './quality';
import type { QualityAdvice } from './quality';

function feed(w: ReturnType<typeof watchFrames>, seconds: number, frame: number): QualityAdvice[] {
  const out: QualityAdvice[] = []; const n = Math.round(seconds / frame);
  for (let i = 0; i < n; i++) out.push(w(frame));
  return out;
}
const count = (a: QualityAdvice[], v: QualityAdvice) => a.filter(x => x === v).length;

test('60 fps for 10 seconds is ok', () => { expect(new Set(feed(watchFrames(), 10, 1 / 60))).toEqual(new Set(['ok'])); });
test('below 24 fps for 3 seconds gives lower once', () => { const a = feed(watchFrames(), 3.2, 0.05); expect(count(a, 'lower')).toBe(1); expect(count(a, 'offer-list')).toBe(0); });
test('still below for 3 more seconds gives offer-list once, never again', () => {
  const w = watchFrames(); const a = feed(w, 3.2, 0.05).concat(feed(w, 3.2, 0.05), feed(w, 30, 0.05));
  expect(count(a, 'lower')).toBe(1); expect(count(a, 'offer-list')).toBe(1);
});
test('recovering after lower means no offer', () => {
  const w = watchFrames(); const a = feed(w, 3.2, 0.05).concat(feed(w, 2, 1 / 60), feed(w, 2.5, 0.05), feed(w, 10, 1 / 60));
  expect(count(a, 'offer-list')).toBe(0);
});
test('a single frame over half a second is ignored and restarts the count', () => {
  const w = watchFrames(); const a: QualityAdvice[] = [];
  a.push(...feed(w, 2.5, 0.05)); a.push(w(0.8)); a.push(...feed(w, 2.5, 0.05));
  expect(count(a, 'lower')).toBe(0);
  a.push(...feed(w, 1.5, 0.05)); expect(count(a, 'lower')).toBe(1);
});
test('one slow second between fast ones is ok', () => {
  const w = watchFrames(); const a = feed(w, 5, 1 / 60).concat(feed(w, 1, 0.05), feed(w, 5, 1 / 60));
  expect(new Set(a)).toEqual(new Set(['ok']));
});

test('a hidden tab coming back is one long frame and counts as nothing', () => {
  const w = watchFrames(); const a = feed(w, 3, 1 / 60); a.push(w(30)); a.push(...feed(w, 20, 1 / 60));
  expect(new Set(a)).toEqual(new Set(['ok']));
});
test('two long frames in a row are still ignored', () => {
  const w = watchFrames(); const a = [w(0.8), w(0.8), ...feed(w, 20, 1 / 60)];
  expect(new Set(a)).toEqual(new Set(['ok']));
});
test('when every frame is over half a second, three in a row count as slow: lower, then offer-list, once each', () => {
  const w = watchFrames(); const a = feed(w, 60, 0.7);
  expect(count(a, 'lower')).toBe(1); expect(count(a, 'offer-list')).toBe(1);
  expect(a.indexOf('lower')).toBeLessThan(a.indexOf('offer-list'));
});
