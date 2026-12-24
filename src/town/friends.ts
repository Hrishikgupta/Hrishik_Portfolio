// The three surprises: a very good dog, a chai stall and a kite on a pole; and the kites of the celebration.
import './colour';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, Vector3 } from 'three';
import type { Scene } from 'three';
import { Batcher } from './batch';
import { SHAPES, mergeParts } from './shapes';
import { SURPRISES } from './layout';
import type { SurpriseId } from './layout';
import type { Rider } from './ride';
import { stepDog } from './dog';
import type { DogState } from './dog';

const CHAI = SURPRISES.chai.at;
const POLE = { x: SURPRISES.kite.at.x + 1.8, z: SURPRISES.kite.at.z + 1 };
const DOG_HOME = { x: SURPRISES.dog.at.x, z: SURPRISES.dog.at.z - 0.15 };   // on the pavement beside the far street, in the open
const STUCK_Y = 5.4, FREE_Y = 27;
const KITE_SPOT = { x: POLE.x - 0.7, z: POLE.z + 0.3 };

/** The chai stall and the kite's pole, as static parts for the batcher (they are in the line-of-sight tests too). */
export function addSurpriseSet(b: Batcher): void {
  const { x, z } = CHAI;
  b.add('box', '#0f7175', x, 1.2, z, 3.6, 1.9, 1.6);
  b.add('box', '#f7f0e3', x, 2.2, z, 3.9, 0.16, 1.9);
  for (const dx of [-1.8, 1.8]) b.add('cyl', '#6d3f35', x + dx, 2.5, z + 0.9, 0.14, 4.6, 0.14);
  for (let i = 0; i < 6; i++) b.add('box', i % 2 ? '#f8fbf7' : '#ffcf4d', x - 1.9 + i * 0.76, 4.7, z + 0.3, 0.76, 0.2, 3);
  b.add('cyl', '#c0c7cc', x - 0.9, 2.7, z, 0.9, 0.8, 0.9);
  for (const dx of [0.1, 0.6, 1.1]) b.add('cyl', '#b5703c', x + dx, 2.5, z + 0.3, 0.28, 0.45, 0.28);
  b.add('cyl', '#8a5630', x - 2.4, 0.7, z + 3, 0.9, 0.7, 0.9); b.add('cyl', '#8a5630', x + 2.2, 0.7, z + 3, 0.9, 0.7, 0.9);
  b.add('cyl', '#c43d57', x, 1.9, z - 1.4, 0.7, 1.5, 0.7); b.add('ball', '#b97a56', x, 2.95, z - 1.4, 0.7, 0.7, 0.7);
  b.add('cyl', '#7a5240', POLE.x, 2.7, POLE.z, 0.3, 5.4, 0.3);
}

const dogParts = (() => {
  const b = new Batcher(), c = '#d99a5b';
  b.add('box', c, 0, 0.62, 0, 0.55, 0.5, 1.1); b.add('box', c, 0, 1.05, -0.62, 0.5, 0.5, 0.5);
  b.add('box', '#f7e6cf', 0, 0.95, -0.95, 0.28, 0.24, 0.26); b.add('box', '#0b2f3a', 0, 1.02, -1.09, 0.12, 0.1, 0.05);
  for (const x of [-0.2, 0.2]) { b.add('box', '#8a5630', x, 1.36, -0.56, 0.14, 0.26, 0.12); b.add('box', '#0b2f3a', x * 0.7, 1.14, -0.88, 0.07, 0.07, 0.03); }
  b.add('box', '#ff6a47', 0, 0.84, -0.44, 0.54, 0.12, 0.16);
  return b.parts;
})();

export interface Friends {
  update(r: Rider, t: number, dt: number, found: ReadonlySet<SurpriseId>, calm: boolean, party: boolean): void;
  /** The dog is added after the see-through shading was applied, so it is always solid: it runs between the camera and the scooter and must stay in sight. */
  addDog(): void;
  /** Where the kite is in the world, for tapping it (null once it is free). */
  kiteAt(out: Vector3): Vector3 | null;
  dispose(): void;
}

