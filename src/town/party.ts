// The celebration: about nine seconds of confetti falling around the scooter. One instanced batch, removed afterwards.
import { Color, InstancedMesh, Matrix4, MeshBasicMaterial, Object3D } from 'three';
import type { Scene } from 'three';
import { SHAPES } from './shapes';
import type { Rider } from './ride';

export const CONFETTI = 300;
const COUNT = CONFETTI, SECONDS = 9, HEIGHT = 14;
const PALETTE = ['#ff6a47', '#ffcf4d', '#7fe3c4', '#f4a3ad', '#f8fbf7', '#3b8fd9'];

export interface Party { start(): void; update(r: Rider, dt: number): void; active(): boolean; dispose(): void }

export function createParty(scene: Scene): Party {
  let mesh: InstancedMesh | null = null, mat: MeshBasicMaterial | null = null, age = 0;
  const o = new Object3D(), m = new Matrix4(), c = new Color();
  const seed = new Float32Array(COUNT * 5); // dx, dz, start height, fall speed, spin
  const remove = () => { if (mesh) { scene.remove(mesh); mesh.dispose(); mesh = null; } mat?.dispose(); mat = null; };
  return {
    start() {
      if (mesh) { age = 0; return; }   // a second shower starts the first one again
      let s = 7; const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      // sideways, then how far ahead of the scooter: most are in front of the camera
      for (let i = 0; i < COUNT; i++) { const f = rand(); seed[i * 5] = (rand() - 0.5) * 22; seed[i * 5 + 1] = f < 0.7 ? 3 + rand() * 17 : -6 + rand() * 9; seed[i * 5 + 2] = rand() * HEIGHT; seed[i * 5 + 3] = 2.2 + rand() * 2.2; seed[i * 5 + 4] = 2 + rand() * 6; }
      mat = new MeshBasicMaterial();
      mesh = new InstancedMesh(SHAPES.box, mat, COUNT); mesh.frustumCulled = false;
      for (let i = 0; i < COUNT; i++) mesh.setColorAt(i, c.set(PALETTE[i % PALETTE.length]));
      scene.add(mesh); age = 0;
    },
    update(r, dt) {
      if (!mesh) return;
      age += dt;
      if (age > SECONDS) { remove(); return; }
      for (let i = 0; i < COUNT; i++) {
        const j = i * 5, y = ((seed[j + 2] - age * seed[j + 3]) % HEIGHT + HEIGHT) % HEIGHT;
        const sx = seed[j] + Math.sin(age * 1.3 + i) * 0.6, ah = seed[j + 1], sh = Math.sin(r.heading), ch = Math.cos(r.heading);
        o.position.set(r.x + sx * ch - ah * sh, y + 0.1, r.z - sx * sh - ah * ch);
        o.rotation.set(age * seed[j + 4], age * seed[j + 4] * 0.7, 0); o.scale.set(0.28, 0.03, 0.2); o.updateMatrix();
        mesh.setMatrixAt(i, m.copy(o.matrix));
      }
      mesh.instanceMatrix.needsUpdate = true;
    },
    active: () => mesh !== null,
    dispose: remove,
  };
}
