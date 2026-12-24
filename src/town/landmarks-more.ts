// The other six places: Greener routes, Project Jarvis, Home Guardian, Free roadmaps, My story, Let's talk.
// The buildings are static parts for the batcher; the pieces that move are a few shared meshes.
import './colour';
import { BufferGeometry, CylinderGeometry, DoubleSide, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Quaternion, TorusGeometry, Vector3, ConeGeometry, Color } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { TOWN_PLACES } from './layout';
import type { TownPlaceId } from './layout';
import type { Batcher } from './batch';
import { SHAPES } from './shapes';

const at = (id: TownPlaceId) => TOWN_PLACES.find(p => p.id === id)!.at;
export type Awake = Readonly<Record<TownPlaceId, number>>;

/** The six buildings as static parts (positions are relative to each place's block centre). */
export function addMoreLandmarks(b: Batcher): void {
  const solid = { solid: true };
  const part = (id: TownPlaceId) => {
    const { x: X, z: Z } = at(id), win = { window: id };
    return { win, a: (shape: Parameters<Batcher['add']>[0], look: Parameters<Batcher['add']>[1], x: number, y: number, z: number, sx: number, sy: number, sz: number, o: Parameters<Batcher['add']>[8] = {}) => b.add(shape, look, X + x, y, Z + z, sx, sy, sz, o) };
  };
  {   // Greener routes: a lab with a dome, and a wind turbine
    const { a, win } = part('routes');
    a('box', '#f7f0e3', -1.8, 1.7, 0.4, 6, 3, 5, solid); a('box', '#3fa36c', -1.8, 3.4, 0.4, 6.5, 0.45, 5.5, solid); a('ball', '#8fd0cb', -1.8, 3.6, 0.4, 3.6, 3.4, 3.6, solid);
    for (const x of [-3.7, -1.8, 0.1]) a('box', win, x, 1.8, 2.95, 1.1, 1.1, 0.1);
    a('cyl', '#f8fbf7', 3.4, 6.2, -1, 0.55, 12, 0.55); a('ball', '#f8fbf7', 3.4, 12.3, -0.8, 1.1, 1.1, 1.6);
  }
  {   // Project Jarvis: a giant microphone
    const { a, win } = part('jarvis');
    a('cyl', '#f7f0e3', 0, 0.7, 0, 7.4, 1, 7.4, solid); a('cyl', '#0f7175', 0, 1.5, 0, 5, 0.9, 5, solid); a('cyl', '#2f4358', 0, 4, 0, 1.3, 5, 1.3, solid);
    a('cyl', '#0f7175', 0, 6.7, 0, 3.4, 1.3, 3.4, solid); a('ball', '#ffcf4d', 0, 9.4, 0, 5.6, 6.2, 5.6, solid);
    for (const y of [8.2, 9.4, 10.6]) a('cyl', '#e08a1e', 0, y, 0, y === 9.4 ? 5.75 : 5.3, 0.28, y === 9.4 ? 5.75 : 5.3);
    for (let i = 0; i < 8; i++) { const t = (i / 8) * 6.283; a('box', win, Math.sin(t) * 3.72, 0.75, Math.cos(t) * 3.72, 0.8, 0.5, 0.08, { ry: t }); }
  }
  {   // Home Guardian: a house that watches
    const { a, win } = part('guardian');
    a('box', '#b6cdf0', 0, 2.5, 0, 7, 4.6, 5.4, solid); a('roof', '#3b5a8c', 0, 6, 0, 8.2, 2.6, 6.6, solid); a('box', '#6d3f35', 0, 1.5, 2.75, 1.4, 2.6, 0.1);
    for (const x of [-2.3, 2.3]) a('box', win, x, 2.8, 2.75, 1.4, 1.5, 0.1);
  }
  {   // Free roadmaps: a stack of four books with a door
    const { a, win } = part('roadmaps');
    let y = 0.3;
    ([['#c43d57', 9, 2.5, 6.6, 0.05], ['#0f7175', 8.2, 2.1, 6.2, -0.12], ['#ffcf4d', 7.4, 1.9, 5.6, 0.1], ['#3b5a8c', 6.4, 1.6, 5, -0.06]] as const).forEach(([c, w, h, d, r], i) => {
      a('box', '#fffaf0', 0.15, y + h / 2, 0.1, w - 0.3, h - 0.5, d - 0.1, { ry: r, solid: true }); a('box', c, 0, y + 0.14, 0, w, 0.28, d, { ry: r, solid: true });
      a('box', c, 0, y + h - 0.14, 0, w, 0.28, d, { ry: r, solid: true }); a('box', c, -(w / 2 - 0.15) * Math.cos(r), y + h / 2, (w / 2 - 0.15) * Math.sin(r), 0.3, h, d, { ry: r, solid: true });
      if (!i) a('box', '#6d3f35', 0.4, y + 1.1, 3.35, 1.3, 1.8, 0.12, { ry: r });
      else for (const x of [-1.6, 0.2, 2]) a('box', win, x, y + h / 2, d / 2 + 0.12, 0.9, h - 1, 0.1, { ry: r });
      y += h;
    });
  }
  {   // My story: a home with a trophy on the roof
    const { a, win } = part('story');
    a('box', '#ffe2b8', 0, 2.4, -0.4, 7.4, 4.4, 5.4, solid); a('roof', '#c43d57', 0, 5.9, -0.4, 8.8, 2.8, 6.8, solid); a('box', '#6d3f35', 0, 1.45, 2.35, 1.4, 2.5, 0.1);
    a('box', '#f7f0e3', 0, 0.4, 3.2, 3, 0.3, 1.6); a('box', '#c43d57', 0, 3.1, 2.9, 2.6, 0.25, 1.4);
    for (const x of [-2.45, 2.45]) {
      a('box', win, x, 2.7, 2.35, 1.5, 1.5, 0.1); a('box', '#0f7175', x, 1.75, 2.55, 1.8, 0.4, 0.5);
      for (const d of [-0.5, 0, 0.5]) a('leaf', d ? '#ff6a47' : '#ffcf4d', x + d, 2.1, 2.6, 0.5, 0.5, 0.5);
    }
    a('box', '#c9452a', 2.6, 6.6, -1.6, 0.9, 2.2, 0.9);
  }
  {   // Let's talk: a big red post box
    const { a, win } = part('talk');
    a('cyl', '#2f4358', 0, 0.9, 0, 4.6, 1.4, 4.6, solid); a('cyl', '#e0412a', 0, 4.4, 0, 4, 6, 4, solid); a('cyl', '#b52f1c', 0, 7.5, 0, 4.6, 0.5, 4.6, solid); a('ball', '#e0412a', 0, 7.7, 0, 4.2, 2.6, 4.2, solid);
    a('box', '#2a1512', 0, 5.8, 1.95, 2, 0.35, 0.2); a('box', '#f7f0e3', 0, 4, 1.98, 1.8, 1.6, 0.14); a('box', win, 0, 4, 2.08, 1.4, 1.2, 0.1);
  }
}

