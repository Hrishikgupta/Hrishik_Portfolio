// The few basic geometries the whole town is made of, and a helper that merges coloured parts into one mesh.
import { BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Euler, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Quaternion, SphereGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Part, Shape } from './batch';

const roof = new ConeGeometry(0.7071, 1, 4); roof.rotateY(Math.PI / 4);
export const SHAPES: Record<Shape, BufferGeometry> = {
  box: new BoxGeometry(1, 1, 1),
  cyl: new CylinderGeometry(0.5, 0.5, 1, 18),
  roof,
  ball: new SphereGeometry(0.5, 18, 14),
  leaf: new IcosahedronGeometry(0.5, 1),
  spike: new ConeGeometry(0.5, 1, 7),
};

const euler = new Euler(), quat = new Quaternion(), pos = new Vector3(), scl = new Vector3();
/** The matrix of a part: scale, then tilt about x and z, then turn about y, then move. */
export function partMatrix(p: Part, out: Matrix4): Matrix4 {
  euler.set(p.rx, p.ry, p.rz, 'YXZ');
  return out.compose(pos.set(p.x, p.y, p.z), quat.setFromEuler(euler), scl.set(p.sx, p.sy, p.sz));
}

/** Merges coloured parts into one geometry with vertex colours (one draw call instead of many). */
export function mergeParts(parts: readonly Part[]): BufferGeometry {
  const m = new Matrix4();
  const list = parts.map(p => {
    const g = SHAPES[p.shape].clone(); g.applyMatrix4(partMatrix(p, m));
    const c = new Color(p.look as string), n = g.getAttribute('position').count, rgb = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { rgb[i * 3] = c.r; rgb[i * 3 + 1] = c.g; rgb[i * 3 + 2] = c.b; }
    g.setAttribute('color', new Float32BufferAttribute(rgb, 3));
    return g;
  });
  const merged = mergeGeometries(list, false);
  list.forEach(g => g.dispose());
  if (!merged) throw new Error('nothing to merge');
  return merged;
}
