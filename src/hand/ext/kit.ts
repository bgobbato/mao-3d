// Ferramentas comuns das doenças da mão: acesso à anatomia, formas, shaders de corte/deformação, instrumentos.
import * as THREE from 'three';
import { Sweep } from '../carpal';
import type { P3 } from './types';

export const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
export const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const mat = (color: number, rough = 0.5, extra: THREE.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, ...extra });
export const glass = (color: number, opacity: number) => mat(color, 0.4, { transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
export const metal = () => mat(0xb9c2cc, 0.28, { metalness: 0.85 });
export const TENDON = 0xf1ead9;

/** tubo por pontos, com raio variável; update() reaproveita a geometria */
export function tube(material: THREE.Material, N = 80, M = 12) {
  const sw = new Sweep(N, M), mesh = new THREE.Mesh(sw.geo, material);
  return Object.assign(mesh, {
    set(pts: THREE.Vector3[], r: number | ((t: number, p: THREE.Vector3) => number), flat = 1) {
      sw.update(pts, (t, p) => { const q = typeof r === 'number' ? r : r(t, p); return [q, q * flat]; }, () => v(1, 0.001, 0.002));
      return mesh;
    },
  });
}
export type Tube = ReturnType<typeof tube>;
/** pontos de um trecho [a, b] da curva que passa por pts */
export function slice(pts: THREE.Vector3[], a: number, b: number, n = 24) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); const q = (x: number) => Math.min(1, Math.max(0, x));
  return Array.from({ length: n + 1 }, (_, i) => c.getPointAt(q(a + (b - a) * i / n)));
}
/** fração do comprimento da curva mais próxima de q */
export function nearestT(pts: THREE.Vector3[], q: THREE.Vector3) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); let best = 0, d = 1e9;
  for (let i = 0; i <= 200; i++) { const e = c.getPointAt(i / 200).distanceTo(q); if (e < d) { d = e; best = i / 200; } }
  return best;
}
export function ball(material: THREE.Material, r: number, s: P3 = [1, 1, 1]) { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 20), material); m.scale.set(...s); return m; }
/** cilindro de a até b */
export function rod(material: THREE.Material, r: number, a = v(0, 0, 0), b = v(0, 1, 0)) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 14), material); setRod(m, r, a, b); return m;
}
export function setRod(m: THREE.Mesh, r: number, a: THREE.Vector3, b: THREE.Vector3) {
  const d = b.clone().sub(a), l = Math.max(1e-3, d.length()); m.position.copy(a).addScaledVector(d, 0.5); m.scale.set(r, l, r); m.quaternion.setFromUnitVectors(v(0, 1, 0), d.normalize());
}
/** parafuso: haste com filetes; cresce de a em direção a b conforme k (0..1) */
export function screw(r: number) {
  const g = new THREE.Group(), m = metal(), body = rod(m, r); g.add(body); const rings = Array.from({ length: 9 }, () => { const t = new THREE.Mesh(new THREE.TorusGeometry(r * 1.05, r * 0.3, 8, 18), m); g.add(t); return t; });
  return Object.assign(g, {
    set(a: THREE.Vector3, b: THREE.Vector3, k: number, out = 2.5) {
      const d = b.clone().sub(a).normalize(), len = a.distanceTo(b), off = d.clone().multiplyScalar(-(1 - k) * out), p = a.clone().add(off), q = b.clone().add(off);
      setRod(body, r, p, q); g.visible = k > 0.01;
      rings.forEach((t, i) => { t.position.copy(p).addScaledVector(d, len * (0.08 + 0.9 * i / rings.length)); t.quaternion.setFromUnitVectors(v(0, 0, 1), d); });
    },
  });
}
/** agulha com seringa: ponta em tip, vindo da direção from */
export function syringe() {
  const g = new THREE.Group(), needle = rod(metal(), 0.035), body = rod(glass(0xbfe3f0, 0.7), 0.22), plunger = rod(mat(0x2f4a55), 0.07); g.add(needle, body, plunger);
  return Object.assign(g, {
    set(tip: THREE.Vector3, from: THREE.Vector3, k: number) {
      const d = from.clone().normalize(), a = tip.clone().addScaledVector(d, (1 - k) * 1.5), b = a.clone().addScaledVector(d, 1.5), c = b.clone().addScaledVector(d, 1.5);
      setRod(needle, 0.035, a, b); setRod(body, 0.22, b, c); setRod(plunger, 0.07, c, c.clone().addScaledVector(d, 0.8 - 0.5 * k)); g.visible = k > 0.02;
    },
  });
}
/** lâmina de bisturi com cabo; a ponta fica na origem do grupo */
export function scalpel(up: THREE.Vector3) {
  const g = new THREE.Group(), u = up.clone().normalize(); const blade = rod(metal(), 0.07, v(0, 0, 0), u.clone().multiplyScalar(0.7)); blade.scale.z = 0.02;
  g.add(blade, rod(mat(0x2f4a55), 0.11, u.clone().multiplyScalar(0.7), u.clone().multiplyScalar(3))); g.visible = false; return g;
}