export interface MoreRig { update(t: number, dt: number, on: Awake): void; dispose(): void }

/** The pieces that move when a place wakes up. Motion stops when `t` and `dt` are zero (reduced motion). */
export function createMoreRig(root: Group, own: <T extends { dispose(): void }>(o: T) => T): MoreRig {
  const cl = new Color(), sc = new Vector3(), m = new Matrix4(), child = new Matrix4(), q = new Quaternion(), qz = new Quaternion(), pos = new Vector3();
  const Y = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1);
  const instanced = (geo: BufferGeometry, mat: MeshBasicMaterial | MeshLambertMaterial, n: number) => { const i = new InstancedMesh(geo, mat, n); i.frustumCulled = false; root.add(i); own(i); return i; };
  const fading = (hex: string) => own(new MeshBasicMaterial({ color: hex, transparent: true, opacity: 0, depthWrite: false, side: DoubleSide }));
  const lambert = (hex: string) => own(new MeshLambertMaterial({ color: hex }));
  const basic = (hex: string) => own(new MeshBasicMaterial({ color: hex }));
  const part = (geo: BufferGeometry, mat: MeshBasicMaterial | MeshLambertMaterial, parent: Group, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    const mesh = new Mesh(geo, mat); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); parent.add(mesh); return mesh;
  };

  // Greener routes: three blades turn on the turbine
  const routes = at('routes'), rotor = new Vector3(routes.x + 3.4, 12.3, routes.z + 0.1);
  const blades = instanced(SHAPES.box, lambert('#ffffff'), 6);
  for (let i = 0; i < 3; i++) { blades.setColorAt(i, cl.set('#f8fbf7')); blades.setColorAt(i + 3, cl.set('#ff6a47')); }
  let spin = 0;

  // Project Jarvis: three rings spread out from the microphone
  const jarvis = at('jarvis');
  const ringGeo = own(new TorusGeometry(1, 0.035, 6, 48));
  const rings = [0, 1, 2].map(() => { const r = new Mesh(ringGeo, fading('#ff6a47')); r.visible = false; r.position.set(jarvis.x, 9.4, jarvis.z); root.add(r); return r; });

  // Home Guardian: the roof camera looks around, with a soft beam
  const guardian = at('guardian'), cam = new Group(); cam.position.set(guardian.x, 8.3, guardian.z); root.add(cam);
  part(SHAPES.cyl, lambert('#2f4358'), cam, 0, -0.6, 0, 0.4, 1.4, 0.4);
  part(SHAPES.box, lambert('#f8fbf7'), cam, 0, 0.6, 0.1, 1.9, 1.5, 3);
  part(SHAPES.cyl, lambert('#2f4358'), cam, 0, 0.6, 1.8, 1.2, 0.7, 1.2).rotation.x = Math.PI / 2;
  const eye = part(SHAPES.ball, basic('#ff6a47'), cam, 0, 0.6, 2.1, 0.7, 0.7, 0.4);
  const beamGeo = own(new ConeGeometry(3.6, 15, 24, 1, true)); beamGeo.translate(0, -7.5, 0); beamGeo.rotateX(-Math.PI / 2);
  const beamMat = own(new MeshBasicMaterial({ color: '#ffe58f', transparent: true, opacity: 0, depthWrite: false, side: DoubleSide }));
  const beam = part(beamGeo, beamMat, cam, 0, 0.6, 2.1, 1, 1, 1);

  // Free roadmaps: an open book floats above the stack and turns slowly
  const roadmaps = at('roadmaps'), book = new Group(); root.add(book);
  const pageMat = lambert('#fffaf0');
  for (const s of [-1, 1]) { const p = part(SHAPES.box, pageMat, book, s * 1.1, 0, 0, 2.2, 0.14, 2.8); p.rotation.z = -s * 0.35; }
  const stackTop = 0.3 + 2.5 + 2.1 + 1.9 + 1.6;

  // My story: the trophy turns and sparkles
  const story = at('story'), trophy = new Group(); trophy.position.set(story.x, 7, story.z - 0.4); root.add(trophy);
  part(SHAPES.box, lambert('#0f7175'), trophy, 0, 0.35, 0, 1.5, 0.7, 1.5);
  const goldParts: BufferGeometry[] = [];
  const goldAt = (g: BufferGeometry, x: number, y: number, z: number, sx = 1, sy = 1, sz = 1) => { const c = g.clone(); c.applyMatrix4(m.compose(pos.set(x, y, z), q.identity(), sc.set(sx, sy, sz))); goldParts.push(c); };
  goldAt(SHAPES.cyl, 0, 1.1, 0, 0.4, 1, 0.4);
  goldAt(own(new CylinderGeometry(1.05, 0.45, 1.7, 20)), 0, 2.3, 0);
  const handle = own(new TorusGeometry(0.48, 0.11, 8, 20));
  goldAt(handle, -1.1, 2.45, 0); goldAt(handle, 1.1, 2.45, 0);
  const gold = own(mergeGeometries(goldParts)!); goldParts.forEach(g => g.dispose());
  trophy.add(new Mesh(gold, lambert('#ffc93a')));
  const sparks = [0, 1, 2, 3, 4].map(() => { const m = new Mesh(SHAPES.leaf, fading('#fff1b0')); m.visible = false; m.scale.setScalar(0.25); root.add(m); return m; });

  // Let's talk: three letters circle the post box
  const talk = at('talk');
  const envelopes = instanced(SHAPES.box, lambert('#fffaf0'), 3), flaps = instanced(SHAPES.box, lambert('#ff6a47'), 3);
  qz.setFromAxisAngle(Z, 0.785);
  const flapLocal = new Matrix4().compose(pos.set(0, 0.2, 0.06), qz, sc.set(0.75, 0.75, 0.06));

  let bookAng = 0, trophyAng = 0;
  return {
    update(t, dt, on) {
      // routes
      spin += dt * (0.15 + on.routes * 2.4);
      for (let i = 0; i < 3; i++) {
        const a = spin + i * 2.094;
        q.setFromAxisAngle(Z, a);
        m.compose(pos.set(rotor.x - Math.sin(a) * 2.7, rotor.y + Math.cos(a) * 2.7, rotor.z), q, sc.set(0.6, 5, 0.14)); blades.setMatrixAt(i, m);
        m.compose(pos.set(rotor.x - Math.sin(a) * 4.9, rotor.y + Math.cos(a) * 4.9, rotor.z), q, sc.set(0.62, 0.7, 0.16)); blades.setMatrixAt(i + 3, m);
      }
      blades.instanceMatrix.needsUpdate = true; if (blades.instanceColor) blades.instanceColor.needsUpdate = true;
      // jarvis
      rings.forEach((r, i) => {
        r.visible = on.jarvis > 0.01;
        if (!r.visible) return;
        const f = (t * 0.45 + i / 3) % 1;
        r.scale.setScalar(3 + f * 5); (r.material as MeshBasicMaterial).opacity = (1 - f) * 0.85 * on.jarvis;
      });
      // guardian
      cam.rotation.set(0.3, Math.sin(t * 0.7) * 1.1 * (0.15 + 0.85 * on.guardian), 0, 'YXZ');
      beamMat.opacity = 0.36 * on.guardian; beam.visible = on.guardian > 0.01;
      eye.scale.setScalar(0.6 + 0.15 * Math.sin(t * 4) * on.guardian);
      // roadmaps
      book.position.set(roadmaps.x, stackTop + 1.3 + Math.sin(t * 1.4) * 0.4 * on.roadmaps, roadmaps.z); bookAng += dt * 0.8 * on.roadmaps; book.rotation.y = bookAng;
      // story
      trophyAng += dt * (0.2 + on.story * 1.1); trophy.rotation.y = trophyAng;
      sparks.forEach((m, i) => {
        m.visible = on.story > 0.01;
        if (!m.visible) return;
        const f = (t * 0.5 + i / 5) % 1, a = i * 2.5 + trophy.rotation.y;
        m.position.set(story.x + Math.cos(a) * 1.6, 9 + f * 2.6, story.z - 0.4 + Math.sin(a) * 1.6); (m.material as MeshBasicMaterial).opacity = (1 - f) * on.story;
      });
      // talk
      const s = on.talk > 0.05 ? on.talk : 0;
      envelopes.visible = flaps.visible = s > 0;
      if (s > 0) {
        for (let i = 0; i < 3; i++) {
          const w = t * 0.7 + i * 2.094;
          q.setFromAxisAngle(Y, -w);
          child.compose(pos.set(talk.x + Math.cos(w) * 4.2, 8 + Math.sin(t * 1.7 + i) * 1.4, talk.z + Math.sin(w) * 4.2), q, sc.setScalar(s));
          envelopes.setMatrixAt(i, m.copy(child).scale(sc.set(1.8, 1.2, 0.1)));
          flaps.setMatrixAt(i, m.copy(child).multiply(flapLocal));
        }
        envelopes.instanceMatrix.needsUpdate = flaps.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() { root.remove(book, trophy, cam); },
  };
}
