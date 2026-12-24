// Cisto dorsal do punho: cena 3D (clean-room). Bolsa translúcida com pescoço até a articulação escafossemilunar.
import * as THREE from 'three';
import { bigSyringe, blade, dorsalLight, dorsalSkin, forceps, membrane, metal, noise, ramp, retractor, ribbon, stepTracker, stitches } from './dorsal';
import { buildExtensors, type Ext } from './extensors';
import { cycle, lerp, mat, sstep, v, WARP, type Kit } from './kit';
import type { Built } from './types';

export const GANGLION_STEPS = ['ob1', 'ob2', 'as1', 'as2', 'as3', 'ci1', 'ci2', 'ci3', 'ci4'];
const BASE = v(-0.88, -1.12, -0.45), CX = -0.82, CZ = 0.2;

/** cisto + pescoço numa só superfície, com a origem na cápsula */
function cyst() {
  const N = 72, M = 48, g = new THREE.Group(), ST = 0.3;
  const make = (m: THREE.Material, order: number) => {
    const geo = new THREE.BufferGeometry(), pos = new Float32Array((N + 1) * (M + 1) * 3), idx: number[] = [];
    for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
    geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const mesh = new THREE.Mesh(geo, m); mesh.renderOrder = order; mesh.frustumCulled = false; mesh.userData.key = 'cisto'; g.add(mesh); return { geo, pos, mesh };
  };
  const gel = make(membrane(0xdfe9b4, 0.72, 0.85), 6), wall = make(membrane(0x8fcbd6, 0.34, 0.98), 7);
  const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.07, 28), mat(0xdfb9a6, 0.6)); cuff.userData.key = 'pediculo'; g.add(cuff);
  const vm = mat(0xc98d86, 0.5), veins = [2.3, 4.6].map(a => { const r = ribbon(vm, 0.01, 0.01, v(0.3, 0.5, 1), 30); r.renderOrder = 7; g.add(r); return { r, a }; });
  const top = v(0, 0, 0);
  /** ponto da superfície */
  const at = (s: number, a: number, size: number, fill: number, k: number) => {
    const R = 0.92 * size * lerp(0.74, 1, fill) * k, H = 0.74 * size * lerp(0.2, 1, Math.pow(fill, 0.8)) * k, len = 0.42, neck = (0.1 + 0.08 * size) * k;
    let y: number, r: number, f = 0;
    if (s < ST) { const u = s / ST; y = -len * u; r = neck * (1.5 - 0.6 * Math.sin(u * Math.PI * 0.8) + 0.12 * Math.sin(u * 14)); }
    else {
      f = (s - ST) / (1 - ST) * Math.PI; y = -len - 0.74 * size * lerp(0.2, 1, Math.pow(fill, 0.8)) + Math.cos(f) * H;
      const lob = 1 + 0.13 * Math.cos(2 * a + 0.6) * Math.sin(f) + 0.09 * Math.cos(3 * a + 1.9 + f) + 0.05 * Math.cos(5 * a - f * 2), wr = (1 - fill) * (0.07 * Math.cos(5 * a + 2 * f) + 0.035 * Math.cos(8 * a - 3 * f) + 0.14 * (noise(Math.cos(a) * 3, Math.sin(a) * 3, f * 2.4) - 0.5));
      r = Math.cbrt(Math.pow(neck * 1.02 * (1 - sstep(0.5, 1.5, f)), 3) + Math.pow(Math.max(0, R * Math.pow(Math.sin(f), 0.85) * (lob + wr)), 3)); y += (1 - fill) * 0.08 * size * Math.cos(4 * a + 3 * f) * Math.sin(f);
    }
    const b = sstep(0, ST * 1.3, s); return v((CX - BASE.x) * b + r * Math.cos(a), y, (CZ - BASE.z) * b + r * Math.sin(a));
  };
  let sig = '';
  return Object.assign(g, {
    top, at, order(o: number) { gel.mesh.renderOrder = o; wall.mesh.renderOrder = o + 0.5; },
    shape(size: number, fill: number, cut: boolean) {
      cuff.visible = cut; const q = `${size.toFixed(3)}|${fill.toFixed(3)}`; if (q === sig) return; sig = q;
      for (const [m, k] of [[gel, 0.88], [wall, 1]] as const) {
        for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) at(i / N, j / M * Math.PI * 2, size, fill, k).toArray(m.pos, (i * (M + 1) + j) * 3);
        m.geo.attributes.position.needsUpdate = true; m.geo.computeVertexNormals(); m.geo.computeBoundingSphere();
        // costura do tubo: iguala as normais
        const n = m.geo.attributes.normal; for (let i = 0; i <= N; i++) { const a = i * (M + 1), b = a + M; n.setXYZ(b, n.getX(a), n.getY(a), n.getZ(a)); }
      }
      for (const e of veins) e.r.set(Array.from({ length: 12 }, (_, i) => at(0.34 + 0.4 * i / 11, e.a + 0.35 * Math.sin(i * 0.8 + e.a), size, fill, 1.008)));
      top.copy(at(1, 0, size, fill, 1));
    },
  });
}
/** paquímetro simples: duas hastes sobre uma régua */
function caliper() {
  const g = new THREE.Group(), m = metal(), dk = mat(0x27343b, 0.6), bar = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.05, 0.34), m); bar.position.set(0.7, 0, 0); g.add(bar);
  for (let i = 0; i <= 18; i++) { const k = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.06, i % 5 ? 0.12 : 0.22), dk); k.position.set(-1.1 + i * 0.2, -0.005, -0.05); g.add(k); }
  const jaw = () => { const j = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 1.5), m), b = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.55, 0.12), m); a.position.z = 0.75; b.position.set(0, 0.25, 1.45); j.add(a, b); g.add(j); return j; }, L = jaw(), R = jaw();
  return Object.assign(g, { width(w: number) { L.position.x = -w / 2 - 0.05; R.position.x = w / 2 + 0.05; } });
}

