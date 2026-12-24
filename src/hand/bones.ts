// Ossos do punho e da mão por campos de distância (SDF) + "surface nets".
// Clean-room: formas escritas aqui a partir de anatomia geral; nenhuma malha ou dado externo.
// Eixos (cm): x radial (-) → ulnar (+); y dorso (-) → palma (+); z proximal (-) → distal (+).
import * as THREE from 'three';

type V3 = [number, number, number];
type SDF = (x: number, y: number, z: number) => number;

// ---------- primitivas ----------
const smin = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };
const smax = (a: number, b: number, k: number) => -smin(-a, -b, k);
const union = (k: number, ...f: SDF[]): SDF => (x, y, z) => { let d = f[0](x, y, z); for (let i = 1; i < f.length; i++) d = smin(d, f[i](x, y, z), k); return d; };
/** remove b de a */
const carve = (a: SDF, b: SDF, k = 0.1): SDF => (x, y, z) => smax(a(x, y, z), -b(x, y, z), k);

/** elipsoide, com rotação opcional (Euler XYZ) */
function ell(c: V3, r: V3, rot: V3 = [0, 0, 0]): SDF {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).elements;
  return (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2];
    const a = (m[0] * px + m[1] * py + m[2] * pz) / r[0], b = (m[4] * px + m[5] * py + m[6] * pz) / r[1], d = (m[8] * px + m[9] * py + m[10] * pz) / r[2];
    const k0 = Math.sqrt(a * a + b * b + d * d), k1 = Math.sqrt((a / r[0]) ** 2 + (b / r[1]) ** 2 + (d / r[2]) ** 2);
    return k1 < 1e-9 ? -Math.min(...r) : k0 * (k0 - 1) / k1;
  };
}
/** cone arredondado entre dois pontos */
function cone(a: V3, b: V3, ra: number, rb: number): SDF {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2];
    const t = Math.min(1, Math.max(0, (px * bx + py * by + pz * bz) / l2));
    return Math.hypot(px - bx * t, py - by * t, pz - bz * t) - (ra + (rb - ra) * t);
  };
}
/** escala uma forma em torno de um ponto (achatar/alongar) */
const stretch = (f: SDF, c: V3, s: V3): SDF => (x, y, z) => f(c[0] + (x - c[0]) / s[0], c[1] + (y - c[1]) / s[1], c[2] + (z - c[2]) / s[2]) * Math.min(...s);

// ---------- superfície em sela (trapézio ↔ base do 1º metacarpo) ----------
const SC: V3 = [-2.82, 0.04, 2.14];
const SN = new THREE.Vector3(-0.56, 0.2, 0.8).normalize();
const SU = new THREE.Vector3(0, 1, 0).addScaledVector(SN, -SN.y).normalize();
const SV = new THREE.Vector3().crossVectors(SN, SU);
/** distância com sinal à sela; positivo = lado do metacarpo */
const saddle: SDF = (x, y, z) => {
  const px = x - SC[0], py = y - SC[1], pz = z - SC[2];
  const u = px * SU.x + py * SU.y + pz * SU.z, v = px * SV.x + py * SV.y + pz * SV.z;
  return px * SN.x + py * SN.y + pz * SN.z - 0.34 * (u * u - v * v);
};

