// The 3D town: assembles the batches, lights, signs, people, rickshaws, scooter and sky, and draws them.
import './colour';
import {
  Color, DirectionalLight, Fog, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial,
  PCFShadowMap, PerspectiveCamera, Quaternion, Scene, SRGBColorSpace, Sprite, SpriteMaterial, CanvasTexture, Vector3, WebGLRenderer, Group,
} from 'three';
import type { BufferGeometry, Material } from 'three';
import { places } from '../facts';
import { Batcher, seeded } from './batch';
import type { Look, Part, Shape } from './batch';
import { newCameraRig, stepCamera } from './camera';
import type { CardView } from './camera';
import { buildStreets } from './houses';
import { addLandmarks, createLandmarkRig, DARK, LIT, SIGN_HEIGHT, SIGN_NEARER } from './landmarks';
import { TOWN_PLACES, signScale } from './layout';
import type { TownPlaceId } from './layout';
import type { Rider } from './ride';
import { createGlowMaterial } from './glow';
import { createScooter } from './scooter';
import { mergeParts, partMatrix, SHAPES } from './shapes';
import { createSky } from './sky';
import { applySeeThrough, newSeeThrough } from './seethrough';
import { createFriends } from './friends';
import { createParty } from './party';
import type { SurpriseId } from './layout';

export interface TownView { rider: Rider; awake: ReadonlySet<TownPlaceId>; card: TownPlaceId | null; found?: ReadonlySet<SurpriseId>; party?: boolean; /** counts the showers of confetti: a new number starts one */ shower?: number }
const NONE: ReadonlySet<SurpriseId> = new Set();
export interface TownStats { calls: number; triangles: number; geometries: number; textures: number }
export interface TownScene {
  draw(view: TownView, dt: number): void;
  cameraYaw(): number;
  /** The place whose sign or building is under the finger, if any. */
  pick(clientX: number, clientY: number): TownPlaceId | 'chip' | 'kite' | null;
  resize(width: number, height: number): void;
  /** No shadows, pixel ratio 1. */
  lowerQuality(): void;
  /** Frees everything, including the WebGL context. */
  dispose(): void;
  /** What the last frame cost, for checks. */
  stats(): TownStats;
}

const litColour = new Color(LIT), darkColour = new Color(DARK);
const IDS: readonly TownPlaceId[] = TOWN_PLACES.map(p => p.id);
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const placeName = (id: TownPlaceId) => places.find(p => p.id === id)!.name;
const at = (id: TownPlaceId) => TOWN_PLACES.find(p => p.id === id)!.at;

function signTexture(name: string): { texture: CanvasTexture; repaint(): void } {
  const c = document.createElement('canvas'); c.width = 512; c.height = 120;
  const g = c.getContext('2d')!, texture = new CanvasTexture(c); texture.colorSpace = SRGBColorSpace;
  const repaint = () => {
    g.clearRect(0, 0, 512, 120); g.font = '900 52px Overpass, Arial, sans-serif';
    const w = Math.min(500, g.measureText(name).width + 60), x = 256 - w / 2;
    g.fillStyle = '#0a5257'; g.fillRect(x, 10, w, 92);
    g.strokeStyle = '#f8fbf7'; g.lineWidth = 5; g.strokeRect(x + 7, 17, w - 14, 78);
    g.fillStyle = '#f8fbf7'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(name, 256, 60);
    texture.needsUpdate = true;
  };
  repaint();
  return { texture, repaint };
}

