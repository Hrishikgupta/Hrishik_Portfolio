import { places } from '../facts';
import { BLOCKS, LANES, START, TOWN_PLACES, isRoad } from './layout';

test('the start and every stop are on a road', () => {
  expect(isRoad(START.x, START.z)).toBe(true);
  for (const p of TOWN_PLACES) expect(isRoad(p.stop.x, p.stop.z)).toBe(true);
});
test('block centres and the area beyond the edge are not road', () => {
  for (const bx of BLOCKS) for (const bz of BLOCKS) expect(isRoad(bx, bz)).toBe(false);
  expect(isRoad(39, 0)).toBe(false);
  expect(isRoad(0, -39)).toBe(false);
  expect(isRoad(38.7, 36)).toBe(false);
});
test('lanes are roads in both directions, up to 2.9 either side', () => {
  for (const l of LANES) { expect(isRoad(l, 0)).toBe(true); expect(isRoad(0, l)).toBe(true); }
  expect(isRoad(18 + 2.8, 9)).toBe(true);
  expect(isRoad(18 + 3, 9)).toBe(false);
  expect(isRoad(9, 18 - 2.8)).toBe(true);
  expect(isRoad(9, 18 - 3)).toBe(false);
});
test('places and their stops', () => {
  expect(TOWN_PLACES.map(p => p.id)).toEqual(['experience', 'clayworks', 'routes', 'jarvis', 'guardian', 'roadmaps', 'puzzle', 'story', 'talk']);
  expect(TOWN_PLACES.map(p => p.id).sort()).toEqual(places.map(p => p.id).sort());
  expect(new Set(TOWN_PLACES.map(p => p.at.x + ',' + p.at.z)).size).toBe(9);
  for (const p of TOWN_PLACES) { expect(BLOCKS).toContain(p.at.x); expect(BLOCKS).toContain(p.at.z); }
  const at = Object.fromEntries(TOWN_PLACES.map(p => [p.id, p.at]));
  expect(at).toMatchObject({ experience: { x: 9, z: 9 }, clayworks: { x: 9, z: -9 }, puzzle: { x: -9, z: 9 }, routes: { x: 27, z: -27 }, jarvis: { x: -9, z: -9 }, guardian: { x: -27, z: -9 }, roadmaps: { x: -27, z: -27 }, story: { x: -27, z: 27 }, talk: { x: 27, z: 9 } });
  for (const p of TOWN_PLACES) expect(p.stop).toEqual({ x: p.at.x, z: p.at.z + 9 });
  expect(START).toEqual({ x: 0, z: 33 });
});
