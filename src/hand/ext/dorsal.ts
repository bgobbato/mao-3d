// Ferramentas dos procedimentos no dorso do punho (cisto e tenossinovite): pele que abre, tecidos irregulares e instrumentos.
// Todas as formas foram escritas aqui (clean-room). Os instrumentos têm a ponta na origem e o cabo em +y local.
import * as THREE from 'three';
import { Sweep } from '../carpal';
import { glass, lerp, mat, patch, sstep, v } from './kit';
import type { Params } from './types';

/** aço claro: legível sem mapa de reflexão */
export const metal = () => mat(0xc3ccd3, 0.3, { metalness: 0.35 });
/** luz do lado dorsal (a cena principal é iluminada pela palma) */
export function dorsalLight() { const g = new THREE.Group(), a = new THREE.DirectionalLight(0xfff6ee, 1.5), b = new THREE.DirectionalLight(0xe8f1ff, 0.6); a.position.set(-7, -14, -9); b.position.set(10, -8, 6); g.add(a, b); return Object.assign(g, { level(k: number) { a.intensity = 1.5 * k; b.intensity = 0.6 * k; } }); }
/** rampa 0→1 entre a e b segundos */
export const ramp = (t: number, a: number, b: number) => sstep(a, b, t);

/** descobre a etapa escolhida a partir de marcadores 0/1 que o viewer interpola (o alvo é o que está subindo) */
export function stepTracker(keys: string[]) {
  const prev: Params = {}; let cur = '';
  return (p: Params) => {
    let up = '', full = '', any = false;
    for (const k of keys) { const d = p[k] - (prev[k] ?? p[k]); if (d > 1e-7) up = k; else if (d < -1e-7) any = true; if (p[k] > 0.999) full = k; prev[k] = p[k]; }
    if (up) cur = up; else if (full && !any) cur = full; else if (any || !full) cur = '';
    return cur;
  };
}

// ---------- ruído suave ----------
const h3 = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
export function noise(x: number, y: number, z: number) {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = (q: number) => q * q * (3 - 2 * q), a = f(x - i), b = f(y - j), c = f(z - k);
  const e = (dy: number, dz: number) => lerp(h3(i, j + dy, k + dz), h3(i + 1, j + dy, k + dz), a);
  return lerp(lerp(e(0, 0), e(1, 0), b), lerp(e(0, 1), e(1, 1), b), c);
}