// ---------- shaders: deformação (fratura do rádio) e corte irregular (traço de fratura) ----------
/** x = z do traço, y = inclinação dorsal (rad), z = encurtamento (cm), w = translação dorsal (cm) */
export const WARP = { value: new THREE.Vector4(-2.4, 0, 0, 0) };
const WARP_GLSL = `
uniform vec4 uWarp;
vec3 warpHand(vec3 w, float k){
  float dz = w.z - uWarp.x, a = uWarp.y * k, dy = w.y - 0.1;
  float y = 0.1 + dy * cos(a) - dz * sin(a) - uWarp.w * k;
  float z = uWarp.x + dz * cos(a) + dy * sin(a) - uWarp.z * k;
  return vec3(w.x, y, z);
}`;
export interface Cut { p: THREE.Vector3; n: THREE.Vector3; side: number }
/** rigid: a peça inteira acompanha (1) ou fica parada (0); sem rigid, mistura suave em torno do traço */
export function patch<T extends THREE.Material>(m: T, o: { cut?: Cut; rigid?: number } = {}): T {
  if (m.userData.patched) return m; m.userData.patched = true;
  m.onBeforeCompile = sh => {
    sh.uniforms.uWarp = WARP;
    const k = o.rigid !== undefined ? o.rigid.toFixed(1) : 'smoothstep(uWarp.x - 0.45, uWarp.x + 0.45, wp.z)';
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${WARP_GLSL}\nvarying vec3 vObj;`).replace('#include <project_vertex>',
      `vObj = position;\nvec4 wp = modelMatrix * vec4(transformed, 1.0);\nwp.xyz = warpHand(wp.xyz, ${k});\nvec4 mvPosition = viewMatrix * wp;\ngl_Position = projectionMatrix * mvPosition;`);
    if (o.cut) {
      sh.uniforms.uP = { value: o.cut.p }; sh.uniforms.uN = { value: o.cut.n }; sh.uniforms.uSide = { value: o.cut.side };
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uP; uniform vec3 uN; uniform float uSide; varying vec3 vObj;').replace('#include <clipping_planes_fragment>',
        '#include <clipping_planes_fragment>\nfloat cs = dot(vObj - uP, uN) + 0.07 * sin(9.0 * vObj.x + 4.0 * vObj.y) + 0.04 * sin(17.0 * vObj.y - 11.0 * vObj.x + 7.0 * vObj.z);\nif (cs * uSide < 0.0) discard;');
    }
  };
  m.customProgramCacheKey = () => `hand-${o.rigid ?? 's'}-${o.cut ? 'c' : ''}`; m.needsUpdate = true; return m;
}
/** um fragmento de osso: superfície recortada + interior esponjoso */
export function fragment(geo: THREE.BufferGeometry, cut: Cut, rigid?: number) {
  const g = new THREE.Group();
  const outer = patch(mat(0xffffff, 0.66, { vertexColors: true }), { cut, rigid }), inner = patch(new THREE.MeshBasicMaterial({ color: 0xb4604c, side: THREE.BackSide }), { cut, rigid });
  const a = new THREE.Mesh(geo, outer), b = new THREE.Mesh(geo, inner); a.frustumCulled = b.frustumCulled = false; g.add(a, b);
  return Object.assign(g, { outer });
}
/** gira/desloca um grupo em torno de um ponto */
export function pivot(o: THREE.Object3D, c: THREE.Vector3, move: THREE.Vector3, rot: THREE.Euler) {
  o.quaternion.setFromEuler(rot); o.position.copy(c).sub(c.clone().applyQuaternion(o.quaternion)).add(move);
}

// ---------- contexto entregue a cada doença ----------
export interface Kit {
  /** tudo o que a doença cria vai aqui (some ao trocar) */
  root: THREE.Group;
  /** ponto no referencial de um segmento do raio (0 = metacarpo), em coordenadas do mundo */
  at(digit: number, seg: number, x: number, y: number, z: number): THREE.Vector3;
  seg(digit: number, i: number): { L: number; r: number; w: number };
  /** flexão; só recalcula se mudou. Sem argumento, volta ao repouso */
  finger(digit: 1 | 2 | 3 | 4 | 5, flex?: number[]): void;
  bones(key: string): THREE.Mesh[];
  hide(o: THREE.Object3D): void;
  /** esconde partes moles originais (sem chaves = todas) */
  hideSoft(...keys: string[]): void;
  /** deixa um osso translúcido (restaurado ao sair) */
  ghost(m: THREE.Mesh, opacity: number): void;
  /** pele translúcida */
  skin(opacity?: number): THREE.Mesh;
  /** desloca o 1º raio inteiro (subluxação/encurtamento) */
  thumbShift(d: THREE.Vector3): void;
  /** y da superfície óssea dorsal (-1) ou palmar (+1) em (x, z) */
  surf(x: number, z: number, side: 1 | -1, fallback: number): number;
  skinTop(x: number, z: number): number;
  skinDorsal(x: number, z: number): number;
  /** trajeto atual do tendão flexor (profundo ou superficial) de um dedo, e a malha correspondente */
  flexor(digit: 2 | 3 | 4 | 5, which: 'fdp' | 'fds'): { pts: THREE.Vector3[]; mesh: THREE.Object3D; sheath: THREE.Object3D | null };
  /** tala/gesso translúcido sobre a pele, até zMax; thumb inclui o polegar */
  cast(color: number, zMax: number, thumb: boolean): THREE.Mesh;
  /** muda quando algum dedo se move */
  readonly pose: number;
}
/** ciclo 0→1→0 com pausas */
export const cycle = (t: number, period: number, up = 0.35, hold = 0.2) => { const u = (t % period) / period; return sstep(0, up, u) * (1 - sstep(up + hold, up * 2 + hold, u)); };
export const pulse = (t: number, hz = 1.1) => 0.5 + 0.5 * Math.sin(t * Math.PI * 2 * hz);
