// Fraturas do punho (escafoide e rádio): fragmentos com miolo, implantes, instrumentos, pele com janela e gesso.
// Clean-room: tudo modelado aqui, com formas genéricas (nenhum produto específico).
import * as THREE from 'three';
import { WARP, lerp, mat, setRod, sstep, v, type Kit } from './kit';
import type { Params } from './types';

type V = THREE.Vector3;
const Y = v(0, 1, 0);
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));

// ---------- roteiro: descobre a etapa atual pelos parâmetros "um de cada vez" ----------
/** cada etapa tem um parâmetro próprio (0/1); quem está subindo, ou já chegou a 1, é a etapa atual */
export function stepper(keys: string[]) {
  const last: Params = {}; let cur = '';
  return (p: Params) => {
    let rise = '', fall = false;
    for (const k of keys) { const a = p[k] ?? 0, b = last[k]; if (a >= 1 || (b !== undefined && a > b)) rise = k; else if (b !== undefined && a < b) fall = true; last[k] = a; }
    if (rise) cur = rise; else if (fall) cur = ''; return cur;
  };
}

// ---------- movimento: fratura (F) + punho (B) ----------
export interface Frac { z: number; tilt: number; dors: number; short: number }
const FAR = -40, PY = 0.1;
/** centro do movimento do punho (y, z) */
export const WRIST: [number, number] = [-0.42, -0.45];
export const NOFRAC: Frac = { z: -2.9, tilt: 0, dors: 0, short: 0 };
/** move a mão inteira, sem deformar os ossos: ângulo do punho b (+ = extensão) somado ao desvio da fratura */
export function setHand(f: Frac, b: number) {
  const [cy, cz] = WRIST, ca = Math.cos(f.tilt), sa = Math.sin(f.tilt), A = f.tilt + b, c = Math.cos(A), s = Math.sin(A);
  const qy = PY + (cy - PY) * ca - (cz - f.z) * sa - f.dors, qz = f.z + (cz - f.z) * ca + (cy - PY) * sa - f.short;
  WARP.value.set(FAR, A, FAR - FAR * c - PY * s - qz + cz * c + cy * s, PY - PY * c + FAR * s - qy + cy * c - cz * s);
}
/** mesmo desvio, para um grupo rígido */
export function setFrac(o: THREE.Object3D, f: Frac) {
  o.quaternion.setFromEuler(new THREE.Euler(f.tilt, 0, 0));
  o.position.set(0, PY, f.z).sub(v(0, PY, f.z).applyQuaternion(o.quaternion)).add(v(0, -f.dors, -f.short));
}
const HAND = `uniform vec4 uWarp;
vec3 handRigid(vec3 w){ float dz=w.z-uWarp.x,a=uWarp.y,dy=w.y-0.1; return vec3(w.x,0.1+dy*cos(a)-dz*sin(a)-uWarp.w,uWarp.x+dz*cos(a)+dy*sin(a)-uWarp.z); }`;
const project = (body: string) => `vObj = position;\nvec4 wp = modelMatrix * vec4(transformed, 1.0);\n${body}\nvec4 mvPosition = viewMatrix * wp;\ngl_Position = projectionMatrix * mvPosition;`;

/** marca materiais que têm movimento próprio (ou ficam parados): o viewer não aplica neles o deslocamento da mão */
export function still(o: THREE.Object3D) { o.traverse(q => { const m = (q as THREE.Mesh).material as THREE.Material | undefined; if (m) m.userData.patched = true; }); }