// ---------- superfície da pele do dorso ----------
const Q = 3.5;
/** ponto da pele: q = distância lateral pela superfície (0 = meio, negativo = lado do polegar), z = ao longo do braço */
export function skinPoint(q: number, z: number, lift = 0) {
  const a = q / Q, wr = sstep(-4.6, -2.6, z) * (1 - sstep(0.9, 3.8, z)), hand = sstep(0, 3, z);
  const cx = lerp(-0.1, 0.05, hand) - 0.2 * wr, W = lerp(3.3, 3.45, hand) + 0.45 * wr + lift, H = lerp(2.1, 1.95, hand) + 0.5 * wr + lift;
  return v(cx + W * Math.sin(a), 0.2 - H * Math.pow(Math.max(0, Math.cos(a)), 0.42), z);
}
export interface SkinState { /** abertura lateral (cm) */ open: number; /** 0..1: quanto o corte já avançou */ cut: number; opacity: number }
/** pele do dorso com um corte: along 'z' = longitudinal em q0; along 'q' = transversal em z0 */
export function dorsalSkin(o: { along: 'z' | 'q'; at: number; from: number; to: number }) {
  const NA = 110, ND = 30, RIM = 3, group = new THREE.Group();
  const m = patch(new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.55, clearcoat: 0.12, clearcoatRoughness: 0.6, transparent: true, side: THREE.DoubleSide }));
  const across: [number, number] = o.along === 'z' ? [-5.2, 5.2] : [-5.3, 5.8], along: [number, number] = o.along === 'z' ? [-5.3, 5.8] : [-5.2, 5.2];
  const halves = [-1, 1].map(side => {
    const nR = ND + 1 + RIM, geo = new THREE.BufferGeometry(), pos = new Float32Array((NA + 1) * nR * 3), col = new Float32Array((NA + 1) * nR * 4), idx: number[] = [];
    for (let i = 0; i < NA; i++) for (let j = 0; j < nR - 1; j++) { const a = i * nR + j, b = a + nR; if (side > 0) idx.push(a, b, a + 1, b, b + 1, a + 1); else idx.push(a, a + 1, b, b, a + 1, b + 1); }
    geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 4));
    const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 8; mesh.frustumCulled = false; group.add(mesh); return { side, nR, geo, pos, col };
  });
  const tone = new THREE.Color(0xe2ac8c), deep = new THREE.Color(0xd08f73), derm = new THREE.Color(0xc9564c), fat = new THREE.Color(0xe9bd62), c = new THREE.Color();
  /** meia largura da abertura na posição a, com o corte feito até a fração cut */
  const gape = (a: number, s: SkinState) => {
    const end = lerp(o.from, o.to, s.cut), mid = (o.from + end) / 2, hw = Math.abs(end - o.from) / 2; if (hw < 0.02) return 0; const u = (a - mid) / hw;
    return Math.abs(u) >= 1 ? 0 : (0.035 + s.open) * Math.pow(1 - u * u, 0.55);
  };
  let sig = '';
  return Object.assign(group, {
    /** ponto sobre a linha do corte; d = afastamento da linha */
    line(f: number, d = 0, lift = 0) { const a = lerp(o.from, o.to, f); return o.along === 'z' ? skinPoint(o.at + d, a, lift) : skinPoint(a, o.at + d, lift); },
    set(s: SkinState, bump: (x: number, z: number) => number = () => 0, key = '') {
      group.visible = s.opacity > 0.02; if (!group.visible) return; m.opacity = s.opacity; m.depthWrite = s.opacity > 0.85;
      const g = `${s.open.toFixed(3)}|${s.cut.toFixed(3)}|${key}`; if (g === sig) return; sig = g;
      for (const h of halves) {
        const D = Math.abs((h.side < 0 ? across[0] : across[1]) - o.at), n = h.geo.attributes.normal as THREE.BufferAttribute | undefined;
        for (let i = 0; i <= NA; i++) {
          const a = lerp(along[0], along[1], i / NA), w = gape(a, s), live = w > 0 ? 1 : 0;
          for (let j = 0; j < h.nR; j++) {
            const r = Math.max(0, j - RIM), d0 = D * Math.pow(r / ND, 1.5), d = o.at + h.side * (d0 + w * Math.exp(-d0 / 1.9));
            const q = o.along === 'z' ? d : a, z = o.along === 'z' ? a : d, k = i * h.nR + j, depth = j < RIM ? (RIM - j) / RIM : 0;
            const P = skinPoint(q, z); P.y -= bump(P.x, z);
            const nrm = v(Math.sin(q / Q), -Math.cos(q / Q), 0), lift = Math.min(0.12, w * 0.12) * Math.exp(-d0 / 0.4) - depth * 0.24 * live * Math.min(1, w * 6);
            P.addScaledVector(nrm, lift); P.toArray(h.pos, k * 3);
            const f = (1 - sstep(3.7, 5.1, Math.abs(q))) * sstep(-5.2, -4, z) * (1 - sstep(3.6, 5.6, z));
            c.copy(tone).lerp(deep, 0.6 * noise(P.x * 1.6, z * 1.6, 3)); if (j < RIM && live) c.copy(j < 2 ? fat : derm); else if (w > 0.06 && d0 < 0.05) c.lerp(derm, 0.5);
            h.col.set([c.r, c.g, c.b, f], k * 4);
          }
        }
        h.geo.attributes.position.needsUpdate = h.geo.attributes.color.needsUpdate = true; h.geo.computeVertexNormals();
        // sem degrau de luz na linha quando fechada
        const N = (n ?? h.geo.attributes.normal) as THREE.BufferAttribute; for (let i = 0; i <= NA; i++) { const k = i * h.nR + RIM; N.setXYZ(k, N.getX(k + 1), N.getY(k + 1), N.getZ(k + 1)); }
      }
    },
  });
}
export type DorsalSkin = ReturnType<typeof dorsalSkin>;

