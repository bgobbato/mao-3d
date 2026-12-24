// Túnel do carpo 3D procedural (clean-room: só geometria three.js, nada de malhas externas).
// Eixos (cm): x = lado radial (-) ao ulnar (+); y = volar/palma (+) ao dorso (-); z = proximal (-) ao distal (+).
// Mão DIREITA inteira, antebraço cortado em z=-5.4: arco ósseo, ligamento transverso, conteúdo do túnel e dedos articulados.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { buildBoneParts, buildPhalanges, buildSkin, rays, type Ray } from './bones';
import { camera as surgCam, CUTX, DUR, Release, script, type Surg } from './release';
import { CARPAL_INFO, CARPAL_LABELS, CARPAL_TREATMENTS } from './catalog';

export type CarpalStateId = 'normal' | 'leve' | 'moderada' | 'grave';
export type CarpalTreatmentId = 'liberacao';
export interface CarpalStepInfo { k: number; n: number; progress: number; playing: boolean }
export interface CarpalPick { key: string; title: string; text: string; x: number; y: number }

const Z0 = -5.4;
// parâmetros por estado: flat = achatamento do nervo, red = inflamação (cor), syn = espessamento da sinóvia, atro = atrofia tenar
const STATES: Record<CarpalStateId, { flat: number; red: number; syn: number; atro: number; lig: number }> = {
  normal: { flat: 0, red: 0, syn: 0, atro: 0, lig: 0 },
  leve: { flat: 0.42, red: 0.2, syn: 0.3, atro: 0, lig: 0.2 },
  moderada: { flat: 0.75, red: 0.55, syn: 0.65, atro: 0, lig: 0.5 },
  grave: { flat: 1, red: 0.9, syn: 1, atro: 1, lig: 0.8 },
};
/** flexão extra (graus) no gesto de abrir e fechar a mão */
const FLEX = [[12, 32], [52, 66, 34], [55, 68, 36], [57, 68, 36], [58, 66, 34]];
const sstep = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

// ---------- tubo varrido por uma curva, com seção elíptica variável (nervo, tendões, bainhas, músculos) ----------
type P3 = [number, number, number];
type Section = (t: number, p: THREE.Vector3) => [number, number];
export class Sweep {
  geo = new THREE.BufferGeometry(); protected pos: Float32Array; protected col: Float32Array | null = null;
  constructor(readonly N = 90, readonly M = 14, colored = false) {
    const nv = (N + 1) * M + 2; this.pos = new Float32Array(nv * 3); const idx: number[] = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) {
      const a = i * M + j, b = i * M + (j + 1) % M, c = (i + 1) * M + j, d = (i + 1) * M + (j + 1) % M;
      idx.push(a, b, c, b, d, c);
    }
    const c0 = (N + 1) * M, c1 = c0 + 1;
    for (let j = 0; j < M; j++) { idx.push(c0, (j + 1) % M, j); idx.push(c1, N * M + j, N * M + (j + 1) % M); }
    this.geo.setIndex(idx); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    if (colored) { this.col = new Float32Array(nv * 3); this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); }
  }
  /** side(t) = direção lateral (ulnar) da seção; paint(t, ângulo, p, cor) pinta por vértice */
  update(pts: THREE.Vector3[], sec: Section, side: (t: number) => THREE.Vector3, paint?: (t: number, a: number, p: THREE.Vector3, c: THREE.Color) => void) {
    const { N, M, pos, col } = this; const cv = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const c = new THREE.Vector3(), T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), k = new THREE.Color(); let p = 0;
    const put = (i: number, x: number, y: number, z: number) => { pos[i * 3] = x; pos[i * 3 + 1] = y; pos[i * 3 + 2] = z; };
    for (let i = 0; i <= N; i++) {
      const t = i / N; cv.getPoint(t, c); cv.getTangent(t, T); X.copy(side(t)); X.addScaledVector(T, -X.dot(T)).normalize(); Y.crossVectors(T, X);
      const [rx, ry] = sec(t, c);
      for (let j = 0; j < M; j++) {
        const a = j / M * Math.PI * 2, u = Math.cos(a) * rx, v = Math.sin(a) * ry; put(p, c.x + X.x * u + Y.x * v, c.y + X.y * u + Y.y * v, c.z + X.z * u + Y.z * v);
        if (col && paint) { paint(t, a, c, k); k.toArray(col, p * 3); } p++;
      }
      if (i === 0 || i === N) { const q = (N + 1) * M + (i ? 1 : 0); put(q, c.x, c.y, c.z); if (col && paint) { paint(t, 0, c, k); k.toArray(col, q * 3); } }
    }
    (this.geo.attributes.position as THREE.BufferAttribute).needsUpdate = true; if (col) (this.geo.attributes.color as THREE.BufferAttribute).needsUpdate = true;
    this.geo.computeVertexNormals(); this.geo.computeBoundingSphere(); this.geo.computeBoundingBox();
  }
}
const vec = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const ULNAR = vec(1, 0, 0);

// teto: ligamento transverso do carpo
// inserções: tubérculo do escafoide e crista do trapézio (radial); pisiforme e hâmulo do hamato (ulnar)
const LIG = { z0: -0.1, z1: 2.75 };
const ligEdge = (z: number) => { const r = sstep(0, 1.8, z); return { xr: lerp(-2.42, -2.56, r), yr: lerp(0.9, 0.82, r), xu: lerp(2.12, 1.9, r), yu: lerp(1.0, 1.2, r) }; };
/** ponto do ligamento em u (-1 radial, +1 ulnar); u = 0 é a linha de corte, do lado ulnar do nervo mediano */
const ligXY = (u: number, z: number): [number, number] => {
  const e = ligEdge(z), t = (u + 1) / 2, b = 1 - u * u; return [lerp(e.xr, e.xu, t) + 0.42 * b, lerp(e.yr, e.yu, t) + 0.62 * Math.pow(b, 0.85)];
};
const ligYatX = (x: number, z: number) => { let a = -1, b = 1; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; if (ligXY(m, z)[0] < x) a = m; else b = m; } return ligXY(a, z)[1]; };

