// Tenossinovite dos extensores: cena 3D (clean-room). Sinóvia irregular em volta dos tendões, retináculo que abre em duas abas.
import * as THREE from 'three';
import { bigSyringe, blade, dorsalLight, dorsalSkin, drops, forceps, noise, ramp, ribbon, scissors, skinPoint, stepTracker, stitches } from './dorsal';
import { buildExtensors, RET_Z, type Ext } from './extensors';
import { cycle, lerp, mat, pulse, sstep, v, type Kit } from './kit';
import type { Built } from './types';

export const TENO_STEPS = ['tm1', 'tm2', 'in1', 'in2', 'si1', 'si2', 'si3', 'si4'];
interface TissueState { sw: number; red: number; front: number; slide: number; free: number; med: number; medZ: number }

/** sinóvia inflamada: manga irregular que abraça um tendão */
function tissue(m: THREE.Material, seed: number, amount: number) {
  const N = 130, M = 22, geo = new THREE.BufferGeometry(), nv = (N + 1) * (M + 1), pos = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx: number[] = [];
  for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  // relevo fixo do tecido (pregas e vilosidades), calculado uma vez
  const Z0 = -4.5, Z1 = 1.75, big: number[] = [], fine: number[] = [];
  for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { const z = Z0 + (Z1 - Z0) * i / N, a = (j % M) / M * Math.PI * 2, x = Math.cos(a), y = Math.sin(a); big.push(noise(x * 0.9 + seed * 7, y * 0.9 + 5, z * 1.5 + seed)); fine.push(noise(x * 2.6 + seed * 3, y * 2.6, z * 5.2 + seed) * 0.65 + noise(x * 5, y * 5 + seed, z * 10) * 0.35); }
  const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.userData.key = 'sinovia'; mesh.renderOrder = 1;
  const pale = new THREE.Color(0xeebfae), mid = new THREE.Color(0xd4695c), dark = new THREE.Color(0x9c2f30), med = new THREE.Color(0x86cdf2), c = new THREE.Color(), T = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), P = new THREE.Vector3();
  return Object.assign(mesh, {
    set(path: THREE.Vector3[], r: number, s: TissueState) {
      mesh.visible = s.sw * amount > 0.03 && s.front > Z0; if (!mesh.visible) return;
      const cv = new THREE.CatmullRomCurve3(path, false, 'centripetal'), L = Array.from({ length: 181 }, (_, i) => cv.getPoint(i / 180)); let q = 0;
      for (let i = 0; i <= N; i++) {
        const z = Z0 + (Z1 - Z0) * i / N; while (q < 179 && L[q + 1].z < z) q++;
        const a = L[q], b = L[q + 1], u = Math.min(1, Math.max(0, (z - a.z) / Math.max(1e-4, b.z - a.z))); P.lerpVectors(a, b, u); T.subVectors(b, a).normalize(); X.set(1, 0, 0).addScaledVector(T, -T.x).normalize(); Y.crossVectors(T, X);
        // volume antes e depois do retináculo, contido debaixo dele
        const zs = z + s.slide, bulge = sstep(-4.4, -3.1, zs) * (1 - sstep(0.75, 1.65, zs)), under = sstep(RET_Z[0] - 0.35, RET_Z[0] + 0.15, z) * (1 - sstep(RET_Z[1] - 0.15, RET_Z[1] + 0.35, z)), env = bulge * lerp(1, lerp(0.22, 0.8, s.free), under);
        for (let j = 0; j <= M; j++) {
          const k = i * (M + 1) + j, an = j / M * Math.PI * 2, B = big[k], F = fine[k], keep = 1 - sstep(s.front - 0.12, s.front + 0.16, z + (B - 0.5) * 0.9);
          const h = s.sw * amount * env * (0.1 + 0.42 * Math.pow(B, 1.3) + 0.17 * F * F) * keep, R = r + lerp(-0.045, 0.012, sstep(0.04, 0.14, env * keep)) + h, ca = Math.cos(an) * R * 1.12, sa = Math.sin(an) * R * 0.86;
          pos[k * 3] = P.x + X.x * ca + Y.x * sa; pos[k * 3 + 1] = P.y + X.y * ca + Y.y * sa; pos[k * 3 + 2] = P.z + X.z * ca + Y.z * sa;
          c.copy(pale).lerp(mid, Math.min(1, s.red * (0.55 + 0.7 * B))).lerp(dark, s.red * 0.75 * Math.pow(1 - F, 2)); if (s.med > 0) c.lerp(med, s.med * 0.72 * (1 - sstep(s.medZ * 0.7, s.medZ, Math.abs(z - 0.25 + (B - 0.5) * 0.8)))); c.toArray(col, k * 3);
        }
      }
      geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true; geo.computeVertexNormals();
    },
  });
}
/** fragmento irregular de sinóvia retirado pela pinça */
function scrap(m: THREE.Material, seed: number) {
  const g = new THREE.SphereGeometry(1, 40, 28), p = g.attributes.position; g.deleteAttribute('uv'); const col = new Float32Array(p.count * 3), a = new THREE.Color(0xe08d7e), b = new THREE.Color(0x9c2f30), c = new THREE.Color();
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = noise(x * 1.7 + seed, y * 1.7, z * 1.7), f = noise(x * 4.5, y * 4.5 + seed, z * 4.5), r = 0.35 + 0.8 * n + 0.45 * f; p.setXYZ(i, x * r * 0.3, y * r * 0.17, z * r * 0.62); c.copy(b).lerp(a, f).toArray(col, i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, m);
}
/** retináculo em duas abas que se levantam a partir da linha de abertura */
function flaps(k: Kit) {
  const prof = new THREE.CatmullRomCurve3([[-3.3, 0.45], [-3.68, -0.4], [-3.35, -1.25], [-2.5, -1.95], [-1.4, -2.08], [-0.2, -2.12], [1.0, -2.06], [2.1, -1.88], [2.9, -1.35], [2.95, -0.3]].map(([x, y]) => v(x, y, 0)));
  const m = new THREE.MeshPhysicalMaterial({ color: 0xc9dcf2, roughness: 0.4, clearcoat: 0.4, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }), UC = 0.56, NU = 48, NZ = 12;
  const parts = [[0.2, UC, 1], [1, UC, -1]].map(([u0, u1, s]) => { const geo = new THREE.PlaneGeometry(1, 1, NU, NZ), mesh = new THREE.Mesh(geo, m); mesh.renderOrder = 3; mesh.userData.key = 'ret'; mesh.frustumCulled = false; k.root.add(mesh); return { geo, s, base: Array.from({ length: NU + 1 }, (_, i) => prof.getPoint(lerp(u0, u1, i / NU))) }; });
  let sig = '';
  return {
    material: m,
    edge: (f: number, d = 0, lift = 0) => { const p = prof.getPoint(UC + d / 9.5); return v(p.x, p.y - 0.04 - lift, lerp(RET_Z[0], RET_Z[1], f)); },
    set(open: number, bulge: number, cut: number) {
      const q = `${open.toFixed(3)}|${bulge.toFixed(3)}|${cut.toFixed(3)}`; if (q === sig) return; sig = q;
      for (const h of parts) {
        const pos = h.geo.attributes.position;
        for (let j = 0; j <= NZ; j++) {
          const f = 1 - j / NZ, z = lerp(RET_Z[0], RET_Z[1], f), loc = open * sstep(0, 0.15, cut - f + 0.15), P = h.base[0].clone(); let ang = 0;
          for (let i = 0; i <= NU; i++) {
            const u = i / NU; if (i > 0) { const d = h.base[i].clone().sub(h.base[i - 1]); ang = loc * 2.75 * sstep(0.74, 0.94, u) * h.s; P.add(d.applyAxisAngle(v(0, 0, 1), -ang)); }
            pos.setXYZ(j * (NU + 1) + i, P.x, P.y - bulge * 0.16 * Math.sin(Math.PI * u * 0.5) * (1 - loc), z + 0.03 * loc * Math.sin(u * 9 + j));
          }
        }
        pos.needsUpdate = true; h.geo.computeVertexNormals();
      }
    },
  };
}
/** tala: meia-calha do lado da palma, com tiras sobre o dorso */
function splint() {
  const g = new THREE.Group(), NZ = 40, NA = 40, geo = new THREE.PlaneGeometry(1, 1, NA, NZ), p = geo.attributes.position, shell = new THREE.Mesh(geo, mat(0x6fa9c4, 0.7, { side: THREE.DoubleSide, transparent: true, opacity: 0.94 })); shell.frustumCulled = false; shell.renderOrder = 1;
  for (let j = 0; j <= NZ; j++) for (let i = 0; i <= NA; i++) {
    const z = lerp(-5.2, 5.6, j / NZ), th = sstep(0.6, 2.2, z), a = lerp(-1.62 + 0.75 * th, 1.62, i / NA), wr = 1 - Math.min(1, Math.abs(z + 1) / 4), hand = sstep(0, 3, z);
    p.setXYZ(j * (NA + 1) + i, lerp(-0.1, 0.25, hand) - 0.15 * wr + (3.55 + 0.35 * wr) * Math.sin(a), 0.1 + lerp(2.35, 2.55, hand) * Math.pow(Math.max(0, Math.cos(a)), 0.6), z);
  }
  geo.computeVertexNormals(); g.add(shell);
  const sm = mat(0x2f6f8c, 0.85, { side: THREE.DoubleSide }), straps = [-4, -1.5, 3.4].map(z => { const s = ribbon(sm, 0.42, 0.03, v(0, 0, 1), 60); g.add(s); return { s, z }; });
  return Object.assign(g, { shell, wrap(k: number, i: number) { const e = straps[i]; e.s.visible = k > 0.02; if (k > 0.02) e.s.set(Array.from({ length: 26 }, (_, n) => { const u = n / 25 * k, q = lerp(5.35, -5.35, u); return skinPoint(q, e.z, 0.16); })); } });
}
/** cápsula de remédio (genérica) */
function pill() { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.42, 10, 24), mat(0xf5f1e8, 0.3)), b = new THREE.Mesh(new THREE.CapsuleGeometry(0.31, 0.12, 10, 24), mat(0x3f97b5, 0.3)); b.position.y = 0.17; g.add(a, b); return g; }

