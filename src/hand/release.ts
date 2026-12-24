// Liberação aberta do túnel do carpo: roteiro no tempo + cena cirúrgica (pele que se abre, ligamento dividido, instrumentos, pontos).
// Clean-room: geometria e roteiro escritos aqui. Mesmos eixos de carpal.ts (x radial→ulnar, y dorso→palma, z proximal→distal).
import * as THREE from 'three';

type P3 = [number, number, number];
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const ss = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/** linha da pele e do ligamento: ulnar ao nervo mediano */
export const CUTX = 0.25;
const W0 = 0.1, W1 = 3.6;              // extremos da incisão (z)
const AX = 1.7;                        // plano do corte axial

// ---------- roteiro ----------
export interface Surg {
  /** posição z da lâmina na pele (null = fora) e altura acima dela */
  skinBlade: number | null; skinLift: number;
  /** até onde a pele já foi cortada (z; corta de distal para proximal) */
  skinCut: number; spread: number; retr: number;
  probe: number; ligBlade: number | null; ligLift: number;
  /** afastamento das bordas do ligamento em cada z (0..~1.1) */
  gap: (z: number) => number;
  /** formato/cor do nervo e subida do conteúdo do túnel */
  relief: number; rise: number;
  axial: number; sut: number; scarSkin: number; scarLig: number; skin: number; flex: number; bands: number;
}
/** duração da animação de cada etapa (s) */
export const DUR = [0, 6, 7.5, 6.5, 13, 16];
const Z_DIST = 3.3, Z_PROX = -0.45;
const spring = (s: number) => s <= 0 ? 0 : 1 - Math.exp(-3.2 * s) * Math.cos(5.2 * s);
const cyc = (t: number, a: number, p: number, n: number) => { const u = (t - a) / p; return u <= 0 || u >= n ? 0 : 0.5 - 0.5 * Math.cos(u * Math.PI * 2); };

export function script(step: number, t: number): Surg {
  const s: Surg = { skinBlade: null, skinLift: 0, skinCut: W1 + 0.1, spread: 0, retr: 0, probe: 0, ligBlade: null, ligLift: 0, gap: () => 0, relief: 0, rise: 0, axial: 0, sut: 0, scarSkin: 0, scarLig: 0, skin: 1, flex: 0, bands: 0 };
  if (step >= 2) { s.skinCut = W0 - 0.2; s.spread = 1; s.retr = 1; }
  if (step >= 3) { s.gap = () => 1; s.rise = 0.4; s.relief = 0.1; }
  if (step >= 4) { s.rise = 1; }
  if (step >= 5) { s.relief = 1; }
  if (step === 1) {
    const z = lerp(W1, W0, ss(0.9, 2.7, t));
    if (t < 3.4) { s.skinBlade = z; s.skinLift = 1 - ss(0.2, 0.9, t) + ss(2.7, 3.4, t); }
    s.skinCut = t < 0.9 ? W1 + 0.1 : z - (t > 2.7 ? 0.2 : 0);
    s.retr = ss(2.9, 3.7, t); s.spread = 0.1 * ss(1, 2.7, t) + 0.9 * ss(3.7, 5.2, t);
  } else if (step === 2) {
    s.probe = ss(0.3, 1.8, t) * (1 - ss(5.7, 6.5, t));
    const T0 = 2.4, T1 = 5.2, z = lerp(Z_DIST, Z_PROX, clamp((t - T0) / (T1 - T0)));
    if (t > 1.5 && t < 5.9) { s.ligBlade = z; s.ligLift = 1 - ss(1.6, 2.4, t) + ss(5.2, 5.9, t); }
    s.gap = q => spring(t - (T0 + (Z_DIST - q) / (Z_DIST - Z_PROX) * (T1 - T0)) - 0.06);
    s.rise = 0.4 * ss(3.5, 6.5, t); s.relief = 0.1 * ss(4, 7, t);
  } else if (step === 3) {
    s.axial = 1; const T0 = 1.6, T1 = 2.6, z = lerp(4.2, 0, clamp((t - T0) / (T1 - T0)));
    if (t < 3.1) { s.ligBlade = z; s.ligLift = 1 - ss(0.6, 1.5, t) + ss(2.6, 3.1, t); }
    s.gap = () => ss(2.3, 4.2, t); s.rise = ss(2.5, 5, t); s.relief = 0.85 * ss(3, 6, t);
  } else if (step === 4) {
    s.relief = 0.1 + 0.9 * ss(0.6, 4.2, t); s.flex = cyc(t, 5, 3.4, 2); s.bands = ss(4.2, 5, t);
  } else if (step === 5) {
    s.retr = 1 - ss(0.2, 0.9, t); s.spread = 1 - ss(0.6, 2.2, t); const c = ss(0.8, 2.4, t);
    s.gap = () => 1 - 0.62 * c; s.sut = clamp((t - 2.2) / 2) - 0; s.rise = 1 - 0.45 * c;
    const h = ss(5, 6.4, t); s.scarSkin = h; s.scarLig = h; s.skin = 1 - 0.68 * ss(6, 7.6, t); s.bands = ss(6.6, 7.6, t); s.flex = cyc(t, 7.8, 3.6, 2);
  }
  return s;
}

