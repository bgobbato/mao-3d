// Ferramentas dos procedimentos (martelo, flexor, rizartrose): roteiro por etapa, pele que se abre, instrumentos, tendões e polias.
// Clean-room: formas e código escritos aqui.
import * as THREE from 'three';
import { lerp, mat, rod, setRod, sstep, tube, v, type Kit } from './kit';
import type { Params } from './types';

/** aço claro: sem mapa de ambiente, metal muito "metálico" fica preto */
export const metal = () => mat(0xd3dae0, 0.32, { metalness: 0.35 });

// ---------- roteiro ----------
/** Cada etapa tem um parâmetro próprio (ex.: tala1, tala2). Descobre a etapa pelo parâmetro que está subindo, já no primeiro quadro. */
export function script(names: string[]) {
  const last: Params = {}; let cur = '', time = 0;
  const parse = (n: string) => ({ tr: n.replace(/\d+$/, ''), s: +n.replace(/^\D+/, '') });
  return {
    read(p: Params, t: number) {
      let up = '', hold = '';
      for (const n of names) { const x = p[n] ?? 0, d = x - (last[n] ?? x); if (d > 1e-6) up = n; else if (x > 0.5 && d > -1e-6) hold = n; last[n] = x; }
      cur = up || hold; time = t;
    },
    get active() { return cur !== ''; },
    in(tr: string) { return cur !== '' && parse(cur).tr === tr; },
    is(tr: string, s: number) { return cur === tr + s; },
    get t() { return time; },
    /** andamento 0..1 de uma ação da etapa s entre a e b segundos; etapas passadas = 1, futuras = 0 */
    ph(tr: string, s: number, a: number, b: number) { if (!cur) return 0; const c = parse(cur); return c.tr !== tr ? 0 : c.s > s ? 1 : c.s < s ? 0 : sstep(a, b, time); },
  };
}
/** repete ida e volta a partir de t0 */
export const repeat = (t: number, t0: number, period: number, hold = 0.12) => { if (t <= t0) return 0; const u = ((t - t0) % period) / period, r = 0.5 - hold; return sstep(0, r, u) * (1 - sstep(r + hold, 1 - hold * 0.5, u)); };

// ---------- referenciais ----------
export function frame(k: Kit, d: number, s: number) {
  const o = k.at(d, s, 0, 0, 0), ax = (x: number, y: number, z: number) => k.at(d, s, x, y, z).sub(o);
  return new THREE.Matrix4().makeBasis(ax(1, 0, 0), ax(0, 1, 0), ax(0, 0, 1)).setPosition(o);
}
export function setMatrix(o: THREE.Object3D, m: THREE.Matrix4) { m.decompose(o.position, o.quaternion, o.scale); }
/** z do objeto = dir; x o mais perto possível de hint */
export function orient(o: THREE.Object3D, p: THREE.Vector3, dir: THREE.Vector3, hint = v(1, 0, 0)) {
  const Z = dir.clone().normalize(), X = hint.clone().addScaledVector(Z, -hint.dot(Z)); if (X.lengthSq() < 1e-4) X.set(0, 1, 0).addScaledVector(Z, -Z.y); X.normalize();
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, new THREE.Vector3().crossVectors(Z, X), Z)); o.position.copy(p);
}
/** curva com medidas em cm */
export class Path {
  c: THREE.CatmullRomCurve3; len: number;
  constructor(readonly pts: THREE.Vector3[]) { this.c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); this.c.arcLengthDivisions = 260; this.len = this.c.getLength(); }
  private u(s: number) { return Math.min(1, Math.max(0, s / this.len)); }
  at(s: number) { return this.c.getPointAt(this.u(s)); }
  tan(s: number) { return this.c.getTangentAt(this.u(s)); }
  cut(a: number, b: number, n = 24) { return Array.from({ length: n + 1 }, (_, i) => this.at(a + (b - a) * i / n)); }
  near(q: THREE.Vector3) { let s = 0, d = 1e9; for (let i = 0; i <= 160; i++) { const x = this.len * i / 160, e = this.at(x).distanceTo(q); if (e < d) { d = e; s = x; } } const h = this.len / 160; for (let i = -8; i <= 8; i++) { const x = s + h * i / 8, e = this.at(x).distanceTo(q); if (e < d) { d = e; s = x; } } return s; }
}