export function buildGanglion(k: Kit): Built {
  k.hideSoft();
  const X = buildExtensors(k), step = stepTracker(GANGLION_STEPS), C = cyst(), skin = dorsalSkin({ along: 'q', at: CZ - 0.3, from: -2.5, to: 0.95 });
  const body = k.skin(0.1); body.renderOrder = 2;
  // cápsula em torno da origem e o orifício que fica depois do corte
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.95, 36, 14, 0, Math.PI * 2, 0, 0.75), mat(0xe6d6c4, 0.55, { transparent: true, opacity: 0.78 })); cap.scale.set(1, 0.28, 0.85); cap.rotation.x = Math.PI; cap.position.copy(BASE).add(v(0, 0.24, 0)); cap.renderOrder = 1;
  const hole = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.22, 0.03, 30), mat(0x7a2622, 0.5)), rim = new THREE.Mesh(new THREE.TorusGeometry(0.25, 0.035, 10, 32), mat(0xd98a7c, 0.5)); hole.position.copy(BASE).add(v(0, -0.02, 0)); rim.position.copy(hole.position); rim.rotation.x = Math.PI / 2;
  const syr = bigSyringe(0xe3e59a), knife = blade(), pinch = forceps(), rA = retractor(), rB = retractor(), cal = caliper(), st = stitches(7), scar = ribbon(mat(0xa8433c, 0.5), 0.03, 0.02, v(0.2, 0.1, 1));
  const plaster = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.03, 0.5), mat(0xf0cfa9, 0.8)), gelUp = Array.from({ length: 5 }, () => { const b = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 10), mat(0xc9d06a, 0.2)); return b; });
  const light = dorsalLight(); k.root.add(light, C, skin, body, cap, hole, rim, syr, knife, pinch, rA, rB, cal, st, scar, plaster, ...gelUp);
  // tendões contornam o cisto; na cirurgia são afastados
  let need = 0; const side = (e: Ext) => e.comp <= 3 ? -1 : 1;
  const shift = (e: Ext, p: THREE.Vector3) => { const s = side(e), d = Math.max(0, s * (p.x - CX)); return s * need * Math.exp(-d / 1.7) * sstep(-0.8, -0.05, p.z) * (1 - sstep(0.5, 2.9, p.z)); };
  for (const e of X.list) if (e.key !== 'ecu' && e.comp !== 1) {
    const src = e.path; e.path = () => { const c = new THREE.CatmullRomCurve3(src(), false, 'centripetal'); return Array.from({ length: 71 }, (_, i) => { const p = c.getPoint(i / 70); p.x += shift(e, p); return p; }); };
  }
  return {
    update(p, t) {
      const s = step(p), surg = s.startsWith('ci'), n = surg ? +s[2] : 0;
      let size = p.size, fill = 1, needle = 0, vol = 0, op = 0.2, open = 0, cut = 0, ret = 0, free = 0, lift = 0, sew = 0, move = 0, wrist = 0, tug = 0;
      if (s === 'ob2') size *= lerp(1, 0.45, ramp(t, 0.6, 4.5));
      if (s === 'as1') needle = ramp(t, 0.3, 2.4);
      if (s === 'as2') { const q = Math.min(1, Math.max(0, (t - 0.5) / 4.2)), e = q * q * (3 - 2 * q); needle = 1; fill = 1 - 0.88 * e; vol = 0.92 * e; }
      if (s === 'as3') { needle = 1 - ramp(t, 0.1, 1.4); vol = 0.92; fill = 0.12 + 0.36 * ramp(t, 2.8, 7); if (t > 2.4) move = cycle(t - 2.4, 3.6); }
      if (surg) {
        op = 0.97; cut = n === 1 ? Math.min(1, Math.max(0, (t - 0.8) / 2.2)) : 1; open = n === 1 ? 0.5 * ramp(t, 3, 4.6) : n === 2 ? lerp(0.5, 1.15, ramp(t, 0.3, 2.4)) : n === 3 ? 1.15 : 1.15 * (1 - ramp(t, 1, 2.4));
        ret = n === 1 ? 0 : n === 2 ? ramp(t, 0.6, 3) : n === 3 ? 1 : 1 - ramp(t, 0.1, 1.2); free = n === 3 ? ramp(t, 2.2, 3.8) : n > 3 ? 1 : 0; lift = n === 3 ? ramp(t, 4, 6.2) : 0; tug = n === 3 ? ramp(t, 0.9, 1.9) : 0;
        if (n === 4) { sew = Math.min(1, Math.max(0, (t - 2.3) / 1.8)); op = lerp(0.97, 0.3, ramp(t, 4.2, 5)); if (t > 4.6) { move = cycle(t - 4.6, 3.6); wrist = Math.sin((t - 4.6) * Math.PI / 3.6) * ramp(t, 4.6, 5.6); } }
      }
      const gone = surg && n === 4;
      // cisto
      C.visible = size > 0.04 && !gone; if (C.visible) C.shape(size, fill, free > 0.85);
      C.position.copy(BASE).add(v(2.1 * sstep(0.3, 1, lift), -0.1 * free - 2.6 * lift, 0.5 * sstep(0.4, 1, lift))); C.rotation.set(-0.32 * tug * (1 - lift), 0, -0.35 * lift); C.scale.set(1, 1 + 0.8 * tug * (1 - 0.6 * lift), 1); C.order(surg ? 9 : 6); C.updateMatrixWorld(true);
      cap.visible = size > 0.04 || gone; hole.visible = rim.visible = lift > 0.05 || gone && t < 2.4;
      const topY = C.visible ? BASE.y + C.top.y : -2, top = v(BASE.x + C.top.x, topY, BASE.z + C.top.z);
      // tendões e movimento
      need = Math.max(gone ? 0 : 0.42 * size * lerp(0.55, 1, fill), ret * 1.25);
      for (const d of [2, 3, 4, 5] as const) k.finger(d, move > 0 ? [8 + 48 * move, 10 + 42 * move, 6 + 25 * move] : undefined);
      WARP.value.set(-0.4, 0.3 * wrist, 0, 0); X.update(need.toFixed(3));
      X.ret.visible = true;
      // pele: volume sobre o cisto
      const h = gone ? 0 : Math.max(0, -2.5 - topY + 0.22) * (1 - tug), sg = 0.62 + 0.42 * size;
      skin.set({ open, cut, opacity: op }, h > 0.005 ? (x, z) => h * Math.exp(-((x - CX) ** 2 + (z - CZ) ** 2) / (2 * sg * sg)) : undefined, h.toFixed(3));
      light.level(lerp(0.55, 1, sstep(0.45, 0.95, op)));
      // punção
      syr.visible = needle > 0.01; if (syr.visible) { const dir = v(-0.75, -0.75, 0.2), tip = v(CX - 0.1, lerp(BASE.y - 0.42, topY, 0.45), CZ); if (s === 'as3') tip.y = BASE.y - 0.6; syr.pose(tip.addScaledVector(dir.clone().normalize(), (1 - needle) * 2.4), dir); syr.fill(vol); syr.visible = !(s === 'as3' && needle < 0.03); }
      plaster.visible = s === 'as3' && t > 1.5; plaster.position.set(CX - 0.35, Math.min(-2.5, topY - 0.2) - 0.1, CZ); plaster.rotation.z = 0.12;
      gelUp.forEach((b, i) => { b.visible = s === 'as3' && t > 2.8 && t < 7; const u = ((t - 2.8) * 0.45 + i / 5) % 1; b.position.copy(BASE).add(C.at(0.02 + 0.3 * u, 0, 0, 1, 1)); });
      // medida
      cal.visible = s === 'ob1' || s === 'ob2'; if (cal.visible) { const w = 1.95 * size, a = s === 'ob1' ? ramp(t, 0.3, 2.6) : 1; cal.width(lerp(3, w, a)); cal.position.set(CX, topY + 0.55, CZ - 1.45 - 0.9 * (1 - a)); }
      // cirurgia
      knife.visible = surg && ((n === 1 && t < 3.6) || (n === 3 && t > 1.3 && t < 4.3));
      if (n === 1) { const f = Math.max(0.01, cut), q = skin.line(f, 0, -0.06); q.y -= h * Math.exp(-((q.x - CX) ** 2) / (2 * sg * sg)); q.y -= 1.6 * (1 - ramp(t, 0, 0.7)) + 2.5 * ramp(t, 3, 3.6); knife.pose(q, v(-0.75, -0.85, -0.35), Math.PI); }
      if (n === 3) { const a = ramp(t, 1.4, 2.1), saw = 0.12 * Math.sin((t - 2.1) * 7) * (t > 2.1 && t < 3.8 ? 1 : 0); knife.pose(v(BASE.x - 0.3 + 0.5 * free + saw * 0.4, BASE.y - 0.08 - 2.2 * (1 - a) - 2.6 * ramp(t, 3.8, 4.3), BASE.z - 0.16 + saw * 0.5), v(-0.4, -1, -0.2), 0.4); }
      rA.visible = rB.visible = ret > 0.03; if (ret > 0.03) { const x = lerp(0.35, 1.02, ret), up = 1.8 * (1 - sstep(0, 0.35, ret)); rA.hold(v(CX - x, -1.42 - up, CZ + 0.1), -1, -2.75 - up); rB.hold(v(CX + x, -1.42 - up, CZ + 0.1), 1, -2.75 - up); }
      pinch.visible = n === 3 && surg; if (pinch.visible) { const a = ramp(t, 0.1, 0.9), g = C.localToWorld(v(C.top.x + 0.1, C.top.y + 0.2, C.top.z + 0.1)); g.y -= 1.8 * (1 - a); pinch.gap(lerp(0.8, 0.34, a)); pinch.pose(g, v(0.75, -1, 0.35), 1.7); }
      st.set((f, d, l) => skin.line(0.04 + 0.92 * f, d, l), gone ? sew : 0); scar.visible = gone && sew > 0.05; if (scar.visible) scar.set(Array.from({ length: 16 }, (_, i) => skin.line(i / 15, 0, 0.012)));
    },
  };
}