// ---------- câmera por etapa (quadros no tempo) ----------
export interface Cam { t: P3; p: P3 }
const CAMS: Record<number, [number, Cam][]> = {
  1: [[0, { t: [0, 1.4, 3.2], p: [2.5, 23, -7] }], [2.8, { t: [0, 1.4, 3.2], p: [2.5, 23, -7] }], [4.6, { t: [0.1, 1.6, 2.1], p: [2.2, 14, -4.5] }]],
  2: [[0, { t: [0.1, 1.6, 2.1], p: [2.2, 14, -4.5] }], [1.4, { t: [0.1, 1.5, 1.9], p: [4.5, 11.5, -4.5] }]],
  3: [[0, { t: [-0.35, 0.7, 1.2], p: [0.1, 2.6, 13] }]],
  4: [[0, { t: [-0.2, 1.4, 2.0], p: [4.2, 11, -3.5] }], [4, { t: [-0.2, 1.4, 2.0], p: [4.2, 11, -3.5] }], [5.4, { t: [-0.35, 1.4, 3.7], p: [5.6, 16, -6] }]],
  5: [[0, { t: [0.1, 1.6, 2.1], p: [2.2, 14, -4.5] }], [5, { t: [0.1, 1.6, 2.1], p: [2.2, 14, -4.5] }], [7, { t: [-0.9, 0.8, 6], p: [8, 31, -10] }]],
};
export function camera(step: number, t: number, tgt: THREE.Vector3, pos: THREE.Vector3) {
  const K = CAMS[step]; let i = 0; while (i < K.length - 1 && t >= K[i + 1][0]) i++;
  const a = K[i], b = K[Math.min(i + 1, K.length - 1)], k = a === b ? 0 : ss(a[0], b[0], t);
  tgt.set(...a[1].t).lerp(v(...b[1].t), k); pos.set(...a[1].p).lerp(v(...b[1].p), k);
}

// ---------- pele com pregas da palma ----------
const SEG = 26;
const CREASE_GLSL = `
varying vec3 vRest; varying float vPalm; uniform vec4 uSeg[${SEG}]; uniform vec4 uBox; uniform float uHole;
float creaseD(vec2 p){ float d = 9.0; for (int i = 0; i < ${SEG}; i++) { vec2 a = uSeg[i].xy, b = uSeg[i].zw - a; float l = dot(b, b); if (l < 1e-5) continue; float h = clamp(dot(p - a, b) / l, 0.0, 1.0); d = min(d, length(p - a - b * h) + 0.03 * smoothstep(0.75, 1.0, abs(2.0 * h - 1.0)) * 0.0); } return d; }`;
interface SkinUni { uSeg: { value: THREE.Vector4[] }; uBox: { value: THREE.Vector4 }; uHole: { value: number } }
/** hole = 1 recorta a janela onde entra a placa de pele que se abre */
function skinMat(u: SkinUni, basic = false) {
  const m = basic ? new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true }) : new THREE.MeshStandardMaterial({ color: 0xe6ab8d, roughness: 0.62, transparent: true });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 rest; varying vec3 vRest; varying float vPalm;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = rest; vPalm = normal.y;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n${CREASE_GLSL}`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uHole > 0.5 && vPalm > 0.0 && vRest.x > uBox.x && vRest.x < uBox.y && vRest.z > uBox.z && vRest.z < uBox.w) discard;');
    if (!basic) sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      float pk = smoothstep(0.15, 0.6, vPalm), cd = creaseD(vRest.xz);
      float mot = sin(vRest.x * 2.1 + 1.3 * sin(vRest.z * 1.1)) * sin(vRest.z * 1.7 + 0.8 * sin(vRest.x * 1.9));
      diffuseColor.rgb *= 1.0 + 0.035 * mot;
      diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.03, 0.9, 0.88), pk * 0.6);
      diffuseColor.rgb *= 1.0 - pk * (0.34 * (1.0 - smoothstep(0.015, 0.06, cd)) + 0.10 * (1.0 - smoothstep(0.05, 0.28, cd)));`);
  };
  m.customProgramCacheKey = () => `rel-skin-${basic}`; return m;
}