// ---------- pele com ferida que se abre ----------
/** aH = (posição ao longo do corte, posição lateral, opacidade local) em cm */
export function woundSkin(opacity = 0.3) {
  const u = { uC: { value: 0 }, uL: { value: 0 }, uW: { value: 0 }, uR: { value: 0.07 }, uRed: { value: 0 }, uCol: { value: new THREE.Color(0x9c1a18) } };
  const m = new THREE.MeshStandardMaterial({ color: 0xe9b79c, roughness: 0.55, transparent: true, opacity, depthWrite: false });
  m.userData.patched = true;
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aH; varying vec3 vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = aH;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uC, uL, uW, uR, uRed; uniform vec3 uCol; varying vec3 vH;')
      .replace('#include <color_fragment>', `#include <color_fragment>
float hu = (vH.x - uC) / max(uL, 1e-3), hy = abs(vH.y), hw = uW * max(0.0, 1.0 - hu * hu), hin = step(abs(hu), 1.0) * step(1e-3, uL);
if (hin > 0.5 && hy < hw) discard;
float hr = hin * (1.0 - smoothstep(hw + uR * 0.55, hw + uR, hy)) * uRed;
diffuseColor.rgb = mix(diffuseColor.rgb, uCol, hr); diffuseColor.a = mix(diffuseColor.a * vH.z, 0.96, hr);`);
  };
  return Object.assign(m, {
    /** corte de comprimento 2L; k = avanço do bisturi; open = meia-abertura; heal = vira cicatriz clara */
    wound(L: number, k: number, open: number, heal = 0) {
      u.uL.value = L * k; u.uC.value = -L * (1 - k); u.uW.value = open; u.uRed.value = k > 0.01 ? 1 : 0; u.uR.value = lerp(0.075, 0.045, heal); u.uCol.value.setHex(0x9c1a18).lerp(new THREE.Color(0xc98078), heal);
    },
  });
}

