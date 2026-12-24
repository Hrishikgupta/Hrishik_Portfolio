// Soft light: a shape that fades smoothly to nothing at its edge (and, if asked, along its length), in a warm colour.
import { AdditiveBlending, Color, DoubleSide, ShaderMaterial, Vector2 } from 'three';

const vertex = /* glsl */`
uniform float uLength;
uniform vec2 uNear;
varying float vNear;
varying float vEdge;
varying float vFade;
void main() {
  mat4 mv = modelViewMatrix;
  #ifdef USE_INSTANCING
    mv = mv * instanceMatrix;
  #endif
  vec4 p = mv * vec4(position, 1.0);
  vec3 n = normalize(mat3(mv) * normal);
  vEdge = pow(abs(dot(n, normalize(-p.xyz))), 2.0);
  vFade = uLength > 0.0 ? clamp(1.0 + position.z / uLength, 0.0, 1.0) : 1.0;
  vNear = uNear.y > 0.0 ? smoothstep(uNear.x, uNear.y, length(p.xyz)) : 1.0;
  gl_Position = projectionMatrix * p;
}`;
const fragment = /* glsl */`
uniform vec3 uColor;
uniform float uOpacity;
varying float vEdge;
varying float vFade;
varying float vNear;
void main() {
  gl_FragColor = vec4(uColor, uOpacity * vEdge * vFade * vNear);
  #include <colorspace_fragment>
}`;

export interface GlowMaterial extends ShaderMaterial { setStrength(v: number): void }

/** `fadeNear` [from, to] fades the glow out when it is closer than `to` metres to the camera (fully gone at `from`).
/** `length` > 0 also fades the shape out along -z over that many metres (used for the headlight beam). */
export function createGlowMaterial(color: string, length = 0, fadeNear: [number, number] = [0, 0]): GlowMaterial {
  const m = new ShaderMaterial({
    vertexShader: vertex, fragmentShader: fragment, transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide,
    uniforms: { uColor: { value: new Color(color) }, uOpacity: { value: 0 }, uLength: { value: length }, uNear: { value: new Vector2(fadeNear[0], fadeNear[1]) } },
  }) as GlowMaterial;
  m.setStrength = v => { m.uniforms.uOpacity.value = v; };
  return m;
}