const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);

export function createFriends(scene: Scene): Friends {
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(o: T): T => { owned.push(o); return o; };
  const root = new Group(); scene.add(root);
  const basic = (hex: string, extra: { transparent?: boolean; opacity?: number; depthWrite?: boolean } = {}) => own(new MeshBasicMaterial({ color: hex, ...extra }));

  // ---- the chai stall: a lamp that lights, and steam
  const lampMat = basic('#4a5a68');
  const lamp = new Mesh(SHAPES.ball, lampMat); lamp.scale.set(0.5, 0.5, 0.5); lamp.position.set(CHAI.x, 4.3, CHAI.z + 1.6); root.add(lamp);
  const steamMat = basic('#ffffff', { transparent: true, opacity: 0, depthWrite: false });
  const steam = [0, 1, 2].map(() => { const m = new Mesh(SHAPES.leaf, steamMat); m.visible = false; root.add(m); return m; });

  // ---- the kite, stuck on its pole
  // a real kite: a diamond in four triangles, two colours crossed, with two spars and a tail with bows; both sides are drawn
  const kiteGeo = (() => {
    const top = [0, 1.7, 0], right = [1.2, 0.3, 0], bottom = [0, -2.1, 0], left = [-1.2, 0.3, 0], mid = [0, 0.3, 0];
    const A = [1, 0.76, 0.12], B = [1, 0.42, 0.28];
    const tris: [number[], number[], number[], number[]][] = [[top, left, mid, A], [top, right, mid, B], [bottom, left, mid, B], [bottom, right, mid, A]];
    const pos: number[] = [], col: number[] = [];
    for (const [p, q, r, c] of tris) { pos.push(...p, ...q, ...r); col.push(...c, ...c, ...c); }
    const g = own(new BufferGeometry()); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); return g;
  })();
  const kiteMat = own(new MeshBasicMaterial({ vertexColors: true, side: DoubleSide })), sparMat = basic('#7a5240'), tailMat = basic('#c43d57'), bowMat = basic('#ffcf4d');
  const makeKite = () => {
    const g = new Group(); g.add(new Mesh(kiteGeo, kiteMat));
    const v = new Mesh(SHAPES.box, sparMat); v.scale.set(0.08, 3.8, 0.06); v.position.set(0, -0.2, 0.03); g.add(v);
    const h = new Mesh(SHAPES.box, sparMat); h.scale.set(2.4, 0.08, 0.06); h.position.set(0, 0.3, 0.03); g.add(h);
    const t1 = new Mesh(SHAPES.box, tailMat); t1.scale.set(0.12, 3, 0.04); t1.position.set(0, -3.6, 0); g.add(t1);
    for (const y of [-3.0, -4.0, -5.0]) { const b = new Mesh(SHAPES.box, bowMat); b.scale.set(0.7, 0.22, 0.04); b.position.set(0, y, 0.02); b.rotation.z = 0.5; g.add(b); }
    root.add(g); return g;
  };
  const lost = makeKite(); lost.position.set(KITE_SPOT.x, STUCK_Y, KITE_SPOT.z); let kiteY = STUCK_Y;
  const sky = [0, 1, 2, 3].map(i => { const g = makeKite(); g.visible = false; g.userData = { x: -26 + i * 18, z: -30 - i * 4, h: 20 + (i % 3) * 4, s: i * 1.7, u: 0 }; return g; });

  // ---- the dog
  const dogState: DogState = { x: 0, z: 0, rot: 0 }; // keeps the side the dog runs on between frames
  const dog = new Group(); dog.position.set(DOG_HOME.x, 0, DOG_HOME.z); dog.rotation.y = 0.5; dog.scale.setScalar(1.3);
  const body = new Group(); dog.add(body);
  body.add(new Mesh(own(mergeParts(dogParts)), own(new MeshLambertMaterial({ vertexColors: true }))));
  const legMat = own(new MeshLambertMaterial({ color: '#c48548' }));
  const legs = ([[-0.18, -0.38], [0.18, -0.38], [-0.18, 0.38], [0.18, 0.38]] as const).map(([x, z]) => { const m = new Mesh(SHAPES.box, legMat); m.scale.set(0.15, 0.45, 0.15); m.position.set(x, 0.22, z); body.add(m); return m; });
  const tail = new Group(); tail.position.set(0, 0.85, 0.52); body.add(tail);
  const tailMesh = new Mesh(SHAPES.box, own(new MeshLambertMaterial({ color: '#d99a5b' }))); tailMesh.scale.set(0.12, 0.5, 0.12); tailMesh.position.set(0, 0.18, 0.14); tailMesh.rotation.x = 0.6; tail.add(tailMesh);

  let sit = 1, run = 0;

  return {
    update(r, t, dt, found, calm, party) {
      const a = calm ? 0 : 1;
      // chai
      const chai = found.has('chai');
      lampMat.color.set(chai ? '#ffdc7a' : '#4a5a68');
      steam.forEach((m, i) => {
        m.visible = chai && !calm;
        if (!m.visible) return;
        const f = (t * 0.4 + i / 3) % 1;
        m.position.set(CHAI.x - 0.9 + Math.sin(f * 5) * 0.3, 3.2 + f * 2.4, CHAI.z); m.scale.setScalar(0.3 + f * 0.7);
      });
      steamMat.opacity = chai && !calm ? 0.5 : 0;
      // kite
      if (found.has('kite')) kiteY = calm ? FREE_Y : kiteY + (FREE_Y - kiteY) * ease(0.5, dt);
      const lift = kiteY - STUCK_Y;
      lost.position.set(KITE_SPOT.x + Math.sin(t * 0.7) * lift * 0.18 * a, kiteY, KITE_SPOT.z); lost.rotation.set(0, Math.PI / 2 + Math.sin(t * 0.9) * 0.12 * a, Math.sin(t * 1.6) * 0.2 * a);   // its face to the road to Let's talk
      // the celebration's kites
      sky.forEach(g => {
        const u = g.userData as { x: number; z: number; h: number; s: number; u: number };
        u.u += ((party ? 1 : u.u) - u.u) * (calm ? 1 : ease(0.6, dt)); g.visible = u.u > 0.02 && !calm;
        if (g.visible) { g.position.set(u.x + Math.sin(t * 0.6 + u.s) * 3, 3 + u.u * u.h + Math.sin(t + u.s), u.z); g.rotation.z = Math.sin(t * 1.3 + u.s) * 0.35; }
      });
      // the dog
      let moving = 0;
      if (found.has('dog')) {
        dogState.x = dog.position.x; dogState.z = dog.position.z; dogState.rot = dog.rotation.y;
        moving = stepDog(dogState, r, dt, calm);
        const st = dogState;
        dog.position.x = st.x; dog.position.z = st.z; dog.rotation.y = st.rot;
      }
      run += (moving - run) * (calm ? 1 : ease(10, dt));
      const sitWant = moving < 0.05 ? 1 : 0;
      sit += (sitWant - sit) * (calm ? 1 : ease(6, dt));
      dog.position.y = 0.05 + Math.abs(Math.sin(t * 13)) * 0.28 * run * a - 0.12 * sit;
      body.rotation.x = 0.5 * sit;
      legs.forEach((l, i) => { l.rotation.x = Math.sin(t * 20 + (i % 3 ? 0 : 3.1)) * 0.7 * run * a; });
      tail.rotation.z = Math.sin(t * (found.has('dog') ? 14 : 6)) * 0.6 * a;
    },
    addDog() { root.add(dog); },
    kiteAt(out) { return kiteY > STUCK_Y + 0.5 ? null : out.copy(lost.position); },
    dispose() { scene.remove(root); owned.forEach(o => o.dispose()); },
  };
}