/** superelipsoide: mais cheio que o elipsoide, sem virar caixa */
function sup(c: V3, r: V3, e = 2.7, rot: V3 = [0, 0, 0]): SDF {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)).elements, mr = Math.min(...r);
  return (x, y, z) => {
    const px = x - c[0], py = y - c[1], pz = z - c[2];
    const a = Math.abs(m[0] * px + m[1] * py + m[2] * pz) / r[0], b = Math.abs(m[4] * px + m[5] * py + m[6] * pz) / r[1], d = Math.abs(m[8] * px + m[9] * py + m[10] * pz) / r[2];
    return (Math.pow(Math.pow(a, e) + Math.pow(b, e) + Math.pow(d, e), 1 / e) - 1) * mr;
  };
}
/** processo curvo: cadeia de cones por uma curva suave; sz alonga a seção no eixo z (lâmina) */
function horn(pts: V3[], r: number[], sz = 1): SDF {
  const z0 = pts[0][2], cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(p[0], p[1], z0 + (p[2] - z0) / sz))), S = 12, seg: SDF[] = [];
  const at = (t: number): V3 => cv.getPoint(t).toArray() as V3;
  const ra = (t: number) => { const u = t * (r.length - 1), k = Math.min(r.length - 2, Math.floor(u)); return r[k] + (r[k + 1] - r[k]) * (u - k); };
  for (let i = 0; i < S; i++) seg.push(cone(at(i / S), at((i + 1) / S), ra(i / S), ra((i + 1) / S)));
  return (x, y, z) => { const q = z0 + (z - z0) / sz; let d = 1e9; for (const f of seg) d = Math.min(d, f(x, y, q)); return d; };
}
/** diáfise por estações [z, meia-largura x, raio palmar, raio dorsal, centro y]; interpolação cúbica */
type Station = [number, number, number, number, number];
function loft(st: Station[], e = 2.2, wedge: (z: number) => number = () => 0): SDF {
  const z0 = st[0][0], z1 = st[st.length - 1][0], T = 80, tab: number[][] = [];
  for (let i = 0; i <= T; i++) {
    const z = z0 + (z1 - z0) * i / T; let k = 0; while (k < st.length - 2 && z > st[k + 1][0]) k++;
    const a = st[k], b = st[k + 1], p = st[Math.max(0, k - 1)], n = st[Math.min(st.length - 1, k + 2)], h = b[0] - a[0], t = (z - a[0]) / h;
    tab.push([1, 2, 3, 4].map(q => {
      const m0 = k ? (b[q] - p[q]) / (b[0] - p[0]) * h : 0, m1 = k < st.length - 2 ? (n[q] - a[q]) / (n[0] - a[0]) * h : 0, t2 = t * t, t3 = t2 * t;
      return (2 * t3 - 3 * t2 + 1) * a[q] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[q] + (t3 - t2) * m1;
    }));
  }
  return (x, y, z) => {
    const u = Math.min(T - 1e-6, Math.max(0, (z - z0) / (z1 - z0) * T)), i = Math.floor(u), f = u - i, A = tab[i], B = tab[i + 1];
    const g = (q: number) => A[q] + (B[q] - A[q]) * f;
    const yy = y - g(3), b = yy > 0 ? g(1) : g(2), w = g(0) * (1 - wedge(z) * Math.max(-1, Math.min(1, yy / b)));
    const d = (Math.pow(Math.pow(Math.abs(x / w), e) + Math.pow(Math.abs(yy / b), e), 1 / e) - 1) * Math.min(w, b);
    return smax(d, Math.max(z0 - z, z - z1), 0.22);
  };
}

// ---------- definição dos ossos ----------
export interface BoneDef { key: string; f: SDF; min: V3; max: V3; step: number; anchor: V3; tone?: number }

const defs: BoneDef[] = [];
const bone = (key: string, f: SDF, min: V3, max: V3, anchor: V3, step = 0.065, tone = 0) => { defs.push({ key, f, min, max, step, anchor, tone }); };

// relevo suave: tira o aspecto de "peça usinada" dos ossos do carpo
const organic = (f: SDF, a = 0.028): SDF => (x, y, z) => f(x, y, z) + a * Math.sin(5.1 * x + 1.7 * z) * Math.sin(4.3 * y - 2.1 * x) * Math.sin(4.7 * z + 2.9 * y) + a * 0.5 * Math.sin(3.1 * x - 4.2 * y + 2.3 * z);

// Articulações: escafoide–rádio/semilunar/capitato/trapézio/trapezoide; semilunar–rádio/piramidal/capitato/hamato;
// piramidal–pisiforme/hamato; trapézio–MC1 (sela) e MC2; trapezoide–MC2; capitato–MC3 (e bordas de MC2/MC4); hamato–MC4 e MC5.

// escafoide: barco com cintura; tubérculo palmar cônico no polo distal
bone('escafoide', organic(
  union(0.26,
    ell([-1.38, -0.52, -0.92], [0.72, 0.64, 0.68], [0, 0.6, 0]),
    cone([-1.5, -0.5, -0.9], [-2.0, -0.26, -0.2], 0.5, 0.42),
    cone([-2.0, -0.26, -0.2], [-2.1, 0.0, 0.5], 0.42, 0.55),
    ell([-1.95, -0.15, 0.6], [0.74, 0.62, 0.56], [0, 0.4, 0]),
    cone([-1.45, -0.55, -0.65], [-1.15, -0.52, 0.25], 0.54, 0.46),
    horn([[-2.1, 0.0, 0.42], [-2.3, 0.42, 0.42], [-2.42, 0.76, 0.36]], [0.46, 0.33, 0.2]))),
  [-3.0, -1.35, -1.8], [-0.5, 1.25, 1.4], [-2.45, 1.0, 0.3], 0.06, 1);

