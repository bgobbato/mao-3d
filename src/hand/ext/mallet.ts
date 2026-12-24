// Dedo em martelo (dedo mínimo): textos + 3D (clean-room).
import * as THREE from 'three';
import { buildExtensors, EXT_INFO } from './extensors';
import { ball, cycle, glass, lerp, mat, pulse, rod, setRod, sstep, tube, v, type Kit } from './kit';
import { boneCut, driver, fingerSkin, forceps, frame, fray, metal, nail, orient, Path, repeat, script, setMatrix } from './proc-kit';
import { DECISION, type Pathology, type View } from './types';

const VIEW: View = { t: [3.45, 2.1, 12.2], p: [14.6, -2.2, 14.2] };
const NEAR: View = { t: [3.45, 1.75, 12.55], p: [10.6, -1.6, 14.0] };
const WIDE: View = { t: [3.45, 2.1, 12.4], p: [14.6, -2.2, 14.4] };
const WIRE: View = { t: [3.55, 2.2, 13.1], p: [15.4, -2.0, 14.9] };
const D = 5;

export const mallet: Pathology = {
  id: 'martelo', label: 'Dedo em martelo',
  base: { rup: 0, chip: 0, red: 0, tala1: 0, tala2: 0, tala3: 0, fio1: 0, fio2: 0, fio3: 0 },
  treatStage: 'tendao',
  stages: [
    { id: 'normal', label: 'Normal', resumo: 'O tendão extensor termina na base da última falange e é ele que estica a ponta do dedo.', sinais: ['A ponta do dedo estica por completo.'], p: {} },
    { id: 'tendao', label: 'Lesão do tendão', resumo: 'O tendão se rompe junto à ponta do dedo, muitas vezes após uma "bolada" ou ao arrumar o lençol. A ponta cai e não estica sozinha.', sinais: ['Ponta do dedo caída.', 'Não consegue esticar sem ajuda.', 'Dor e inchaço podem ser discretos.'], p: { rup: 1, red: 0.8 } },
    { id: 'osseo', label: 'Com arrancamento de osso', resumo: 'Em vez de o tendão se romper, ele arranca um pedacinho de osso da base da falange. A radiografia mostra o fragmento e se a junta saiu do lugar.', sinais: ['Ponta do dedo caída.', 'Dor e inchaço.'], p: { rup: 0.7, chip: 1, red: 1 } },
  ],
  treatments: [
    { id: 'tala', label: 'Tala contínua', kind: 'conservador', resumo: 'Uma órtese mantém só a última articulação esticada, sem interrupção.', recuperacao: 'Em geral 6 a 8 semanas em tempo integral e mais algumas semanas à noite. Se a ponta dobrar nesse período, a contagem pode recomeçar. Pode sobrar uma pequena queda. ' + DECISION, steps: [
      { t: 'Tala na ponta', x: 'A tala mantém a ponta esticada; a articulação do meio continua livre para mexer.', p: { tala1: 1 }, view: WIDE },
      { t: 'Cicatrização', x: 'Com a ponta sempre esticada, as duas partes do tendão ficam próximas e cicatrizam. Ao limpar a pele, apoie o dedo para não dobrar.', p: { tala2: 1 }, view: NEAR },
      { t: 'Desmame', x: 'A tala é retirada aos poucos e o movimento retorna gradualmente.', p: { tala3: 1 }, view: WIDE },
    ] },
    { id: 'fio', label: 'Fio metálico', kind: 'cirurgia', resumo: 'Um fio atravessa a última articulação para mantê-la esticada (e, se preciso, outro segura o fragmento). Considerado em casos selecionados, como fragmento grande ou junta fora do lugar.', recuperacao: 'Fio por cerca de 4 a 6 semanas, depois movimento orientado. Há riscos, como infecção, quebra do fio, rigidez e deformidade da unha. ' + DECISION, steps: [
      { t: 'Posicionar a ponta', x: 'Com anestesia do dedo, a última articulação é esticada e o fragmento alinhado.', p: { fio1: 1, chip: 1 }, view: WIDE },
      { t: 'Passagem do fio', x: 'O fio entra pela ponta do dedo e atravessa a articulação, com controle por radiografia.', p: { fio2: 1, chip: 1 }, view: WIRE },
      { t: 'Retirada do fio', x: 'Depois da cicatrização, o fio é retirado e começa a recuperação do movimento.', p: { fio3: 1, chip: 1 }, view: WIRE },
    ] },
  ],
  view: VIEW,
  info: { ...EXT_INFO, terminal: { title: 'Tendão extensor terminal', text: 'Parte final do extensor, que estica a ponta do dedo.' }, chip: { title: 'Fragmento ósseo', text: 'Pedaço da base da falange distal preso ao tendão.' } },
  labels: [{ key: 't', text: 'Tendão extensor', at: k => k.at(D, 2, 0, -0.55, 0.5) }, { key: 'd', text: 'Falange distal', at: k => k.at(D, 3, 0, 0.4, 1.0) }],
  build(k) {
    k.hideSoft('mediano', 'flexores', 'hipotenar'); for (const d of [2, 3, 4, 5] as const) { const F = k.flexor(d, 'fdp'), G = k.flexor(d, 'fds'); for (const o of [F.sheath, G.sheath]) if (o) k.hide(o); }
    const X = buildExtensors(k), own = X.list.filter(e => e.digit === D), S2 = k.seg(D, 2), S3 = k.seg(D, 3);
    for (const e of X.list) if (e.digit !== D) k.hide(e.mesh);
    const fb = k.bones('falanges'), fd = fb[fb.length - 1], fm = fb[fb.length - 2];
    // tendão: coto proximal (preso ao músculo) e coto distal (preso à falange)
    const tm = new THREE.MeshPhysicalMaterial({ color: 0xf2b950, roughness: 0.32, clearcoat: 0.5 }), prox = own.map(() => tube(tm, 110, 12)), dist = tube(tm, 24, 12), frA = fray(0xf2b950, 0.12), frB = fray(0xf2b950, 0.11);
    for (const m of [...prox, dist]) { m.userData.key = 'terminal'; k.root.add(m); }
    const fibres = Array.from({ length: 7 }, () => rod(mat(0xe9a9a0, 0.5), 0.018)), callus = ball(glass(0xe58f86, 0.4), 0.2, [1.1, 0.6, 1.5]);
    const flex = tube(new THREE.MeshPhysicalMaterial({ color: 0xe9e0cc, roughness: 0.35 }), 90, 10);
    // fragmento arrancado: borda dorsal da base da falange distal
    const P0 = v(0, 0.06, 0.2), N0 = v(0, -0.5, -0.26), chip = boneCut(fd.geometry, [{ p: P0, n: N0 }], 0.012), rest = boneCut(fd.geometry, [{ p: P0, n: N0.clone().negate() }], -0.012);
    chip.children.forEach(c => { c.userData.key = 'chip'; });
    const skin = fingerSkin(k, D, { seg: 3, z: 0, side: -1 }, 0.24), plate = nail(S3.L, 0.55), halo = ball(glass(0xff3a22, 0.25), 0.75);
    // tala: calha palmar que abraça a ponta + fita sobre a falange média (dorso aberto, para se ver o tendão)
    const splint = new THREE.Group(); { const g = gutter(0.76, 0.09, -1.35, S3.L + 0.3, 1.22); splint.add(new THREE.Mesh(g, mat(0x3f8fb4, 0.45, { transparent: true, opacity: 0.82, side: THREE.DoubleSide }))); }
    const tape = new THREE.Mesh(gutter(0.86, 0.035, -1.0, -0.55, Math.PI), mat(0xf4f6f4, 0.8, { transparent: true, opacity: 0.8, side: THREE.DoubleSide }));
    const hit = ball(mat(0xf3a33a, 0.6), 0.75), wires = [0, 1].map(() => rod(metal(), 0.045)), motor = driver(), grip = forceps();
    k.root.add(frA, frB, ...fibres, callus, flex, chip, rest, skin, plate, halo, splint, tape, hit, ...wires, motor, grip);
    const act = script(['tala1', 'tala2', 'tala3', 'fio1', 'fio2', 'fio3']);
    const local = (M: THREE.Matrix4, x: number, y: number, z: number) => v(x, y, z).applyMatrix4(M);
    return {
      update(p, t) {
        act.read(p, t); const A = act.ph.bind(act), inj = sstep(0, 0.5, p.rup), chipOn = p.chip > 0.5;
        const lift = Math.max(A('tala', 1, 0.3, 1.9), A('fio', 1, 0.6, 2.8)), heal = Math.max(A('tala', 2, 0.4, 4), A('fio', 3, 0.2, 1.7));
        const blow = act.active ? 1 : sstep(0.72, 0.84, t), back = act.active ? 1 : sstep(0.9, 1.5, t);
        // movimento do dedo: normal = estica e dobra tudo; lesado = tenta esticar e a ponta fica caída
        let m = 0, tipBend = 0;
        if (!act.active) { m = p.rup > 0.3 ? repeat(t, 2.2, 3.4) : cycle(t, 3.2); tipBend = m; }
        if (act.is('tala', 1)) m = repeat(t, 4.2, 3.2);
        if (act.is('tala', 3)) m = tipBend = repeat(t, 2.1, 3.6); if (act.is('fio', 3)) m = tipBend = repeat(t, 3.7, 3.6);
        const sick = inj * blow * (1 - lift), droop = lerp(-1 + 40 * tipBend, lerp(62, 46, back) + 8 * m, sick);
        k.finger(D, [12, 14 + 50 * m, droop]); k.finger(4, [6, 8, 4]);
        const Fm = frame(k, D, 2), Fd = frame(k, D, 3);
        // bola que acerta a ponta do dedo
        hit.visible = !act.active && p.rup > 0.3 && t < 1.7; if (hit.visible) hit.position.copy(k.at(D, 3, 0, -0.45, S3.L + 0.55)).add(v(0.4, -1.9, 3.6).multiplyScalar(t < 0.76 ? 1 - sstep(0, 0.8, t) ** 1.5 : 1.4 * (t - 0.76)));
        // referencial do fragmento: fica atrás com o tendão quando a ponta cai
        const Fc = Fd.clone(); if (chipOn && sick > 0.001) Fc.copy(Fm).multiply(new THREE.Matrix4().makeTranslation(0, -0.13 * sick, S2.L - 0.17 * sick)).multiply(new THREE.Matrix4().makeRotationX(-THREE.MathUtils.degToRad(lerp(droop, 8, sick))));
        const cutOn = chipOn && heal < 0.97 && p.rup > 0.02; const w1 = A('fio', 2, 0.8, 2.8), w2 = A('fio', 2, 3.7, 4.8), out = A('fio', 3, 1.8, 3.1), wired = act.in('fio') && !act.is('fio', 1) && out < 0.99, see = wired ? lerp(1, 0.58, sstep(0, 0.4, act.is('fio', 3) ? 1 - out : act.t)) : 1;
        k.ghost(fd, cutOn ? 0 : see); k.ghost(fm, see); chip.fade(cutOn ? Math.max(0.6, see) + 0.02 : 0); rest.fade(cutOn ? see : 0); setMatrix(chip, Fc); setMatrix(rest, Fd);
        // tendão
        const close = Math.max(1 - inj * blow, lift * 0.72 + heal * 0.28), torn = !chipOn && close < 0.995;
        const end = chipOn ? Fc : Fd; let gA = v(0, 0, 0), gB = v(0, 0, 0);
        own.forEach((e, i) => {
          const base = e.path().slice(0, -2), a = Y(k, 2).add(v(0, -0.27, 0).applyMatrix4(end).sub(v(0, 0, 0).applyMatrix4(end)).normalize().negate()).normalize();
          const pts = [...base, k.at(D, 2, 0, -(S2.r + 0.12), S2.L - 0.4), v(0, 0, 0).setFromMatrixPosition(end).addScaledVector(a, -(S2.r + 0.13)), ...(chipOn ? [local(end, 0, -0.27, 0.16), local(end, 0, -0.22, 0.3)] : [local(end, 0, -0.29, 0.34), local(end, 0, -0.24, 0.66)])], P = new Path(pts);
          const sD = P.near(local(end, 0, -0.29, 0.22)), sP = torn ? lerp(P.near(k.at(D, 2, 0, -(S2.r + 0.12), S2.L - 0.62)), sD, sstep(0, 1, close)) : P.len;
          e.mesh.visible = false; k.hide(e.mesh); const big = e.r * 1.1; prox[i].set(P.cut(0, sP, 90), (_u, q) => big * (1 - 0.3 * sstep(3, 0.6, q.distanceTo(k.at(D, 3, 0, 0, 0)))), 0.62);
          if (i === 0) { gA = P.at(sP); gB = P.at(sD); dist.visible = torn; if (torn) dist.set(P.cut(sD, P.len, 14), 0.115, 0.6); frA.visible = frB.visible = torn && close < 0.9; orient(frA, gA, P.tan(sP), k.at(D, 2, 1, 0, 0).sub(k.at(D, 2, 0, 0, 0))); orient(frB, gB, P.tan(sD).negate(), k.at(D, 3, 1, 0, 0).sub(k.at(D, 3, 0, 0, 0))); }
        });
        // cicatrização: fibras novas ligam as duas pontas
        const mend = act.is('tala', 2) ? sstep(0.4, 1.8, t) * (1 - sstep(3.2, 4.2, t)) : 0, sx = k.at(D, 3, 1, 0, 0).sub(k.at(D, 3, 0, 0, 0)), al = gB.clone().sub(gA);
        fibres.forEach((f, i) => { f.visible = mend > 0.03 && !chipOn; const o = sx.clone().multiplyScalar((i - 3) * 0.032).add(k.at(D, 3, 0, -0.03 - 0.02 * (i % 2), 0).sub(k.at(D, 3, 0, 0, 0))), a = gA.clone().addScaledVector(al, -0.4).add(o); setRod(f, 0.018, a, a.clone().addScaledVector(al.lengthSq() < 0.02 ? k.at(D, 3, 0, 0, 0.35).sub(k.at(D, 3, 0, 0, 0)) : al.clone().multiplyScalar(1.8), sstep(0, 1, mend + 0.05))); });
        callus.visible = mend > 0.03; callus.position.copy(chipOn ? local(Fd, 0, -0.16, 0.3) : gA.clone().lerp(gB, 0.5)); (callus.material as THREE.MeshStandardMaterial).opacity = 0.42 * mend;
        flex.set([k.at(D, 0, 0, 0.85, 1.6), k.at(D, 0, 0, 0.78, 4.2), k.at(D, 1, 0, 0.8, 0.1), k.at(D, 1, 0, 0.46, 1.7), k.at(D, 1, 0, 0.44, 2.8), k.at(D, 2, 0, 0.5, 0).add(k.at(D, 1, 0, 0.1, 0).sub(k.at(D, 1, 0, 0, 0))), k.at(D, 2, 0, 0.4, 0.65), k.at(D, 2, 0, 0.36, 1.5), k.at(D, 3, 0, 0.36, 0.1), k.at(D, 3, 0, 0.2, 0.55), k.at(D, 3, 0, 0.12, 0.8)], 0.13, 0.8);
        skin.follow(); setMatrix(plate, Fd);
        const red = act.active ? lerp(p.red, 0.05, Math.max(heal, A('tala', 1, 2, 5) * 0.4)) : p.red * blow * (chipOn ? 0.6 : 1); halo.position.copy(k.at(D, 3, 0, -0.1, 0)); halo.visible = red > 0.06; (halo.material as THREE.MeshStandardMaterial).opacity = red * (0.05 + 0.09 * pulse(t));
        // tala
        const slide = A('tala', 1, 1.4, 3), wrap = A('tala', 1, 3, 3.8), off = A('tala', 3, 0.5, 1.8), un = A('tala', 3, 0, 0.5);
        splint.visible = act.in('tala') && slide > 0.005 && off < 0.99; const gap = (1 - slide) * 3.4 + off * 3.6; setMatrix(splint, Fd.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.25 * Math.min(1, gap), gap)));
        tape.visible = act.in('tala') && wrap > 0.02 && un < 0.98; setMatrix(tape, Fd); tape.scale.setScalar(1 + 0.5 * (1 - wrap) + 0.5 * un); (tape.material as THREE.MeshStandardMaterial).opacity = 0.85 * wrap * (1 - un);
        // redução da ponta com pinça de campo
        const hold = act.is('fio', 1) ? sstep(0, 0.5, t) * (1 - sstep(3.4, 4.2, t)) : 0; grip.visible = hold > 0.02; if (grip.visible) grip.set(k.at(D, 3, 0, 0.05, S3.L - 0.5 + 2.5 * (1 - hold)), k.at(D, 3, 0, 0.35, 1).sub(k.at(D, 3, 0, 0, 0)), 0.42 + 0.3 * (1 - hold), sx);
        // fios: 1 = da ponta, pelo centro, até a falange média; 2 = atravessa o fragmento
        const Z1 = v(0.03, 0.02, 0), dir = local(Fd, 0, 0, 1).sub(local(Fd, 0, 0, 0)); const trim = A('fio', 2, 3.0, 3.3), tipZ = lerp(S3.L + 1.6, -1.35, w1) + out * 4.4, endZ = lerp(tipZ + 5.2, S3.L + 0.5 + out * 4.4, trim);
        wires[0].visible = wired; if (wired) setRod(wires[0], 0.045, local(Fd, Z1.x, Z1.y, tipZ), local(Fd, Z1.x, Z1.y, endZ));
        const e2 = v(0.13, -0.72, -0.12), i2 = v(0.13, 0.16, 0.66), d2 = i2.clone().sub(e2).normalize(), adv = (1 - w2) * 2.2 + out * 3, q2 = i2.clone().addScaledVector(d2, -adv), trim2 = A('fio', 2, 5, 5.3), l2 = lerp(3.8, 1.35, trim2);
        wires[1].visible = wired && chipOn && (act.is('fio', 3) || t > 3.3); if (wires[1].visible) setRod(wires[1], 0.036, local(Fd, q2.x, q2.y, q2.z), local(Fd, q2.x - d2.x * l2, q2.y - d2.y * l2, q2.z - d2.z * l2));
        const on1 = act.is('fio', 2) && t < 3.3, on2 = act.is('fio', 2) && t >= 3.3 && t < 5.4 && chipOn, on3 = act.is('fio', 3) && t > 1.0 && t < 3.0; motor.visible = on1 || on2 || on3;
        if (on1) motor.set(local(Fd, Z1.x, Z1.y, tipZ + 3.2 + 3.5 * sstep(2.85, 3.3, t) + 2.5 * (1 - sstep(0, 0.6, t))), dir, sx);
        if (on2) { const b = q2.clone().addScaledVector(d2, -2.3 - 3 * sstep(4.85, 5.4, t)); motor.set(local(Fd, b.x, b.y, b.z), local(Fd, 0, 0, 0).sub(local(Fd, d2.x, d2.y, d2.z)), sx); }
        if (on3) motor.set(local(Fd, Z1.x, Z1.y, endZ - 0.15 + 2 * (1 - sstep(1.0, 1.7, t))), dir, sx);
      },
    };
  },
};
/** direção palmar de um segmento do dedo mínimo */
const Y = (k: Kit, s: number) => k.at(D, s, 0, 1, 0).sub(k.at(D, s, 0, 0, 0));
/** casca curva de raio r e espessura e, de z0 a z1, abrangendo ±half a partir da palma */
function gutter(r: number, e: number, z0: number, z1: number, half: number) {
  const s = new THREE.Shape(), n = 40, P = (q: number, a: number): [number, number] => [Math.sin(a) * q, Math.cos(a) * q + 0.08];
  for (let i = 0; i <= n; i++) { const [x, y] = P(r + e, lerp(-half, half, i / n)); if (i) s.lineTo(x, y); else s.moveTo(x, y); } for (let i = n; i >= 0; i--) s.lineTo(...P(r, lerp(-half, half, i / n)));
  return new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);
}
