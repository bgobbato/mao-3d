// Peças das liberações de polia/retináculo (De Quervain e dedo em gatilho): trajetos, teto que se abre, pele que se afasta, instrumentos (clean-room).
import * as THREE from 'three';
import { Sweep } from '../carpal';
import { glass, lerp, mat, metal, rod, setRod, sstep, v, type Kit } from './kit';
import type { Params } from './types';

type V = THREE.Vector3;
export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));

/** ação em curso: a marca (parâmetro 0..1) está subindo ou cheia. Ao sair da etapa ela desce e valem os parâmetros finais */
export function acts() {
  const last: Record<string, number> = {}, st: Record<string, boolean> = {};
  return (p: Params, key: string) => { const x = p[key] ?? 0, l = last[key] ?? 0; if (x >= 0.999 || x > l) st[key] = true; else if (x < l || x === 0) st[key] = false; last[key] = x; return !!st[key]; };
}

/** linha densa medida em cm */
export class Poly {
  readonly acc: number[] = [0];
  constructor(readonly pts: V[]) { for (let i = 1; i < pts.length; i++) this.acc.push(this.acc[i - 1] + pts[i].distanceTo(pts[i - 1])); }
  get len() { return this.acc[this.acc.length - 1]; }
  at(s: number) {
    const { acc, pts } = this, q = Math.min(this.len, Math.max(0, s)); let a = 0, b = acc.length - 1; while (b - a > 1) { const m = (a + b) >> 1; if (acc[m] <= q) a = m; else b = m; }
    return pts[a].clone().lerp(pts[b], (q - acc[a]) / Math.max(1e-6, acc[b] - acc[a]));
  }
  dir(s: number) { return this.at(s + 0.12).sub(this.at(s - 0.12)).normalize(); }
  near(q: V) {
    let best = 0, d = 1e9; const { pts, acc } = this;
    for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = x * x + y * y + z * z || 1e-9, u = clamp01(((q.x - a.x) * x + (q.y - a.y) * y + (q.z - a.z) * z) / l), e = (a.x + x * u - q.x) ** 2 + (a.y + y * u - q.y) ** 2 + (a.z + z * u - q.z) ** 2; if (e < d) { d = e; best = acc[i - 1] + u * (acc[i] - acc[i - 1]); } }
    return best;
  }
  /** n+1 pontos igualmente espaçados entre s0 e s1 */
  even(n: number, s0 = 0, s1 = this.len) { return Array.from({ length: n + 1 }, (_, i) => this.at(lerp(s0, s1, i / n))); }
}
export const smooth = (pts: V[], n = 120) => new Poly(new THREE.CatmullRomCurve3(pts, false, 'centripetal').getPoints(n));

/** trajeto junto ao osso: reto em cada falange, curva curta no lado da palma de cada articulação (sem "corda de arco") */
export function alongFinger(k: Kit, d: number, flex: number[], o: { pre?: V[]; from: [number, number]; to: [number, number]; y: (seg: number, u: number) => number; x?: (seg: number, u: number) => number; soft?: number }) {
  const out: V[] = [...(o.pre ?? [])], s = o.soft ?? 0.35, X = o.x ?? (() => 0);
  const P = (g: number, z: number) => { const u = z / k.seg(d, g).L; return k.at(d, g, X(g, u), o.y(g, u), z); };
  const q = (g: number) => (o.y(g - 1, 1) + o.y(g, 0)) / 2 * Math.tan(THREE.MathUtils.degToRad(Math.max(0, flex[g - 1])) / 2);
  for (let g = o.from[0]; g <= o.to[0]; g++) {
    const L = k.seg(d, g).L, z0 = g === o.from[0] ? o.from[1] : q(g) + s, z1 = g === o.to[0] ? o.to[1] : L - q(g + 1) - s;
    if (g > o.from[0]) { const A = out[out.length - 1].clone(), B = P(g, z0), C = P(g - 1, k.seg(d, g - 1).L - q(g)).lerp(P(g, q(g)), 0.5); for (let i = 1; i < 9; i++) { const t = i / 9; out.push(A.clone().multiplyScalar((1 - t) ** 2).addScaledVector(C, 2 * t * (1 - t)).addScaledVector(B, t * t)); } }
    const n = Math.max(2, Math.round(Math.abs(z1 - z0) / 0.25)); for (let i = 0; i <= n; i++) out.push(P(g, lerp(z0, z1, i / n)));
  }
  return out;
}