// semilunar: crescente com a concavidade voltada para a cabeça do capitato
bone('semilunar', organic(
  carve(
    union(0.2, ell([-0.32, -0.43, -0.66], [0.86, 0.8, 0.84]), ell([-0.4, -0.1, -0.58], [0.6, 0.46, 0.55])),
    ell([-0.18, -0.42, 0.22], [0.66, 1.0, 0.76]), 0.1), 0.018),
  [-1.35, -1.4, -1.65], [0.7, 0.7, 0.45], [-0.45, 0.3, -0.8]);

// piramidal: pirâmide com ápice distal-ulnar; faceta palmar para o pisiforme
bone('piramidal', organic(
  union(0.28,
    sup([0.95, -0.42, -0.52], [0.78, 0.66, 0.66], 2.4, [0, 0.5, 0]),
    cone([1.1, -0.4, -0.4], [1.95, -0.2, 0.08], 0.56, 0.43))),
  [0.0, -1.3, -1.45], [2.5, 0.5, 0.7], [1.3, 0.2, -0.6], 0.06, 1);

// pisiforme: "ervilha" palmar sobre o piramidal
bone('pisiforme', organic(ell([2.02, 0.56, 0.02], [0.41, 0.45, 0.54], [0.25, 0, 0]), 0.02),
  [1.45, 0.05, -0.7], [2.6, 1.25, 0.7], [2.05, 1.0, -0.2], 0.05, 1);

// trapézio: corpo com sela distal, crista palmar alongada e sulco do flexor radial do carpo (lado ulnar da crista)
const trapBody = union(0.3,
  sup([-2.6, -0.14, 1.62], [0.72, 0.68, 0.84], 2.6, [0, -0.35, 0.25]),
  horn([[-2.55, 0.25, 1.5], [-2.62, 0.55, 1.52], [-2.58, 0.8, 1.54]], [0.4, 0.29, 0.2], 1.9));
const trapGroove = carve(trapBody, cone([-2.08, 0.74, 0.6], [-2.18, 0.72, 2.8], 0.2, 0.2), 0.16);
bone('trapezio', organic((x, y, z) => smax(trapGroove(x, y, z), saddle(x, y, z) + 0.035, 0.1), 0.02),
  [-3.6, -1.1, 0.5], [-1.6, 1.2, 2.8], [-2.6, 1.0, 1.6], 0.06);

// trapezoide: cunha, mais larga no dorso
bone('trapezoide', organic(union(0.34,
  ell([-1.42, -0.72, 1.56], [0.82, 0.56, 0.9]),
  ell([-1.32, -0.18, 1.56], [0.62, 0.46, 0.84])), 0.022),
  [-2.4, -1.4, 0.5], [-0.45, 0.55, 2.65], [-1.4, 0.3, 1.6], 0.06, 1);

// capitato: cabeça redonda proximal, colo estreito e corpo que alarga para o MC3
bone('capitato', organic(
  union(0.26,
    ell([-0.18, -0.42, 0.06], [0.63, 0.7, 0.66]),
    cone([-0.2, -0.45, 0.5], [-0.22, -0.45, 1.1], 0.5, 0.56),
    sup([-0.22, -0.5, 1.78], [0.8, 0.76, 1.05], 2.5),
    ell([-0.2, -0.08, 1.7], [0.52, 0.38, 0.76])), 0.018),
  [-1.15, -1.4, -0.75], [0.7, 0.55, 2.95], [-0.2, 0.35, 1.3], 0.06);

// hamato: cunha de ápice proximal + hâmulo, lâmina que sobe para a palma e se curva para o lado radial
bone('hamato', organic(
  union(0.26,
    cone([0.55, -0.42, 0.42], [1.05, -0.38, 1.45], 0.38, 0.7),
    sup([1.24, -0.42, 1.85], [0.98, 0.7, 0.86], 2.4, [0, 0.12, 0]),
    horn([[1.5, -0.1, 1.86], [1.84, 0.34, 1.88], [1.98, 0.76, 1.9], [1.86, 1.16, 1.88]], [0.38, 0.25, 0.19, 0.18], 1.75)), 0.016),
  [0.05, -1.3, -0.05], [2.55, 1.55, 2.95], [1.5, 0.3, 1.5], 0.055, 1);

