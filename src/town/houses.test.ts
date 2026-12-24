import { Batcher, seeded } from './batch';
import { buildStreets } from './houses';
import { isRoad } from './layout';

const town = () => { const b = new Batcher(); const folk = buildStreets(b, seeded(5)); return { b, folk }; };

test('the town is the same every time', () => {
  const a = town(), c = town();
  expect(a.b.parts.length).toBe(c.b.parts.length); expect(a.b.parts[200]).toEqual(c.b.parts[200]);
});
test('no building stands on a road', () => {
  const { b } = town();
  const inTown = b.solids.filter(s => Math.max(Math.abs(s.minX), Math.abs(s.maxX), Math.abs(s.minZ), Math.abs(s.maxZ)) < 40);
  expect(inTown.length).toBeGreaterThan(20);
  for (const s of inTown) for (const x of [s.minX + 0.01, (s.minX + s.maxX) / 2, s.maxX - 0.01]) for (const z of [s.minZ + 0.01, (s.minZ + s.maxZ) / 2, s.maxZ - 0.01]) expect(isRoad(x, z), `${x},${z}`).toBe(false);
});
test('about thirty neighbours, on the pavement beside a road and never inside a building', () => {
  const { b, folk } = town(); expect(folk).toHaveLength(30);
  for (const f of folk) {
    expect(Math.abs(f.x) < 41 && Math.abs(f.z) < 41).toBe(true);
    for (const s of b.solids) expect(f.x > s.minX - 0.3 && f.x < s.maxX + 0.3 && f.z > s.minZ - 0.3 && f.z < s.maxZ + 0.3, `${f.x},${f.z}`).toBe(false);
  }
});