/** tubo com raio e cor ao longo do comprimento (s em cm) */
export function cord(N = 160, M = 14, material: THREE.Material = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.35 })) {
  const sw = new Sweep(N, M, true), m = new THREE.Mesh(sw.geo, material); m.frustumCulled = false;
  return Object.assign(m, {
    set(path: Poly, sec: (s: number) => [number, number], side: V, paint: (s: number, c: THREE.Color, a: number) => void) {
      const L = path.len; sw.update(path.even(Math.round(N / 2)), t => sec(t * L), () => side, (t, a, _p, c) => paint(t * L, c, a)); return m;
    },
  });
}

/** casca com espessura: fn(u, v, camada 0 interna / 1 externa) */
export function shell(material: THREE.Material, U = 16, V = 18) {
  const M = 2 * (U + 1), geo = new THREE.BufferGeometry(), pos = new Float32Array((V + 1) * M * 3), idx: number[] = [];
  for (let i = 0; i < V; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = a + M, d = b + M; idx.push(a, b, c, b, d, c); }
  for (const i of [0, V]) for (let j = 0; j < U; j++) { const a = i * M + j, b = a + 1, c = i * M + M - 1 - j, d = c - 1; idx.push(a, b, c, b, d, c); }
  geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const m = new THREE.Mesh(geo, material); m.frustumCulled = false; m.renderOrder = 2;
  return Object.assign(m, {
    fill(fn: (u: number, w: number, layer: 0 | 1) => V) {
      let n = 0; for (let i = 0; i <= V; i++) for (let j = 0; j < M; j++) { const q = j <= U ? fn(j / U, i / V, 1) : fn(1 - (j - U - 1) / U, i / V, 0); pos[n++] = q.x; pos[n++] = q.y; pos[n++] = q.z; }
      geo.attributes.position.needsUpdate = true; geo.computeVertexNormals(); return m;
    },
  });
}

export interface RoofSet { path: Poly; s0: number; s1: number; side: V; out: V; w: number; h: number; leg: number; thick: number; /** 0..1: até onde a lâmina já passou */ cut: number; /** quanto as bordas se afastam */ spread: number; bulge?: (s: number) => number }
/** teto em arco preso ao osso dos dois lados; split = ângulo da linha de corte (90 = meio; 180 = peça única, que nunca é cortada) */
export function roof(material: THREE.Material, split = 90) {
  const g = new THREE.Group(), A = shell(material), B = shell(material); g.add(A, B); const one = split === 180; if (one) B.visible = false; const sp = THREE.MathUtils.degToRad(split);
  const frame = (o: RoofSet, s: number) => { const T = o.path.dir(s), S = o.side.clone().addScaledVector(T, -o.side.dot(T)).normalize(), O = new THREE.Vector3().crossVectors(T, S); if (O.dot(o.out) < 0) O.negate(); return { S, O, c: o.path.at(s) }; };
  return Object.assign(g, {
    parts: [A, B],
    set(o: RoofSet) {
      const F = Array.from({ length: 19 }, (_, i) => frame(o, lerp(o.s0, o.s1, i / 18)));
      (one ? [A] : [A, B]).forEach((m, i) => {
        const sg = i ? -1 : 1, end = i ? Math.PI - sp : sp;
        m.fill((u, w, layer) => {
          const f = F[Math.round(w * 18)], b = o.bulge?.(lerp(o.s0, o.s1, w)) ?? 0, W = o.w + b * 0.7, H = o.h + b, t = layer * o.thick; let x: number, y: number;
          if (one) { const e = Math.max(0, 1 - Math.min(u, 1 - u) / 0.2), th = clamp01((u - 0.2) / 0.6) * Math.PI; x = (W + t) * Math.cos(th) + Math.sign(0.5 - u) * e * e * 0.07; y = (H + t) * Math.sin(th) - o.leg * e; return f.c.clone().addScaledVector(f.S, x).addScaledVector(f.O, y); }
          if (u < 0.25) { const e = 1 - u / 0.25; x = W + t + e * e * 0.07; y = -o.leg * e; } else { const th = (u - 0.25) / 0.75 * end, nx = Math.cos(th) / W, ny = Math.sin(th) / H, l = Math.hypot(nx, ny); x = W * Math.cos(th) + nx / l * t; y = H * Math.sin(th) + ny / l * t; }
          const a = o.spread * 1.5 * sstep(0, 0.45, o.cut * 1.45 - w) * sstep(0.12, 0.6, u), dx = x - W, ca = Math.cos(a), sa = Math.sin(a);
          x = W + dx * ca + y * sa; y = -dx * sa + y * ca;
          return f.c.clone().addScaledVector(f.S, sg * x).addScaledVector(f.O, y);
        });
      });
    },
    /** ponto na linha de corte */
    edge(o: RoofSet, w: number) { const f = frame(o, lerp(o.s0, o.s1, w)); return f.c.addScaledVector(f.S, Math.cos(sp) * o.w).addScaledVector(f.O, Math.sin(sp) * o.h + o.thick); },
  });
}

