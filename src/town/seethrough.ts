// See-through: whatever stands between the camera and the scooter (walls, roofs, trees, lamps, neighbours) is drawn with a hole
// of about 2 m round the line of sight, with a soft dotted edge out to 3 m. The ground, the road, the trail and the scooter stay solid,
// and shadows are untouched. It is done in the materials' shaders, so the camera itself never has to move out of the way.
import { Mesh, Vector3 } from 'three';
import type { Material, Object3D } from 'three';

type Shader = Parameters<Material['onBeforeCompile']>[0];

export interface SeeThrough { scooter: { value: Vector3 }; on: { value: number } }
export const newSeeThrough = (): SeeThrough => ({ scooter: { value: new Vector3() }, on: { value: 1 } });

const HOLE = 2, EDGE = 3, GROUND = 0.5;

function patch(material: Material, shared: SeeThrough): void {
  const before = material.onBeforeCompile;
  material.onBeforeCompile = (shader: Shader, renderer) => {
    before?.call(material, shader, renderer);
    shader.uniforms.uSeeScooter = shared.scooter; shader.uniforms.uSeeOn = shared.on;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSeeP;\nvarying float vSeeY;')
      .replace('#include <project_vertex>', `#include <project_vertex>
vSeeP = mvPosition.xyz;
vec4 seeW = vec4(transformed, 1.0);
#ifdef USE_INSTANCING
  seeW = instanceMatrix * seeW;
#endif
vSeeY = (modelMatrix * seeW).y;`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSeeP;\nvarying float vSeeY;\nuniform vec3 uSeeScooter;\nuniform float uSeeOn;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
if (uSeeOn > 0.5 && vSeeY > ${GROUND.toFixed(1)}) {
  float seeT = dot(vSeeP, uSeeScooter) / dot(uSeeScooter, uSeeScooter);
  if (seeT > 0.0 && seeT < 0.97) {
    float seeD = length(vSeeP - uSeeScooter * seeT);
    float seeEdge = smoothstep(${HOLE.toFixed(1)}, ${EDGE.toFixed(1)}, seeD);
    float seeNoise = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    if (seeD < ${EDGE.toFixed(1)} && seeEdge < seeNoise) discard;
  }
}`);
  };
  material.customProgramCacheKey = () => 'see-through' + (before ? before.toString().length : 0);
  material.needsUpdate = true;
}

/** Patches every plain lit or unlit material found under `root` (not sprites, glows or sky). Call before the scooter is added. */
export function applySeeThrough(root: Object3D, shared: SeeThrough): void {
  const done = new Set<Material>();
  root.traverse(o => {
    if (!(o instanceof Mesh)) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (done.has(m) || !(m.type === 'MeshLambertMaterial' || m.type === 'MeshBasicMaterial')) continue;
      done.add(m); patch(m, shared);
    }
  });
}