// ---------- raios: metacarpo + falanges, cada osso no seu referencial ----------
// Referencial local: x ulnar, y palmar, z distal. Origem do metacarpo = base; da falange = centro de rotação (cabeça do osso proximal).
export type SegKey = 'mc' | 'fp' | 'fm' | 'fd';
export interface Ray { digit: number; mc: THREE.Matrix4; L: number; seg: { key: SegKey; L: number; r: number; w: number }[]; abd: number; rest: number[] }
interface RayDef { digit: number; B: V3; H: V3; pal: V3; base: [number, number]; shaft: [number, number]; head: [number, number]; ph: number[]; pw: number[]; abd: number; rest: number[] }
// comprimentos médios (cm) de falange proximal, média e distal; pw = meia-largura das cabeças
const RAYS: RayDef[] = [
  { digit: 1, B: [-3.02, 0.13, 2.42], H: [-5.1, 0.98, 5.95], pal: [0.8, 0.6, 0], base: [0.76, 0.7], shaft: [0.47, 0.36], head: [0.7, 0.58], ph: [3.1, 2.2], pw: [0.56, 0], abd: 4, rest: [8, 10] },
  { digit: 2, B: [-1.42, -0.42, 2.5], H: [-2.25, -0.2, 8.45], pal: [0.12, 1, 0], base: [0.76, 0.68], shaft: [0.4, 0.4], head: [0.68, 0.66], ph: [3.95, 2.3, 1.75], pw: [0.52, 0.43, 0], abd: 4, rest: [9, 12, 6] },
  { digit: 3, B: [-0.22, -0.5, 2.6], H: [-0.3, -0.36, 8.6], pal: [0.02, 1, 0], base: [0.68, 0.72], shaft: [0.41, 0.42], head: [0.69, 0.68], ph: [4.4, 2.8, 1.85], pw: [0.53, 0.45, 0], abd: 0, rest: [11, 14, 7] },
  { digit: 4, B: [0.86, -0.42, 2.55], H: [1.48, -0.22, 7.95], pal: [-0.08, 1, 0], base: [0.56, 0.62], shaft: [0.34, 0.36], head: [0.6, 0.61], ph: [4.1, 2.65, 1.8], pw: [0.49, 0.42, 0], abd: -2, rest: [13, 16, 8] },
  { digit: 5, B: [1.74, -0.32, 2.5], H: [2.98, 0.02, 7.3], pal: [-0.2, 1, 0], base: [0.56, 0.56], shaft: [0.33, 0.32], head: [0.56, 0.55], ph: [3.25, 1.9, 1.6], pw: [0.43, 0.36, 0], abd: -6, rest: [15, 18, 9] },
];
/** cabeça do metacarpo: círculo no plano sagital, lados achatados, mais larga na palma, fossetas dos colaterais */
function mcHead(L: number, w: number, r: number): SDF {
  const ball = ell([0, 0, L], [w * 1.3, r, r]);
  const pits = union(0.05, ell([w * 1.12, -r * 0.3, L - r * 0.25], [0.2, 0.26, 0.28]), ell([-w * 1.12, -r * 0.3, L - r * 0.25], [0.2, 0.26, 0.28]));
  return carve((x, y, z) => smax(ball(x, y, z), Math.abs(x) - w * (0.93 + 0.12 * Math.max(-1, Math.min(1, y / r))), 0.16), pits, 0.12);
}
/** cabeça de falange: dois côndilos com sulco central (tróclea) */
function trochlea(L: number, w: number, r: number): SDF {
  const a = ell([w * 0.5, 0, L], [w * 0.62, r, r]), b = ell([-w * 0.5, 0, L], [w * 0.62, r, r]), m = cone([-w * 0.4, 0, L], [w * 0.4, 0, L], r * 0.84, r * 0.84);
  return (x, y, z) => smax(smin(smin(a(x, y, z), b(x, y, z), 0.04), m(x, y, z), 0.08), Math.abs(x) - w, 0.1);
}
interface LocalBone { ray: Ray; seg: number; f: SDF; min: V3; max: V3 }
const phal: LocalBone[] = [];
export const rays: Ray[] = [];
for (const R of RAYS) {
  const B = new THREE.Vector3(...R.B), Z = new THREE.Vector3(...R.H).sub(B), L = Z.length(); Z.normalize();
  const Y = new THREE.Vector3(...R.pal); Y.addScaledVector(Z, -Y.dot(Z)).normalize(); const X = new THREE.Vector3().crossVectors(Y, Z);
  const M = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(B); const [hw, hr] = R.head, [bw, bh] = R.base, [sw, sh] = R.shaft, th = R.digit === 1;
  const bow = th ? 0.1 : 0.2;
  const shaft = loft([[-0.42, bw, bh * 0.92, bh, 0], [0.25, bw * 0.98, bh * 0.9, bh * 0.96, 0], [0.95, sw * 1.28, sh * 1.2, sh * 1.18, -bow * 0.45], [L * 0.36, sw * 1.02, sh * 1.05, sh, -bow * 0.95], [L * 0.6, sw, sh, sh * 0.94, -bow], [L * 0.82, sw * 1.25, sh * 1.12, sh * 1.0, -bow * 0.55], [L - 0.05, hw * 0.88, hr * 0.8, hr * 0.72, 0]], 2.15,
    z => 0.2 * Math.max(0, 1 - Math.max(0, z) / 1.1));
  const head = mcHead(L, hw, hr); const extra: SDF[] = [];
  if (R.digit === 3) extra.push(cone([-0.36, -0.42, 0.25], [-0.52, -0.52, -0.42], 0.3, 0.14));   // processo estiloide do 3º metacarpo (dorsorradial)
  if (R.digit === 5) extra.push(ell([0.48, 0.02, 0.18], [0.26, 0.32, 0.38]));                     // tubérculo ulnar (extensor ulnar do carpo)
  const local = union(0.2, shaft, head, ...extra);
  const I = M.clone().invert().elements;
  const world: SDF = (x, y, z) => local(I[0] * x + I[4] * y + I[8] * z + I[12], I[1] * x + I[5] * y + I[9] * z + I[13], I[2] * x + I[6] * y + I[10] * z + I[14]);
  const lo = new THREE.Vector3(1e9, 1e9, 1e9), hi = lo.clone().negate(), v = new THREE.Vector3(), W = Math.max(bw, hw) + 0.22, H = Math.max(bh, hr) + 0.2;
  for (const x of [-W, W]) for (const y of [-H, H]) for (const z of [-0.65, L + hr + 0.12]) { v.set(x, y, z).applyMatrix4(M); lo.min(v); hi.max(v); }
  bone('metacarpos', th ? (x, y, z) => smax(world(x, y, z), 0.035 - saddle(x, y, z), 0.07) : world, lo.toArray() as V3, hi.toArray() as V3,
    v.set(0, 0.5, L * 0.72).applyMatrix4(M).toArray() as V3, 0.07);

  const ray: Ray = { digit: R.digit, mc: M, L, seg: [{ key: 'mc', L, r: hr, w: hw }], abd: R.abd, rest: R.rest }; rays.push(ray);
  let prev: SDF = (x, y, z) => head(x, y, z + L), pr = hr, pw = hw;
  R.ph.forEach((len, i) => {
    const last = i === R.ph.length - 1, w = R.pw[i], r = w * 0.7; const s0 = pr * 0.6; let f: SDF, Ls: number;
    const bw2 = i === 0 ? pw * 1.06 : pw * 1.12, bp = pr * (i === 0 ? 0.92 : 1.0);
    if (!last) {
      Ls = len + pr - r; const a = w * 0.74, b = r * 0.92;
      f = union(0.14, loft([[s0, bw2, bp, bp * 0.92, 0], [pr + 0.25, bw2 * 0.96, bp * 0.9, bp * 0.9, 0], [pr + 0.85, a * 1.16, b * 1.0, b * 1.22, -0.03], [Ls * 0.62, a, b * 0.72, b * 1.12, -0.06], [Ls - 0.45, a * 1.06, b * 0.78, b * 0.95, -0.04], [Ls, w * 0.86, r * 0.8, r * 0.75, 0]], 2.25), trochlea(Ls, w, r));
    } else {
      // falange distal: base larga, cintura e tufo ungueal em "pá"
      Ls = len + pr; const a = pw * 0.52, tf = pw * (th ? 0.86 : 0.88);
      f = loft([[s0, bw2, bp, bp * 0.9, 0], [pr + 0.2, bw2 * 0.95, bp * 0.86, bp * 0.8, 0], [pr + len * 0.46, a * 1.08, a * 0.66, a * 0.84, -0.04], [pr + len * 0.66, a * 1.2, a * 0.5, a * 0.68, -0.02], [pr + len * 0.86, tf * 0.95, a * 0.5, a * 0.52, 0.02], [Ls, tf * 0.8, a * 0.42, a * 0.4, 0.03]], 2.2);
    }
    // a base se molda à cabeça do osso proximal, que permanece redonda (permite fletir sem colisão)
    const p0 = prev, g = f; const cut: SDF = (x, y, z) => smax(g(x, y, z), 0.06 - p0(x, y, z), 0.13);
    const m = Math.max(bw2, bp) + 0.12; phal.push({ ray, seg: i + 1, f: cut, min: [-m, -m, -0.3], max: [m, m, Ls + r + 0.15] });
    ray.seg.push({ key: last ? 'fd' : i === 0 ? 'fp' : 'fm', L: Ls, r: last ? 0 : r, w: last ? pw : w });
    const tro = last ? g : trochlea(Ls, w, r), Lc = Ls; prev = (x, y, z) => tro(x, y, z + Lc); pr = r; pw = w;
  });
}