/** janela de pele: superfície local que recebe o corte, abre e é fechada com pontos */
export function skinPatch(k: Kit, o: { c: V; n: V; along: V; W: number; H: number; C: number; gap: number; floor?: (p: V) => number }) {
  const n = o.n.clone().normalize(), a = o.along.clone().addScaledVector(n, -o.along.dot(n)).normalize(), b = new THREE.Vector3().crossVectors(n, a), g = new THREE.Group();
  // altura da pele por raios, só com os triângulos próximos
  const src = k.skin().geometry, sp = src.attributes.position, si = src.index!.array, near: number[] = [], q = v(0, 0, 0), R = Math.hypot(o.W, o.H) + 0.6;
  for (let i = 0; i < si.length; i += 3) { q.fromBufferAttribute(sp, si[i]).sub(o.c); if (q.dot(n) > -1.5 && Math.hypot(q.dot(a), q.dot(b)) < R) near.push(si[i], si[i + 1], si[i + 2]); }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', sp); lg.setIndex(near); const lm = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster();
  const G = 14, hgt: number[][] = [];
  for (let i = 0; i <= G; i++) { hgt.push([]); for (let j = 0; j <= G; j++) { const p = o.c.clone().addScaledVector(a, lerp(-o.H, o.H, i / G)).addScaledVector(b, lerp(-o.W, o.W, j / G)); rc.set(p.clone().addScaledVector(n, 6), n.clone().negate()); const h = rc.intersectObject(lm, false)[0]; hgt[i].push(Math.max(h ? 6 - h.distance : -0.6, o.floor?.(p) ?? -9)); } }
  const at = (x: number, y: number, up = 0) => { // x ao longo do corte, y para o lado
    const fi = clamp01((x / o.H + 1) / 2) * G, fj = clamp01((y / o.W + 1) / 2) * G, i = Math.min(G - 1, Math.floor(fi)), j = Math.min(G - 1, Math.floor(fj)), u = fi - i, w = fj - j;
    const h = lerp(lerp(hgt[i][j], hgt[i][j + 1], w), lerp(hgt[i + 1][j], hgt[i + 1][j + 1], w), u); return o.c.clone().addScaledVector(a, x).addScaledVector(b, y).addScaledVector(n, h + up);
  };
  const I = 40, J = 16, cols = J + 4, geos = [1, -1].map(sg => {
    const ge = new THREE.BufferGeometry(), nv = (I + 1) * cols; ge.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3)); ge.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 4), 4)); const ix: number[] = [];
    for (let i = 0; i < I; i++) for (let j = 0; j < cols - 1; j++) { if (j === 2) continue; const p = i * cols + j; ix.push(p, p + 1, p + cols, p + 1, p + cols + 1, p + cols); } ge.setIndex(ix);
    const m = new THREE.Mesh(ge, new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, roughness: 0.62, side: THREE.DoubleSide, depthWrite: false })); m.renderOrder = 6; m.frustumCulled = false; g.add(m); return { ge, sg, m };
  });
  const line = cord(40, 8, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 })); g.add(line);
  const stitches = Array.from({ length: 5 }, (_, i) => { const s = new THREE.Group(), m = mat(0x26436e, 0.4), x = lerp(-0.76, 0.76, i / 4) * o.C, w = 0.17; const P = [at(x, -w, -0.03), at(x, -w * 0.6, 0.05), at(x, w * 0.6, 0.05), at(x, w, -0.03)]; for (let j = 0; j < 3; j++) s.add(rod(m, 0.022, P[j], P[j + 1])); const kn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), m); kn.position.copy(P[1]); s.add(kn); g.add(s); return s; });
  const hooks = [1, -1].map(sg => { const h = new THREE.Group(), m = metal(), r = [0, 1, 2].map(() => rod(m, 0.055)); h.add(...r); g.add(h); return { sg, h, r }; });
  const skin = new THREE.Color(0xe6b093), raw = new THREE.Color(0xc4483c), fat = new THREE.Color(0xe8c07a), col = new THREE.Color();
  return Object.assign(g, {
    at, C: o.C,
    /** cut = trecho já cortado (0..1), open = afastamento, alpha = opacidade, sew = pontos (0..1) */
    set(s: { cut: number; open: number; alpha: number; sew?: number; hook?: number; scar?: boolean }) {
      g.visible = s.alpha > 0.01; if (!g.visible) return;
      for (const { ge, sg } of geos) {
        const P = ge.attributes.position as THREE.BufferAttribute, K = ge.attributes.color as THREE.BufferAttribute; let q = 0;
        for (let i = 0; i <= I; i++) {
          const x = lerp(-o.H, o.H, i / I), e = Math.abs(x) / o.C, gp = e < 1 ? s.open * o.gap * Math.pow(Math.cos(e * Math.PI / 2), 0.75) : 0;
          for (let j = 0; j < cols; j++) {
            // colunas 0–2 = parede do corte (pele, gordura); 3.. = superfície
            const d = Math.max(0, j - 3) / J * o.W, y = gp + d * (o.W - gp) / o.W + (j < 2 ? 0.03 * (2 - j) : 0), depth = j === 0 ? -0.36 : j === 1 ? -0.14 : 0.07 * s.open * Math.exp(-d * 4);
            const p = at(x, sg * y, depth), edge = Math.hypot(x / o.H, d / o.W), al = j < 3 ? (gp > 0.03 ? 1 : 0) : 1 - sstep(0.74, 1, edge);
            col.copy(j === 0 ? raw : j === 1 ? fat : skin); if (j === 2 || j === 3) col.lerp(raw, 0.6 * sstep(0.02, 0.15, gp)); P.setXYZ(q, p.x, p.y, p.z); K.setXYZW(q++, col.r, col.g, col.b, al * s.alpha);
          }
        }
        P.needsUpdate = K.needsUpdate = true; ge.computeVertexNormals();
      }
      // emenda sem degrau de luz onde a pele não foi cortada
      const [N1, N2] = geos.map(x => x.ge.attributes.normal as THREE.BufferAttribute), q1 = v(0, 0, 0), q2 = v(0, 0, 0);
      for (let i = 0; i <= I; i++) for (let j = 3; j < 6; j++) { const x = i * cols + j, w = (6 - j) / 3 * (1 - clamp01(s.open * 3) * (Math.abs(lerp(-o.H, o.H, i / I)) < o.C ? 1 : 0)); q1.fromBufferAttribute(N1, x); q2.fromBufferAttribute(N2, x); const f1 = q1.dot(n) < 0 ? -1 : 1, f2 = q2.dot(n) < 0 ? -1 : 1; q1.multiplyScalar(f1); q2.multiplyScalar(f2); const m = q1.clone().add(q2).multiplyScalar(0.5); q1.lerp(m, w).normalize().multiplyScalar(f1); q2.lerp(m, w).normalize().multiplyScalar(f2); N1.setXYZ(x, q1.x, q1.y, q1.z); N2.setXYZ(x, q2.x, q2.y, q2.z); }
      line.visible = s.cut > 0.02 && s.open < 0.25; if (line.visible) { const e = -o.C + 2 * o.C * s.cut, w = s.scar ? 0.028 : 0.05; line.set(new Poly(Array.from({ length: 13 }, (_, i) => at(lerp(-o.C, e, i / 12), 0, 0.01))), () => [w, w * 0.6], b, (_s, c) => c.setHex(s.scar ? 0xc0656a : 0xa5141c)); }
      stitches.forEach((m, i) => { m.visible = (s.sew ?? 0) * 5 > i + 0.5; });
      hooks.forEach(({ sg, h, r }) => { h.visible = (s.hook ?? 0) > 0.05 && s.open > 0.3; if (!h.visible) return; const y = sg * s.open * o.gap, A = at(0, y, -0.32), B = at(0, y + sg * 0.03, 0.16), C = at(0, y + sg * 1.0, 0.42); setRod(r[0], 0.045, A, B); setRod(r[1], 0.045, B, C); setRod(r[2], 0.09, C, C.clone().add(C.clone().sub(B).multiplyScalar(1.4))); });
    },
  });
}