// ---------- malhas em grade ----------
function grid(nu: number, nv: number, mat: THREE.Material | THREE.Material[], flip = false, color = false) {
  const g = new THREE.BufferGeometry(), n = (nu + 1) * (nv + 1), idx: number[] = [];
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); if (color) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; if (flip) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c); }
  g.setIndex(idx); const m = new THREE.Mesh(g, mat); m.frustumCulled = false; return m;
}
const attr = (m: THREE.Mesh, k = 'position') => m.geometry.attributes[k] as THREE.BufferAttribute;
const steel = () => new THREE.MeshStandardMaterial({ color: 0xd3dae0, metalness: 0.3, roughness: 0.3 });

/** bisturi: ponta na origem; o cabo se inclina para proximal (sentido do corte) */
function makeScalpel() {
  const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, 0.02); s.quadraticCurveTo(0.22, -0.13, 0.6, -0.12); s.lineTo(1.15, -0.1); s.lineTo(1.3, 0.12); s.lineTo(0.75, 0.13); s.closePath();
  const bg = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: false }); bg.translate(0, 0, -0.015); g.add(new THREE.Mesh(bg, steel()));
  const h = new THREE.Shape(); h.moveTo(1.05, -0.09); h.lineTo(1.7, -0.14); h.lineTo(4.6, -0.16); h.quadraticCurveTo(4.95, 0, 4.6, 0.16); h.lineTo(1.7, 0.14); h.lineTo(1.05, 0.11); h.closePath();
  const hg = new THREE.ExtrudeGeometry(h, { depth: 0.09, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 }); hg.translate(0, 0, -0.045); g.add(new THREE.Mesh(hg, steel()));
  const a = THREE.MathUtils.degToRad(48); g.setRotationFromMatrix(new THREE.Matrix4().makeBasis(v(0, Math.sin(a), -Math.cos(a)), v(0, Math.cos(a), Math.sin(a)), v(1, 0, 0)));
  const o = new THREE.Group(); o.add(g); o.rotation.z = -0.5; return o;
}
/** afastador de dois dentes; origem na borda da pele, cabo saindo para o lado (sgn) */
function makeRetractor(sgn: number) {
  const g = new THREE.Group(), m = steel(); const tb = (p: THREE.Vector3[], r: number) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 36, r, 10), m);
  for (const s of [-1, 1]) g.add(tb([v(-0.06 * sgn, -0.3, s * 0.3), v(-0.1 * sgn, -0.1, s * 0.3), v(-0.05 * sgn, 0.1, s * 0.3), v(0.18 * sgn, 0.2, s * 0.28), v(0.6 * sgn, 0.34, s * 0.12), v(0.85 * sgn, 0.44, 0)], 0.045));
  g.add(tb([v(0.8 * sgn, 0.42, 0), v(1.8 * sgn, 0.95, 0), v(3.6 * sgn, 1.9, 0)], 0.085)); return g;
}
/** sonda canulada: fica sob o ligamento e protege o conteúdo; origem na ponta (proximal), saída distal para cima */
function makeProbe() {
  const g = new THREE.Group(), path = new THREE.CatmullRomCurve3([v(0, 0, 0), v(0, 0.02, 1.2), v(0, 0.02, 2.6), v(0, 0.16, 3.3), v(0, 0.75, 4.2), v(0, 2.4, 6.2)]);
  const s = new THREE.Shape(); s.moveTo(-0.05, -0.17); s.lineTo(-0.05, 0.17); s.lineTo(0.05, 0.17); s.lineTo(0.01, 0.07); s.lineTo(0.01, -0.07); s.lineTo(0.05, -0.17); s.closePath();
  const N = 60, pr = s.getPoints(), n = pr.length, geo = new THREE.BufferGeometry(), pos: number[] = [], idx: number[] = [];
  for (let i = 0; i <= N; i++) { const p = path.getPointAt(i / N), T = path.getTangentAt(i / N), Y = v(0, T.z, -T.y), w = Math.min(1, 0.35 + i / 5); for (const q of pr) pos.push(p.x + q.y * w, p.y + Y.y * q.x, p.z + Y.z * q.x); }
  for (let i = 0; i < N; i++) for (let j = 0; j < n; j++) { const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n; idx.push(a, b, c, b, d, c); }
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); const flat = geo.toNonIndexed(); flat.computeVertexNormals();
  const m = steel(); m.side = THREE.DoubleSide; g.add(new THREE.Mesh(flat, m)); return g;
}

