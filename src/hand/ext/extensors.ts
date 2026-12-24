// Tendões extensores (6 compartimentos dorsais) e retináculo dos extensores — formas escritas aqui.
import * as THREE from 'three';
import { TENDON, glass, tube, v, sstep, type Kit, type Tube } from './kit';

export interface Ext { key: string; comp: 1 | 2 | 3 | 4 | 5 | 6; digit: number; r: number; mesh: Tube; sheath: Tube; path(): THREE.Vector3[] }
export const RET_Z: [number, number] = [-2.25, -0.75];

export function buildExtensors(k: Kit) {
  const list: Ext[] = []; const tm = new THREE.MeshPhysicalMaterial({ color: TENDON, roughness: 0.32, clearcoat: 0.5 });
  const sheathMat = glass(0xffd9c4, 0.34);
  /** ponto sobre o dorso ósseo */
  const d = (x: number, z: number, r: number, min = -1.45) => v(x, Math.min(min, k.surf(x, z, -1, min) - r - 0.03), z);
  /** trecho do antebraço ao carpo, passando pelo compartimento (x, y do túnel osteofibroso) */
  const prox = (x: number, y: number, r: number): THREE.Vector3[] => [v(x * 0.55 + 0.1, y + 0.25, -5.4), v(x * 0.85, y + 0.05, -3.7), d(x, -2.2, r, y), d(x, -1.5, r, y), d(x, -0.7, r, y)];
  const add = (key: string, comp: Ext['comp'], digit: number, r: number, path: () => THREE.Vector3[]) => {
    const mesh = tube(tm, 110, 10), sheath = tube(sheathMat, 60, 14); sheath.raycast = () => { /* não captura cliques */ }; sheath.visible = false; mesh.userData.key = key;
    k.root.add(mesh, sheath); list.push({ key, comp, digit, r, mesh, sheath, path });
  };
  const S = (dg: number, i: number) => k.seg(dg, i);
  /** do punho até a base da falange distal de um dedo */
  const finger = (dg: number, start: THREE.Vector3[], off: number) => () => {
    const a = S(dg, 0), p = S(dg, 1), m = S(dg, 2);
    return [...start, d(lerpX(start[start.length - 1].x, k.at(dg, 0, off, 0, 2).x), 1.4, 0.15), k.at(dg, 0, off * 0.6, -0.78, a.L * 0.55), k.at(dg, 0, off * 0.3, -(a.r + 0.14), a.L),
      k.at(dg, 1, 0, -(p.w * 0.55 + 0.14), p.L * 0.5), k.at(dg, 1, 0, -(p.r + 0.12), p.L), k.at(dg, 2, 0, -(m.w * 0.45 + 0.13), m.L * 0.5), k.at(dg, 2, 0, -(m.r + 0.1), m.L), k.at(dg, 3, 0, -0.3, 0.55)];
  };
  const lerpX = (a: number, b: number) => (a + b) / 2;
  // 1º: abdutor longo (base do 1º metacarpo) e extensor curto do polegar (falange proximal)
  const c1 = (dy: number): THREE.Vector3[] => [v(-1.0, -1.35 + dy, -5.4), v(-2.0, -1.25 + dy, -3.8), v(-2.95, -0.85 + dy, -2.3), v(-3.22, -0.38 + dy, -1.45), v(-3.2, -0.18 + dy, -0.55), v(-3.32, -0.14 + dy, 0.6)];
  add('apl', 1, 1, 0.19, () => [...c1(0.2), k.at(1, 0, -0.1, -0.78, 0.05), k.at(1, 0, -0.1, -0.7, 0.45)]);
  add('epb', 1, 1, 0.14, () => [...c1(-0.14), k.at(1, 0, 0, -0.82, 0.6), k.at(1, 0, 0, -0.62, S(1, 0).L * 0.55), k.at(1, 0, 0, -(S(1, 0).r + 0.14), S(1, 0).L), k.at(1, 1, 0, -0.6, 0.55)]);
  // 2º: extensores radiais do carpo (bases do 2º e 3º metacarpos)
  add('ecr', 2, 0, 0.2, () => [...prox(-2.05, -1.45, 0.2), d(-1.8, 0.6, 0.2), k.at(2, 0, 0, -0.74, 0.35)]);
  add('ecr', 2, 0, 0.2, () => [...prox(-1.55, -1.55, 0.2), d(-1.0, 0.6, 0.2), k.at(3, 0, -0.2, -0.74, 0.35)]);
  // 3º: extensor longo do polegar, desvia no tubérculo de Lister
  add('epl', 3, 1, 0.14, () => [v(-0.1, -1.2, -5.4), v(-0.4, -1.4, -3.7), d(-0.5, -2.2, 0.14, -1.6), d(-0.85, -1.3, 0.14, -1.75), d(-1.8, -0.1, 0.14, -1.75), d(-2.7, 1.3, 0.14, -1.45), k.at(1, 0, 0.35, -0.82, S(1, 0).L * 0.35),
    k.at(1, 0, 0.15, -(S(1, 0).r + 0.18), S(1, 0).L), k.at(1, 1, 0, -0.56, S(1, 1).L * 0.55), k.at(1, 1, 0, -(S(1, 1).r + 0.12), S(1, 1).L), k.at(1, 2, 0, -0.3, 0.6)]);
  // 4º: extensor comum (2º–5º) e próprio do indicador; 5º: extensor do dedo mínimo
  [[2, -0.25], [3, 0.08], [4, 0.4], [5, 0.7]].forEach(([dg, x]) => add('edc', 4, dg, 0.15, finger(dg, prox(x, -1.62, 0.15), 0)));
  add('edc', 4, 2, 0.12, finger(2, prox(-0.05, -1.45, 0.12), 0.26));
  add('edm', 5, 5, 0.13, finger(5, prox(1.25, -1.6, 0.13), 0.24));
  // 6º: extensor ulnar do carpo
  add('ecu', 6, 0, 0.21, () => [v(1.4, -1.0, -5.4), v(1.9, -1.2, -3.7), d(2.35, -2.2, 0.2, -1.25), d(2.45, -1.2, 0.2, -1.25), d(2.45, 0.2, 0.2), d(2.3, 1.6, 0.2), k.at(5, 0, 0.45, -0.62, 0.3)]);

  // retináculo: faixa que abraça o dorso, do estiloide radial à borda ulnar; u = 0 radial, 1 ulnar
  const prof = new THREE.CatmullRomCurve3([[-3.3, 0.45], [-3.68, -0.4], [-3.35, -1.25], [-2.5, -1.95], [-1.4, -2.08], [-0.2, -2.12], [1.0, -2.06], [2.1, -1.88], [2.9, -1.35], [2.95, -0.3]].map(([x, y]) => v(x, y, 0)));
  const retMat = glass(0xc9dcf2, 0.45);
  /** faixa do retináculo entre u0 e u1; open abre a borda livre (free = 0 sem borda, ±1 = borda em u1/u0) */
  const band = (u0: number, u1: number, material: THREE.Material, free = 0) => {
    const geo = new THREE.PlaneGeometry(1, 1, 40, 8), mesh = new THREE.Mesh(geo, material); mesh.renderOrder = 3; mesh.userData.key = 'ret'; k.root.add(mesh); const uv = geo.attributes.uv, pos = geo.attributes.position;
    const set = (thick = 0, open = 0) => {
      const w = u1 - u0, a = free < 0 ? u0 + w * 0.8 * open : u0, b = free > 0 ? u1 - w * 0.8 * open : u1;
      for (let i = 0; i < pos.count; i++) {
        const x = uv.getX(i), u = a + (b - a) * x, z = RET_Z[0] + (RET_Z[1] - RET_Z[0]) * uv.getY(i), p = prof.getPoint(u);
        const n = v(p.x, p.y + 0.5, 0).normalize(), edge = free > 0 ? x : free < 0 ? 1 - x : 0;
        const o = thick + open * 0.55 * edge * edge;
        pos.setXYZ(i, p.x + n.x * o, p.y + n.y * o, z);
      }
      pos.needsUpdate = true; geo.computeVertexNormals(); geo.computeBoundingSphere();
    };
    set(); return Object.assign(mesh, { shape: set });
  };
  const half = retMat.clone();
  const ret1a = band(0, 0.1, half, 1), ret1b = band(0.1, 0.2, half, -1), ret = band(0.2, 1, retMat);
  const ret1 = { shape: (thick = 0, open = 0) => { ret1a.shape(thick, open); ret1b.shape(thick, open); }, material: half };

  let seen = -1, sig = '';
  return {
    list, ret, ret1,
    /** swell(e, z) = dilatação da bainha (cm); thick(e, z) = engrossamento do tendão (cm); key = assinatura para evitar recálculo */
    update(key: string, swell: (e: Ext, z: number) => number = () => 0, thick: (e: Ext, z: number) => number = () => 0) {
      if (seen === k.pose && sig === key) return; seen = k.pose; sig = key;
      for (const e of list) {
        const P = e.path(); e.mesh.set(P, (t, p) => (e.r + thick(e, p.z)) * (1 - 0.35 * sstep(0.75, 1, t)));
        const cv = new THREE.CatmullRomCurve3(P, false, 'centripetal'), sh = Array.from({ length: 16 }, (_, i) => cv.getPoint(i / 15 * 0.999)).filter(p => p.z > -3.7 && p.z < 1.1);
        const on = sh.length > 2 && P.length > 0 && [-2.9, -1.5, 0.1].some(z => swell(e, z) > 0.012); e.sheath.visible = on;
        if (on) e.sheath.set(sh, (t, p) => { const s = swell(e, p.z); return (e.r + thick(e, p.z) + 0.015 + s) * (0.6 + 0.4 * sstep(0, 0.12, t) * (1 - sstep(0.88, 1, t))); });
      }
    },
  };
}
export const EXT_INFO = {
  apl: { title: 'Abdutor longo do polegar', text: 'Tendão que afasta o polegar. Passa pelo primeiro compartimento dorsal, na borda do punho do lado do polegar.' },
  epb: { title: 'Extensor curto do polegar', text: 'Ajuda a esticar o polegar. Divide o primeiro compartimento com o abdutor longo.' },
  ecr: { title: 'Extensores radiais do carpo', text: 'Levantam o punho. Passam pelo segundo compartimento.' },
  epl: { title: 'Extensor longo do polegar', text: 'Estica a ponta do polegar. Contorna uma saliência do rádio (tubérculo de Lister), no terceiro compartimento.' },
  edc: { title: 'Extensores dos dedos', text: 'Esticam os dedos. Passam juntos pelo quarto compartimento.' },
  edm: { title: 'Extensor do dedo mínimo', text: 'Estica o dedo mínimo, pelo quinto compartimento.' },
  ecu: { title: 'Extensor ulnar do carpo', text: 'Passa pelo sexto compartimento, do lado do dedo mínimo.' },
  ret: { title: 'Retináculo dos extensores', text: 'Faixa firme no dorso do punho que mantém os tendões extensores no lugar, dividida em seis túneis (compartimentos).' },
};