// ---------- fragmentos de osso com o miolo à mostra ----------
export interface Plane { p: V; n: V; side: 1 | -1; off: { value: number } }
const rough = (x: number, y: number, z: number) => 0.07 * Math.sin(9 * x + 4 * y) + 0.04 * Math.sin(17 * y - 11 * x + 7 * z);
export const plane = (p: V, n: V, side: 1 | -1): Plane => ({ p, n, side, off: { value: 0 } });
function cutMat<T extends THREE.Material>(m: T, cuts: Plane[], hand: boolean): T {
  m.onBeforeCompile = sh => {
    sh.uniforms.uWarp = WARP; cuts.forEach((c, i) => { sh.uniforms['cP' + i] = { value: c.p }; sh.uniforms['cN' + i] = { value: c.n }; sh.uniforms['cO' + i] = c.off; });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${HAND}\nvarying vec3 vObj;`).replace('#include <project_vertex>', project(hand ? 'wp.xyz = handRigid(wp.xyz);' : ''));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vObj;\n${cuts.map((_, i) => `uniform vec3 cP${i}; uniform vec3 cN${i}; uniform float cO${i};`).join('\n')}
float roughCut(vec3 q){ return 0.07*sin(9.0*q.x+4.0*q.y)+0.04*sin(17.0*q.y-11.0*q.x+7.0*q.z); }`).replace('#include <clipping_planes_fragment>',
      '#include <clipping_planes_fragment>\n' + cuts.map((c, i) => `{ vec3 q = vObj - cN${i}*cO${i}; if ((dot(q - cP${i}, cN${i}) + roughCut(q)) * ${c.side.toFixed(1)} < 0.0) discard; }`).join('\n'));
  };
  m.customProgramCacheKey = () => `frat-${hand ? 'h' : 'f'}-${cuts.map(c => c.side).join(',')}`; return m;
}
/** face de fratura: contorno do osso no plano, com cortical clara e esponjosa */
const capCache = new WeakMap<V, THREE.BufferGeometry>(); // o mesmo ponto de corte gera uma face só
function capGeo(geo: THREE.BufferGeometry, p: V, n: V) {
  const old = capCache.get(p); if (old) return old;
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster();
  const u = v(0, 1, 0).addScaledVector(n, -n.y); if (u.lengthSq() < 0.1) u.set(1, 0, 0).addScaledVector(n, -n.x); u.normalize(); const w = n.clone().cross(u);
  const NA = 96, NR = 18, pos: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color(), cort = new THREE.Color(0xf0e2c4), a = new THREE.Color(0xd99a78), b = new THREE.Color(0xb5583f);
  for (let i = 0; i < NA; i++) {
    const t = i / NA * Math.PI * 2, d = u.clone().multiplyScalar(Math.cos(t)).addScaledVector(w, Math.sin(t)); let R = 0.5, h = 0;
    for (let k = 0; k < 3; k++) { rc.set(p.clone().addScaledVector(n, h), d); const q = rc.intersectObject(m, false)[0]; R = q ? q.distance : R; const e = p.clone().addScaledVector(d, R); h = -rough(e.x, e.y, e.z); }
    for (let j = 0; j <= NR; j++) {
      const f = j / NR, q = p.clone().addScaledVector(d, R * f * 0.995), g = -rough(q.x, q.y, q.z); q.addScaledVector(n, g); pos.push(q.x, q.y, q.z);
      const s = Math.sin(i * 12.9 + j * 78.2) * 43758.5; c.copy(a).lerp(b, (s - Math.floor(s)) * 0.8).lerp(cort, sstep(0.84, 0.92, f)); col.push(c.r, c.g, c.b);
      if (j < NR) { const A = i * (NR + 1) + j, B = ((i + 1) % NA) * (NR + 1) + j; idx.push(A, A + 1, B + 1, A, B + 1, B); }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); capCache.set(p, g); return g;
}
export function piece(geo: THREE.BufferGeometry, cuts: Plane[], hand: boolean) {
  const g = new THREE.Group(), outer = cutMat(mat(0xffffff, 0.66, { vertexColors: true, transparent: true }), cuts, hand), skinM = new THREE.Mesh(geo, outer); g.add(skinM);
  const caps = cuts.map((c, i) => { const m = new THREE.Mesh(capGeo(geo, c.p, c.n), cutMat(mat(0xffffff, 0.85, { vertexColors: true, side: THREE.DoubleSide, transparent: true }), cuts.filter((_, j) => j !== i), hand)); g.add(m); return m; });
  g.traverse(o => { o.frustumCulled = false; });
  return Object.assign(g, {
    outer: skinM,
    /** opacidade, cor e recuo das faces (falha óssea) */
    look(op: number, color?: THREE.Color, capOp = op < 0.95 ? op * 0.6 : op) {
      const f = (m: THREE.MeshStandardMaterial, o: number) => { m.opacity = o; m.depthWrite = o > 0.95; if (color) m.color.copy(color); };
      f(outer, op); caps.forEach((c, i) => { f(c.material as THREE.MeshStandardMaterial, capOp); const e = cuts[i].off.value, z = 1 - Math.abs(e) * 0.45; c.scale.setScalar(z); c.position.copy(cuts[i].n).multiplyScalar(e).addScaledVector(cuts[i].p, 1 - z); }); g.visible = op > 0.01;
    },
  });
}
export type Piece = ReturnType<typeof piece>;

// ---------- metal ----------
let env: THREE.DataTexture | null = null;
function studio() {
  if (env) return env; const W = 64, H = 32, d = new Uint8Array(W * H * 4);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const e = j / (H - 1), k = 120 + 100 * sstep(0.3, 0.85, e) + 60 * Math.max(0, Math.sin(i / W * Math.PI * 6)) ** 6 - 45 * sstep(0.42, 0.5, e) * (1 - sstep(0.5, 0.58, e)), o = (j * W + i) * 4; d[o] = d[o + 1] = clamp(k, 0, 255); d[o + 2] = clamp(k + 6, 0, 255); d[o + 3] = 255; }
  env = new THREE.DataTexture(d, W, H); env.mapping = THREE.EquirectangularReflectionMapping; env.colorSpace = THREE.SRGBColorSpace; env.magFilter = env.minFilter = THREE.LinearFilter; env.needsUpdate = true; return env;
}
export const steel = (color = 0xd5dbe1, rough_ = 0.3) => mat(color, rough_, { metalness: 0.75, envMap: studio(), envMapIntensity: 1.1 });