export function buildTenosynovitis(k: Kit): Built {
  k.hideSoft('mediano', 'tenar');
  const X = buildExtensors(k), step = stepTracker(TENO_STEPS), light = dorsalLight(), skin = dorsalSkin({ along: 'z', at: 0.4, from: 1.6, to: -3.9 }), body = k.skin(0.1), R = flaps(k); body.renderOrder = 2; X.ret.visible = false;
  const tm = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.34, clearcoat: 0.75, clearcoatRoughness: 0.25 });
  const amt = (e: Ext) => e.comp === 4 ? 1 : e.comp === 5 ? 0.85 : e.comp === 6 ? 0.32 : e.comp === 2 ? 0.55 : 0.4;
  const T = X.list.map((e, i) => { const m = tissue(tm, i + 1, amt(e)); k.root.add(m); return { e, m }; }), scraps = Array.from({ length: 5 }, (_, i) => scrap(tm, i * 3 + 1));
  const sp = splint(), pl = pill(), dr = drops(18, 0x2f9cc6, 0.11), syr = bigSyringe(0xe9f5fb), knife = blade(), sc = scissors(), pinch = forceps(), stR = stitches(4, 0x3f6f9a), stS = stitches(9), scar = ribbon(mat(0xa8433c, 0.5), 0.03, 0.02, v(1, 0.1, 0));
  // afastador autostático: um ramo de cada lado da pele
  const steel = mat(0xc3ccd3, 0.3, { metalness: 0.35 }), hooks = [-1, 1].flatMap(s => [-2.6, -1.1, 0.4].map(z => { const r = ribbon(steel, 0.13, 0.035, v(0, 0, 1), 50); return { r, s, z }; }));
  k.root.add(light, skin, body, sp, pl, dr, syr, knife, sc, pinch, stR, stS, scar, ...scraps, ...hooks.map(h => h.r));
  const inj = v(0.35, -2.02, 0.25); let last = '';
  return {
    update(p, t) {
      const s = step(p), surg = s.startsWith('si'), n = surg ? +s[2] : 0;
      let sw = p.sw, red = p.red, front = 9, op = 0.16, open = 0, cut = 0, ro = 0, rc = 0, needle = 0, vol = 0, med = 0, medZ = 0, amp = 1, tSew = 0, rSew = 0;
      if (s === 'tm1') amp = 0;
      if (s === 'tm2') { const e = ramp(t, 1.8, 6); sw *= lerp(1, 0.35, e); red *= lerp(1, 0.25, e); amp = ramp(t, 5.6, 6.4); }
      if (s === 'in1') { needle = ramp(t, 0.2, 1.8); const e = ramp(t, 2, 5); vol = 0.6 * (1 - e); med = Math.min(1, e * 3); medZ = 0.2 + 3.4 * e; amp = 0; }
      if (s === 'in2') { const e = ramp(t, 0.8, 5); needle = 1 - ramp(t, 0, 0.8); med = 1 - e; medZ = 3.6; sw *= lerp(1, 0.3, e); red *= lerp(1, 0.2, e); amp = ramp(t, 4.4, 5.2); }
      if (surg) {
        amp = 0; op = 0.97; cut = n === 1 ? Math.min(1, Math.max(0, (t - 0.8) / 2.4)) : 1; open = n === 1 ? 1.25 * ramp(t, 3.2, 4.8) : 1.25;
        rc = n === 1 ? 0 : n === 2 ? Math.min(1, Math.max(0, (t - 0.9) / 2)) : 1; ro = n === 1 ? 0 : n === 2 ? ramp(t, 2.2, 4.2) : 1;
        if (n === 3) { front = lerp(1.9, -4.7, Math.min(1, Math.max(0, (t - 0.8) / 5.4))); red *= lerp(1, 0.6, ramp(t, 5, 6.4)); }
        if (n === 4) { sw = red = 0; ro = 1 - ramp(t, 0.2, 1.5); rSew = Math.min(1, Math.max(0, (t - 1.4) / 0.9)); open = 1.25 * (1 - ramp(t, 2.3, 3.4)); tSew = Math.min(1, Math.max(0, (t - 3.3) / 1.4)); op = lerp(0.97, 0.16, ramp(t, 4.8, 5.6)); amp = ramp(t, 5.2, 6); }
      }
      const m = p.move * amp * cycle(t, 3.6);
      for (const d of [2, 3, 4, 5] as const) k.finger(d, [8 + 45 * m, 10 + 40 * m, 6 + 25 * m]);
      X.update('t'); light.level(lerp(0.55, 1, sstep(0.45, 0.95, op)));
      // sinóvia
      const beat = red * (0.93 + 0.07 * pulse(t)), key = [k.pose, sw, beat, front, m, ro, med, medZ].map(x => x.toFixed(3)).join('|');
      if (key !== last) { last = key; for (const { e, m: tis } of T) tis.set(e.path(), e.r, { sw, red: beat, front, slide: 0.45 * m, free: e.comp === 1 ? 0 : ro, med: e.comp === 4 ? med : 0, medZ }); }
      R.set(ro, sw, rc); R.material.opacity = surg ? 0.9 : 0.42; R.material.depthWrite = surg;
      const bump = sw * 0.42; skin.set({ open, cut, opacity: op }, bump > 0.01 ? (x, z) => bump * Math.exp(-((x - 0.3) ** 2) / 3) * (Math.exp(-((z - 0.3) ** 2) / 0.7) + Math.exp(-((z + 3) ** 2) / 0.8)) : undefined, bump.toFixed(2));
      // tala e medicação
      sp.visible = s === 'tm1' || (s === 'tm2' && t < 5.7); if (sp.visible) { const off = s === 'tm1' ? 1 - ramp(t, 0.2, 1.8) : ramp(t, 4.6, 5.7); sp.position.y = 5 * off; for (let i = 0; i < 3; i++) sp.wrap(s === 'tm1' ? ramp(t, 1.8 + i * 0.7, 2.9 + i * 0.7) : 1 - ramp(t, 4.1, 4.7), i); }
      pl.visible = s === 'tm2' && t < 1.9; pl.position.set(3.2, -3.4, -4.6); pl.rotation.set(0.5, 0, 0.7); pl.scale.setScalar(Math.max(0.01, 1 - ramp(t, 1, 1.9)));
      dr.visible = s === 'tm2' && t > 0.9 && t < 5; if (dr.visible) dr.set(i => { const u = (t - 1 - i * 0.12) / 2.2, f = Math.min(1, Math.max(0, u)), e = f * f * (3 - 2 * f), to = v(-0.5 + 1.6 * ((i * 0.37) % 1), -2.05, i % 2 ? 0.2 + 0.5 * ((i * 0.61) % 1) : -3.3 + 0.7 * ((i * 0.61) % 1)); return { p: v(3.2, -3.4, -4.6).lerp(to, e).add(v(0, -0.8 * Math.sin(Math.PI * e), 0)), s: u > 0 ? 1 - ramp(t, 3.4 + i * 0.05, 4.3) : 0 }; });
      // infiltração: agulha rasante, dentro da bainha e fora do tendão
      syr.visible = needle > 0.02; if (syr.visible) { const d = v(0.25, -0.75, 1); syr.pose(inj.clone().addScaledVector(d.clone().normalize(), 2.6 * (1 - needle)), d); syr.fill(vol); }
      // incisão da pele e do retináculo
      knife.visible = (n === 1 && t < 3.8) || (n === 2 && t < 3.3);
      if (n === 1) { const q = skin.line(Math.max(0.01, cut), 0, 0.02); q.y -= bump * 0.9 * (Math.exp(-((q.z - 0.3) ** 2) / 0.7) + Math.exp(-((q.z + 3) ** 2) / 0.8)) + 1.6 * (1 - ramp(t, 0, 0.7)) + 2.5 * ramp(t, 3.1, 3.7); knife.pose(q, v(0.3, -0.9, 0.75), -Math.PI / 2); }
      if (n === 2) { const q = R.edge(rc); q.y -= 0.15 * sw + 1.8 * (1 - ramp(t, 0.1, 0.8)) + 2.5 * ramp(t, 2.8, 3.3); knife.pose(q, v(0.3, -0.9, -0.75), Math.PI / 2); }
      for (const h of hooks) { const on = surg && (n > 1 || t > 3.3) && !(n === 4 && t > 2.4); h.r.visible = on; if (on) { const e = skin.line(0.5, h.s * (open + 0.02), 0), y = e.y; h.r.set([v(e.x + h.s * 0.12, y + 0.55, h.z), v(e.x - h.s * 0.03, y + 0.45, h.z), v(e.x - h.s * 0.07, y, h.z), v(e.x + h.s * 0.1, y - 0.24, h.z), v(e.x + h.s * 0.8, y - 0.2, h.z), v(e.x + h.s * 1.7, y - 0.05, h.z)]); } }
      // retirada da sinóvia: a tesoura solta e a pinça leva os pedaços
      const work = n === 3 && t > 0.2 && t < 6.9, per = 1.08, lane = [-0.4, 0.5, 0.1, 0.9, 0.3];
      sc.visible = pinch.visible = work; scraps.forEach(q => { q.visible = false; });
      if (work) {
        const w = Math.max(0, t - 0.8), i = Math.min(4, Math.floor(w / per)), u = t < 0.8 ? 0 : Math.min(1.3, w / per - i), zf = Math.min(1.1, Math.max(-3.9, lerp(1.9, -4.7, Math.min(1, w / 5.4)))), inn = ramp(t, 0.2, 0.8), out = ramp(t, 6.2, 6.9), x = lane[i];
        sc.pose(v(x + 0.25 + 0.15 * Math.sin(t * 3), -1.95 - 1.8 * (1 - inn) - 3 * out, zf - 0.1), v(0.75, -1, 0.35), 0.4); sc.bite(0.05 + 0.16 * (0.5 + 0.5 * Math.sin(t * 9)));
        const pull = ramp(u, 0.35, 0.95), z0 = Math.min(1, Math.max(-3.7, lerp(1.9, -4.7, (i + 0.35) * per / 5.4))), g = v(x - 0.2 - 2.6 * pull, -2.15 - 1.5 * Math.sin(Math.PI * 0.62 * pull) - 1.8 * (1 - inn) - 3 * out, z0 - 0.2 * pull);
        pinch.gap(0.18); pinch.pose(g, v(-0.8, -1, -0.15), 0.5); const q = scraps[i]; q.visible = t > 0.8 && out < 0.05; q.position.copy(g).add(v(0.05, 0.12, 0)); q.rotation.set(0.3 * pull, 0.5 * i, 0.5 * pull); q.scale.setScalar(sstep(0, 0.3, u));
      }
      // fechamento
      stR.set((f, d, l) => R.edge(0.08 + 0.84 * f, d, l), n === 4 && t < 5.4 ? rSew : 0, 0.2); stS.set((f, d, l) => skin.line(0.03 + 0.94 * f, d, l), n === 4 ? tSew : 0); scar.visible = n === 4 && t > 3.3; if (scar.visible) scar.set(Array.from({ length: 24 }, (_, i) => skin.line(i / 23, 0, 0.012)));
    },
  };
}