/** fita (seção achatada) por pontos; side = direção da largura */
export function ribbon(material: THREE.Material, w: number, h: number, side: THREE.Vector3, N = 60) {
  const sw = new Sweep(N, 14), mesh = new THREE.Mesh(sw.geo, material); mesh.frustumCulled = false;
  return Object.assign(mesh, { set(pts: THREE.Vector3[], taper = 1) { sw.update(pts, t => [w * lerp(taper, 1, sstep(0, 0.25, t)), h], () => side); return mesh; } });
}
/** pontos de sutura sobre uma linha; n pontos aparecem conforme k (0..1) */
export function stitches(n: number, color = 0x26456e) {
  const g = new THREE.Group(), m = mat(color, 0.5), list = Array.from({ length: n }, () => { const r = ribbon(m, 0.028, 0.028, v(0.3, 0.2, 1), 16); g.add(r); return r; });
  return Object.assign(g, {
    set(p: (f: number, side: number, lift: number) => THREE.Vector3, k: number, half = 0.16) {
      g.visible = k > 0.001; list.forEach((r, i) => { const f = (i + 0.7) / (n + 0.4), on = Math.min(1, Math.max(0, k * n - i)); r.visible = on > 0.02; if (r.visible) r.set([-1, -0.55, 0, 0.55, 1].map((s, j) => p(f, s * half * on, [-0.03, 0.05, 0.07, 0.05, -0.03][j]))); });
    },
  });
}

// ---------- instrumentos ----------
const Y = new THREE.Vector3(0, 1, 0);
function posed<T extends THREE.Group>(g: T) {
  return Object.assign(g, {
    /** ponta em tip, cabo para dir; roll gira em torno do próprio eixo */
    pose(tip: THREE.Vector3, dir: THREE.Vector3, roll = 0) { g.position.copy(tip); g.quaternion.setFromUnitVectors(Y, dir.clone().normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(Y, roll)); return g; },
  });
}
const cyl = (m: THREE.Material, r0: number, r1: number, y0: number, y1: number) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, y1 - y0, 28), m); c.position.y = (y0 + y1) / 2; return c; };