// ---------- antebraço distal (cortado em z = Z0) ----------
const Z_CUT = -5.4;
const at0 = (f: SDF, cx: number, cy: number): SDF => (x, y, z) => f(x - cx, y - cy, z);
// rádio: metáfise que alarga de forma contínua, estiloide radial, incisura ulnar (molda-se à cabeça da ulna)
const radio = union(0.3,
  at0(loft([[-6.6, 0.8, 0.62, 0.68, 0], [-5.0, 0.82, 0.62, 0.7, 0], [-3.7, 1.08, 0.64, 0.74, 0], [-2.6, 1.55, 0.74, 0.82, 0.02], [-1.75, 1.84, 0.82, 0.86, 0], [-0.7, 1.72, 0.76, 0.78, 0]], 2.35), -1.08, -0.52),
  cone([-2.3, -0.48, -1.7], [-2.78, -0.36, -0.62], 0.56, 0.22),    // estiloide do rádio
  ell([-0.9, -1.27, -2.05], [0.2, 0.26, 0.55]));                   // tubérculo de Lister
// a superfície distal desce do estiloide (radial) para a borda ulnar: inclinação radial
bone('radio', (x, y, z) => smax(Math.max(radio(x, y, z), Z_CUT - z), (z + 1.02 + 0.32 * (x + 1.9)) * 0.9, 0.18), [-3.4, -1.75, -5.6], [1.05, 0.6, -0.3], [-1.3, 0.3, -3.8], 0.08);
// ulna: cabeça na incisura do rádio e estiloide curto, dorsal-ulnar; o vão até o piramidal é do complexo da fibrocartilagem triangular
const ulna = union(0.24,
  at0(loft([[-6.6, 0.56, 0.54, 0.56, 0], [-4.6, 0.5, 0.48, 0.5, 0], [-3.2, 0.52, 0.5, 0.52, 0], [-2.4, 0.7, 0.62, 0.62, 0], [-1.55, 0.72, 0.62, 0.62, 0]], 2.1), 1.52, -0.62),
  cone([1.95, -0.86, -2.0], [2.12, -0.92, -1.2], 0.28, 0.15));     // estiloide da ulna