/** bisturi: ponta em tip; hand = direção do cabo; cutDir = sentido do corte */
export function knife() {
  const g = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0xd6dde3, metalness: 0.8, roughness: 0.25, side: THREE.DoubleSide });
  const s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(0.2, 0.12, 0.2, 0.45); s.lineTo(0.14, 0.95); s.lineTo(-0.07, 0.95); s.lineTo(-0.05, 0.3); s.closePath();
  const bl = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }), steel); bl.position.z = -0.015; const h = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 2.4, 6, 14), mat(0x2f4a55, 0.45)); h.position.set(0.03, 2.2, 0); h.scale.z = 0.6; const neck = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.4, 0.07), steel); neck.position.set(0.03, 0.95, 0); g.add(bl, neck, h); g.visible = false;
  return Object.assign(g, { set(tip: V, hand: V, cutDir: V, on: boolean) { g.visible = on; if (!on) return; const Y = hand.clone().normalize(), X = cutDir.clone().addScaledVector(Y, -cutDir.dot(Y)).normalize(); g.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, new THREE.Vector3().crossVectors(X, Y))); g.position.copy(tip); } });
}

/** seringa com êmbolo independente: near 0 (longe) → 1 (ponta no alvo); push 0..1 esvazia */
export function injector() {
  const g = new THREE.Group(), st = metal(), needle = rod(st, 0.03), body = rod(glass(0xcfe6ee, 0.45), 0.24), liq = rod(mat(0x46b4c8, 0.3), 0.19), pl = rod(mat(0x2f4a55), 0.06), cap = rod(mat(0x2f4a55), 0.24), hub = rod(mat(0x2f4a55), 0.1); g.add(needle, hub, liq, body, pl, cap);
  return Object.assign(g, { set(tip: V, from: V, near: number, push: number) {
    g.visible = near > 0.01; if (!g.visible) return; const d = from.clone().normalize(), P = (x: number) => tip.clone().addScaledVector(d, x + (1 - near) * 3), e = lerp(3.25, 2.0, push);
    setRod(needle, 0.03, P(0), P(1.6)); setRod(hub, 0.1, P(1.5), P(1.8)); setRod(liq, 0.19, P(1.8), P(e)); setRod(body, 0.24, P(1.8), P(3.6)); setRod(pl, 0.06, P(e), P(e + 1.1)); setRod(cap, 0.24, P(e + 1.1), P(e + 1.2));
  } });
}