/** contorno da pele de um dedo, acompanhando a flexão; ferida em (seg, z) na face palmar (+1) ou dorsal (-1) */
export function fingerSkin(k: Kit, d: number, w: { seg: number; z: number; side: 1 | -1 }, opacity = 0.3) {
  const R = d === 5 ? [0.92, 0.78, 0.7, 0.55] : [1.02, 0.9, 0.8, 0.62], S = [0, 1, 2, 3].map(i => k.seg(d, i)), N = 72, M = 40;
  const st: [number, number, number][] = [[0, S[0].L - 2.6, R[0] * 1.08], [0, S[0].L - 1.2, R[0] * 1.04], [1, 0, R[0]], [1, S[1].L * 0.28, R[0] * 0.95], [1, S[1].L * 0.6, R[1] * 0.98], [2, 0, R[1]], [2, S[2].L * 0.5, (R[1] + R[2]) * 0.48], [3, 0, R[2]], [3, S[3].L * 0.45, R[2] * 0.95], [3, S[3].L * 0.8, R[3] * 1.1], [3, S[3].L * 1.0, R[3] * 0.86], [3, S[3].L + 0.2, R[3] * 0.5], [3, S[3].L + 0.27, 0.03]];
  const g = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * (M + 1) * 3), aH = new Float32Array(pos.length), idx: number[] = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aH', new THREE.BufferAttribute(aH, 3));
  const material = woundSkin(opacity), mesh = new THREE.Mesh(g, material); mesh.renderOrder = 6; mesh.frustumCulled = false; let seen = -1;
  const ax = (s: number, x: number, y: number) => k.at(d, s, x, y, 0).sub(k.at(d, s, 0, 0, 0));
  return Object.assign(mesh, {
    skin: material,
    follow() {
      if (seen === k.pose) return; seen = k.pose;
      const joint = (s: number, z: number) => z === 0 && s > 0;
      const C = new THREE.CatmullRomCurve3(st.map(([s, z]) => k.at(d, s, 0, 0.09, z)), false, 'centripetal');
      const Y = st.map(([s, z]) => (joint(s, z) ? ax(s, 0, 1).add(ax(s - 1, 0, 1)) : ax(s, 0, 1)).normalize()), X = ax(1, 1, 0).normalize();
      const s = [0]; let prev = C.getPoint(0); for (let i = 1; i <= N; i++) { const q = C.getPoint(i / N); s.push(s[i - 1] + q.distanceTo(prev)); prev = q; }
      const w0 = k.at(d, w.seg, 0, 0.09, w.z); let s0 = 0, best = 1e9; for (let i = 0; i <= N; i++) { const e = C.getPoint(i / N).distanceTo(w0); if (e < best) { best = e; s0 = s[i]; } }
      const c = v(0, 0, 0), n = v(0, 0, 0);
      for (let i = 0; i <= N; i++) {
        const u = i / N * (st.length - 1), a = Math.min(st.length - 2, Math.floor(u)), f = u - a, r = lerp(st[a][2], st[a + 1][2], f < 0.001 ? 0 : f * f * (3 - 2 * f) * 0.4 + f * 0.6); C.getPoint(i / N, c); n.copy(Y[a]).lerp(Y[a + 1], f).normalize();
        for (let j = 0; j <= M; j++) {
          const th = j / M * Math.PI * 2 + (w.side > 0 ? -Math.PI / 2 : Math.PI / 2), x = Math.cos(th) * r, y = Math.sin(th) * r * (Math.sin(th) > 0 ? 1.03 : 0.95), q = (i * (M + 1) + j) * 3;
          pos[q] = c.x + X.x * x + n.x * y; pos[q + 1] = c.y + X.y * x + n.y * y; pos[q + 2] = c.z + X.z * x + n.z * y;
          aH[q] = s[i] - s0; aH[q + 1] = (j / M - 0.5) * Math.PI * 2 * r; aH[q + 2] = sstep(0, 1.6, s[i]);
        }
      }
      g.attributes.position.needsUpdate = true; g.attributes.aH.needsUpdate = true; g.computeVertexNormals();
    },
  });
}
/** unha: placa curva no referencial da falange distal */
export function nail(L: number, r: number) {
  const g = new THREE.PlaneGeometry(1, 1, 14, 12), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const u = p.getX(i) * 1.9, q = p.getY(i) + 0.5, z = L * 0.52 + (L * 0.48 + 0.12) * q, e = r * (1 - 0.2 * q); p.setXYZ(i, Math.sin(u) * e * 0.92, 0.09 - Math.cos(u) * e * 0.98 + 0.05 * q * q, z); }
  g.computeVertexNormals(); const m = new THREE.Mesh(g, mat(0xf4cfc4, 0.25, { transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 7; return m;
}

// ---------- tendões ----------
/** pontas esgarçadas de um tendão rompido */
export function fray(color: number, r: number, n = 7) {
  const g = new THREE.Group(), m = mat(color, 0.4);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, q = i % 2 ? 0.55 : 0.95, l = r * (2.0 + 1.5 * Math.abs(Math.sin(i * 2.3))); const c = new THREE.Mesh(new THREE.ConeGeometry(r * 0.3, l, 7), m); const dir = v(Math.cos(a) * 0.38, Math.sin(a) * 0.3, 1).normalize(); c.quaternion.setFromUnitVectors(v(0, 1, 0), dir); c.position.set(Math.cos(a) * r * q * 0.75, Math.sin(a) * r * q * 0.5, 0).addScaledVector(dir, l * 0.4); g.add(c); }
  return g;
}
/** caminho do flexor profundo junto ao osso em qualquer flexão (as polias o mantêm próximo) */
export function flexorPath(k: Kit, d: 2 | 3 | 4 | 5, which: 'fdp' | 'fds') {
  const S = [0, 1, 2].map(i => k.seg(d, i)), o = which === 'fds' ? 0.27 : 0, pts = k.flexor(d, which).pts.slice(0, 11);
  const y0 = S[0].r + 0.2, y1 = S[1].r + 0.12, y2 = S[2].r + 0.1;
  const Y = (s: number) => k.at(d, s, 0, 1, 0).sub(k.at(d, s, 0, 0, 0));
  const J = (s: number, R: number) => { const a = Y(s - 1), b = Y(s), c = Math.min(1, Math.max(-1, a.dot(b))); return k.at(d, s, 0, 0, 0).addScaledVector(a.add(b).normalize(), R * (1 + 0.42 * (1 - c))); };
  pts.push(k.at(d, 0, 0, y0 + 0.08 + o, S[0].L * 0.64), k.at(d, 0, 0, y0 + o, S[0].L - 0.62), J(1, y0 + 0.02 + o), k.at(d, 1, 0, y0 - 0.12 + o, 0.78), k.at(d, 1, 0, y1 + o, S[1].L * 0.45));
  if (which === 'fds') { pts.push(k.at(d, 1, 0, y1 + o * 0.8, S[1].L * 0.72)); return new Path(pts); }
  pts.push(k.at(d, 1, 0, y1 + 0.02, S[1].L - 0.72), J(2, y1 + 0.08), k.at(d, 2, 0, y1 - 0.02, 0.68), k.at(d, 2, 0, y2, S[2].L * 0.6), k.at(d, 2, 0, y2 + 0.02, S[2].L - 0.42), J(3, y2 + 0.04), k.at(d, 3, 0, S[2].r * 0.9, 0.42), k.at(d, 3, 0, S[2].r * 0.5, 0.8));
  return new Path(pts);
}
export interface Pulley { name: string; seg: number; z: [number, number]; h: number; w: number; y: number }
/** polias: arcos fibrosos presos às bordas do osso, por cima dos tendões */
export function pulleys(k: Kit, d: 2 | 3 | 4 | 5, opacity = 0.5) {
  const S = [0, 1, 2].map(i => k.seg(d, i));
  const list: Pulley[] = [
    { name: 'A1', seg: 0, z: [S[0].L - 0.6, S[0].L - 0.02], h: S[0].r + 0.72, w: 0.6, y: 0.1 },
    { name: 'A2', seg: 1, z: [0.75, S[1].L * 0.52], h: S[1].r + 0.62, w: S[1].w * 0.92, y: 0 },
    { name: 'A4', seg: 2, z: [S[2].L * 0.36, S[2].L * 0.7], h: S[2].r + 0.34, w: S[2].w * 0.92, y: 0 }];
  const m = mat(0xa9c8ea, 0.35, { transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false }), objs = list.map(q => {
    const sh = new THREE.Shape(), n = 26, P = (r: number, a: number): [number, number] => [Math.cos(a) * (q.w + r), q.y + Math.pow(Math.sin(a), 0.75) * (q.h - q.y + r)];
    for (let i = 0; i <= n; i++) { const [x, y] = P(0.05, i / n * Math.PI); if (i) sh.lineTo(x, y); else sh.moveTo(x, y); } for (let i = n; i >= 0; i--) sh.lineTo(...P(0, i / n * Math.PI));
    const g = new THREE.ExtrudeGeometry(sh, { depth: q.z[1] - q.z[0], bevelEnabled: false }); g.translate(0, 0, q.z[0]); const o = new THREE.Mesh(g, m); o.renderOrder = 3; o.userData.key = 'polia'; k.root.add(o); return { q, o };
  });
  let seen = -1; return { list, material: m, follow() { if (seen === k.pose) return; seen = k.pose; for (const { q, o } of objs) setMatrix(o, frame(k, d, q.seg)); } };
}

// ---------- instrumentos ----------
const HANDLE = 0x2f4a55;
export function knife() {
  const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.24, 0.05, 0.3, 0.42); s.lineTo(0.3, 0.95); s.lineTo(0.06, 0.95); s.closePath();
  const b = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.025, bevelEnabled: false }).rotateX(Math.PI / 2), metal()); g.add(b, rod(mat(HANDLE), 0.1, v(0.17, 0, 0.9), v(0.17, 0, 3.6)));
  return Object.assign(g, { set(tip: THREE.Vector3, up: THREE.Vector3, along: THREE.Vector3) { orient(g, tip, up, along); } });
}
/** pinça: duas hastes que se fecham na ponta */
export function forceps() {
  const g = new THREE.Group(), m = metal(), arms = [-1, 1].map(s => { const a = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.025, 3.4, 10).rotateX(Math.PI / 2).translate(0, 0, 1.7), m); a.scale.y = 0.6; g.add(a); return { s, a }; });
  return Object.assign(g, { set(tip: THREE.Vector3, dir: THREE.Vector3, open: number, hint = v(1, 0, 0)) { orient(g, tip, dir, hint); for (const { s, a } of arms) { a.position.x = s * (0.03 + open); a.rotation.y = -s * (0.05 - open / 3.4); } } });
}
/** afastador em gancho; a ponta fica na borda da ferida e puxa para dir */
export function hook() {
  const m = metal(), t = tube(m, 26, 8); t.set([v(0, 0, -0.28), v(0.1, 0, -0.3), v(0.16, 0, -0.1), v(0.17, 0, 0.2), v(0.35, 0, 0.5), v(1.1, 0, 0.75), v(2.6, 0, 1.0)], 0.045); const g = new THREE.Group(); g.add(t);
  return Object.assign(g, { set(p: THREE.Vector3, out: THREE.Vector3, dir: THREE.Vector3) { orient(g, p, out, dir); } });
}
/** motor cirúrgico: o mandril fica em p, corpo para trás */
export function driver() {
  const g = new THREE.Group(), a = mat(0xd9dee2, 0.35, { metalness: 0.3 }), b = mat(HANDLE);
  g.add(rod(metal(), 0.13, v(0, 0, 0), v(0, 0, 0.45)), rod(a, 0.3, v(0, 0, 0.45), v(0, 0, 2.1)), rod(b, 0.24, v(0, 0, 1.6), v(1.7, 0, 1.95))); g.children[1].scale.x = 0.26;
  return Object.assign(g, { set(p: THREE.Vector3, back: THREE.Vector3, hint = v(1, 0, 0)) { orient(g, p, back, hint); } });
}
/** agulha curva de sutura; a ponta fica em p e avança em dir */
export function needle(r = 0.28) {
  const g = new THREE.Group(), t = new THREE.Mesh(new THREE.TorusGeometry(r, 0.024, 8, 30, Math.PI * 0.95), metal()); t.position.set(-r, 0, 0); t.rotation.x = Math.PI / 2; const tip = new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.12, 8).rotateX(Math.PI / 2), metal()); g.add(t, tip);
  return Object.assign(g, { set(p: THREE.Vector3, dir: THREE.Vector3, hint = v(1, 0, 0)) { orient(g, p, dir, hint); } });
}
/** seringa: k = aproximação (0 longe, 1 no alvo), push = êmbolo */
export function injector() {
  const g = new THREE.Group(), n = rod(metal(), 0.03), hub = rod(mat(0xe8eef0), 0.09), body = rod(mat(0xcfe7ef, 0.2, { transparent: true, opacity: 0.45, depthWrite: false }), 0.25), med = rod(mat(0x4fb8d8, 0.3, { transparent: true, opacity: 0.85 }), 0.21), pl = rod(mat(HANDLE), 0.06), cap = rod(mat(HANDLE), 0.22); g.add(n, hub, med, body, pl, cap);
  return Object.assign(g, {
    set(tip: THREE.Vector3, from: THREE.Vector3, k1: number, push: number) {
      const d = from.clone().normalize(), o = (s: number) => tip.clone().addScaledVector(d, s + (1 - k1) * 3.2), top = 4.05 - 1.55 * push;
      setRod(n, 0.03, o(0), o(2.1)); setRod(hub, 0.09, o(2.05), o(2.35)); setRod(body, 0.25, o(2.35), o(4.4)); setRod(med, 0.21, o(2.37), o(top)); setRod(pl, 0.06, o(top), o(top + 2)); setRod(cap, 0.22, o(top + 2), o(top + 2.08)); med.visible = push < 0.98;
    },
  });
}
/** pontos na pele: alças atravessando a linha do corte */
export function stitches(color = 0x25506e) {
  const g = new THREE.Group(), m = mat(color, 0.4); const loops = Array.from({ length: 9 }, () => { const t = tube(m, 14, 6); g.add(t); return t; });
  return Object.assign(g, {
    /** at(i) = [centro, lateral, para fora]; k = quantos já foram dados (0..1) */
    set(n: number, k: number, at: (u: number) => [THREE.Vector3, THREE.Vector3, THREE.Vector3], w = 0.16) {
      loops.forEach((t, i) => { t.visible = i < n && k * n > i + 0.3; if (!t.visible) return; const [c, l, o] = at((i + 0.5) / n), q = (a: number, b: number) => c.clone().addScaledVector(l, a * w).addScaledVector(o, b); t.set([q(-1, -0.02), q(-0.7, 0.07), q(0, 0.08), q(0.7, 0.07), q(1, -0.02)], 0.022); });
    },
  });
}