/** seringa com êmbolo e líquido visíveis; vol 0..1 */
export function bigSyringe(fluid: number) {
  const g = new THREE.Group(), st = metal(), dark = mat(0x27343b, 0.6), white = mat(0xeef3f5, 0.4), NL = 1.7, B0 = 2.0, B1 = 4.7, R = 0.36;
  const barrel = cyl(glass(0xd3ebf4, 0.34), R, R, B0, B1); barrel.renderOrder = 13;
  const liq = cyl(mat(fluid, 0.15, { transparent: true, opacity: 0.9 }), R * 0.9, R * 0.9, 0, 1); liq.renderOrder = 12;
  const seal = cyl(dark, R * 0.92, R * 0.92, -0.1, 0.1), rod = cyl(white, 0.09, 0.09, 0, 2.6), top = cyl(white, 0.34, 0.34, 2.55, 2.66), pl = new THREE.Group(); pl.add(seal, rod, top);
  g.add(cyl(st, 0.02, 0.035, 0, NL), cyl(mat(0x4a9fc4, 0.4), 0.07, 0.15, NL, B0), barrel, liq, pl);
  for (const y of [B0, B1]) { const t = new THREE.Mesh(new THREE.TorusGeometry(R, 0.03, 8, 32), white); t.rotation.x = Math.PI / 2; t.position.y = y; g.add(t); }
  const fl = cyl(white, 0.55, 0.55, B1, B1 + 0.07); fl.scale.z = 0.6; g.add(fl);
  for (let i = 1; i < 8; i++) { const t = new THREE.Mesh(new THREE.TorusGeometry(R + 0.005, 0.008, 6, 20, i % 2 ? 1.1 : 1.9), dark); t.rotation.x = Math.PI / 2; t.position.y = B0 + (B1 - B0) * i / 8.4; g.add(t); }
  return Object.assign(posed(g), { fill(vol: number) { const h = 0.02 + vol * (B1 - B0 - 0.35); liq.visible = vol > 0.01; liq.scale.y = h; liq.position.y = B0 + h / 2 + 0.02; pl.position.y = B0 + h + 0.12; } });
}
/** bisturi: lâmina curva + cabo achatado; o fio fica em -x local */
export function blade() {
  const g = new THREE.Group(), s = new THREE.Shape(); s.moveTo(0, 0); s.quadraticCurveTo(-0.2, 0.16, -0.17, 0.62); s.lineTo(-0.06, 0.8); s.lineTo(0.07, 0.8); s.lineTo(0.07, 0.3); s.closePath();
  const b = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: false, curveSegments: 16 }), metal()); b.position.z = -0.011;
  const hnd = cyl(mat(0xb7c1c8, 0.4, { metalness: 0.3 }), 0.09, 0.13, 0.72, 3.8); hnd.scale.z = 0.45; g.add(b, hnd); return posed(g);
}
/** pinça anatômica; gap = abertura das pontas (cm) */
export function forceps() {
  const g = new THREE.Group(), m = metal(), a = ribbon(m, 0.09, 0.03, v(0, 0, 1)), b = ribbon(m, 0.09, 0.03, v(0, 0, 1)); g.add(a, b);
  return Object.assign(posed(g), { gap(w: number) { [a, b].forEach((r, i) => { const s = i ? 1 : -1; r.set([[w / 2, 0], [w / 2 + 0.08, 0.5], [0.24 + w * 0.3, 1.5], [0.2 + w * 0.1, 2.8], [0.02, 3.9]].map(([x, y]) => v(s * x, y, 0)), 0.45); }); } });
}
/** tesoura delicada; ang = meia abertura (rad) */
export function scissors() {
  const g = new THREE.Group(), m = metal(), arm = [1, -1].map(s => {
    const h = new THREE.Group(), bl = ribbon(m, 0.085, 0.03, v(1, 0, 0)), sh = ribbon(m, 0.06, 0.05, v(1, 0, 0)), ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.055, 10, 30), m);
    bl.set([v(0, -1.0, 0), v(0.02 * s, -0.5, 0), v(0, 0.05, 0)], 0.3); sh.set([v(0, 0, 0), v(-0.07 * s, 1, 0), v(-0.2 * s, 2.1, 0)]); ring.position.set(-0.32 * s, 2.36, 0); h.add(bl, sh, ring); h.position.y = 1; g.add(h); return h;
  });
  return Object.assign(posed(g), { bite(ang: number) { arm[0].rotation.z = ang; arm[1].rotation.z = -ang; } });
}
/** afastador em gancho: segura em p e puxa para o lado sx (±1) */
export function retractor(width = 0.24) {
  const r = ribbon(metal(), width, 0.035, v(0, 0, 1), 70);
  return Object.assign(r, { hold(p: THREE.Vector3, sx: number, top: number, out = 2.6) { r.set([v(p.x - sx * 0.28, p.y + 0.1, p.z), v(p.x - sx * 0.04, p.y + 0.16, p.z), v(p.x + sx * 0.1, p.y - 0.1, p.z), v(p.x + sx * 0.16, lerp(p.y, top, 0.6), p.z), v(p.x + sx * 0.3, top - 0.12, p.z), v(p.x + sx * 0.9, top - 0.3, p.z), v(p.x + sx * out, top - 0.5, p.z)]); } });
}
/** partículas de medicação */
export function drops(n: number, color: number, r = 0.05) {
  const g = new THREE.Group(), m = mat(color, 0.2, { transparent: true, opacity: 0.85 }), geo = new THREE.SphereGeometry(r, 12, 10), L = Array.from({ length: n }, () => { const q = new THREE.Mesh(geo, m); g.add(q); return q; });
  return Object.assign(g, { set(f: (i: number) => { p: THREE.Vector3; s: number }) { L.forEach((q, i) => { const a = f(i); q.visible = a.s > 0.02; q.position.copy(a.p); q.scale.setScalar(Math.max(0.01, a.s)); }); } });
}
/** borda mais densa que o centro: aparência de bolsa translúcida */
export function membrane(color: number, core: number, rim: number) {
  const m = patch(new THREE.MeshPhysicalMaterial({ color, roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.08, transparent: true, depthWrite: false })), base = m.onBeforeCompile.bind(m);
  m.onBeforeCompile = (sh, r) => {
    base(sh, r);
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float fz = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), 1.6);\ndiffuseColor.a *= mix(${core.toFixed(3)}, ${rim.toFixed(3)}, fz);\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => `dorsal-mem-${core}-${rim}`; return m;
}
