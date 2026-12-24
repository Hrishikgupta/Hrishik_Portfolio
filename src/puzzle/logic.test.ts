import { makeTown, averageWalk, bestThree } from './logic';

test('first town never changes', () => { const t = makeTown(7); expect(t.homes).toHaveLength(60); expect(t.distances).toHaveLength(80); expect(t.parks).toEqual([34, 45]); expect(bestThree(t.distances)).toEqual([21, 25, 58]); });
test('scores of the first town', () => { const d = makeTown(7).distances; expect(averageWalk(d, [21, 25, 58])!).toBeCloseTo(2.1271, 3); expect(averageWalk(d, [12, 37, 64])!).toBeCloseTo(3.1829, 3); });
test('a town worked out by hand', () => { // corners 0..4 on a line, homes at 0, 1, 3, 4: three carts leave one home one block away
  const d = [0, 1, 2, 3, 4].map(c => [0, 1, 3, 4].map(h => Math.abs(c - h))); expect(averageWalk(d, bestThree(d))).toBeCloseTo(1.25 / 4, 6); });
test('each home uses its nearest cart', () => { expect(averageWalk([[0, 4], [4, 0]], [0, 1])).toBe(0); expect(averageWalk([[0, 4], [4, 0]], [0])).toBeCloseTo(2.5, 6); });
test('no carts means no score', () => { expect(averageWalk([[1]], [])).toBeNull(); });
test('nothing random beats the best', () => { const d = makeTown(8).distances; const best = averageWalk(d, bestThree(d))!; for (let i = 0; i < 2000; i++) { const c = [i % 80, (i * 7 + 3) % 80, (i * 13 + 5) % 80]; expect(averageWalk(d, c)!).toBeGreaterThanOrEqual(best - 1e-9); } });