// ---------- parafusos: rosca helicoidal de verdade; eixo local +y, da cabeça (0) à ponta (L) ----------
interface Prof { L: number; pitch: number; r(s: number): number; depth(s: number): number }
function helix({ L, pitch, r, depth }: Prof, NA = 26, per = 9) {
  const NS = Math.ceil(L / pitch * per), pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= NS; j++) for (let i = 0; i < NA; i++) {
    const s = L * j / NS, a = i / NA * Math.PI * 2, f = s / pitch - i / NA, u = f - Math.floor(f), R = r(s) + depth(s) * Math.max(0, 1 - Math.abs(u - 0.5) / 0.3);
    pos.push(R * Math.sin(a), s, R * Math.cos(a)); if (j < NS) { const A = j * NA + i, B = j * NA + (i + 1) % NA; idx.push(A, B, B + NA, A, B + NA, A + NA); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const PITCH = 0.1;
function aim(o: THREE.Object3D, at: V, dir: V, turn: number) { o.position.copy(at); o.quaternion.setFromUnitVectors(Y, dir).multiply(new THREE.Quaternion().setFromAxisAngle(Y, turn)); }
/** parafuso sem cabeça, canulado, com rosca nas duas pontas e haste lisa no meio */
export function headless(L: number) {
  const g = new THREE.Group(), m = steel(0x3f7fb8, 0.3), core = 0.092, bore = 0.045;
  const body = new THREE.Mesh(helix({ L, pitch: PITCH, r: s => core * (s > L - 0.14 ? lerp(1, 0.55, (s - L + 0.14) / 0.14) : 1) * (s < 0.03 ? 0.93 : 1) + (s < 0.52 ? 0.016 : 0), depth: s => 0.055 * (s < 0.5 ? sstep(0, 0.07, s) * (1 - sstep(0.42, 0.5, s)) : sstep(L - 0.86, L - 0.78, s) * (1 - sstep(L - 0.12, L, s))) }), m); g.add(body);
  // extremidades com o furo central
  const dark = mat(0x20282e, 0.7), ring = (r: number, y: number, up: number) => { const a = new THREE.Mesh(new THREE.RingGeometry(bore, r, 28), m), b = new THREE.Mesh(new THREE.CircleGeometry(bore * 1.03, 20), dark); a.rotation.x = b.rotation.x = up * Math.PI / 2; a.position.y = y; b.position.y = y - up * -0.012; g.add(a, b); };
  ring(core + 0.012, 0, 1); ring(core * 0.55, L, -1); g.traverse(o => { o.frustumCulled = false; });
  return Object.assign(g, { L, set: (at: V, dir: V, turn: number) => aim(g, at, dir, turn) });
}
/** parafuso de placa: cabeça baixa com rosca de bloqueio e encaixe em estrela */
export function plateScrew(L: number, r = 0.085, headR = 0.14) {
  const g = new THREE.Group(), m = steel(0xd2a03a, 0.3), H = 0.15;
  g.add(new THREE.Mesh(helix({ L, pitch: PITCH, r: s => s < H ? lerp(headR, headR * 0.82, s / H) : s > L - 0.12 ? lerp(r, 0.025, (s - L + 0.12) / 0.12) : r * 0.82, depth: s => s < H ? 0.013 : 0.045 * (1 - sstep(L - 0.08, L, s)) * sstep(H, H + 0.08, s) }), m));
  const top = new THREE.Mesh(new THREE.CircleGeometry(headR, 28), m); top.rotation.x = Math.PI / 2; g.add(top);
  const sh = new THREE.Shape(); for (let i = 0; i <= 48; i++) { const a = i / 48 * Math.PI * 2, q = headR * (0.44 + 0.1 * Math.cos(6 * a)); if (i) sh.lineTo(q * Math.cos(a), q * Math.sin(a)); else sh.moveTo(q, 0); }
  const star = new THREE.Mesh(new THREE.ShapeGeometry(sh), mat(0x1d2429, 0.8)); star.rotation.x = Math.PI / 2; star.position.y = -0.004; g.add(star);
  return Object.assign(g, { L, set: (at: V, dir: V, turn: number) => aim(g, at, dir, turn) });
}

// ---------- placa volar genérica ----------
export interface Hole { x: number; z: number; r: number; slot?: number }
type F3 = (x: number, y: number, z: number) => number;
/** malha de um campo de distância por "surface nets" */
function nets(f: F3, lo: V, hi: V, h: number) {
  const n = [Math.ceil((hi.x - lo.x) / h) + 1, Math.ceil((hi.y - lo.y) / h) + 1, Math.ceil((hi.z - lo.z) / h) + 1], id = (i: number, j: number, k: number) => i + n[0] * (j + n[1] * k);
  const val = new Float32Array(n[0] * n[1] * n[2]), cell = new Int32Array(val.length).fill(-1), pos: number[] = [], idx: number[] = [];
  for (let k = 0; k < n[2]; k++) for (let j = 0; j < n[1]; j++) for (let i = 0; i < n[0]; i++) val[id(i, j, k)] = f(lo.x + i * h, lo.y + j * h, lo.z + k * h);
  for (let k = 0; k < n[2] - 1; k++) for (let j = 0; j < n[1] - 1; j++) for (let i = 0; i < n[0] - 1; i++) {
    const s = [0, 0, 0]; let c = 0;
    for (let a = 0; a < 8; a++) for (const b of [1, 2, 4]) { if (a & b) continue; const A = val[id(i + (a & 1), j + (a >> 1 & 1), k + (a >> 2))], e = a | b, B = val[id(i + (e & 1), j + (e >> 1 & 1), k + (e >> 2))]; if (A < 0 === B < 0) continue; const t = A / (A - B); s[0] += (a & 1) + (b === 1 ? t : 0); s[1] += (a >> 1 & 1) + (b === 2 ? t : 0); s[2] += (a >> 2) + (b === 4 ? t : 0); c++; }
    if (c) { cell[id(i, j, k)] = pos.length / 3; pos.push(lo.x + (i + s[0] / c) * h, lo.y + (j + s[1] / c) * h, lo.z + (k + s[2] / c) * h); }
  }
  const st = [1, n[0], n[0] * n[1]];
  for (let k = 1; k < n[2] - 1; k++) for (let j = 1; j < n[1] - 1; j++) for (let i = 1; i < n[0] - 1; i++) { const p = id(i, j, k); for (let a = 0; a < 3; a++) { const A = val[p] < 0, B = val[p + st[a]] < 0; if (A === B) continue; const u = st[(a + 1) % 3], w = st[(a + 2) % 3], q = [cell[p], cell[p - u], cell[p - u - w], cell[p - w]]; if (!A) q.reverse(); idx.push(q[0], q[1], q[2], q[0], q[2], q[3]); } }
  return { pos, idx };
}
function poly(px: number, pz: number, P: [number, number][]) {
  let d = 1e9, s = 1;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
    const ex = P[j][0] - P[i][0], ez = P[j][1] - P[i][1], wx = px - P[i][0], wz = pz - P[i][1], t = clamp((wx * ex + wz * ez) / (ex * ex + ez * ez)); d = Math.min(d, (wx - ex * t) ** 2 + (wz - ez * t) ** 2);
    const a = pz >= P[i][1], b = pz < P[j][1], c = ex * wz > ez * wx; if ((a && b && c) || (!a && !b && !c)) s = -s;
  }
  return s * Math.sqrt(d);
}
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
/**
 * Placa: cabeça larga + haste, bordas arredondadas, furos vazados com rebaixo e filetes.
 * head = contorno da cabeça (x, z); shaft = [x, zInicial, zFinal, meiaLargura]; bed(x, z) = y do osso.
 */
export function volarPlate(o: { head: [number, number][]; shaft: [number, number, number, number]; holes: Hole[]; T: number; bed: (x: number, z: number) => number }) {
  const { T, holes, bed } = o, [sx, sa, sb, sw] = o.shaft, R = 0.12;
  const hole2 = (h: Hole, x: number, z: number) => Math.hypot(x - h.x, Math.max(0, Math.abs(z - h.z) - (h.slot ?? 0))) - h.r;
  const flat: F3 = (x, y, z) => {
    const dz = Math.max(sa + sw - z, z - sb, 0), shaft = Math.hypot(Math.max(0, Math.abs(x - sx) - sw + 0.3), Math.max(0, dz - sw + 0.3)) - 0.3 + 0;
    const sh = z < sa + sw ? shaft : Math.max(Math.abs(x - sx) - sw, z - sb), d2 = smin(poly(x, z, o.head) - R, sh, 0.45), e = 0.06, dy = Math.abs(y - T / 2) - T / 2;
    let d = Math.min(Math.max(d2 + e, dy + e), 0) + Math.hypot(Math.max(d2 + e, 0), Math.max(dy + e, 0)) - e;
    d = Math.max(d, (d2 + dy + 0.075) * 0.707);                                            // chanfro
    for (const h of holes) { const q = hole2(h, x, z); d = Math.max(d, -(q + 0.018), -(q - 0.045 + (T - y) * 0.9) * 0.74); }   // furo + rebaixo
    return d;
  };
  const xs = o.head.map(q => q[0]), zs = o.head.map(q => q[1]);
  const { pos, idx } = nets(flat, v(Math.min(...xs, sx - sw) - 0.2, -0.08, sa - 0.1), v(Math.max(...xs, sx + sw) + 0.2, T + 0.08, Math.max(...zs) + 0.25), 0.03);
  const nor: number[] = [], e = 0.012, bent: F3 = (x, y, z) => flat(x, y - bed(x, z), z), n = v(0, 0, 0);
  for (let i = 0; i < pos.length; i += 3) { const x = pos[i], z = pos[i + 2]; pos[i + 1] += bed(x, z); const y = pos[i + 1]; n.set(bent(x + e, y, z) - bent(x - e, y, z), bent(x, y + e, z) - bent(x, y - e, z), bent(x, y, z + e) - bent(x, y, z - e)).normalize(); nor.push(n.x, n.y, n.z); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
  const g = new THREE.Group(), body = new THREE.Mesh(geo, steel(0xaab6c2, 0.34)); g.add(body);
  // filetes na parede de cada furo
  const fm = steel(0x8b97a3, 0.4);
  for (const h of holes) for (let k = 0; k < 3; k++) {
    const s = h.slot ?? 0, pts = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * Math.PI * 2, x = h.x + (h.r - 0.012) * Math.cos(a), z = h.z + (h.r - 0.012) * Math.sin(a) + Math.sign(Math.sin(a)) * s; return v(x, bed(h.x, h.z) + 0.035 + k * 0.04, z); });
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 48, 0.011, 6, true), fm));
  }
  return Object.assign(g, { body });
}