export class CarpalViewer {
  renderer!: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200); controls!: OrbitControls;
  st: { state: CarpalStateId; treat: CarpalTreatmentId | null; step: number } = { state: 'normal', treat: null, step: 0 };
  webglOk = true; ready: Promise<void>;
  protected host: HTMLElement | null = null; protected canvas: HTMLCanvasElement; protected ro: ResizeObserver | null = null; protected raf = 0;
  protected stepCbs: ((s: CarpalStepInfo) => void)[] = []; protected pickCbs: ((p: CarpalPick | null) => void)[] = [];
  protected labelLayer: HTMLDivElement; protected labelEls: { key: string; el: HTMLDivElement }[] = []; protected labelsOn = false; protected skinOn = false;
  protected anchors = new Map<string, THREE.Vector3>(); protected pickables: THREE.Object3D[] = [];
  // variáveis animadas
  protected cur = { flat: 0, red: 0, syn: 0, atro: 0, lig: 0, inc: 0, cut: 0, open: 0, scar: 0, relief: 0, rise: 0 };
  protected tgt = { ...this.cur }; protected dirty = true; protected last = 0;
  // objetos
  protected nerve!: Sweep; protected nerveMesh!: THREE.Mesh; protected branches: { sw: Sweep; path: () => THREE.Vector3[]; r: number; side: THREE.Vector3 }[] = [];
  protected tendons: { tube: Sweep; sheath: Sweep | null; r: number; path: () => THREE.Vector3[]; side: (t: number) => THREE.Vector3; sec: (t: number, k: number) => [number, number] }[] = [];
  protected muscles: { sw: Sweep; path: () => THREE.Vector3[]; w: number; h: number; side: THREE.Vector3; median: boolean; seed: number }[] = [];
  /** dedos: um grupo por articulação, encadeados; girar o grupo = fletir */
  protected boneGroup!: THREE.Group; protected release: Release | null = null; protected surg: Surg | null = null; protected t0 = 0; protected skinGeo!: THREE.BufferGeometry; protected restJ: THREE.Vector3[][] = []; protected bind: THREE.Matrix4[][] = [];
  protected camFrom: { t: THREE.Vector3; p: THREE.Vector3 } | null = null; protected userCam = false; protected flexed = false;
  protected digits: { ray: Ray; joints: THREE.Group[]; pose: number[] }[] = []; protected poseDirty = true; protected softOn = true; protected softObjs: THREE.Object3D[] = [];
  protected sheathMat!: THREE.MeshStandardMaterial;
  protected ligL!: THREE.Mesh; protected ligR!: THREE.Mesh; protected ligMat!: THREE.MeshPhysicalMaterial; protected scarMesh!: THREE.Mesh; protected scarGeo!: THREE.BufferGeometry;
  protected skin!: THREE.Group; protected incision!: THREE.Mesh; protected scarSkin!: THREE.Mesh; protected skinTop: (x: number, z: number) => number = () => 2;

  constructor() {
    this.canvas = document.createElement('canvas'); this.canvas.className = 'v3d-canvas'; this.canvas.style.cssText = 'width:100%;height:100%;display:block;touch-action:none';
    this.labelLayer = document.createElement('div'); this.labelLayer.className = 'v3d-labels'; this.labelLayer.style.cssText = 'position:absolute;inset:0;pointer-events:none;display:none;overflow:hidden';
    try { this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, preserveDrawingBuffer: true }); } catch { this.webglOk = false; }
    this.ready = this.webglOk ? Promise.resolve().then(() => this.init()) : Promise.reject(new Error('WebGL indisponível'));
    this.ready.catch(() => { /* tratado por quem usa */ });
  }

  // ---------- montagem ----------
  mount(el: HTMLElement) {
    this.host = el; if (getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.appendChild(this.canvas); el.appendChild(this.labelLayer);
    this.ro?.disconnect(); this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el); this.resize();
  }
  dispose() { cancelAnimationFrame(this.raf); this.ro?.disconnect(); this.renderer?.dispose(); this.canvas.remove(); this.labelLayer.remove(); }
  protected resize() {
    if (!this.host || !this.renderer) return; const w = this.host.clientWidth || 600, h = this.host.clientHeight || 400;
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h;
    // em telas estreitas afasta a câmera para caber a largura
    this.camera.fov = w / h < 0.9 ? 44 : 32; this.camera.updateProjectionMatrix(); this.dirty = true;
  }

  protected mat(color: number, rough = 0.6, extra: THREE.MeshStandardMaterialParameters = {}) { return new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0.02, ...extra }); }
  protected reg(key: string, m: THREE.Object3D, anchor?: THREE.Vector3) {
    m.userData.key = key; this.pickables.push(m); if (anchor && !this.anchors.has(key)) this.anchors.set(key, anchor.clone());
  }
  protected init() {
    const r = this.renderer; r.setPixelRatio(Math.min(devicePixelRatio, 2)); r.outputColorSpace = THREE.SRGBColorSpace; r.localClippingEnabled = true; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    this.controls = new OrbitControls(this.camera, this.canvas); this.controls.enableDamping = true; this.controls.minDistance = 5; this.controls.maxDistance = 75;
    this.setView('obliqua');
    this.controls.addEventListener('change', () => { this.dirty = true; });
    const s = this.scene; s.add(new THREE.HemisphereLight(0xffffff, 0x9aa7b4, 1.45));
    const key = new THREE.DirectionalLight(0xffffff, 2.0); key.position.set(-7, 14, 12); s.add(key);
    const fill = new THREE.DirectionalLight(0xfff0e0, 0.7); fill.position.set(10, 3, 8); s.add(fill);
    const rim = new THREE.DirectionalLight(0xd5e8ff, 0.8); rim.position.set(2, -8, -10); s.add(rim);
    this.buildBones(); this.buildDigits(); this.buildSoft(); this.finishSolids(); this.buildLigament(); this.buildSkin(); this.buildLabels();
    this.scene.traverse(o => { const m = o as THREE.Mesh; if (m.isMesh && !o.userData.back) (m.material as THREE.Material).clippingPlanes = [this.plane]; });
    for (const b of this.backs) b.mat.clippingPlanes = [this.plane];
    this.bindPick(); this.applyState(true); this.resize();
    const loop = (t: number) => { this.raf = requestAnimationFrame(loop); this.tick(t); }; this.raf = requestAnimationFrame(loop);
  }

  // ---------- ossos (geometria em ./bones) ----------
  protected buildBones() {
    const mat = this.mat(0xffffff, 0.66, { vertexColors: true }); const g = this.boneGroup = new THREE.Group(); this.scene.add(g);
    for (const B of buildBoneParts()) { const m = new THREE.Mesh(B.geo, mat); g.add(m); this.reg(B.key, m, B.anchor); }
  }
  protected buildDigits() {
    const mat = this.mat(0xffffff, 0.62, { vertexColors: true }); const parts = buildPhalanges();
    for (const ray of rays) {
      const root = new THREE.Group(); root.applyMatrix4(ray.mc); this.scene.add(root); let parent = root; const joints: THREE.Group[] = [];
      for (let k = 1; k < ray.seg.length; k++) {
        const j = new THREE.Group(); j.position.z = ray.seg[k - 1].L; parent.add(j); joints.push(j); parent = j;
        const m = new THREE.Mesh(parts.find(p => p.ray === ray && p.seg === k)!.geo, mat); j.add(m); this.reg('falanges', m);
      }
      this.digits.push({ ray, joints, pose: [...ray.rest] });
    }
    this.poseDigits(); this.anchors.set('falanges', this.at(3, 1, 0, 0.6, 2.4));
  }
  protected poseDigits() {
    for (const d of this.digits) d.joints.forEach((j, i) => j.rotation.set(-THREE.MathUtils.degToRad(d.pose[i]), i === 0 ? THREE.MathUtils.degToRad(d.ray.abd) : 0, 0, 'YXZ'));
    this.scene.updateMatrixWorld(true); this.poseDirty = true; this.dirty = true;
  }
  /** flexão em graus, da articulação proximal para a distal: dedos [MCF, IFP, IFD]; polegar [MCF, IF] */
  setFinger(digit: 1 | 2 | 3 | 4 | 5, flex: number[]) {
    const d = this.digits[digit - 1]; if (!d) return; d.pose = d.ray.rest.map((r, i) => Math.min(110, Math.max(-20, flex[i] ?? r))); this.poseDigits();
  }
  /** ponto no referencial de um segmento (0 = metacarpo, 1.. = falanges) em coordenadas do mundo */
  protected at(digit: number, seg: number, x: number, y: number, z: number) {
    const d = this.digits[digit - 1], v = vec(x, y, z); return seg === 0 ? v.applyMatrix4(d.ray.mc) : v.applyMatrix4(d.joints[seg - 1].matrixWorld);
  }
  // faces internas com cor chapada: dão o aspecto de "corte maciço" quando o plano de corte está ativo
  protected backs: { mat: THREE.MeshBasicMaterial; src: THREE.MeshStandardMaterial }[] = [];
  protected plane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 100); view = 'obliqua';
  protected finishSolids() {
    this.scene.traverse(o => {
      const m = o as THREE.Mesh; if (!m.isMesh || o.userData.back) return; const sm = m.material as THREE.MeshStandardMaterial; if (!sm.isMeshStandardMaterial || sm.transparent || o.userData.noCap) return;
      const bm = new THREE.MeshBasicMaterial({ color: backColor(sm), side: THREE.BackSide }); const back = new THREE.Mesh(m.geometry, bm); back.userData.back = true; back.raycast = () => { /* ignora */ };
      m.add(back); this.backs.push({ mat: bm, src: sm });
    });
  }

  // ---------- nervo, tendões, sinóvia, músculos ----------
  /** trajeto do tendão no antebraço e no túnel */
  protected tunnelPath(x: number, y: number) {
    const out: THREE.Vector3[] = [];
    // com o teto aberto, o conteúdo sobe e se espalha um pouco
    for (let z = Z0; z <= 2.81; z += 0.82) { const f = this.cur.rise * sstep(-1.4, 0.4, z); out.push(vec(x * (1 - 0.12 * sstep(-1.2, -5, z)) + 0.12 * sstep(-1.2, -5, z) + 0.05 * f * x, y + 0.35 * sstep(-0.6, -3, z) + 0.2 * f * (y - 0.35), z)); }
    return out;
  }
  protected addSoft(key: string, sw: Sweep, mat: THREE.Material, anchor?: THREE.Vector3) { const m = new THREE.Mesh(sw.geo, mat); this.scene.add(m); this.softObjs.push(m); this.reg(key, m, anchor); return m; }
  protected buildSoft() {
    this.nerve = new Sweep(150, 24, true); const nm = this.mat(0xffffff, 0.42, { vertexColors: true }); nm.userData.cut = new THREE.Color(0xf2c53d);
    this.nerveMesh = this.addSoft('mediano', this.nerve, nm, vec(-0.75, 1.6, -1.6));
    this.sheathMat = new THREE.MeshStandardMaterial({ color: 0xffe3cf, roughness: 0.3, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide });
    const pearl = new THREE.MeshPhysicalMaterial({ color: 0xf1ead9, roughness: 0.32, clearcoat: 0.5, clearcoatRoughness: 0.35 });
    const addT = (key: string, r: number, sheath: boolean, path: () => THREE.Vector3[], side: (t: number) => THREE.Vector3, sec: (t: number, k: number) => [number, number], N = 130) => {
      const tube = new Sweep(N, 12); this.addSoft(key, tube, pearl, vec(0.8, 1.4, -3.2)); let sh: Sweep | null = null;
      if (sheath) { sh = new Sweep(N, 14); const sm = new THREE.Mesh(sh.geo, this.sheathMat); sm.raycast = () => { /* não captura cliques */ }; this.scene.add(sm); this.softObjs.push(sm); }
      this.tendons.push({ tube, sheath: sh, r, path, side, sec });
    };
    const X = (d: number) => vec(1, 0, 0).transformDirection(this.digits[d - 1].ray.mc);
    // túnel: profundos (FDP 2-5) no assoalho; superficiais (FDS) em dois planos, com 3º e 4º palmares ao 2º e 5º
    const FDP: [number, number][] = [[-1.0, 0.52], [-0.42, 0.52], [0.16, 0.53], [0.74, 0.53]], FDS: [number, number][] = [[-0.16, 0.92], [0.28, 1.26], [0.84, 1.22], [1.22, 0.87]];
    for (let d = 2; d <= 5; d++) {
      const S = this.digits[d - 1].ray.seg, i = d - 2, hr = S[0].r, L = S[0].L, L1 = S[1].L, L2 = S[2].L, side = X(d), k = d === 5 ? 0.84 : 1;
      const yp = hr + 0.2, y1 = S[1].r + 0.17, y2 = S[2].r + 0.14;
      const flat = (t: number, m: number): [number, number] => { const q = sstep(0.42, 0.6, t), e = 1 - 0.35 * sstep(0.95, 1, t); return [0.19 * k * (1 + 0.12 * q) * m, 0.19 * k * (1 - 0.32 * q) * e * m]; };
      // FDP: até a base da falange distal
      addT('flexores', 0.19 * k, true, () => [...this.tunnelPath(...FDP[i]), this.at(d, 0, 0, yp + 0.06, L * 0.62), this.at(d, 0, 0, yp, L - 0.35), this.at(d, 1, 0, yp - 0.02, 0.35), this.at(d, 1, 0, y1 + 0.02, L1 * 0.5),
        this.at(d, 1, 0, y1 + 0.06, L1 - 0.3), this.at(d, 2, 0, y1 + 0.04, 0.3), this.at(d, 2, 0, y2, L2 * 0.55), this.at(d, 2, 0, y2 + 0.05, L2 - 0.25), this.at(d, 3, 0, S[2].r * 0.92, 0.42), this.at(d, 3, 0, S[2].r * 0.45, 0.78)], () => side, flat, 170);
      // FDS: palmar ao FDP até a falange proximal, onde se divide (quiasma) e contorna o FDP até a base da falange média
      const z0 = L1 * 0.3;
      addT('flexores', 0.18 * k, true, () => [...this.tunnelPath(...FDS[i]), this.at(d, 0, 0, yp + 0.38, L * 0.62), this.at(d, 0, 0, yp + 0.3, L - 0.35), this.at(d, 1, 0, yp + 0.25, 0.35), this.at(d, 1, 0, y1 + 0.27, z0)], () => side,
        (t, m) => { const q = sstep(0.6, 0.95, t); return [0.18 * k * (1 + 0.45 * q) * m, 0.18 * k * (1 - 0.55 * q) * m]; });
      for (const s of [-1, 1]) addT('flexores', 0.1, false, () => [this.at(d, 1, s * 0.1, y1 + 0.27, z0 - 0.12), this.at(d, 1, s * 0.2, y1 + 0.2, z0 + 0.4), this.at(d, 1, s * 0.31, y1 - 0.02, L1 * 0.66), this.at(d, 1, s * 0.27, y1 - 0.08, L1 - 0.25), this.at(d, 2, s * 0.24, S[1].r * 0.95, 0.35), this.at(d, 2, s * 0.22, S[1].r * 0.62, 0.8)], () => side,
        (t, m) => [0.13 * k * m, 0.075 * m * (1 - 0.3 * sstep(0.85, 1, t))], 44);
    }
    // FPL: lado radial do túnel até a base da falange distal do polegar
    { const S = this.digits[0].ray.seg, hr = S[0].r, L = S[0].L, L1 = S[1].L, s1 = X(1), tmp = vec(0, 0, 0);
      addT('fpl', 0.2, true, () => [...this.tunnelPath(-1.55, 0.84), this.at(1, 0, 0.12, hr + 0.45, L * 0.55), this.at(1, 0, 0, hr + 0.18, L - 0.3), this.at(1, 1, 0, hr + 0.16, 0.35), this.at(1, 1, 0, S[1].r + 0.17, L1 * 0.55), this.at(1, 1, 0, S[1].r + 0.22, L1 - 0.25), this.at(1, 2, 0, S[1].r * 0.95, 0.45), this.at(1, 2, 0, S[1].r * 0.5, 0.9)],
        t => tmp.copy(ULNAR).lerp(s1, sstep(0.45, 0.75, t)), (t, m) => [0.2 * m, 0.2 * m * (1 - 0.25 * sstep(0.5, 0.7, t) - 0.25 * sstep(0.95, 1, t))]); }
    // ramos do mediano, distais ao ligamento: motor recorrente (tenar) e digitais (polegar, indicador, médio, metade radial do anelar)
    const bm = this.mat(0xf2c53d, 0.42); const E = (dx: number) => vec(NX + dx, 1.17, 3.15);
    const addB = (r: number, path: () => THREE.Vector3[], d = 3) => { const sw = new Sweep(80, 8); this.addSoft('mediano', sw, bm); this.branches.push({ sw, path, r, side: X(d) }); };
    const fin = (d: number, s: number) => { const S = this.digits[d - 1].ray.seg, x = (q: number) => s * (q + 0.02), a = S[1].r + 0.06; const out = [this.at(d, 1, x(S[0].w * 0.92), S[0].r * 0.75, 0.5), this.at(d, 1, x(S[1].w * 0.8), a, S[1].L * 0.55)];
      if (d === 1) return [this.at(1, 1, x(S[0].w * 0.85), S[0].r * 0.5, 0.5), this.at(1, 1, x(S[1].w * 0.78), 0.3, S[1].L * 0.55), this.at(1, 2, x(S[1].w * 0.98), 0.22, 0.4), this.at(1, 2, x(S[1].w * 0.55), 0.24, 1.6)]; out.push(this.at(d, 2, x(S[2].w), S[1].r * 0.8, 0.3), this.at(d, 2, x(S[2].w * 0.9), S[2].r + 0.04, S[2].L * 0.6), this.at(d, 3, x(S[2].w), S[2].r * 0.6, 0.4), this.at(d, 3, x(S[2].w * 0.5), 0.26, 1.3)); return out; };
    addB(0.065, () => [E(-0.15), vec(-1.3, 1.36, 3.5), vec(-1.75, 1.55, 3.45), vec(-2.15, 1.62, 3.05), vec(-2.45, 1.5, 2.75)], 1);
    addB(0.075, () => [E(-0.2), this.at(1, 0, 0.55, 1.05, 2.4), this.at(1, 0, 0.45, 0.85, 3.6), ...fin(1, 1)], 1); addB(0.075, () => [E(-0.2), this.at(1, 0, 0.6, 1.35, 1.9), this.at(1, 0, -0.35, 0.98, 3.6), ...fin(1, -1)], 1);
    addB(0.075, () => [E(-0.08), this.at(2, 0, -0.1, 1.45, 2.4), this.at(2, 0, -0.55, 0.95, 5.1), ...fin(2, -1)], 2);
    const web = (a: number, b: number) => this.at(a, 0, 0, 1.1, this.digits[a - 1].ray.L * 0.8).lerp(this.at(b, 0, 0, 1.1, this.digits[b - 1].ray.L * 0.8), 0.5);
    const mid = (a: number, b: number, w: number) => E(0.05).lerp(web(a, b), w).add(vec(0, 0.18, 0));
    for (const [a, b] of [[2, 3], [3, 4]]) { addB(0.085, () => [E(b === 4 ? 0.18 : 0.05), mid(a, b, 0.5), web(a, b), ...fin(a, 1)], a); addB(0.085, () => [E(b === 4 ? 0.18 : 0.05), mid(a, b, 0.5), web(a, b), ...fin(b, -1)], b); }
    // músculos: origem no ligamento/crista do trapézio (tenar) e no pisiforme/hâmulo (hipotenar); inserção no 1º e 5º raios
    const mm = this.mat(0xffffff, 0.7, { vertexColors: true }); mm.userData.cut = new THREE.Color(0x9c4a42); const hm = mm.clone(); hm.userData.cut = new THREE.Color(0x9c4a42); this.tenarMat = mm;
    const addM = (key: string, median: boolean, d: number, w: number, h: number, path: () => THREE.Vector3[]) => { const sw = new Sweep(48, 40, true); this.addSoft(key, sw, median ? mm : hm); this.muscles.push({ sw, path, w, h, side: X(d), median, seed: this.muscles.length * 1.7 }); };
    addM('tenar', true, 1, 0.72, 0.46, () => [vec(-2.72, 0.78, 1.95), this.at(1, 0, -0.2, 0.72, 1.3), this.at(1, 0, -0.42, 0.42, 2.6), this.at(1, 0, -0.46, 0.05, 3.6)]);          // oponente
    addM('tenar', true, 1, 0.74, 0.42, () => [vec(-2.3, 1.05, 0.9), vec(-2.75, 1.42, 2.1), this.at(1, 0, -0.42, 1.0, 2.4), this.at(1, 0, -0.62, 0.55, 3.8), this.at(1, 1, -0.62, 0.2, 0.75)]); // abdutor curto
    addM('tenar', true, 1, 0.6, 0.42, () => [vec(-1.75, 1.42, 2.3), this.at(1, 0, 0.3, 1.28, 1.8), this.at(1, 0, 0.02, 1.16, 2.9), this.at(1, 0, -0.25, 0.86, 4.0), this.at(1, 1, -0.34, 0.46, 0.7)]);        // flexor curto
    addM('hipotenar', false, 5, 0.5, 0.45, () => [vec(1.95, 0.75, 2.0), this.at(5, 0, 0.35, 0.55, 1.5), this.at(5, 0, 0.42, 0.28, 2.9), this.at(5, 0, 0.36, 0.0, 4.0)]);     // oponente do mínimo
    addM('hipotenar', false, 5, 0.5, 0.48, () => [vec(2.15, 0.8, 0.25), vec(2.72, 0.66, 1.8), this.at(5, 0, 0.72, 0.5, 2.3), this.at(5, 0, 0.72, 0.3, 4.1), this.at(5, 1, 0.55, 0.1, 0.8)]);   // abdutor do mínimo
    addM('hipotenar', false, 5, 0.42, 0.36, () => [vec(1.95, 1.18, 2.0), this.at(5, 0, 0.32, 1.12, 1.7), this.at(5, 0, 0.42, 0.95, 3.0), this.at(5, 0, 0.42, 0.74, 4.5), this.at(5, 1, 0.38, 0.45, 0.75)]); // flexor curto do mínimo
    this.anchors.set('tenar', this.at(1, 0, -0.3, 1.4, 2.4)); this.anchors.set('hipotenar', this.at(5, 0, 0.7, 1.2, 2.4));
  }
  protected tenarMat!: THREE.MeshStandardMaterial;

  protected nerveEnv(z: number) { return sstep(-1.2, 0.35, z) * (1 - sstep(2.6, 3.15, z)); }
  protected updateSoft() {
    const { flat, red, syn, relief } = this.eff(), a = this.cur.atro;
    // nervo: achata sob o ligamento e edemacia proximalmente
    const R0 = 0.26, pts: THREE.Vector3[] = [], lt = LIG_T(this.cur.lig) / 2; const size = (z: number): [number, number] => {
      const env = this.nerveEnv(z), swell = Math.exp(-(((z + 1.7) / 0.9) ** 2)) * 0.32 * flat * (1 - relief * 0.6); return [R0 * (1 + 0.95 * flat * env + swell), R0 * 0.85 * (1 - 0.58 * flat * env + swell)];
    };
    for (let z = Z0; z <= 3.41; z += 0.4) {
      const env = this.nerveEnv(z), ry = size(z)[1], yNom = 1.24 + 0.28 * sstep(-0.6, -3, z) - 0.08 * sstep(2.8, 3.4, z);
      const up = this.cur.rise * env;
      pts.push(vec(NX + 0.16 * up, lerp(yNom, ligYatX(NX, Math.min(LIG.z1, Math.max(LIG.z0, z))) - lt - 0.05 - ry, env) + 0.16 * up, z));
    }
    const base = new THREE.Color(0xf2c53d), hot = new THREE.Color(0xd9472f), heat = (z: number) => red * 0.85 * sstep(-3.2, -0.8, z) * (1 - sstep(2.6, 3.3, z));
    this.nerve.update(pts, (_t, p) => { const s = size(p.z), e = 1 - 0.45 * sstep(3.0, 3.4, p.z); return [s[0], s[1] * e]; }, () => ULNAR,
      (_t, an, p, c) => { c.copy(base).lerp(hot, heat(p.z)); c.multiplyScalar(1 - 0.05 * (0.5 + 0.5 * Math.sin(an * 7))); });
    ((this.nerveMesh.material as THREE.Material).userData.cut as THREE.Color).copy(base).lerp(hot, heat(1.7));
    // tendões e bainhas sinoviais
    const extra = 0.02 + 0.16 * syn;
    for (const T of this.tendons) {
      if (!T.sheath && !this.poseDirty) continue; const P = T.path(); const k = (z: number) => T.sheath ? 1 + 0.1 * syn * this.nerveEnvWide(z) : 1;
      T.tube.update(P, (t, p) => T.sec(t, k(p.z)), T.side);
      T.sheath?.update(P, (t, p) => { const e = this.nerveEnvWide(p.z), [x, y] = T.sec(t, k(p.z)), g = e > 0.01 ? 0.015 + extra * e : -0.02; return [x + g, y + g]; }, T.side);
    }
    this.sheathMat.opacity = 0.18 + 0.32 * syn; this.sheathMat.color.setHex(0xffe6d4).lerp(new THREE.Color(0xf0a090), red * 0.6);
    if (this.poseDirty) for (const b of this.branches) b.sw.update(b.path(), t => { const r = b.r * (1 - 0.5 * t); return [r, r]; }, () => b.side);
    // músculos: ventre com fibras e pontas tendíneas; atrofia tenar afina o ventre sem soltar das inserções
    const red0 = new THREE.Color(0x9c443c), red1 = new THREE.Color(0xb8635a), pale = new THREE.Color(0xc2a596), ten = new THREE.Color(0xe9dcc6);
    if (this.poseDirty || a !== this.lastAtro) for (const m of this.muscles) {
      const at = m.median ? a : 0, W = m.w * (1 - 0.38 * at), H = m.h * (1 - 0.62 * at);
      m.sw.update(m.path(), t => { const b = Math.pow(Math.sin(Math.PI * Math.min(1, Math.max(0, 0.06 + t * 0.92))), 0.75); return [0.12 + W * b, 0.035 + H * b]; }, () => m.side, (t, an, _p, c) => {
        const f = 0.5 + 0.5 * Math.sin(an * 13 + m.seed + 1.2 * Math.sin(t * 5 + an * 2)); c.copy(red0).lerp(red1, f * 0.75).lerp(pale, at * 0.7);
        c.lerp(ten, Math.max(1 - sstep(0.02, 0.1 + 0.04 * f, t), sstep(0.8 + 0.06 * f, 0.95, t))); });
    }
    (this.tenarMat.userData.cut as THREE.Color).setHex(0x9c4a42).lerp(pale, a * 0.7); this.lastAtro = a; this.poseDirty = false;
  }
  protected lastAtro = -1;
  protected nerveEnvWide(z: number) { return sstep(-1.8, -0.5, z) * (1 - sstep(2.8, 3.8, z)); }
  protected eff() {
    const c = this.cur; return { flat: c.flat * (1 - c.relief * 0.95), red: c.red * (1 - c.relief * 0.92), syn: c.syn * (1 - c.relief * 0.35), relief: c.relief };
  }

  // ---------- ligamento transverso (duas metades que se abrem) ----------
  protected buildLigament() {
    this.ligMat = new THREE.MeshPhysicalMaterial({ color: 0xc9dcf2, roughness: 0.35, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthWrite: false, clearcoat: 0.3, emissive: 0x20324a, emissiveIntensity: 0.25 });
    const U = 14, V = 22; const mk = (): THREE.Mesh => {
      const nTop = (U + 1) * (V + 1), nv = nTop * 2 + (V + 1) * 2; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 3), 3));
      const idx: number[] = []; const quad = (o: number) => { for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = o + i * (V + 1) + j, b = a + 1, c = a + (V + 1), d = c + 1; idx.push(a, b, c, b, d, c); } };
      quad(0); quad(nTop); const w = nTop * 2; for (let j = 0; j < V; j++) { const a = w + j * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      geo.setIndex(idx); const m = new THREE.Mesh(geo, this.ligMat); m.userData.U = U; m.userData.V = V; m.renderOrder = 2; return m;
    };
    this.ligL = mk(); this.ligR = mk(); this.scene.add(this.ligL, this.ligR); this.softObjs.push(this.ligL, this.ligR);
    this.reg('ligamento', this.ligL, new THREE.Vector3(0.9, 1.75, 2.4)); this.reg('ligamento', this.ligR);
    // cicatriz (tecido novo entre as metades)
    this.scarGeo = new THREE.BufferGeometry(); const V1 = V + 1; this.scarGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(V1 * 2 * 3), 3));
    const si: number[] = []; for (let j = 0; j < V; j++) { const a = j * 2; si.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } this.scarGeo.setIndex(si);
    this.scarMesh = new THREE.Mesh(this.scarGeo, new THREE.MeshStandardMaterial({ color: 0xe6a79a, roughness: 0.5, transparent: true, opacity: 0.8, side: THREE.DoubleSide, depthWrite: false }));
    this.scarMesh.renderOrder = 3; this.scene.add(this.scarMesh);
  }
  protected zScalpel() { return 3.7 - this.cur.cut * 5.6; }
  protected ligPoint(u: number, v: number, off: number, sgn: number, out: THREE.Vector3) {
    const z = lerp(LIG.z0, LIG.z1, v); const g = this.cur.open * sstep(0, 0.9, z - this.zScalpel()); const w = 1 - Math.abs(u);
    const [x, y] = ligXY(u, z); out.set(x + sgn * g * 0.95 * w * w * (0.4 + 0.6 * w), y + g * 0.3 * w + off, z);
  }
  protected updateLigament() {
    const t = LIG_T(this.cur.lig); const p = new THREE.Vector3();
    const fill = (m: THREE.Mesh, sgn: number) => {
      const U = m.userData.U as number, V = m.userData.V as number; const a = m.geometry.attributes.position as THREE.BufferAttribute; const nTop = (U + 1) * (V + 1); let k = 0;
      const u0 = sgn < 0 ? -1 : 0;
      for (const o of [t / 2, -t / 2]) for (let i = 0; i <= U; i++) for (let j = 0; j <= V; j++) { this.ligPoint(u0 + i / U, j / V, o, sgn, p); a.setXYZ(k++, p.x, p.y, p.z); }
      void nTop; for (let j = 0; j <= V; j++) for (const o of [t / 2, -t / 2]) { this.ligPoint(0, j / V, o, sgn, p); a.setXYZ(k++, p.x, p.y, p.z); }
      a.needsUpdate = true; m.geometry.computeVertexNormals(); m.geometry.computeBoundingSphere();
    };
    fill(this.ligL, -1); fill(this.ligR, 1);
    const sa = this.scarGeo.attributes.position as THREE.BufferAttribute; let k = 0; const V = 22;
    for (let j = 0; j <= V; j++) { this.ligPoint(0, j / V, t / 2, -1, p); sa.setXYZ(k++, p.x, p.y + 0.005, p.z); this.ligPoint(0, j / V, t / 2, 1, p); sa.setXYZ(k++, p.x, p.y + 0.005, p.z); }
    sa.needsUpdate = true; this.scarGeo.computeVertexNormals(); this.scarMesh.visible = this.softOn && this.cur.scar > 0.02; (this.scarMesh.material as THREE.MeshStandardMaterial).opacity = 0.85 * this.cur.scar;
    this.ligMat.color.setHex(0xc9dcf2).lerp(new THREE.Color(0xf0d9c8), this.cur.lig * 0.35);
  }

  // ---------- pele, incisão, bisturi ----------
  protected buildSkin() {
    this.skin = new THREE.Group(); this.scene.add(this.skin);
    const J = this.restJ = this.digits.map(d => [...d.ray.seg.map((s, k) => this.at(d.ray.digit, k, 0, 0, k === d.ray.seg.length - 1 ? s.L - 0.25 : s.L))]); const sk = buildSkin(J); this.skinTop = sk.top; this.skinGeo = sk.geo; this.bind = this.digits.map(d => d.joints.map(j => j.matrixWorld.clone()));
    const sm = new THREE.MeshStandardMaterial({ color: 0xe9b79c, roughness: 0.6, transparent: true, opacity: 0.26, depthWrite: false }); sk.geo.deleteAttribute('color');
    const m = new THREE.Mesh(sk.geo, sm); m.raycast = () => { /* não captura cliques */ }; m.renderOrder = 4; this.skin.add(m);
    // pré-passagem de profundidade: evita dobras escuras onde a pele se sobrepõe a si mesma
    const pre = new THREE.Mesh(sk.geo, new THREE.MeshBasicMaterial({ colorWrite: false, transparent: true })); pre.renderOrder = 3.5; pre.raycast = m.raycast; this.skin.add(pre);
    // incisão na palma, no eixo do raio anelar, acompanhando a superfície da pele
    const line = (w: number, h: number, mat: THREE.Material) => { const pts: THREE.Vector3[] = []; for (let i = 0; i <= 10; i++) { const z = 0.35 + 2.9 * i / 10; pts.push(vec(CUTX, this.skinTop(CUTX, z), z)); } const s = new Sweep(40, 10); s.update(pts, t => { const k = Math.sqrt(Math.max(0.02, 1 - (2 * t - 1) ** 2)); return [w * (0.3 + 0.7 * k), h]; }, () => ULNAR); const q = new THREE.Mesh(s.geo, mat); q.userData.noCap = true; q.renderOrder = 5; this.skin.add(q); return q; };
    this.incision = line(0.09, 0.035, new THREE.MeshStandardMaterial({ color: 0xa5141c, roughness: 0.4, emissive: 0x500000, emissiveIntensity: 0.4 }));
    this.scarSkin = line(0.04, 0.03, new THREE.MeshStandardMaterial({ color: 0xc27a7a, roughness: 0.5 }));
    this.reg('cicatriz', this.scarSkin); this.scarSkin.visible = false; this.incision.visible = false;
  }

  // ---------- cirurgia (cena em ./release) ----------
  protected buildRelease() {
    const t = this.tendons.filter(T => T.sheath).slice(0, 8);
    this.release = new Release({
      skinGeo: this.skinGeo, skinTop: this.skinTop, digits: this.digits.map((d, i) => ({ joints: d.joints, J: this.restJ[i] })), bind: this.bind, ligXY, ligT: () => LIG_T(this.cur.lig), lig: LIG,
      tendons: t.map((T, i) => ({ path: T.path, sec: T.sec, digit: 2 + (i >> 1) })), plane: this.plane, reg: (k, m) => this.reg(k, m),
    });
    this.scene.add(this.release.group);
  }
  /** segundos desde a escolha da etapa */
  protected stepTime() { return this.freeze ?? Math.max(0, (performance.now() - this.t0) / 1000); }
  protected startStep() {
    this.t0 = performance.now(); this.userCam = false; this.view = this.st.step === 3 ? 'axial' : 'cirurgia'; this.camFrom = this.controls ? { t: this.controls.target.clone(), p: this.camera.position.clone() } : null; this.dirty = true;
  }
  /** põe a cena no instante t do roteiro */
  protected runSurgery(t: number) {
    if (!this.release) this.buildRelease(); const k = this.st.step, s = this.surg = script(k, t);
    // na cirurgia a congestão do nervo aparece um pouco mais, para a mudança ser legível
    Object.assign(this.cur, this.tgt, { red: Math.min(1, this.tgt.red * 1.5), relief: s.relief, rise: s.rise, cut: Math.min(1, t / DUR[k]) });
    const flex = FLEX.map(f => f.map(a => a * s.flex)); let ch = false;
    this.digits.forEach((d, i) => d.pose.forEach((a, q) => { const b = d.ray.rest[q] + flex[i][q]; if (Math.abs(a - b) > 0.05) { d.pose[q] = b; ch = true; } })); if (ch) this.poseDigits(); this.flexed = true;
    const w = this.freeze !== null || !this.camFrom ? 1 : sstep(0, 0.9, t);
    if (!this.userCam) {
      const T = vec(0, 0, 0), P = vec(0, 0, 0); surgCam(k, t, T, P); if (w < 1) { T.lerp(this.camFrom!.t, 1 - w); P.lerp(this.camFrom!.p, 1 - w); }
      this.controls.target.copy(T); this.camera.position.copy(P); this.view = k === 3 ? 'axial' : 'cirurgia';
    }
    // sob a pele opaca só interessa a janela da incisão; o resto da anatomia é recortado
    s.axial = this.view === 'axial' ? 1 : 0; this.plane.constant = s.axial ? 1.7 : s.skin > 0.99 ? 4.4 : 100;
    this.release!.update(s, flex);
  }
  protected endSurgery() {
    this.surg = null; if (this.release) this.release.group.visible = false; if (this.flexed) { for (const d of this.digits) d.pose = [...d.ray.rest]; this.poseDigits(); this.flexed = false; }
  }

  // ---------- rótulos ----------
  protected buildLabels() {
    for (const L of CARPAL_LABELS) {
      const el = document.createElement('div'); el.className = 'v3d-label'; el.textContent = L.text;
      el.style.cssText = 'position:absolute;left:0;top:0;white-space:nowrap;font:600 11.5px system-ui,sans-serif;color:#fff;background:rgba(18,64,75,.88);padding:2px 7px;border-radius:6px;transform:translate(-50%,-130%);pointer-events:none';
      this.labelLayer.appendChild(el); this.labelEls.push({ key: L.key, el });
    }
  }
  protected updateLabels() {
    if (!this.labelsOn || !this.host) return; const w = this.host.clientWidth, h = this.host.clientHeight; const v = new THREE.Vector3();
    for (const { key, el } of this.labelEls) {
      const a = this.view === 'axial' ? AXL[key] : this.anchors.get(key); if (!a) { el.style.display = 'none'; continue; } v.copy(a).project(this.camera);
      const vis = v.z < 1 && Math.abs(v.x) < 1.05 && Math.abs(v.y) < 1.05; el.style.display = vis ? '' : 'none';
      if (!this.softOn && SOFT_KEYS.has(key)) el.style.display = 'none';
      el.style.transform = `translate(${((v.x + 1) / 2 * w).toFixed(1)}px,${((1 - v.y) / 2 * h).toFixed(1)}px) translate(-50%,-130%)`;
    }
  }

  // ---------- seleção ----------
  protected bindPick() {
    for (const e of ['pointerdown', 'wheel']) this.canvas.addEventListener(e, () => { this.userCam = true; }, { passive: true });
    let d: { x: number; y: number } | null = null; const rc = new THREE.Raycaster(); const m = new THREE.Vector2();
    this.canvas.addEventListener('pointerdown', e => { d = { x: e.clientX, y: e.clientY }; });
    this.canvas.addEventListener('pointerup', e => {
      if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 5) { d = null; return; } d = null;
      const r = this.canvas.getBoundingClientRect(); m.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); rc.setFromCamera(m, this.camera);
      const objs = this.pickables.filter(o => o.visible && (o !== this.ligL && o !== this.ligR || true)); const hit = rc.intersectObjects(objs, false)[0];
      // com a pele opaca, só o que aparece na incisão responde ao toque
      const q = hit?.point, shut = !!q && !!this.surg && this.surg.skin > 0.99 && !this.surg.axial && (q.z < 0.1 || q.z > 3.6 || Math.abs(q.x) > 1.35);
      const key = shut ? undefined : hit?.object.userData.key as string | undefined; const info = key ? this.infoFor(key) : undefined;
      const p = key && info ? { key, title: info.title, text: info.text, x: e.clientX - r.left, y: e.clientY - r.top } : null; this.pickCbs.forEach(cb => cb(p));
    });
  }

  protected infoFor(key: string): { title: string; text: string } | undefined { return CARPAL_INFO[key]; }

  // ---------- API ----------
  setState(id: CarpalStateId) { if (!STATES[id]) return; this.st.state = id; this.applyState(false); }
  setTreatment(id: CarpalTreatmentId | null) {
    this.st.treat = id; this.st.step = id ? 1 : 0; this.applyState(false);
    if (id) this.startStep(); else if (this.surg) { this.endSurgery(); this.setView('obliqua'); } this.emitStep();
  }
  setStep(k: number) {
    if (!this.st.treat) return; const n = this.stepCount(); this.st.step = Math.max(1, Math.min(n, Math.round(k))); this.applyState(false); this.startStep(); this.emitStep();
  }
  /** vai direto para o fim da etapa, sem animação */
  setStepInstant(k: number) { this.setStep(k); this.t0 = performance.now() - DUR[this.st.step] * 1000; this.camFrom = null; }
  /** salta as animações para o alvo */
  snap() { this.cur = { ...this.tgt }; this.camFrom = null; this.dirty = true; if (this.st.treat && this.renderer) this.runSurgery(this.stepTime()); this.apply(); }
  stepCount() { return CARPAL_TREATMENTS.find(t => t.id === this.st.treat)?.steps.length ?? 0; }
  onStep(cb: (s: CarpalStepInfo) => void) { this.stepCbs.push(cb); }
  onPick(cb: (p: CarpalPick | null) => void) { this.pickCbs.push(cb); }
  setLayer(name: 'labels' | 'skin' | 'soft', on: boolean) {
    if (name === 'labels') { this.labelsOn = on; this.labelLayer.style.display = on ? '' : 'none'; }
    else if (name === 'skin') this.skinOn = on; else this.softOn = on;
    this.dirty = true; this.syncVisibility();
  }
  setView(name: 'obliqua' | 'axial' | 'palmar' | 'distal' | 'volar' | 'lateral' | 'dorsal') {
    const V: Record<string, [P3, P3]> = { obliqua: [[-0.9, 0.2, 5.6], [8.5, 27, -15]], axial: [[-0.35, 0.6, 1.2], [0.1, 3.2, 12.5]], palmar: [[-0.6, 0, 6.6], [-0.6, 46, 2]], distal: [[0, 0.9, 0.6], [3, 14, 20]], volar: [[-0.3, 0.6, 1.4], [-0.3, 21, -3]], lateral: [[-1, 0.5, 5.5], [-40, 5, 5.5]], dorsal: [[-0.6, 0, 6.6], [-0.6, -46, 5]] };
    const v = V[name]; if (!v || !this.controls) return; this.view = name; this.userCam = true; this.plane.constant = name === 'axial' ? 1.7 : 100;
    this.controls.target.set(...v[0]); this.camera.position.set(...v[1]); this.controls.update(); this.dirty = true;
  }
  /** segundos fixos de animação (capturas); null = relógio */
  freeze: number | null = null;
  /** repete a animação da etapa atual; sem tratamento, repete a mudança a partir do punho normal */
  replay() { if (this.st.treat) this.startStep(); else Object.assign(this.cur, STATES.normal); this.dirty = true; }
  get progress() { return this.cur.cut; }

  protected emitStep() { const s = { k: this.st.step, n: this.stepCount(), progress: this.cur.cut, playing: false }; this.stepCbs.forEach(cb => cb(s)); }
  protected applyState(instant: boolean) {
    // tratamento aberto a partir do punho normal: mostra a compressão moderada
    const S = STATES[this.st.treat && this.st.state === 'normal' ? 'moderada' : this.st.state];
    this.tgt = { ...S, inc: 0, cut: 0, open: 0, scar: 0, relief: 0, rise: 0 }; if (instant) this.cur = { ...this.tgt }; this.dirty = true; this.syncVisibility();
  }
  protected syncVisibility() {
    if (!this.skin) return; const op = !!this.surg; this.skin.visible = this.skinOn && !op; for (const o of this.softObjs) o.visible = this.softOn;
    const closed = op && this.surg!.skin > 0.99 && !this.surg!.axial; this.boneGroup.visible = !closed;
    if (op) this.ligL.visible = this.ligR.visible = false; if (closed) for (const o of this.softObjs) if (o.userData.key === 'tenar' || o.userData.key === 'hipotenar') o.visible = false;
    if (this.release) this.release.group.visible = op;
  }
  protected apply() {
    this.updateSoft(); if (!this.surg) this.updateLigament();
    for (const b of this.backs) b.mat.color.copy(backColor(b.src));
    this.syncVisibility();
  }
  protected tick(t: number) {
    const dt = Math.min(0.1, this.last ? (t - this.last) / 1000 : 0.016); this.last = t; const c = this.cur as Record<string, number>, g = this.tgt as Record<string, number>;
    let moving = false;
    if (this.st.treat) { const q = this.stepTime(); if (q < DUR[this.st.step] + 0.3 || this.dirty) { this.runSurgery(q); moving = true; } }
    else for (const k of Object.keys(c)) {
      const d = g[k] - c[k]; if (Math.abs(d) < 1e-4) { if (d !== 0) { c[k] = g[k]; moving = true; } continue; }
      moving = true; c[k] += d * (1 - Math.exp(-dt * 3.2));
    }
    if (moving || this.dirty) { this.apply(); this.dirty = false; this.emitProgress(); }
    this.controls.update(); this.renderer.render(this.scene, this.camera); this.updateLabels();
  }
  protected emitProgress() { if (this.stepCbs.length && this.st.treat) { const s = { k: this.st.step, n: this.stepCount(), progress: this.cur.cut, playing: this.cur.cut < 1 }; this.stepCbs.forEach(cb => cb(s)); } }
}
// ossos usam cor por vértice (material branco): o "corte maciço" precisa da cor de osso
const backColor = (m: THREE.MeshStandardMaterial) => m.userData.cut ? (m.userData.cut as THREE.Color).clone() : m.vertexColors ? new THREE.Color(0xe9dcc0) : m.color.clone();
const AXL: Record<string, THREE.Vector3> = { trapezio: new THREE.Vector3(-2.75, 0.1, 1.65), trapezoide: new THREE.Vector3(-1.4, 0.6, 1.7), capitato: new THREE.Vector3(0, 0.3, 1.7), hamulo: new THREE.Vector3(2.08, 1.3, 1.7), ligamento: new THREE.Vector3(-1.2, 1.95, 1.7), mediano: new THREE.Vector3(-0.78, 1.5, 1.7), flexores: new THREE.Vector3(0.6, 1.2, 1.7), tenar: new THREE.Vector3(-3.7, 1.1, 1.7) };
const LIG_T = (l: number) => 0.1 + 0.07 * l;
/** x do nervo mediano no túnel */
const NX = -0.8;
const SOFT_KEYS = new Set(['mediano', 'flexores', 'fpl', 'tenar', 'hipotenar', 'ligamento']);

let inst: CarpalViewer | null = null;
export function getCarpalViewer(): CarpalViewer { return inst ??= new CarpalViewer(); }
