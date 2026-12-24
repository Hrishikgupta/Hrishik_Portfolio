import { InstancedMesh, Scene } from 'three';
import { createParty, CONFETTI } from './party';
import { newRider } from './ride';

test('about 300 pieces fall for 9 seconds, more of them in front of the scooter, and a second shower starts over', () => {
  const scene = new Scene(), party = createParty(scene), r = newRider();
  party.start(); party.update(r, 0.016);
  const mesh = scene.children.find(c => c instanceof InstancedMesh) as InstancedMesh;
  expect(CONFETTI).toBe(300); expect(mesh.count).toBe(300);
  // heading 0 faces -z: pieces ahead have a z below the scooter's
  const e = mesh.instanceMatrix.array; let ahead = 0, behind = 0;
  for (let i = 0; i < mesh.count; i++) { const z = e[i * 16 + 14]; if (z < r.z) ahead++; else behind++; }
  expect(ahead).toBeGreaterThan(behind * 2);
  for (let i = 0; i < 400; i++) party.update(r, 0.02);   // 8 s
  expect(party.active()).toBe(true);
  party.start();                                      // the end sign: once more
  for (let i = 0; i < 400; i++) party.update(r, 0.02);
  expect(party.active()).toBe(true);
  for (let i = 0; i < 100; i++) party.update(r, 0.02);
  expect(party.active()).toBe(false); expect(scene.children.some(c => c instanceof InstancedMesh)).toBe(false);
});