export interface TendonRef { path: () => THREE.Vector3[]; sec: (t: number, k: number) => [number, number]; digit: number }
export interface Ctx {
  skinGeo: THREE.BufferGeometry; skinTop: (x: number, z: number) => number;
  /** articulações dos dedos (grupos), na posição de repouso ao construir */
  digits: { joints: THREE.Object3D[]; J: THREE.Vector3[] }[]; bind: THREE.Matrix4[][];
  ligXY: (u: number, z: number) => [number, number]; ligT: () => number; lig: { z0: number; z1: number };
  tendons: TendonRef[]; plane: THREE.Plane;
  reg: (key: string, m: THREE.Object3D) => void;
}

const XL = CUTX - 2.5, XR = CUTX + 2.15, ZL = -0.6, ZR = 4.3, E = 0.12, NS = 26, NZ = 120, ND = 6, LU = 20, LV = 90;
export class Release {
  group = new THREE.Group();
  private uni: SkinUni; private uniPatch: SkinUni; private body: THREE.SkinnedMesh; private pre: THREE.SkinnedMesh; private bodyM: THREE.Material; private patchM: THREE.Material;
  private tops: THREE.Mesh[] = []; private walls: THREE.Mesh[] = []; private patch = new THREE.Group(); private H: Float32Array; private hx = 96; private hz = 98;
  private lig: THREE.Mesh[] = []; private ligScar: THREE.Mesh; private line: THREE.Mesh; private lineM: THREE.MeshStandardMaterial; private sutures: THREE.Group[] = [];
  private knife = makeScalpel(); private retr = [makeRetractor(-1), makeRetractor(1)]; private probe = makeProbe();
  private bed: THREE.Mesh; private lumen: THREE.Mesh; private old: THREE.Line; private bands: THREE.Mesh[] = []; private prevGap = '';