// ---------- pedaços de osso ----------
export interface Plane { p: THREE.Vector3; n: THREE.Vector3 }
/** recorta um osso: fica o que está do lado positivo de todos os planos (no referencial da malha); interior esponjoso */
export function boneCut(geo: THREE.BufferGeometry, planes: Plane[], rough = 0.02) {
  const P = [0, 1].map(i => planes[i]?.p ?? v(0, 0, 0)), N = [0, 1].map(i => planes[i]?.n.clone().normalize() ?? v(0, 0, 0));
  const cut = <T extends THREE.Material>(m: T) => {
    m.userData.patched = true; m.onBeforeCompile = sh => {
      Object.assign(sh.uniforms, { cP: { value: P }, cN: { value: N } });
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 cP[2]; uniform vec3 cN[2]; varying vec3 vO;').replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
float wob = ${rough.toFixed(3)} * (sin(11.0 * vO.x + 5.0 * vO.y) + sin(17.0 * vO.y - 13.0 * vO.x + 9.0 * vO.z));
for (int i = 0; i < ${planes.length}; i++) if (dot(vO - cP[i], cN[i]) + (i == 0 ? wob : 0.0) < 0.0) discard;`);
    }; m.customProgramCacheKey = () => `bcut-${planes.length}-${rough}`; return m;
  };
  const outer = cut(mat(0xffffff, 0.66, { vertexColors: true, transparent: true })), inner = cut(new THREE.MeshBasicMaterial({ color: 0xc98a68, side: THREE.BackSide, transparent: true }));
  const g = new THREE.Group(); g.add(new THREE.Mesh(geo, inner), new THREE.Mesh(geo, outer)); g.children.forEach(c => { c.frustumCulled = false; });
  return Object.assign(g, { fade(o: number) { g.visible = o > 0.01; for (const m of [outer, inner]) { m.opacity = o; m.depthWrite = o > 0.6; } } });
}
/** faixa plana em anel elíptico: centro, eixos e meias-medidas; mostrar aos poucos com k */
export function belt(c: THREE.Vector3, x: THREE.Vector3, y: THREE.Vector3, z: THREE.Vector3, rx: number, ry: number, width: number) {
  const n = 72, pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; for (const s of [-0.5, 0.5]) pos.push(...c.clone().addScaledVector(x, Math.cos(a) * rx).addScaledVector(y, Math.sin(a) * ry).addScaledVector(z, s * width).toArray()); if (i < n) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, mat(0xf1f3f1, 0.85, { side: THREE.DoubleSide, transparent: true, opacity: 0.88 })); m.renderOrder = 7; m.frustumCulled = false;
  return Object.assign(m, { show(k: number) { m.visible = k > 0.02; g.setDrawRange(0, Math.round(n * k) * 6); } });
}
