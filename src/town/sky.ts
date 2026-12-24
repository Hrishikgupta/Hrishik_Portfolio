// The sky: dusk at the start, morning when everything is awake. Also the sun and the clouds.
import './colour';
import { CanvasTexture, CircleGeometry, Color, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshLambertMaterial, SRGBColorSpace, Object3D } from 'three';
import type { Fog, HemisphereLight, DirectionalLight, Scene, Camera } from 'three';
import { SHAPES } from './shapes';

const ramp = (a: string, b: string) => { const from = new Color(a), to = new Color(b); return (t: number, out: Color) => out.copy(from).lerp(to, t); };
const skyTop = ramp('#173a63', '#58b7e6'), skyMid = ramp('#b4567a', '#a9e0ec'), horizon = ramp('#ff8d63', '#ffe9b8');
const hemiSky = ramp('#a9c4f5', '#ffffff'), hemiGround = ramp('#54607c', '#8fa877'), sunColour = ramp('#ff9d78', '#fff1cf');
const SUN_FROM = new Color('#ff9b62'), SUN_TO = new Color('#fff2b8');

export interface Lights { hemi: HemisphereLight; sun: DirectionalLight; fog: Fog }
export interface Sky {
  /** `day` is 0 (dusk) to 1 (morning). */
  update(day: number, t: number, dt: number, camera: Camera, calm: boolean): void;
  dispose(): void;
}

export function createSky(scene: Scene, lights: Lights, clouds = true): Sky {
  const canvas = document.createElement('canvas'); canvas.width = 2; canvas.height = 128;
  const g = canvas.getContext('2d')!;
  const texture = new CanvasTexture(canvas); texture.colorSpace = SRGBColorSpace;
  scene.background = texture;

  const disc = new Mesh(new CircleGeometry(15, 48), new MeshBasicMaterial({ color: '#ffd27a', fog: false })); scene.add(disc);
  const cloudMat = new MeshLambertMaterial({ color: '#ffffff', fog: false });
  const PUFFS = 9 * 4;
  const cloudMesh = new InstancedMesh(SHAPES.leaf, cloudMat, PUFFS); cloudMesh.frustumCulled = false; if (clouds) scene.add(cloudMesh);
  const cloudBase = Array.from({ length: 9 }, (_, i) => ({ x: -110 + i * 27, y: 30 + ((i * 7) % 5) * 3, z: -60 - ((i * 5) % 6) * 9 }));
  const cloudShift = new Float32Array(9);
  const o = new Object3D(), m = new Matrix4();
  const c1 = new Color(), c2 = new Color(), c3 = new Color();
  let key = -1;

  const drawClouds = () => {
    cloudBase.forEach((c, i) => { for (let j = 0; j < 4; j++) { o.position.set(c.x + cloudShift[i] + j * 3 - 4.5, c.y + Math.sin(j * 2) * 0.8, c.z); o.scale.set(5 - (j % 2), 2.6, 3.4); o.updateMatrix(); cloudMesh.setMatrixAt(i * 4 + j, m.copy(o.matrix)); } });
    cloudMesh.instanceMatrix.needsUpdate = true;
  };
  drawClouds();

  return {
    update(day, t, dt, camera, calm) {
      const k = Math.round(day * 1000);
      if (k !== key) {
        key = k;
        skyTop(day, c1); skyMid(day, c2); horizon(day, c3);
        const grad = g.createLinearGradient(0, 0, 0, 128);
        grad.addColorStop(0, c1.getStyle()); grad.addColorStop(0.34, c2.getStyle()); grad.addColorStop(0.58, c3.getStyle()); grad.addColorStop(1, c3.getStyle());
        g.fillStyle = grad; g.fillRect(0, 0, 2, 128); texture.needsUpdate = true;
        lights.fog.color.copy(c3);
        hemiSky(day, lights.hemi.color); hemiGround(day, lights.hemi.groundColor); lights.hemi.intensity = (0.62 + 0.06 * day) * Math.PI;
        sunColour(day, lights.sun.color); lights.sun.intensity = (0.55 + 0.3 * day) * Math.PI;
        disc.position.set(-34, -9 + day * 52, -150); (disc.material as MeshBasicMaterial).color.copy(SUN_FROM).lerp(SUN_TO, day);
      }
      disc.lookAt(camera.position);
      if (!calm) {
        for (let i = 0; i < 9; i++) { cloudShift[i] += dt * (0.8 + (i % 3) * 0.4); if (cloudBase[i].x + cloudShift[i] > 130) cloudShift[i] -= 260; }
        drawClouds();
      }
      void t;
    },
    dispose() {
      scene.background = null; texture.dispose(); disc.geometry.dispose(); (disc.material as MeshBasicMaterial).dispose(); scene.remove(disc, cloudMesh); cloudMesh.dispose(); cloudMat.dispose();
    },
  };
}
