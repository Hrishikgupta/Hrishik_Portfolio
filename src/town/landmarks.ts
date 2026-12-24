// The nine places: their buildings (as parts) and the pieces that move when a place wakes up. The newer six are in landmarks-more.ts.
import './colour';
import { Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Color, Object3D } from 'three';
import type { Scene } from 'three';
import { TOWN_PLACES } from './layout';
import type { TownPlaceId } from './layout';
import type { Batcher } from './batch';
import { SHAPES } from './shapes';
import { addMoreLandmarks, createMoreRig } from './landmarks-more';
import { addSurpriseSet } from './friends';

export const DARK = '#2b4258';
export const LIT = '#ffdc7a';
/** Height of each place's name sign. */
export const SIGN_HEIGHT: Record<TownPlaceId, number> = {
  experience: 9.3, clayworks: 16.6, routes: 9, jarvis: 14.4, guardian: 12.2, roadmaps: 12.4, puzzle: 12.4, story: 12.2, talk: 11.4,
};
/** How far a sign stands towards the camera (metres), where the building would otherwise hide part of it. */
export const SIGN_NEARER: Partial<Record<TownPlaceId, number>> = { routes: 1 };

const at = (id: TownPlaceId) => TOWN_PLACES.find(p => p.id === id)!.at;
const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

/** Buildings as static parts. Positions are relative to each place's block centre. */
export function addLandmarks(b: Batcher): void {
  addMoreLandmarks(b);
  addSurpriseSet(b);
  const solid = { solid: true };
  {   // Experience: a workshop with gears
    const { x: X, z: Z } = at('experience');
    const a = b.add.bind(b);
    a('box', '#ffd06b', X, 2.1, Z - 0.6, 9.4, 3.8, 5.6, solid);
    for (const x of [-3.1, 0, 3.1]) a('roof', '#d9512f', X + x, 4.8, Z - 0.6, 3.3, 1.7, 6, solid);
    a('cyl', '#c43d57', X - 3.7, 5.6, Z - 2.2, 1, 4.6, 1, solid);
    a('box', '#2f4358', X, 1.6, Z + 2.25, 3, 2.7, 0.1);
    for (const x of [-3.3, 3.3]) a('box', { window: 'experience' }, X + x, 2.4, Z + 2.25, 1.7, 1.4, 0.1);
  }
  {   // Clayworks AI: an office with sixteen windows (the windows are drawn by the rig)
    const { x: X, z: Z } = at('clayworks');
    b.add('box', '#ff6a47', X, 5.4, Z - 0.5, 8.4, 10.6, 6, solid);
    b.add('box', '#c9452a', X, 10.95, Z - 0.5, 9, 0.6, 6.6, solid);
    b.add('box', '#f7f0e3', X, 1.1, Z + 2.7, 3.4, 1.9, 0.5);
    b.add('box', '#2f4358', X, 1, Z + 2.98, 1.3, 1.6, 0.1);
    b.add('cyl', '#2f4358', X + 2.6, 12.6, Z - 0.5, 0.18, 3, 0.18);
    b.add('ball', '#ffcf4d', X + 2.6, 14.2, Z - 0.5, 0.8, 0.8, 0.8);
  }
  {   // Coffee puzzle: a big coffee cart
    const { x: X, z: Z } = at('puzzle');
    b.add('box', '#f7f0e3', X, 2.2, Z, 5.4, 2.4, 3, solid);
    b.add('box', '#c9452a', X, 1.2, Z, 5.8, 0.5, 3.3, solid);
    for (let i = 0; i < 7; i++) b.add('box', i % 2 ? '#f8fbf7' : '#ff6a47', X - 2.7 + i * 0.9, 5, Z + 0.3, 0.9, 0.35, 4.4, solid);
    for (const x of [-2.6, 2.6]) b.add('cyl', '#2f4358', X + x, 3.9, Z + 1.9, 0.16, 2.3, 0.16);
    for (const x of [-1.7, 1.7]) {
      b.add('cyl', '#2f4358', X + x, 0.95, Z + 1.7, 1.5, 0.3, 1.5, { rx: Math.PI / 2 });
      b.add('cyl', '#ffcf4d', X + x, 0.95, Z + 1.75, 0.5, 0.34, 0.5, { rx: Math.PI / 2 });
    }
    b.add('box', { window: 'puzzle' }, X, 2.5, Z + 1.53, 3.4, 1, 0.08);
    b.add('cyl', '#f8fbf7', X, 5.9, Z - 0.6, 1.7, 1.7, 1.7, solid);
    b.add('cyl', '#7a4a32', X, 6.77, Z - 0.6, 1.4, 0.08, 1.4);
  }
}

export interface LandmarkRig {
  /** `on` is how awake each place is, 0 to 1. `t` and `dt` are zero when motion is calmed. */
  update(t: number, dt: number, on: Readonly<Record<TownPlaceId, number>>): void;
  dispose(): void;
}