  constructor(private c: Ctx) {
    const G = this.group; G.name = 'release';
    // mapa de alturas da pele na região da incisão
    this.H = new Float32Array((this.hx + 1) * (this.hz + 1)); for (let i = 0; i <= this.hx; i++) for (let j = 0; j <= this.hz; j++) this.H[i * (this.hz + 1) + j] = c.skinTop(lerp(XL, XR, i / this.hx), lerp(ZL, ZR, j / this.hz));
    const seg: THREE.Vector4[] = []; const poly = (...p: [number, number][]) => { for (let i = 0; i + 1 < p.length; i++) seg.push(new THREE.Vector4(...p[i], ...p[i + 1])); };
    poly([-3.3, 7.8], [-1.8, 6.4], [-0.95, 4.6], [-0.55, 2.7], [-0.45, 0.6]); poly([-3.3, 7.95], [-1.4, 7.2], [0.9, 6.2], [2.9, 5.6]); poly([4, 6.5], [1.7, 7.2], [-0.4, 8.2], [-1.2, 9.4]); poly([-2.6, -1.0], [0, -1.2], [2.6, -0.95]);
    c.digits.forEach((d, i) => { if (!i) { for (const k of [0, 1]) { const p = d.J[k], a = d.J[k + 1].clone().sub(p).normalize(); seg.push(new THREE.Vector4(p.x - a.z * 0.7, p.z + a.x * 0.7, p.x + a.z * 0.7, p.z - a.x * 0.7)); } return; }
      for (const z of [d.J[0].z + 2.2, d.J[1].z, d.J[2].z]) seg.push(new THREE.Vector4(d.J[1].x - 0.6, z, d.J[1].x + 0.6, z)); });
    while (seg.length < SEG) seg.push(new THREE.Vector4()); seg.length = SEG;
    const box = new THREE.Vector4(XL + E, XR - E, ZL + E, ZR - E); this.uni = { uSeg: { value: seg }, uBox: { value: box }, uHole: { value: 1 } }; this.uniPatch = { uSeg: { value: seg }, uBox: { value: box }, uHole: { value: 0 } };
    // corpo da pele, que acompanha os dedos (pesos por articulação)
    const g = c.skinGeo.clone(); g.deleteAttribute('color'); g.setAttribute('rest', g.attributes.position); this.weights(g);
    const bones: THREE.Object3D[] = [new THREE.Group()], inv = [new THREE.Matrix4()]; c.digits.forEach((d, i) => d.joints.forEach((j, k) => { bones.push(j); inv.push(c.bind[i][k].clone().invert()); }));
    const sk = new THREE.Skeleton(bones as THREE.Bone[], inv); const mk = (m: THREE.Material, o: number) => { const q = new THREE.SkinnedMesh(g, m); q.bind(sk, new THREE.Matrix4()); q.frustumCulled = false; q.renderOrder = o; G.add(q); return q; };
    this.bodyM = skinMat(this.uni); this.pre = mk(skinMat(this.uni, true), 3.5); this.body = mk(this.bodyM, 4);
    // placa de pele de alta resolução, em duas metades, com a parede de gordura
    this.patchM = skinMat(this.uniPatch); const wallM = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide });
    for (const s of [-1, 1]) {
      const t = grid(NS, NZ, this.patchM, s < 0, false); t.geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(attr(t).array.length), 3)); t.geometry.setAttribute('rest', new THREE.BufferAttribute(new Float32Array(attr(t).array.length), 3)); t.renderOrder = 4;
      const w = grid(ND, NZ, wallM, false, true); this.tops.push(t); this.walls.push(w); this.patch.add(t, w);
    }
    G.add(this.patch);
    // fundo da ferida: evita ver "através" da mão entre as estruturas
    this.bed = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5.4), new THREE.MeshStandardMaterial({ color: 0x8e4a3c, roughness: 0.8 })); this.bed.rotation.x = -Math.PI / 2; this.bed.position.set(0, 0.3, 1.8); G.add(this.bed);
    // ligamento em duas metades, com fibras transversais e espessura
    const lm = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.38, clearcoat: 0.45, clearcoatRoughness: 0.3, clippingPlanes: [c.plane] });
    for (let s = 0; s < 2; s++) {
      const m = grid(2 * LU + 2, LV, lm, false, true); const back = new THREE.Mesh(m.geometry, new THREE.MeshBasicMaterial({ color: 0xc6d2dc, side: THREE.BackSide, clippingPlanes: [c.plane] })); back.frustumCulled = false; back.raycast = () => { /* ignora */ }; m.add(back);
      const col = attr(m, 'color'), k = new THREE.Color(), base = new THREE.Color(0xe9ebe6), dark = new THREE.Color(0xbfcad0); let q = 0;
      for (let i = 0; i <= 2 * LU + 2; i++) for (let j = 0; j <= LV; j++) { const z = j / LV * 40, u = i * 0.23; const f = 0.5 + 0.5 * Math.sin(z * 2.9 + 0.7 * Math.sin(u)) * Math.sin(z * 1.23 + 0.5 * Math.sin(u * 0.7 + 2)); k.copy(base).lerp(dark, f * 0.75); col.setXYZ(q++, k.r, k.g, k.b); }
      this.lig.push(m); G.add(m); c.reg('ligamento', m);
    }
    this.ligScar = grid(6, 40, new THREE.MeshStandardMaterial({ color: 0xe3a08f, roughness: 0.55, side: THREE.DoubleSide, transparent: true })); this.ligScar.renderOrder = 2; G.add(this.ligScar);
    // linha fechada da pele: risco vermelho que clareia até a cicatriz
    this.lineM = new THREE.MeshStandardMaterial({ color: 0x9d1a1f, roughness: 0.5 });
    this.line = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 16 }, (_, i) => { const z = lerp(W0, W1, i / 15); return v(CUTX, this.h(CUTX, z) - 0.005, z); })), 60, 0.035, 8), this.lineM); this.line.renderOrder = 5; G.add(this.line); c.reg('cicatriz', this.line);
    const nylon = new THREE.MeshStandardMaterial({ color: 0x24456e, roughness: 0.4 });
    for (let i = 0; i < 6; i++) {
      const z = lerp(W1 - 0.3, W0 + 0.3, i / 5), S = new THREE.Group(), y = this.h(CUTX, z), at = (x: number, o: number, dz = 0) => v(x, this.h(CUTX + x, z) - y + o, dz); const tb = (p: THREE.Vector3[]) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 20, 0.022, 6), nylon);
      S.add(tb([at(-0.34, -0.06), at(-0.27, 0.05), at(0, 0.075), at(0.27, 0.05), at(0.34, -0.06)]), tb([at(0.2, 0.07), at(0.34, 0.2, 0.1), at(0.42, 0.2, 0.24)]), tb([at(0.2, 0.07), at(0.32, 0.18, -0.1), at(0.44, 0.22, -0.2)]));
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), nylon); kn.position.copy(at(0.2, 0.07)); S.add(kn); S.position.set(CUTX, y, z); this.sutures.push(S); G.add(S);
    }
    G.add(this.knife, this.probe, ...this.retr);
    // corte axial: espaço do túnel (atrás de tudo) e contorno do teto antigo
    this.lumen = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ color: 0x7ccfc1, depthTest: false, depthWrite: false })); this.lumen.renderOrder = -10; this.lumen.frustumCulled = false; G.add(this.lumen);
    const op = Array.from({ length: 41 }, (_, i) => { const [x, y] = c.ligXY(i / 20 - 1, AX); return v(x, y, AX + 0.01); }); this.old = new THREE.Line(new THREE.BufferGeometry().setFromPoints(op), new THREE.LineDashedMaterial({ color: 0xb03a2e, dashSize: 0.13, gapSize: 0.09, depthTest: false })); this.old.computeLineDistances(); this.old.renderOrder = 9; G.add(this.old);
    // faixas nos tendões: só para enxergar o deslizamento
    const bm = new THREE.MeshStandardMaterial({ color: 0xc58a52, roughness: 0.5 }), bg = new THREE.CylinderGeometry(1, 1, 1, 18, 1, true);
    for (let i = 0; i < c.tendons.length * 5; i++) { const m = new THREE.Mesh(bg, bm); this.bands.push(m); G.add(m); }
    G.traverse(o => { if (!o.userData.key) o.raycast = () => { /* não captura cliques */ }; });
  }
  dispose() { this.group.traverse(o => (o as THREE.Mesh).geometry?.dispose()); }

  /** altura da pele (bilinear) */
  private h(x: number, z: number) {
    const a = clamp((x - XL) / (XR - XL)) * this.hx, b = clamp((z - ZL) / (ZR - ZL)) * this.hz, i = Math.min(this.hx - 1, a | 0), j = Math.min(this.hz - 1, b | 0), n = this.hz + 1, H = this.H;
    return lerp(lerp(H[i * n + j], H[i * n + j + 1], b - j), lerp(H[(i + 1) * n + j], H[(i + 1) * n + j + 1], b - j), a - i);
  }
  private weights(g: THREE.BufferGeometry) {
    const p = g.attributes.position, si = new Uint16Array(p.count * 4), sw = new Float32Array(p.count * 4), q = v(0, 0, 0), a = v(0, 0, 0), b = v(0, 0, 0); let off = 1; const o0 = this.c.digits.map(d => { const o = off; off += d.joints.length; return o; });
    for (let i = 0; i < p.count; i++) {
      q.fromBufferAttribute(p, i); let best = 0, bd = 1e9;
      this.c.digits.forEach((d, n) => { for (let k = 0; k + 1 < d.J.length; k++) { b.copy(d.J[k + 1]).sub(d.J[k]); const t = clamp(a.copy(q).sub(d.J[k]).dot(b) / b.lengthSq()); const e = a.copy(d.J[k]).addScaledVector(b, t).distanceTo(q); if (e < bd) { bd = e; best = n; } } });
      const d = this.c.digits[best]; let rem = 1; const w = [0, 0, 0, 0];
      for (let k = 0; k < d.joints.length; k++) { b.copy(d.J[k + 1]).sub(d.J[k]).normalize(); if (k) b.add(a.copy(d.J[k]).sub(d.J[k - 1]).normalize()).normalize(); const r = k ? 0.42 : 0.9; const f = ss(-r, r, a.copy(q).sub(d.J[k]).dot(b)); w[k] = rem * (1 - f); rem *= f; }
      w[d.joints.length] = rem; for (let k = 0; k <= d.joints.length; k++) { si[i * 4 + k] = k ? o0[best] + k - 1 : 0; sw[i * 4 + k] = w[k]; }
    }
    g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  }
  /** meia-abertura da pele em z */
  private open(s: Surg, z: number, side: number) {
    const e = Math.max(0, 1 - ((z - (W0 + W1) / 2) / ((W1 - W0) / 2)) ** 2); return s.spread * Math.pow(e, 0.78) * (side < 0 ? 1.5 : 1.05) * ss(0, 0.5, z - s.skinCut);
  }
  /** ponto do ligamento, com a borda livre em u = 0 */
  private ligP(s: Surg, u: number, z: number, side: number): [number, number] {
    const [x, y] = this.c.ligXY(u, z), w = 1 - Math.abs(u), g = s.gap(z); return [x + side * g * (side < 0 ? 1.1 : 0.62) * Math.pow(w, 1.4), y + g * 0.16 * w];
  }
  private updateLig(s: Surg) {
    const t = this.c.ligT() / 2 + 0.01, { z0, z1 } = this.c.lig, R = 2 * LU + 2;
    this.lig.forEach((m, n) => {
      const side = n ? 1 : -1, a = attr(m); let q = 0;
      for (let i = 0; i <= R; i++) for (let j = 0; j <= LV; j++) {
        const top = i <= LU || i === R, r = i === R ? 0 : top ? i / LU : i > 2 * LU + 1 ? 0 : (2 * LU + 1 - i) / LU; const u = side < 0 ? r - 1 : r; const z = lerp(z0, z1, j / LV);
        const [x, y] = this.ligP(s, u, z, side), e = Math.sqrt(clamp(Math.min(j, LV - j) / 3)); a.setXYZ(q++, x, Math.min(y, this.h(x, z) - 0.17) + (top ? t : -t) * e, z);
      }
      a.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere();
      // onde ainda não foi cortado, a emenda das metades não aparece
      const N = attr(m, 'normal'), id = (i: number, j: number) => i * (LV + 1) + j, e0 = side < 0 ? LU : 0, nb = side < 0 ? LU - 1 : 1;
      for (let j = 0; j <= LV; j++) if (s.gap(lerp(z0, z1, j / LV)) < 0.01) for (const i of side < 0 ? [e0] : [e0, R]) N.setXYZ(id(i, j), N.getX(id(nb, j)), N.getY(id(nb, j)), N.getZ(id(nb, j)));
    });
    const a = attr(this.ligScar); let q = 0; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 40; j++) { const z = lerp(z0 + 0.05, z1 - 0.05, j / 40), l = this.ligP(s, 0, z, -1), r = this.ligP(s, 0, z, 1), k = i / 6; a.setXYZ(q++, lerp(l[0], r[0], k), lerp(l[1], r[1], k) + 0.05 * Math.sin(k * Math.PI), z); }
    a.needsUpdate = true; this.ligScar.geometry.computeVertexNormals();
  }
  private floor(z: number) { const { z0, z1 } = this.c.lig, y = this.c.ligXY(0, Math.min(z1, Math.max(z0, z)))[1]; return y + 0.1 - 0.3 * ss(z1, z1 + 0.6, z) - 0.1 * ss(z0, z0 - 0.4, z); }
  private updateSkin(s: Surg) {
    [-1, 1].forEach((side, n) => {
      const T = this.tops[n], a = attr(T), N = attr(T, 'normal'), r = attr(T, 'rest'), w = attr(this.walls[n]), c = attr(this.walls[n], 'color'), W = side < 0 ? CUTX - XL : XR - CUTX; let q = 0; const nn = v(0, 0, 0), k = new THREE.Color();
      const EDGE = [0xd98f78, 0xf3c9b4, 0xf0cf86, 0xf2c867, 0xe9b95c, 0xd98a5a, 0xc05a48].map(x => new THREE.Color(x));
      for (let i = 0; i <= NS; i++) for (let j = 0; j <= NZ; j++) {
        const f = (i / NS) ** 1.5, z = lerp(ZL, ZR, j / NZ), o = this.open(s, z, side), x0 = CUTX + side * f * W, x = x0 + side * o * Math.pow(1 - f, 1.55), b = 0.2 * Math.min(1, o * 1.6) * Math.pow(1 - f, 5);
        a.setXYZ(q, x, this.h(x, z) + b + (i === NS || j === 0 || j === NZ ? -0.05 : 0.004), z); r.setXYZ(q, x0, 1, z); const e = 0.08; nn.set(-(this.h(x + e, z) - this.h(x - e, z)) / (2 * e) + side * -b * 2.2 * -1, 1, -(this.h(x, z + e) - this.h(x, z - e)) / (2 * e)).normalize(); N.setXYZ(q++, nn.x, nn.y, nn.z);
      }
      for (const m of [a, N, r]) m.needsUpdate = true; T.geometry.computeBoundingSphere(); q = 0;
      for (let i = 0; i <= ND; i++) for (let j = 0; j <= NZ; j++) {
        const z = lerp(ZL, ZR, j / NZ), o = this.open(s, z, side), inn = lerp(o, 0.1, ss(0.12, 0.7, o)), d = i / ND, y0 = a.getY(j), y1 = Math.min(y0 - 0.02, this.floor(z)), x0 = a.getX(j), m = Math.min(1, o * 2);
        const bump = i > 1 && i < ND ? 0.05 * m * Math.sin(z * 13 + i * 2.1) * Math.sin(z * 7.3 + i) : 0; w.setXYZ(q, x0 - side * (inn * d * d + bump), lerp(y0, y1, d) - (o < 0.01 ? 0.01 : 0), z);
        k.copy(EDGE[i]).multiplyScalar(1 + 0.1 * Math.sin(z * 17 + i * 3)); c.setXYZ(q++, k.r, k.g, k.b);
      }
      w.needsUpdate = c.needsUpdate = true; this.walls[n].geometry.computeVertexNormals();
    });
  }
  private updateLumen(s: Surg) {
    const P: [number, number][] = []; for (let i = 0; i <= 16; i++) P.push(this.ligP(s, i / 16 - 1, AX, -1)); for (let i = 0; i <= 16; i++) P.push(this.ligP(s, i / 16, AX, 1));
    const g = s.gap(AX), a = P[16], b = P[17]; P.splice(17, 0, ...[0.15, 0.35, 0.5, 0.65, 0.85].map(k => [lerp(a[0], b[0], k), lerp(a[1], b[1], k) + 0.26 * g * Math.sin(k * Math.PI)] as [number, number])); P.push([1.75, 0.35], [0.9, 0.2], [0, 0.2], [-1.2, 0.2], [-2.2, 0.3]);
    const sh = new THREE.Shape(P.map(p => new THREE.Vector2(...p))); this.lumen.geometry.dispose(); this.lumen.geometry = new THREE.ShapeGeometry(sh); this.lumen.geometry.translate(0, 0, AX);
  }

  /** excursão (cm) do tendão para a flexão dada, em graus acima do repouso */
  update(s: Surg, flexDeg: number[][]) {
    const ax = s.axial > 0.5, { z0, z1 } = this.c.lig; const key = [0, 0.7, 1.4, 1.7, 2.1, 2.8].map(z => s.gap(z).toFixed(3)).join() + s.spread.toFixed(3) + s.skinCut.toFixed(2) + this.c.ligT() + ax;
    if (key !== this.prevGap) { this.prevGap = key; this.updateLig(s); if (!ax) this.updateSkin(s); else this.updateLumen(s); }
    const wound = s.spread > 0.004; this.uni.uHole.value = wound ? 1 : 0; this.patch.visible = this.bed.visible = wound && !ax;
    this.body.visible = !ax; this.pre.visible = !ax && s.skin < 0.99; for (const m of [this.bodyM, this.patchM]) { m.opacity = s.skin; m.depthWrite = s.skin > 0.99; }
    this.ligScar.visible = s.scarLig > 0.02; (this.ligScar.material as THREE.Material).opacity = 0.9 * s.scarLig;
    this.line.visible = !ax && !wound && s.skinCut < W0; this.lineM.color.setHex(0x9d1a1f).lerp(new THREE.Color(0xc98478), s.scarSkin); this.line.scale.y = 1;
    this.sutures.forEach((g, i) => { const k = clamp(s.sut * 6 - i) * (1 - s.scarSkin); g.visible = !ax && k > 0.02; g.scale.setScalar(Math.max(0.02, k)); });
    // instrumentos
    const sk = s.skinBlade, lb = s.ligBlade; this.knife.visible = sk !== null || lb !== null;
    if (sk !== null) this.knife.position.set(CUTX, this.h(CUTX, sk) - 0.08 + 2.6 * s.skinLift, sk - 0.6 * s.skinLift);
    else if (lb !== null) { const q = Math.min(z1, Math.max(z0, lb)), [x, y] = this.c.ligXY(0, q); this.knife.position.set(x, y - 0.1 + 2.6 * s.ligLift, lb + (ax ? 0.5 : -0.4) * s.ligLift); }
    this.probe.visible = !ax && s.probe > 0.01; { const a = 1 - ss(0, 0.45, s.probe), b = 1 - ss(0.4, 1, s.probe), [x, y] = this.c.ligXY(0, 1.4); this.probe.position.set(x, y - 0.17 + 1.9 * a, -0.35 + 3.5 * b + 1.2 * a); this.probe.rotation.x = -0.3 * b; }
    this.retr.forEach((g, n) => { const side = n ? 1 : -1; g.visible = !ax && s.retr > 0.01; const z = n ? 1.75 : 1.95, o = this.open(s, z, side), x = CUTX + side * o, k = 1 - s.retr; g.position.set(x + side * 1.6 * k, this.h(x, z) + 0.18 + 2.2 * k, z); });
    this.lumen.visible = ax; this.old.visible = ax && s.gap(AX) > 0.03;
    // faixas dos tendões
    const show = s.bands > 0.02; this.bands.forEach(m => { m.visible = false; }); if (!show) return; const T = v(0, 0, 0);
    this.c.tendons.forEach((t, n) => {
      const cv = new THREE.CatmullRomCurve3(t.path(), false, 'centripetal'), L = cv.getLength(), f = flexDeg[t.digit - 1] ?? [], ex = (f[0] * 1.0 + f[1] * 0.8 + (f[2] ?? 0) * 0.45) * Math.PI / 180;
      for (let i = 0; i < 5; i++) { const u = (5.3 + i * 1.15 + n * 0.23 - ex) / L, m = this.bands[n * 5 + i], [a, b] = t.sec(u, 1.03); cv.getPointAt(u, m.position); cv.getTangentAt(u, T); m.quaternion.setFromUnitVectors(v(0, 1, 0), T); m.scale.set(a * 1.04 * s.bands, 0.13, b * 1.04 * s.bands); m.visible = true; }
    });
  }
}