// ---------- instrumentos ----------
const HANDLE = 0x2b6b78;
/** motor/mandril que segura fio ou parafuso: bico na origem, corpo para +y (para fora) */
export function driver(kind: 'mandril' | 'chave') {
  const g = new THREE.Group(), s = steel(0xc3ccd4, 0.32), c = (r0: number, r1: number, y0: number, y1: number, m: THREE.Material, n = 24) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, n), m); q.position.y = (y0 + y1) / 2; g.add(q); return q; };
  if (kind === 'mandril') { c(0.08, 0.2, 0, 0.3, s, 6); c(0.23, 0.23, 0.3, 0.75, s, 12); c(0.3, 0.33, 0.75, 1.9, mat(HANDLE, 0.45)); for (let i = 0; i < 3; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.34, 0.06), mat(0x37444d, 0.6)); const a = i * 2.094; k.position.set(0.24 * Math.sin(a), 0.52, 0.24 * Math.cos(a)); g.add(k); } }
  else { c(0.05, 0.05, 0, 1.5, s, 6); c(0.09, 0.2, 1.5, 1.7, s); const h = c(0.2, 0.22, 1.7, 2.9, mat(HANDLE, 0.45), 10); h.scale.x = 0.92; }
  return Object.assign(g, { set(at: V, out: V, turn: number, on = true) { aim(g, at, out, turn); g.visible = on; } });
}
/** seta de força (tração, empurrão) */
export function arrow(color = 0x1f7a8c) {
  const g = new THREE.Group(), m = mat(color, 0.5, { emissive: color, emissiveIntensity: 0.25, transparent: true, opacity: 0.9 }), a = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 16), m), b = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.45, 20), m); g.add(a, b);
  return Object.assign(g, { set(from: V, dir: V, len: number, op: number) { g.visible = op > 0.02; m.opacity = 0.9 * op; aim(g, from, dir.clone().normalize(), 0); a.scale.y = len; a.position.y = len / 2; b.position.y = len + 0.22; } });
}
/** afastador: lâmina que puxa a borda da pele */
export function retractor() {
  const g = new THREE.Group(), s = steel(0xc7d0d8, 0.3), blade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.6, 0.42), s), arm = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.05, 0.2), s); blade.position.y = -0.36; arm.position.x = 0.85; g.add(blade, arm);
  return Object.assign(g, { set(at: V, side: 1 | -1, on: boolean) { g.position.copy(at); g.rotation.set(0, side > 0 ? 0 : Math.PI, side * 0.0); g.visible = on; } });
}
/** serra de gesso: disco pequeno que oscila */
export function castSaw() {
  const g = new THREE.Group(), d = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.03, 30), steel()), b = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.26, 1.7, 20), mat(HANDLE, 0.45)); d.rotation.z = Math.PI / 2; b.position.y = 1.0; const n = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.5, 0.12), steel()); n.position.y = 0.25; g.add(d, b, n); return g;
}