bone('ulna', (x, y, z) => Math.max(ulna(x, y, z), Z_CUT - z), [0.65, -1.5, -5.6], [2.6, 0.3, -0.9], [1.6, 0.2, -3.8], 0.07);

// ---------- encaixe: osso vizinho "empurra" a face do outro (espaço articular uniforme) ----------
const GAP = 0.03;
const near = (a: BoneDef, b: BoneDef) => [0, 1, 2].every(i => a.min[i] < b.max[i] && b.min[i] < a.max[i]);

// ---------- surface nets ----------
function mesh(d: BoneDef, alone = false): THREE.BufferGeometry {
  const others = alone ? [] : defs.filter(o => o !== d && near(d, o));
  const f: SDF = (x, y, z) => {
    let v = d.f(x, y, z);
    if (v > 0.25) return v;
    for (const o of others) {
      if (x < o.min[0] || x > o.max[0] || y < o.min[1] || y > o.max[1] || z < o.min[2] || z > o.max[2]) continue;
      v = smax(v, (d.f(x, y, z) - o.f(x, y, z)) / 2 + GAP, 0.07);
    }
    return v;
  };
  const h = d.step;
  const n = [0, 1, 2].map(i => Math.ceil((d.max[i] - d.min[i]) / h) + 1);
  const [nx, ny, nz] = n; const val = new Float32Array(nx * ny * nz);
  const id = (i: number, j: number, k: number) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) val[id(i, j, k)] = f(d.min[0] + i * h, d.min[1] + j * h, d.min[2] + k * h);
  const cell = new Int32Array(nx * ny * nz).fill(-1); const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [];
  const e = 0.02; const c8 = new Float32Array(8);
  const boneC = new THREE.Color(d.tone ? 0xe6d5b2 : 0xeee0c2), cartC = new THREE.Color(0xd3dee0), c = new THREE.Color();
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let mask = 0;
    for (let q = 0; q < 8; q++) { c8[q] = val[id(i + (q & 1), j + ((q >> 1) & 1), k + ((q >> 2) & 1))]; if (c8[q] < 0) mask |= 1 << q; }
    if (mask === 0 || mask === 255) continue;
    let sx = 0, sy = 0, sz = 0, m = 0;
    for (let q = 0; q < 8; q++) for (const b of [1, 2, 4]) {
      if (q & b) continue; const r = q | b; if ((c8[q] < 0) === (c8[r] < 0)) continue;
      const t = c8[q] / (c8[q] - c8[r]);
      sx += (q & 1) + (b === 1 ? t : 0); sy += ((q >> 1) & 1) + (b === 2 ? t : 0); sz += ((q >> 2) & 1) + (b === 4 ? t : 0); m++;
    }
    const x = d.min[0] + (i + sx / m) * h, y = d.min[1] + (j + sy / m) * h, z = d.min[2] + (k + sz / m) * h;
    const gx = f(x + e, y, z) - f(x - e, y, z), gy = f(x, y + e, z) - f(x, y - e, z), gz = f(x, y, z + e) - f(x, y, z - e);
    const l = Math.hypot(gx, gy, gz) || 1;
    cell[id(i, j, k)] = pos.length / 3; pos.push(x, y, z); nor.push(gx / l, gy / l, gz / l);
    // cartilagem: tom mais frio onde há um osso encostado
    let dn = 1; for (const o of others) dn = Math.min(dn, o.f(x, y, z));
    c.copy(boneC).lerp(cartC, Math.min(1, Math.max(0, (0.17 - dn) / 0.1)));
    c.multiplyScalar(1 + 0.03 * Math.sin(2.7 * x + 1.9 * y) * Math.sin(2.3 * z - 1.1 * x) + 0.015 * Math.sin(11 * x + 7 * z) * Math.sin(9 * y - 5 * z));
    col.push(c.r, c.g, c.b);
  }
  const A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), N = new THREE.Vector3();
  const tri = (a: number, b: number, q: number) => {
    A.fromArray(pos, a * 3); B.fromArray(pos, b * 3).sub(A); C.fromArray(pos, q * 3).sub(A); B.cross(C);
    N.set(nor[a * 3] + nor[b * 3] + nor[q * 3], nor[a * 3 + 1] + nor[b * 3 + 1] + nor[q * 3 + 1], nor[a * 3 + 2] + nor[b * 3 + 2] + nor[q * 3 + 2]);
    if (B.dot(N) >= 0) idx.push(a, b, q); else idx.push(a, q, b);
  };
  const st = [1, nx, nx * ny];
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const p = id(i, j, k);
    for (let a = 0; a < 3; a++) {
      if ((val[p] < 0) === (val[p + st[a]] < 0)) continue;
      const u = st[(a + 1) % 3], v = st[(a + 2) % 3];
      const q0 = cell[p], q1 = cell[p - u], q2 = cell[p - u - v], q3 = cell[p - v];
      if (q0 < 0 || q1 < 0 || q2 < 0 || q3 < 0) continue;
      tri(q0, q1, q2); tri(q0, q2, q3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

/** separa os triângulos (mesmos vértices/normais, sem emenda visível) */
function split(g: THREE.BufferGeometry, pick: (x: number, y: number, z: number) => boolean): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const p = g.attributes.position, ix = g.index!.array; const a: number[] = [], b: number[] = [];
  for (let i = 0; i < ix.length; i += 3) {
    let x = 0, y = 0, z = 0; for (let j = 0; j < 3; j++) { x += p.getX(ix[i + j]) / 3; y += p.getY(ix[i + j]) / 3; z += p.getZ(ix[i + j]) / 3; }
    (pick(x, y, z) ? b : a).push(ix[i], ix[i + 1], ix[i + 2]);
  }
  return [a, b].map(list => { const s = g.clone(); s.setIndex(list); return s; }) as [THREE.BufferGeometry, THREE.BufferGeometry];
}

export interface BonePart { key: string; geo: THREE.BufferGeometry; anchor: THREE.Vector3 }
export function buildBoneParts(): BonePart[] {
  const out: BonePart[] = [];
  for (const d of defs) {
    const g = mesh(d); const anchor = new THREE.Vector3(...d.anchor);
    if (d.key !== 'hamato') { out.push({ key: d.key, geo: g, anchor }); continue; }
    const [body, hook] = split(g, (x, y) => y > 0.36 && x > 1.4);
    out.push({ key: 'hamato', geo: body, anchor }, { key: 'hamulo', geo: hook, anchor: new THREE.Vector3(1.9, 1.4, 1.88) });
  }
  return out;
}

export interface PhalanxPart { ray: Ray; seg: number; geo: THREE.BufferGeometry }
/** falanges no referencial da articulação proximal (z distal): basta girar o grupo para fletir */
export const buildPhalanges = (): PhalanxPart[] => phal.map(p => ({ ray: p.ray, seg: p.seg, geo: mesh({ key: 'falanges', f: p.f, min: p.min, max: p.max, step: 0.06, anchor: [0, 0, 0] }, true) }));

/** pele: envelope suave em torno dos raios, na posição de repouso. J = centros articulares no mundo, por raio */
export function buildSkin(J: THREE.Vector3[][]): { geo: THREE.BufferGeometry; top: (x: number, z: number) => number } {
  const a3 = (v: THREE.Vector3, dy = 0): V3 => [v.x, v.y + dy, v.z]; const parts: SDF[] = [];
  const wr: V3[] = [[-1.9, 0.3, 1.2], [-1.4, 0.3, 1.2], [-0.4, 0.32, 1.2], [0.7, 0.32, 1.2], [1.6, 0.3, 1.2]];
  J.forEach((j, i) => {
    parts.push(cone(wr[i], a3(j[0], i ? 0.2 : 0), 1.72, i ? 1.22 : 1.12));
    const R = i === 0 ? [1.08, 0.98, 0.72] : i === 4 ? [0.92, 0.78, 0.7, 0.55] : [1.04, 0.92, 0.82, 0.62];
    for (let k = 0; k < j.length - 1; k++) parts.push(cone(a3(j[k], 0.1), a3(j[k + 1], 0.08), R[k], R[k + 1]));
  });
  const arm = stretch(union(0.3, cone([0.35, 0.3, -7], [0.2, 0.3, 0.5], 1.95, 1.8)), [0.3, 0.3, 0], [1.62, 1, 1]);
  const palm = union(0.7, arm, parts[0], ell([-3.35, 1.1, 4.2], [1.75, 1.85, 3.1], [0, -0.5, 0]), ell([2.5, 0.6, 3.2], [1.2, 1.4, 2.6]));
  const f: SDF = (x, y, z) => { let d = palm(x, y, z); for (let i = 1; i < parts.length; i++) d = smin(d, parts[i](x, y, z), 0.28); return Math.max(d, Z_CUT - z); };
  const all = J.flat(), max = (q: 'x' | 'y' | 'z') => Math.max(...all.map(v => v[q])), min = (q: 'x' | 'y' | 'z') => Math.min(...all.map(v => v[q]));
  const geo = mesh({ key: 'pele', f, min: [Math.min(min('x'), -3.6) - 1.5, -2.2, -5.7], max: [Math.max(max('x'), 3.6) + 1.5, max('y') + 1.6, max('z') + 1.2], step: 0.17, anchor: [0, 0, 0] }, true);
  return { geo, top: (x, z) => { let y = 4; for (let i = 0; i < 80; i++) { const d = f(x, y, z); if (d < 0.004) break; y -= d * 0.8; } return y; } };
}