/** The moving pieces: gears and smoke at the workshop, sixteen office windows, steam at the coffee cart. */
export function createLandmarkRig(scene: Scene): LandmarkRig {
  const root = new Group(); scene.add(root);
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(o: T): T => { owned.push(o); return o; };
  const more = createMoreRig(root, own);
  const dark = new Color(DARK), lit = new Color(LIT), tmp = new Color(), m4 = new Matrix4();

  // gears
  const gearMats = [own(new MeshBasicMaterial({ color: '#0f7175' })), own(new MeshBasicMaterial({ color: '#ff6a47' }))];
  const hubMat = own(new MeshBasicMaterial({ color: '#f8fbf7' }));
  const gears = [
    { x: 1.3, y: 5, r: 1.7, k: 1, mat: gearMats[0] },
    { x: -1.75, y: 4.6, r: 1.15, k: -1.48, mat: gearMats[1] },
  ].map(g => {
    const ex = at('experience'), group = new Group(); group.position.set(ex.x + g.x, g.y, ex.z + 2.7); root.add(group);
    const disc = new Mesh(SHAPES.cyl, g.mat); disc.scale.set(g.r * 2, 0.5, g.r * 2); disc.rotation.x = Math.PI / 2; group.add(disc);
    const hub = new Mesh(SHAPES.cyl, hubMat); hub.scale.set(g.r * 0.6, 0.5, g.r * 0.6); hub.rotation.x = Math.PI / 2; hub.position.z = 0.05; group.add(hub);
    const teeth = new InstancedMesh(SHAPES.box, g.mat, 10); teeth.frustumCulled = false; group.add(teeth);
    const d = new Object3D();
    for (let i = 0; i < 10; i++) { const a = i * 0.6283; d.position.set(-Math.sin(a) * (g.r + 0.12), Math.cos(a) * (g.r + 0.12), 0); d.rotation.set(0, 0, a); d.scale.set(g.r * 0.3, g.r * 0.4, 0.5); d.updateMatrix(); teeth.setMatrixAt(i, d.matrix); }
    return { group, k: g.k, angle: 0 };
  });

  // smoke at the workshop and steam at the cart: three soft puffs each
  const puffMat = () => own(new MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }));
  const puffs = (id: TownPlaceId) => [0, 1, 2].map(() => { const m = new Mesh(SHAPES.leaf, puffMat()); m.visible = false; root.add(m); return { m, id }; });
  const smoke = puffs('experience'), steam = puffs('puzzle');

  // the sixteen windows of the office
  const office = at('clayworks');
  const windows = new InstancedMesh(SHAPES.box, own(new MeshBasicMaterial({ color: '#ffffff' })), 16);
  windows.frustumCulled = false; root.add(windows);
  for (let i = 0; i < 16; i++) windows.setColorAt(i, dark);

  const d = new Object3D();
  return {
    update(t, dt, on) {
      more.update(t, dt, on);
      const w = on.experience;
      for (const g of gears) { g.angle += dt * g.k * (0.12 + w); g.group.rotation.z = g.angle; }
      smoke.forEach((p, i) => {
        const f = (t * 0.25 + i / 3) % 1, v = (1 - f) * 0.65 * on.experience;
        p.m.visible = v > 0.01; p.m.position.set(at('experience').x - 3.7 + f * 1.6, 8 + f * 5, at('experience').z - 2.2); p.m.scale.setScalar(0.7 + f * 1.9); (p.m.material as MeshBasicMaterial).opacity = v;
      });
      steam.forEach((p, i) => {
        const f = (t * 0.35 + i / 3) % 1, v = (1 - f) * 0.7 * on.puzzle, c = at('puzzle');
        p.m.visible = v > 0.01; p.m.position.set(c.x + Math.sin(f * 6 + i) * 0.4, 6.9 + f * 2.6, c.z - 0.6); p.m.scale.setScalar(0.4 + f * 0.9); (p.m.material as MeshBasicMaterial).opacity = v;
      });
      for (let i = 0; i < 16; i++) {
        const k = clamp01(on.clayworks * 17 - i), level = k * (0.82 + 0.18 * Math.sin(t * 2 + i * 2.3));
        d.position.set(office.x - 2.85 + (i % 4) * 1.9, 3.2 + Math.floor(i / 4) * 2.05, office.z + 2.55);
        d.scale.set(1.15, 1.3 + 0.12 * k * Math.sin(t * 3 + i), 0.1); d.rotation.set(0, 0, 0); d.updateMatrix();
        windows.setMatrixAt(i, m4.copy(d.matrix)); windows.setColorAt(i, tmp.copy(dark).lerp(lit, level));
      }
      windows.instanceMatrix.needsUpdate = true; if (windows.instanceColor) windows.instanceColor.needsUpdate = true;
    },
    dispose() { more.dispose(); scene.remove(root); owned.forEach(o => o.dispose()); windows.dispose(); gears.forEach(g => g.group.traverse(o => { if (o instanceof InstancedMesh) o.dispose(); })); },
  };
}
