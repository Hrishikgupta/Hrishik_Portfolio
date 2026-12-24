// The scooter, its rider, the headlight and the coral trail left on the road.
import './colour';
import { BufferGeometry, ConeGeometry, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, Object3D, PointLight, Quaternion, Vector3 } from 'three';
import type { Scene } from 'three';
import { Batcher } from './batch';
import { createGlowMaterial } from './glow';
import { SHAPES, mergeParts } from './shapes';
import type { Rider } from './ride';

const TRAIL_LENGTH = 260;
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

function bodyParts(): Batcher {
  const b = new Batcher();
  b.add('box', '#ff6a47', 0, 0.72, 0.1, 0.6, 0.22, 1.7);
  b.add('box', '#ff6a47', 0, 1.02, 0.75, 0.72, 0.62, 0.95);
  b.add('box', '#2f4358', 0, 1.4, 0.65, 0.62, 0.16, 1);
  b.add('box', '#ff6a47', 0, 1.2, -0.72, 0.75, 1.1, 0.16, { rx: 0.25 });
  b.add('box', '#2f4358', 0, 1.85, -0.78, 1.15, 0.1, 0.1);
  // rider
  b.add('box', '#0f7175', 0, 1.95, 0.5, 0.72, 0.95, 0.5);
  for (const x of [-0.42, 0.42]) {
    b.add('box', '#0f7175', x, 1.98, 0.02, 0.2, 0.2, 1, { rx: -0.12 });
    b.add('box', '#3b5a8c', x * 0.6, 1.32, 0.1, 0.26, 0.24, 0.8);
  }
  b.add('ball', '#b97a56', 0, 2.68, 0.42, 0.56, 0.6, 0.56);
  b.add('ball', '#ffcf4d', 0, 2.82, 0.48, 0.8, 0.72, 0.84);
  b.add('box', '#2f4358', 0, 2.72, 0.08, 0.56, 0.24, 0.12);
  // Chip, the robot on the back seat, faces the camera behind
  b.add('box', '#fff3d6', 0, 2.05, 1.1, 0.5, 0.55, 0.38);
  b.add('box', '#fff3d6', 0, 2.55, 1.1, 0.6, 0.46, 0.46);
  b.add('box', '#2f4358', 0, 2.55, 1.34, 0.46, 0.3, 0.05);
  for (const x of [-0.1, 0.1]) b.add('box', '#7fe3c4', x, 2.58, 1.37, 0.1, 0.1, 0.04);
  b.add('box', '#ff6a47', 0, 2.9, 1.1, 0.05, 0.28, 0.05);
  b.add('ball', '#ff6a47', 0, 3.07, 1.1, 0.14, 0.14, 0.14);
  return b;
}

export interface Scooter {
  /** Moves the scooter to the rider. `light` is how dark it is, 0 (day) to 1 (dusk). */
  update(r: Rider, t: number, dt: number, steering: number, light: number, calm: boolean): void;
  /** Chip waves for a moment (not when calm). */
  wave(): void;
  /** Where Chip sits, in the world. */
  chipAt(out: Vector3): Vector3;
  dispose(): void;
}

export function createScooter(scene: Scene): Scooter {
  const owned: { dispose(): void }[] = [];
  const own = <T extends { dispose(): void }>(o: T): T => { owned.push(o); return o; };
  const bike = new Group(), lean = new Group(); bike.add(lean); scene.add(bike);

  const body = new Mesh(own(mergeParts(bodyParts().parts)), own(new MeshLambertMaterial({ vertexColors: true })));
  lean.add(body);
  const arm = new Group(); arm.position.set(0.34, 2.22, 1.1); lean.add(arm);
  const armMesh = new Mesh(SHAPES.box, own(new MeshLambertMaterial({ color: '#fff3d6' }))); armMesh.scale.set(0.12, 0.42, 0.12); armMesh.position.y = -0.18; arm.add(armMesh);
  arm.rotation.z = -0.3; let waving = 0;
  const wheelMat = own(new MeshLambertMaterial({ color: '#25323f' }));
  const wheels = [-0.95, 0.95].map(z => { const w = new Mesh(SHAPES.cyl, wheelMat); w.scale.set(0.84, 0.24, 0.84); w.rotation.z = Math.PI / 2; w.position.set(0, 0.42, z); lean.add(w); return w; });
  const lamp = new Mesh(SHAPES.ball, own(new MeshBasicMaterial({ color: '#fff3c4' }))); lamp.scale.set(0.34, 0.34, 0.24); lamp.position.set(0, 1.68, -0.9); lean.add(lamp);

  const beamGeo: BufferGeometry = own(new ConeGeometry(2.2, 9, 20, 1, true)); beamGeo.translate(0, -4.5, 0); beamGeo.rotateX(Math.PI / 2);
  const beamMat = own(createGlowMaterial('#ffd98a', 9));
  const beam = new Mesh(beamGeo, beamMat); beam.position.set(0, 1.6, -1); beam.rotation.x = -0.12; bike.add(beam);
  const headlight = new PointLight('#ffdf9a', 1, 20, 1.6); headlight.position.set(0, 3, -4); bike.add(headlight);

  const trail = new InstancedMesh(SHAPES.box, own(new MeshBasicMaterial({ color: '#ff6a47' })), TRAIL_LENGTH);
  trail.frustumCulled = false; trail.count = 0; scene.add(trail);
  let written = 0, lastX = 0, lastZ = 33, lean_ = 0;
  const marker = new Object3D(), up = new Vector3(0, 1, 0), q = new Quaternion(), m = new Matrix4();

  return {
    update(r, t, dt, steering, light, calm) {
      lean_ += (steering - lean_) * (1 - Math.exp(-8 * dt));
      const bob = calm ? 0 : Math.abs(Math.sin(t * 16)) * 0.05 * Math.min(1, Math.abs(r.speed) / 8);
      bike.position.set(r.x, 0.03 + bob, r.z); bike.rotation.y = r.heading;
      lean.rotation.z = clamp(lean_ * 0.35 * Math.min(1, Math.abs(r.speed) / 8), -0.45, 0.45);
      waving = Math.max(0, waving - dt);
      arm.rotation.z = calm ? -0.3 : waving > 0 ? -2.5 + Math.sin(t * 14) * 0.35 : -0.3;
      for (const w of wheels) w.rotation.x += r.speed * dt * 2;
      beamMat.setStrength(0.5 * light); headlight.intensity = 1.3 * Math.PI * light; beam.visible = light > 0.02; // the light stays on and only fades: switching it would make three rebuild every material
      if (Math.hypot(r.x - lastX, r.z - lastZ) > 1.7) {
        lastX = r.x; lastZ = r.z;
        marker.position.set(r.x, 0.09, r.z); marker.quaternion.copy(q.setFromAxisAngle(up, r.heading)); marker.scale.set(0.42, 0.04, 0.95); marker.updateMatrix();
        trail.setMatrixAt(written % TRAIL_LENGTH, m.copy(marker.matrix)); written++;
        trail.count = Math.min(TRAIL_LENGTH, written); trail.instanceMatrix.needsUpdate = true;
      }
    },
    wave() { waving = 1.6; },
    chipAt(out) { return out.set(bike.position.x + Math.sin(bike.rotation.y) * 1.1, 2.6, bike.position.z + Math.cos(bike.rotation.y) * 1.1); },
    dispose() { scene.remove(bike, trail); trail.dispose(); owned.forEach(o => o.dispose()); },
  };
}