export function createScene(canvas: HTMLCanvasElement, o: { calm: boolean; small: boolean }): TownScene {
  const { calm, small } = o;

  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = SRGBColorSpace;
  let shadows = !small, maxRatio = small ? 1.5 : 1.6;
  renderer.shadowMap.enabled = shadows; renderer.shadowMap.type = PCFShadowMap;

  const scene = new Scene(); scene.fog = new Fog(0xf08a6a, 60, 190);
  const camera = new PerspectiveCamera(small ? 62 : 50, 1, 0.5, 420);
  const hemi = new HemisphereLight(0xbfd8ff, 0x4d5a6b, 0.62 * Math.PI);
  const sun = new DirectionalLight(0xff9d78, 0.55 * Math.PI);
  sun.position.set(-38, 46, 24); sun.castShadow = shadows; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -62, right: 62, top: 62, bottom: -62, far: 160 }); sun.shadow.bias = -0.0008;
  scene.add(hemi, sun);

  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(x: T): T => { owned.push(x); return x; };

  // ---- the streets, as a handful of instanced batches
  const b = new Batcher(), R = seeded(5);
  const neighbours = buildStreets(b, R); addLandmarks(b);
  const windowMats = Object.fromEntries(IDS.map(id => [id, own(new MeshBasicMaterial({ color: DARK }))])) as Record<TownPlaceId, MeshBasicMaterial>;
  const lambert = own(new MeshLambertMaterial());
  // The bulb itself fades out as it nears the camera, like the glow, so close lamps never become a pale disc.
  const bulbMat = own(new MeshBasicMaterial({ color: '#ffd98a', transparent: true }));
  bulbMat.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying float vNearD;').replace('#include <project_vertex>', '#include <project_vertex>\nvNearD = length(mvPosition.xyz);');
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNearD;').replace('#include <opaque_fragment>', 'diffuseColor.a *= smoothstep(5.0, 16.0, vNearD);\n#include <opaque_fragment>');
  };
  const haloMat = own(createGlowMaterial('#ffb43c', 0, [5, 16]));
  const keyOf = (shape: Shape, look: Look) => shape + '|' + (typeof look === 'string' ? (look === 'bulb' || look === 'halo' ? look : 'colour') : look.window);
  const groups = new Map<string, { shape: Shape; look: Look; parts: Part[] }>();
  for (const p of b.parts) { const k = keyOf(p.shape, p.look); (groups.get(k) ?? groups.set(k, { shape: p.shape, look: p.look, parts: [] }).get(k)!).parts.push(p); }
  const m4 = new Matrix4(), col = new Color();
  const town = new Group(); scene.add(town);
  for (const g of groups.values()) {
    const look = g.look, plain = typeof look === 'string' && look !== 'bulb' && look !== 'halo';
    const material: Material = plain ? lambert : look === 'bulb' ? bulbMat : look === 'halo' ? haloMat : windowMats[(look as { window: TownPlaceId }).window];
    const mesh = new InstancedMesh(SHAPES[g.shape], material, g.parts.length);
    g.parts.forEach((p, i) => { mesh.setMatrixAt(i, partMatrix(p, m4)); if (plain) mesh.setColorAt(i, col.set(p.look as string)); });
    mesh.frustumCulled = false; mesh.castShadow = plain && g.parts.length > 1; mesh.receiveShadow = plain;
    town.add(mesh); owned.push(mesh);
  }

  // ---- signs
  const signs = IDS.map(id => {
    const { texture, repaint } = signTexture(placeName(id)); own(texture);
    const sprite = new Sprite(own(new SpriteMaterial({ map: texture, fog: false, transparent: true })));
    const s = signScale(small); sprite.scale.set(9 * s, 2.1 * s, 1);
    sprite.position.set(at(id).x, SIGN_HEIGHT[id], at(id).z + (SIGN_NEARER[id] ?? 0)); scene.add(sprite);
    return { id, sprite, repaint };
  });
  void document.fonts?.ready.then(() => { if (!gone) signs.forEach(s => s.repaint()); });

  // ---- neighbours
  const folkN = neighbours.length;
  const bodies = new InstancedMesh(own(new BufferGeometryHolder()).geometry, own(new MeshLambertMaterial()), folkN);
  const heads = new InstancedMesh(SHAPES.ball, own(new MeshLambertMaterial({ color: '#b97a56' })), folkN);
  neighbours.forEach((n, i) => bodies.setColorAt(i, col.set(n.shirt)));
  bodies.frustumCulled = heads.frustumCulled = false; scene.add(bodies, heads); owned.push(bodies, heads);
  const folkPlace = neighbours.map(n => IDS.indexOf(n.place));
  const unit = new Vector3(1, 1, 1), still = new Quaternion(), head = new Vector3(0.52, 0.52, 0.52), pos = new Vector3();

  // ---- two rickshaws, driving round loops
  const autoGeo = own(mergeParts([
    part('box', '#3fa36c', 0, 0.8, 0, 1.5, 0.9, 2.5), part('box', '#ffcf4d', 0, 1.95, 0.15, 1.55, 0.35, 2.2), part('box', '#ffcf4d', 0, 1.4, 1.1, 1.5, 1, 0.2),
    ...([[-0.65, 0.8], [0.65, 0.8], [0, -0.9]] as const).map(([x, z]) => part('cyl', '#25323f', x, 0.35, z, 0.65, 0.25, 0.65, { rz: Math.PI / 2 })),
  ]));
  const autoMat = own(new MeshLambertMaterial({ vertexColors: true }));
  const autos = [[0, 18, 1], [-18, 36, -1]].map(([a, c, dir], i) => {
    const mesh = new Mesh(autoGeo, autoMat); mesh.castShadow = shadows; scene.add(mesh);
    return { mesh, dir, t: i * 40, x0: i ? -36 : -18, x1: i ? 18 : 36, z0: i ? -18 : -36, z1: i ? 18 : 0, a, c };
  });

  const rig = createLandmarkRig(scene);
  const friends = createFriends(scene);
  const party = createParty(scene);
  let showers = 0;
  const seeThrough = newSeeThrough();
  applySeeThrough(scene, seeThrough); // before the scooter exists, so the scooter and its trail stay solid
  friends.addDog();    // after it, so the dog stays solid
  const scooter = createScooter(scene);
  const sky = createSky(scene, { hemi, sun, fog: scene.fog as Fog });
  const cam = newCameraRig();

  // ---- state
  const on = Object.fromEntries(IDS.map(id => [id, 0])) as Record<TownPlaceId, number>;
  let wokenBefore = 0, wake = 0, t = 0, first = true, gone = false, lastHeading = 0, steer = 0, width = 1, height = 1;
  const view = new Vector3();
  const cardView = (): CardView => (height < 460 ? 'short' : width / height < 0.6 ? 'phone' : width / height < 1.2 ? 'tablet' : 'laptop');
  /** A sign that would be cut off by the edge of the picture (or is behind the camera) fades out. */
  const signFits = (sp: Sprite) => {
    const e = camera.matrixWorld.elements, hw = sp.scale.x / 2;
    for (const k of [-1, 1]) { view.set(sp.position.x + e[0] * hw * k, sp.position.y, sp.position.z + e[2] * hw * k).project(camera); if (view.z >= 1 || Math.abs(view.x) > 0.9 || Math.abs(view.y) > 0.95) return false; }
    return true;
  };
  const setRatio = () => { renderer.setPixelRatio(Math.min(typeof devicePixelRatio === 'number' ? devicePixelRatio : 1, maxRatio)); renderer.setSize(width, height, false); };

  return {
    draw(v, dtIn) {
      if (gone) return;
      const dt = Math.min(dtIn, 0.05); if (!calm) t += dt;
      const r = v.rider;
      if (v.awake.size > wokenBefore) scooter.wave();
      wokenBefore = v.awake.size;
      IDS.forEach(id => { on[id] = calm ? (v.awake.has(id) ? 1 : 0) : on[id] + ((v.awake.has(id) ? 1 : 0) - on[id]) * ease(id === 'clayworks' ? 0.9 : 2.2, dt); windowMats[id].color.copy(darkColour).lerp(litColour, on[id]); });
      wake = calm ? v.awake.size / IDS.length : wake + ((v.awake.size / IDS.length) - wake) * ease(0.9, dt);
      const day = Math.max(0, Math.min(1, wake * 1.05));
      stepCamera(cam, { rider: r, card: v.card, small, calm, dt, view: cardView() }, first);
      camera.position.set(cam.px, cam.py, cam.pz); camera.lookAt(cam.ax, cam.ay, cam.az); camera.updateMatrixWorld();
      // the point the camera must keep in view, in the camera's own space (the test hook below only exists so a browser check can compare)
      seeThrough.scooter.value.set(r.x, 1.5, r.z).applyMatrix4(camera.matrixWorldInverse);
      seeThrough.on.value = document.documentElement.dataset.townSeeThrough === 'off' ? 0 : 1;
      sky.update(day, t, calm ? 0 : dt, camera, calm);
      for (const sg of signs) {
        const near = Math.hypot(camera.position.x - sg.sprite.position.x, camera.position.z - sg.sprite.position.z) < 17;
        const fits = signFits(sg.sprite);
        const m = sg.sprite.material; m.opacity += ((v.card || near || !fits ? 0 : 1) - m.opacity) * (calm ? 1 : ease(7, dt)); sg.sprite.visible = m.opacity > 0.03;
      }
      haloMat.setStrength(0.2 * (1 - day));

      let dh = r.heading - lastHeading; dh = Math.atan2(Math.sin(dh), Math.cos(dh)); lastHeading = r.heading;
      steer = dt > 0 && !first ? dh / dt * 0.3 : 0;
      scooter.update(r, t, calm ? 0 : dt, steer, 1 - day, calm);
      rig.update(calm ? 0 : t, calm ? 0 : dt, on);
      friends.update(r, t, dt, v.found ?? NONE, calm, !!v.party);
      if ((v.shower ?? 0) > showers && !calm) party.start();
      showers = v.shower ?? 0;
      party.update(r, dt);

      neighbours.forEach((n, i) => {
        const jump = calm ? 0 : on[IDS[folkPlace[i]]] * Math.abs(Math.sin(t * 4 + n.phase)) * 0.45;
        bodies.setMatrixAt(i, m4.makeTranslation(n.x, 0.78 + jump, n.z));
        heads.setMatrixAt(i, m4.compose(pos.set(n.x, 1.5 + jump, n.z), still, head));
      });
      bodies.instanceMatrix.needsUpdate = heads.instanceMatrix.needsUpdate = true;

      if (!calm) autos.forEach(a => {
        const X = a.x1 - a.x0, Z = a.z1 - a.z0, P = 2 * (X + Z);
        a.t = (a.t + dt * 5 * a.dir + P) % P;
        let s = a.t, x: number, z: number, h: number;
        if (s < X) { x = a.x0 + s; z = a.z0; h = -Math.PI / 2; }
        else if ((s -= X) < Z) { x = a.x1; z = a.z0 + s; h = Math.PI; }
        else if ((s -= Z) < X) { x = a.x1 - s; z = a.z1; h = Math.PI / 2; }
        else { s -= X; x = a.x0; z = a.z1 - s; h = 0; }
        const turn = Math.atan2(Math.sin(h - a.mesh.rotation.y), Math.cos(h - a.mesh.rotation.y));
        a.mesh.rotation.y += turn * ease(6, dt);
        a.mesh.position.set(x - Math.cos(a.mesh.rotation.y) * 1.5, 0, z + Math.sin(a.mesh.rotation.y) * 1.5);
      });
      first = false;
      renderer.render(scene, camera);
    },
    cameraYaw: () => cam.yaw,
    pick(cx, cy) {
      const rect = canvas.getBoundingClientRect(), px = cx - rect.left, py = cy - rect.top;
      const unitsToPx = (dist: number) => height / (2 * Math.tan(camera.fov * Math.PI / 360) * dist);
      // the kite stuck on its pole
      if (friends.kiteAt(pos)) { view.copy(pos).project(camera); if (view.z < 1) { const ppu = unitsToPx(camera.position.distanceTo(pos)), sx = (view.x + 1) / 2 * width, sy = (1 - view.y) / 2 * height; if (Math.hypot(px - sx, py - sy) <= Math.max(44, 2.4 * ppu)) return 'kite'; } }
      // Chip, on the back seat, first: it is small, so it gets a generous target
      scooter.chipAt(pos); view.copy(pos).project(camera);
      if (view.z < 1) { const ppu = unitsToPx(camera.position.distanceTo(pos)), sx = (view.x + 1) / 2 * width, sy = (1 - view.y) / 2 * height; if (Math.hypot(px - sx, py - sy) <= Math.max(36, 1.3 * ppu)) return 'chip'; }
      let best: TownPlaceId | null = null, bestScore = Infinity;
      for (const s of signs) {
        for (let k = 0; k < 2; k++) {
          // k = 0: the sign (a wide, flat target); k = 1: the building itself
          view.set(at(s.id).x, k ? 3.5 : SIGN_HEIGHT[s.id], at(s.id).z + (k ? 0 : SIGN_NEARER[s.id] ?? 0)).project(camera);
          if (view.z >= 1) continue;
          const dist = camera.position.distanceTo(k ? pos.set(at(s.id).x, 3.5, at(s.id).z) : s.sprite.position);
          const ppu = unitsToPx(dist), sx = (view.x + 1) / 2 * width, sy = (1 - view.y) / 2 * height;
          const halfW = k ? Math.max(44, 4.6 * ppu) : Math.max(44, s.sprite.scale.x / 2 * ppu), halfH = k ? Math.max(44, 3.6 * ppu) : Math.max(30, s.sprite.scale.y / 2 * ppu);
          const dx = Math.abs(px - sx) / halfW, dy = Math.abs(py - sy) / halfH;
          if (dx <= 1 && dy <= 1) { const score = dx * dx + dy * dy + (k ? 0.5 : 0); if (score < bestScore) { bestScore = score; best = s.id; } }
        }
      }
      return best;
    },
    resize(w, h) {
      width = Math.max(1, w); height = Math.max(1, h);
      camera.aspect = width / height; camera.fov = width < 821 ? 62 : 50; camera.updateProjectionMatrix(); setRatio();
    },
    lowerQuality() {
      if (gone) return;
      shadows = false; maxRatio = 1; renderer.shadowMap.enabled = false; sun.castShadow = false;
      scene.traverse(x => { const m = (x as Mesh).material as Material | Material[] | undefined; if (m) (Array.isArray(m) ? m : [m]).forEach(y => { y.needsUpdate = true; }); });
      setRatio();
    },
    stats() { const i = renderer.info; return { calls: i.render.calls, triangles: i.render.triangles, geometries: i.memory.geometries, textures: i.memory.textures }; },
    dispose() {
      if (gone) return; gone = true;
      rig.dispose(); friends.dispose(); party.dispose(); scooter.dispose(); sky.dispose();
      owned.forEach(x => x.dispose());
      (Object.values(SHAPES) as BufferGeometry[]).forEach(g => g.dispose());
      sun.shadow.map?.dispose();
      scene.clear();
      renderer.dispose(); renderer.forceContextLoss();
    },
  };
}

function part(shape: Shape, look: string, x: number, y: number, z: number, sx: number, sy: number, sz: number, o: { rz?: number } = {}): Part {
  return { shape, look, x, y, z, sx, sy, sz, ry: 0, rx: 0, rz: o.rz ?? 0 };
}

/** A cylinder for the neighbours' bodies, owned by the scene. */
class BufferGeometryHolder {
  readonly geometry: BufferGeometry = (() => { const g = SHAPES.cyl.clone(); g.scale(0.44, 1, 0.44); return g; })();
  dispose() { this.geometry.dispose(); }
}