/** órtese moldada: pele deslocada para fora e recortada por uma região suave (GLSL: float reg(vec3 p, vec3 n) < 0 = dentro) */
export function molded(k: Kit, o: { glsl: string; uniforms?: Record<string, THREE.IUniform>; off: number; color: number; opacity?: number; rough?: number; /** GLSL extra que desloca `transformed` */ push?: string }) {
  const geo = k.skin().geometry.clone(), solid = (o.opacity ?? 1) > 0.98;
  const m = new THREE.MeshStandardMaterial({ color: o.color, roughness: o.rough ?? 0.6, side: THREE.DoubleSide, transparent: !solid, opacity: o.opacity ?? 1, depthWrite: solid });
  m.userData.patched = true; // o viewer aplicaria a deformação do rádio por cima deste recorte
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, o.uniforms ?? {}); const decl = Object.entries(o.uniforms ?? {}).map(([n, u]) => `uniform ${typeof u.value === 'number' ? 'float' : 'vec3'} ${n};`).join('\n');
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying vec3 vN;').replace('#include <begin_vertex>', `vec3 transformed = position + normal * ${o.off.toFixed(3)};\nvP = position; vN = normal; ${o.push ?? ''}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vP; varying vec3 vN;\n${decl}\nfloat cap(vec3 p, vec3 a, vec3 b){ vec3 d = b - a; float t = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); return length(p - a - d * t); }\nfloat reg(vec3 p, vec3 n){ ${o.glsl} }`).replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (reg(vP, normalize(vN)) > 0.0) discard;');
  };
  m.customProgramCacheKey = () => 'mold' + o.glsl + o.off + (o.push ?? ''); const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = solid ? 0 : 5; mesh.visible = false; return mesh;
}
