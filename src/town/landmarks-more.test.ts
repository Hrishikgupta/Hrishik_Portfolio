import { Group } from 'three';
import { createMoreRig } from './landmarks-more';
import type { Awake } from './landmarks-more';
import { TOWN_PLACES } from './layout';

const awake = (v: number): Awake => Object.fromEntries(TOWN_PLACES.map(p => [p.id, v])) as unknown as Awake;

test('at t = 300 s the book and the trophy do not whirl while a place wakes up', () => {
  const root = new Group(), rig = createMoreRig(root, o => o);
  const turning = () => root.children.filter(c => c.type === 'Group').map(g => g.rotation.y);
  let t = 0; const dt = 1 / 60;
  for (; t < 300; t += dt) rig.update(t, dt, awake(0));
  let prev = turning();
  for (let i = 0; i <= 60; i++, t += dt) {
    rig.update(t, dt, awake(i / 60));
    const now = turning();
    now.forEach((a, k) => expect(Math.abs(a - prev[k]), `group ${k} at step ${i}`).toBeLessThan(0.1));
    prev = now;
  }
});