// ---------- pele com janela cirúrgica ----------
const SOFT = `uniform vec4 uF; uniform vec3 uB;
vec3 softMove(vec3 w){
  float k = smoothstep(uB.z-1.0,uB.z+0.9,w.z), a = uB.x*k; vec2 d = w.yz-uB.yz; vec3 q = vec3(w.x, uB.y+d.x*cos(a)-d.y*sin(a), uB.z+d.y*cos(a)+d.x*sin(a));
  float k2 = smoothstep(uF.x-0.7,uF.x+0.7,w.z); a = uF.y*k2; d = q.yz-vec2(0.1,uF.x); return vec3(q.x, 0.1+d.x*cos(a)-d.y*sin(a)-uF.z*k2, uF.x+d.y*cos(a)+d.x*sin(a)-uF.w*k2); }`;
export interface SoftU { uF: { value: THREE.Vector4 }; uB: { value: THREE.Vector3 } }
export const softU = (): SoftU => ({ uF: { value: new THREE.Vector4(-2.9, 0, 0, 0) }, uB: { value: new THREE.Vector3(0, ...WRIST) } });
export function setSoft(u: SoftU, f: Frac, b: number) { u.uF.value.set(f.z, f.tilt, f.dors, f.short); u.uB.value.x = b; }
/** folga sobre o estiloide do rádio, que ficava rente à superfície */
function roomy(g: THREE.BufferGeometry) {
  const p = g.attributes.position, n = g.attributes.normal;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (x > -1.8) continue; const q = 0.5 * Math.exp(-(((p.getY(i) + 0.35) / 1.1) ** 2) - (((p.getZ(i) + 1.5) / 1.3) ** 2)); p.setXYZ(i, x + n.getX(i) * q, p.getY(i) + n.getY(i) * q, p.getZ(i) + n.getZ(i) * q); }
  return g;
}
/** c = centro na pele; n = normal; u = direção do corte */
export function skinShell(k: Kit, U: SoftU, w: { c: V; n: V; u: V }) {
  const geo = roomy(k.skin().geometry), X = w.n.clone().cross(w.u).normalize();
  const uW = { value: new THREE.Vector4(1, 0, 0, 0) }, uA = { value: 0.16 }; // meio-comprimento, meia-largura, cicatriz, realce local
  const m = new THREE.MeshStandardMaterial({ color: 0xe9b79c, roughness: 0.6, transparent: true, opacity: 1, depthWrite: false });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U, { uW, uA, wC: { value: w.c }, wN: { value: w.n }, wU: { value: w.u }, wX: { value: X } });
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${SOFT}\nvarying vec3 vObj;`).replace('#include <project_vertex>', project('wp.xyz = softMove(wp.xyz);'));
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; uniform vec4 uW; uniform float uA; uniform vec3 wC,wN,wU,wX;').replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.a = uA; { vec3 q = vObj - wC; if (dot(q,wN) > -1.3) {
        float a = dot(q,wU)/max(uW.x,0.01), b = dot(q,wX), half_ = uW.y*sqrt(max(0.0,1.0-a*a)); float d = abs(b)-half_;
        float along = 1.0 - smoothstep(0.92,1.04,abs(a));
        if (uW.y > 0.09 && d < 0.0 && abs(a) < 1.0) discard;
        float near = 1.0 - smoothstep(0.0,1.0,length(vec2(max(0.0,abs(a)-0.9)*uW.x, max(d,0.0)))); diffuseColor.a = max(diffuseColor.a, uW.w*near);
        float rim = along*(1.0 - smoothstep(0.045,0.085,d)); vec3 red = mix(vec3(0.55,0.03,0.05), vec3(0.72,0.36,0.32), uW.z);
        float show = uW.y > 0.001 ? 1.0 : 0.0; diffuseColor.rgb = mix(diffuseColor.rgb, red, rim*show); diffuseColor.a = max(diffuseColor.a, rim*show*0.95);
      } }`);
  };
  const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 5; mesh.frustumCulled = false; mesh.raycast = () => { /* ignora */ };
  return Object.assign(mesh, { set(alpha: number, len = 1, half = 0, scar = 0, local = 0) { uA.value = alpha; uW.value.set(len, half, scar, local); mesh.visible = alpha > 0.005 || half > 0.001; } });
}

// ---------- gesso ----------
const ARM = { x: 0.25, y: 0.3 };
/** malha tubular + gesso enrolado em espiral; abre em duas metades na retirada */
export function plaster(k: Kit, U: SoftU, o: { zMax: number; thumb: boolean; bumps?: V[] }) {
  const g = new THREE.Group(), geo0 = roomy(k.skin().geometry), B = k.at(1, 0, 0, 0, 0), E = k.at(1, 1, 0, 0, k.seg(1, 1).L * 0.8), Z0 = -4.95;
  const uFront = { value: 0 }, uOp = { value: 1 }, uSeam = { value: 0 };
  const layer = (off: number, color: number, side: number, pad: boolean, front: { value: number }, op: { value: number }) => {
    const geo = geo0.clone(), p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) { let q = off; for (const b of o.bumps ?? []) q += 0.34 * Math.exp(-((p.getX(i) - b.x) ** 2 + (p.getY(i) - b.y) ** 2 + (p.getZ(i) - b.z) ** 2) / 0.35); p.setXYZ(i, p.getX(i) + n.getX(i) * q, p.getY(i) + n.getY(i) * q, p.getZ(i) + n.getZ(i) * q); }
    const m = new THREE.MeshStandardMaterial({ color, roughness: 0.92, transparent: true, side: THREE.DoubleSide, emissive: 0xfff4e4, emissiveIntensity: 0.14 });
    m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, U, { uFront: front, uOp: op, uSeam, tB: { value: B }, tE: { value: E } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\n${SOFT}\nvarying vec3 vObj;`).replace('#include <project_vertex>', project('wp.xyz = softMove(wp.xyz);'));
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; uniform float uFront,uOp,uSeam; uniform vec3 tB,tE;').replace('#include <color_fragment>', `#include <color_fragment>
        { vec3 ax = tE - tB; float s = dot(vObj-tB,ax)/dot(ax,ax), d = length(vObj - tB - ax*clamp(s,0.0,1.4)); bool th = s > ${o.thumb ? '-0.3 && d < mix(2.3,1.5,clamp(s,0.0,1.0)) && vObj.x < -2.3 - 1.1*clamp(s,0.0,1.0)' : '0.08 && d < 1.5'};
          float edge = ${o.zMax.toFixed(2)} + ${pad ? '0.18' : '0.0'}; if (vObj.z < ${(pad ? Z0 - 0.15 : Z0).toFixed(2)}) discard;
          ${o.thumb ? 'if (vObj.z > edge && !(th && s < 1.0)) discard; if (th && s > 1.0) discard;' : 'if (vObj.z > edge) discard; if (th && s > 0.22) discard;'}
          float an = atan(vObj.y-${ARM.y.toFixed(2)}, vObj.x-${ARM.x.toFixed(2)})/6.28318 + 0.5, zz = (vObj.z - (${Z0.toFixed(2)}))/0.9, lap = floor(uFront - an), turn = zz - an + 1.0; if (lap < 0.0 || zz > lap + an + 0.5) discard;
          if ((vObj.y-${ARM.y.toFixed(2)})*${side.toFixed(1)} < 0.0) discard;
          float f = fract(turn*2.0), g1 = smoothstep(0.0,0.07,f)*(1.0-smoothstep(0.95,1.0,f)); float weave = ${pad ? '0.5+0.5*sin(vObj.z*70.0+sin(an*300.0))' : '0.5+0.5*sin(vObj.z*46.0)*sin(an*420.0)'};
          diffuseColor.rgb *= mix(0.8,1.0,g1)*mix(0.95,1.0,weave); float cut = 1.0-smoothstep(0.03,0.06,abs(vObj.y-${ARM.y.toFixed(2)})); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.32,0.3,0.27), cut*step(vObj.z, uSeam)); diffuseColor.a = uOp; }`);
    };
    m.customProgramCacheKey = () => `gesso-${side}-${pad}-${o.thumb}-${o.zMax}`;
    const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = pad ? 6 : 7; mesh.frustumCulled = false; mesh.raycast = () => { /* ignora */ }; return mesh;
  };
  const pf = { value: 0 }, po = { value: 1 }, halves = [1, -1].map(s => { const h = new THREE.Group(); h.add(layer(0.07, 0xf7f4ee, s, true, pf, po), layer(0.17, 0xf3f1ea, s, false, uFront, uOp)); g.add(h); return h; });
  const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.85, 28), mat(0xf6f3ec, 0.95)), core = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 0.87, 16), mat(0xb9c4c6, 0.8)); roll.add(core); g.add(roll);
  const turns = (o.zMax - Z0) / 0.9 + (o.thumb ? 5 : 1.2);
  const mats = halves.flatMap(h => h.children.map(c => (c as THREE.Mesh).material as THREE.MeshStandardMaterial));
  return Object.assign(g, {
    /** a, b = quanto do forro e do gesso já foi enrolado; op = opacidade; open = abertura das metades; seam = corte da serra (0..1) */
    set(a: number, b: number, op: number, open = 0, seam = 0) {
      g.visible = a > 0.001 && op > 0.01; pf.value = a * turns; uFront.value = b * turns; po.value = uOp.value = op; for (const m of mats) m.depthWrite = op > 0.93;
      uSeam.value = seam ? lerp(Z0 - 0.1, o.zMax + 4, seam) : -99; halves.forEach((h, i) => { h.position.y = (i ? -1 : 1) * open * 2.2; });
      const w = a < 1 ? a : b, on = (a < 1 && a > 0) || (b > 0 && b < 1); roll.visible = on; if (!on) return;
      // o rolo acompanha a faixa; no fim, contorna o polegar
      const f = w * turns, z = Z0 + f * 0.9, an = (f - Math.floor(f) - 0.5) * Math.PI * 2, th = o.thumb ? sstep(o.zMax - 0.8, o.zMax + 0.8, z) : 0, wide = 1 + 0.12 * sstep(0, 3, z), c = B.clone().lerp(E, clamp((z - B.z) / Math.max(0.1, E.z - B.z)));
      const zz = th ? z : Math.min(o.zMax - 0.3, z); roll.position.set(lerp(ARM.x, c.x, th) + lerp(3.75 * wide, 2, th) * Math.cos(an), lerp(ARM.y, c.y, th) + lerp(2.65, 2, th) * Math.sin(an), Math.max(Z0 + 0.4, Math.min(zz, E.z))); roll.rotation.set(Math.PI / 2, 0, 0); roll.rotateY(an * 5);
    },
  });
}

/** fio de Kirschner: ponta em tip, saindo por out; tail = comprimento fora do osso; bend = dobra final */
export function kwire(r = 0.06) {
  const g = new THREE.Group(), m = steel(0x8f9ba7, 0.3), parts = Array.from({ length: 3 }, () => { const q = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 16), m); g.add(q); return q; }), tip = new THREE.Mesh(new THREE.ConeGeometry(1, 1, 3), m), knee = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), m); g.add(tip, knee); g.traverse(o => { o.frustumCulled = false; });
  // marca em espiral: deixa ver o fio girando
  const mark = new THREE.Mesh(helixMark(), mat(0x6c7a86, 0.4, { metalness: 0.4 })); mark.frustumCulled = false; g.add(mark);
  return Object.assign(g, {
    set(at: V, out: V, len: number, turn: number, hook?: { at: number; dir: V; len: number; k: number }) {
      const d = out.clone().normalize(), a = at.clone().addScaledVector(d, 0.16), L = hook ? hook.at : len, e = at.clone().addScaledVector(d, L);
      setRod(parts[0], r, a, e); aim(tip, at.clone().addScaledVector(d, 0.08), d.clone().negate(), turn); tip.scale.set(r, 0.16, r);
      const h = !!hook; parts[1].visible = knee.visible = h; parts[2].visible = false; if (hook) { const q = d.clone().lerp(hook.dir, hook.k).normalize(); setRod(parts[1], r, e, e.clone().addScaledVector(q, hook.len)); knee.position.copy(e); knee.scale.setScalar(r); }
      mark.visible = !h; aim(mark, a, d, -turn); mark.scale.set(r, Math.max(0.01, L - 0.16) / 5, r);
    },
  });
}
function helixMark() {
  const pts = Array.from({ length: 161 }, (_, i) => { const a = i / 160 * Math.PI * 2 * 10; return v(Math.sin(a), i / 160 * 5, Math.cos(a)); });
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.09, 5);
}
