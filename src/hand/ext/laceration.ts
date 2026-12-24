// Lesão (corte) dos tendões flexores do indicador: textos + 3D (clean-room).
import * as THREE from 'three';
import { TENDON, ball, cycle, glass, lerp, mat, pulse, sstep, tube, v, type Kit } from './kit';
import { fingerSkin, flexorPath, forceps, frame, hook, knife, nail, needle, orient, Path, pulleys, repeat, script, setMatrix, stitches } from './proc-kit';
import { DECISION, type Pathology, type View } from './types';

const VIEW: View = { t: [-2.0, 1.6, 9.0], p: [-19, 13, 9] };
const NEAR: View = { t: [-2.3, 0.8, 10.6], p: [-6.8, 12.6, 10.4] };
const SEW: View = { t: [-2.3, 0.8, 11.0], p: [-4.4, 9.4, 10.8] };
const FAR: View = { t: [-1.2, 1.6, 5.4], p: [-31, 16, 8] };
const FLEX: View = { t: [-2.0, 2.2, 9.2], p: [-17, 9.5, 10.5] };
/** corte na falange proximal, entre as polias A2 e A4 (zona II) */
const ZC = 2.85, SL = 3.7;
/** posição de proteção dentro da tala dorsal: base, meio e ponta */
const BLOCK = [48, 14, 8];

export const laceration: Pathology = {
  id: 'flexor', label: 'Corte do tendão flexor',
  base: { nick: 0, fdp: 0, fds: 0, red: 0, protecao1: 0, protecao2: 0, sutura1: 0, sutura2: 0, sutura3: 0, sutura4: 0 },
  treatStage: 'ambos',
  stages: [
    { id: 'normal', label: 'Normal', resumo: 'Cada dedo tem dois tendões flexores: o superficial dobra a articulação do meio e o profundo dobra a ponta. Eles deslizam dentro de um túnel no dedo.', sinais: ['O dedo dobra por completo.'], p: {} },
    { id: 'parcial', label: 'Corte parcial', resumo: 'O corte atinge parte do tendão. O dedo ainda dobra, mas com dor, e há risco de o restante se romper.', sinais: ['Ferida na palma ou no dedo.', 'Dor ao dobrar contra resistência.'], p: { nick: 1, red: 0.7 } },
    { id: 'fdp', label: 'Profundo cortado', resumo: 'O tendão profundo foi cortado: a ponta do dedo não dobra.', sinais: ['A ponta do dedo não dobra.', 'A articulação do meio ainda dobra.'], p: { fdp: 1, red: 0.8 } },
    { id: 'ambos', label: 'Os dois cortados', resumo: 'Os dois flexores foram cortados: o dedo fica esticado enquanto os outros dobram. A ponta do tendão recua para a palma. Ferida com essa perda é urgência: procure atendimento logo.', sinais: ['O dedo não dobra.', 'Pode haver dormência, se um nervo também foi atingido.'], p: { fdp: 1, fds: 1, red: 1 } },
  ],
  treatments: [
    { id: 'protecao', label: 'Proteção sem sutura (corte parcial pequeno)', kind: 'conservador', resumo: 'Em cortes parciais pequenos, após exame, pode-se optar por limpar a ferida e proteger o tendão. Não se aplica a cortes completos.', recuperacao: 'Proteção por cerca de 4 a 6 semanas; esforço após cerca de 8 a 12 semanas. ' + DECISION, steps: [
      { t: 'Tala de proteção', x: 'A tala no dorso impede o esticar completo e a força sobre o tendão.', p: { fdp: 0, fds: 0, nick: 1, protecao1: 1 }, view: FAR },
      { t: 'Cicatrização', x: 'O tendão cicatriza aos poucos, com exercícios orientados.', p: { fdp: 0, fds: 0, nick: 1, protecao2: 1 }, view: FLEX },
    ] },
    { id: 'sutura', label: 'Sutura do tendão', kind: 'cirurgia', resumo: 'As pontas são reencontradas e costuradas, preservando as polias. Em geral é feita o quanto antes.', recuperacao: 'Tala e exercícios guiados por 6 semanas; força liberada em cerca de 3 meses; recuperação pode levar 6 meses. Há riscos de rompimento da sutura, aderências e rigidez. ' + DECISION, steps: [
      { t: 'Encontrar as pontas', x: 'A ferida é ampliada com cuidado. A ponta que recuou é trazida de volta por baixo das polias.', p: { nick: 0, fdp: 1, fds: 1, sutura1: 1 }, view: NEAR },
      { t: 'Sutura', x: 'Fios resistentes passam por dentro do tendão, com um reforço fino ao redor.', p: { nick: 0, fdp: 1, fds: 1, sutura2: 1 }, view: SEW },
      { t: 'Tala dorsal', x: 'A tala protege a sutura: o dedo pode dobrar, mas não esticar além do limite.', p: { nick: 0, fdp: 1, fds: 1, sutura3: 1 }, view: FAR },
      { t: 'Movimento protegido', x: 'Exercícios precoces, com o terapeuta da mão, reduzem aderências. Não faça força por conta própria.', p: { nick: 0, fdp: 1, fds: 1, sutura4: 1 }, view: FLEX },
    ] },
  ],
  view: VIEW,
  info: {
    polia: { title: 'Polias', text: 'Arcos fibrosos que seguram os tendões flexores junto ao osso quando o dedo dobra. As mais importantes são a A2 e a A4.' },
    fio: { title: 'Fio de sutura', text: 'O fio central, mais forte, une as pontas do tendão; o fio fino ao redor regulariza a emenda.' },
    fdpcut: { title: 'Flexor profundo', text: 'Dobra a ponta do dedo.' },
    fdscut: { title: 'Flexor superficial', text: 'Dobra a articulação do meio do dedo.' },
  },
  labels: [{ key: 'c', text: 'Local do corte', at: k => k.at(2, 1, 0, 1.3, ZC) }, { key: 's', text: 'Tendões flexores', at: k => k.at(2, 0, 0, 1.6, 2.2) }],
  build(k) {
    k.hideSoft('mediano', 'tenar', 'flexores');
    const DG = [2, 3, 4, 5] as const, S1 = k.seg(2, 1);
    for (const d of DG) for (const w of ['fdp', 'fds'] as const) { const s = k.flexor(d, w).sheath; if (s) k.hide(s); }
    const deepM = new THREE.MeshPhysicalMaterial({ color: 0xf0b45a, roughness: 0.32, clearcoat: 0.5, transparent: true }), supM = new THREE.MeshPhysicalMaterial({ color: 0xf6dfae, roughness: 0.32, clearcoat: 0.5, transparent: true }), plain = new THREE.MeshPhysicalMaterial({ color: TENDON, roughness: 0.32, clearcoat: 0.5 });
    const T = (m: THREE.Material, key: string, N = 90, M = 12) => { const x = tube(m, N, M); x.userData.key = key; k.root.add(x); return x; };
    const deepA = T(deepM, 'fdpcut', 130, 14), deepB = T(deepM, 'fdpcut', 60, 14), supA = T(supM, 'fdscut', 120, 12), slipA = [T(supM, 'fdscut', 30, 10), T(supM, 'fdscut', 30, 10)], slipB = [T(supM, 'fdscut', 30, 10), T(supM, 'fdscut', 30, 10)];
    const others = ([3, 4, 5] as const).map(d => ({ d, a: T(plain, 'flexores', 110, 10), b: T(plain, 'flexores', 90, 10) }));
    const face = new THREE.MeshStandardMaterial({ color: 0xc2402f, roughness: 0.5 }), caps = [0, 1].map(() => { const c = ball(face, 0.17, [1, 0.8, 0.22]); k.root.add(c); return c; });
    const pul = pulleys(k, 2, 0.45), skin = fingerSkin(k, 2, { seg: 1, z: ZC, side: 1 }, 0.24), plate = nail(k.seg(2, 3).L, 0.62);
    const nick = ball(mat(0x9e1b16, 0.5), 0.2, [1, 0.6, 0.5]), halo = ball(glass(0xff3a22, 0.22), 0.95), glassBit = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.4, 3).rotateX(-Math.PI / 2).translate(0, 0, 1.2), glass(0x7fd0c8, 0.6)); glassBit.scale.x = 0.25;
    // sutura: fio central (azul) por dentro das duas pontas, reforço fino (violeta) ao redor, um ponto em cada fita do superficial
    const core = [0, 1].map(() => T(mat(0x1d5fd1, 0.4), 'fio', 90, 6)), peri = T(mat(0x6a2fb0, 0.4), 'fio', 150, 5), slipSut = [0, 1].map(() => T(mat(0x1d5fd1, 0.4), 'fio', 50, 5)), knot = ball(mat(0x1d5fd1, 0.4), 0.06, [1.4, 1, 1]);
    const blade = knife(), hooks = [hook(), hook()], pinch = forceps(), pinch2 = forceps(), ndl = needle(0.26), guide = T(mat(0x35a08c, 0.4, { transparent: true, opacity: 0.85 }), 'guia', 70, 8), points = stitches();
    const splint = dorsalSplint(k), straps = [strap(k, 0), strap(k, 1)];
    k.root.add(skin, plate, nick, halo, glassBit, knot, blade, ...hooks, pinch, pinch2, ndl, points, splint, ...straps);
    const act = script(['protecao1', 'protecao2', 'sutura1', 'sutura2', 'sutura3', 'sutura4']);
    k.finger(2, [8, 10, 5]); const ref = flexorPath(k, 2, 'fdp'), DC = ref.len - ref.near(k.at(2, 1, 0, 0.5, ZC)); // distância do corte até a inserção, com o dedo esticado
    let seen = -1; const paths: Path[] = []; let deep!: Path, sup!: Path;
    return {
      update(p, t) {
        act.read(p, t); const A = act.ph.bind(act), P1 = act.in('protecao'), SU = act.in('sutura');
        const both = Math.min(p.fdp, p.fds), hurt = act.active ? 1 : sstep(0.65, 0.8, t), back = act.active ? 1 : sstep(0.8, 1.5, t);
        // ---------- movimento ----------
        const inj = Math.max(p.nick, p.fdp, p.fds) > 0.4; let m = 0;
        if (!act.active) m = inj ? repeat(t, 2.0, 3.8) : cycle(t, 3.4);
        const guard = Math.max(P1 ? A('protecao', 1, 0.2, 1.6) : 0, A('sutura', 3, 1.1, 2.4));
        if (act.is('protecao', 1)) m = 0.3 * repeat(t, 4.2, 3.4); if (act.is('protecao', 2)) m = 0.55 * repeat(t, 0.8, 3.4); if (act.is('sutura', 4)) m = repeat(t, 0.5, 4.2);
        const cd = SU ? 0 : p.fdp, cs = SU ? 0 : p.fds, weak = p.nick > 0.4 && !act.active ? 0.62 : 1, r0 = [lerp(8, BLOCK[0], guard), lerp(10, BLOCK[1], guard), lerp(5, BLOCK[2], guard)], top = act.active ? [66, 88, 48] : [66, 90, 52];
        const f = (i: number, k1: number) => lerp(r0[i], top[i], m * k1);
        k.finger(2, SU || P1 ? [f(0, 1), f(1, 1), f(2, 1)] : [f(0, both > 0.5 ? 0.35 : weak), f(1, cs > 0.5 && cd > 0.5 ? 0.05 : weak), f(2, cd > 0.5 ? 0 : weak)]);
        for (const d of [3, 4, 5] as const) k.finger(d, [f(0, 1) + 2, f(1, 1) + 2, f(2, 1) + 1]);
        if (seen !== k.pose) {
          seen = k.pose; deep = flexorPath(k, 2, 'fdp'); sup = flexorPath(k, 2, 'fds'); paths.length = 0;
          for (const { d, a, b } of others) { const D = flexorPath(k, d, 'fdp'), S = flexorPath(k, d, 'fds'); a.set(D.cut(0, D.len, 90), 0.17, 0.85); b.set(S.cut(0, S.len, 70), u => 0.17 * (1 - 0.5 * sstep(0.85, 1, u)), 0.75); }
        }
        pul.follow(); skin.follow(); setMatrix(plate, frame(k, 2, 3));
        // ---------- pontas do tendão (cm a partir da inserção: o reparo desliza junto com o tendão) ----------
        const X = k.at(2, 1, 1, 0, 0).sub(k.at(2, 1, 0, 0, 0)), site = deep.len - DC, Yof = (s: number) => deep.tan(s).cross(X).normalize();
        const bring = A('sutura', 1, 3.0, 4.8), join = A('sutura', 2, 0.1, 0.8), tight = A('sutura', 2, 3.8, 4.4);
        const cutD = SU ? 1 : p.fdp * hurt, cutS = SU ? 1 : p.fds * hurt, away = SU ? 1 - bring : back;
        const small = SU ? lerp(lerp(0.34, 0.2, join), 0, tight) : 0.3, gD = cutD * small, rD = cutD * away * 2.3, rS = cutS * away * 1.9, on = SU || cutD > 0.02;
        const bulb = (u: number, c: number) => 1 + 0.18 * c * sstep(0.93, 0.98, u), RD = 0.175, sA = site - rD - gD / 2, sB = site + gD / 2;
        const sewing = act.is('sutura', 2) ? sstep(0.4, 0.9, t) * (1 - sstep(4.3, 4.8, t)) : 0; deepM.opacity = 1 - 0.55 * sewing; deepM.depthWrite = sewing < 0.1; supM.opacity = 1 - 0.55 * sewing; supM.depthWrite = sewing < 0.1;
        deepA.set(deep.cut(0, on ? sA : deep.len, 110), u => RD * (on ? bulb(u, cutD * (1 - tight)) : 1 - 0.3 * sstep(0.93, 1, u)), 0.84);
        deepB.visible = on; if (on) deepB.set(deep.cut(sB, deep.len, 46), u => RD * (1 + 0.14 * cutD * (1 - tight) * (1 - sstep(0.02, 0.1, u))) * (1 - 0.3 * sstep(0.75, 1, u)), 0.84);
        caps[0].visible = caps[1].visible = on && gD > 0.02; orient(caps[0], deep.at(sA), deep.tan(sA), X); orient(caps[1], deep.at(sB), deep.tan(sB), X);
        // superficial: divide-se e contorna o profundo até a falange média
        const ins = deep.near(k.at(2, 2, 0, 0.3, 0.75)), split = ins - SL, slip = (sd: number, w: number, shift: number) => { const u = Math.min(1, Math.max(0, w / SL)), s = split + w - shift, e = sstep(0, 0.45, u); return deep.at(s).addScaledVector(X, sd * lerp(0.07, 0.29, e)).addScaledVector(Yof(s), lerp(0.25, -0.1, sstep(0.05, 1, u))); };
        const wc = site - split, sEnd = split - rS; supA.set([...sup.cut(0, sup.near(deep.at(sEnd - 0.35).addScaledVector(Yof(sEnd - 0.35), 0.27)), 70), slip(0, 0.05, rS)], u => 0.165 * (1 + 0.15 * sstep(0.85, 1, u)), 0.7);
        const gS = cutS * small, seg = (sd: number, a: number, b: number, sh: number) => Array.from({ length: 13 }, (_, i) => slip(sd, lerp(a, b, i / 12), sh));
        [-1, 1].forEach((sd, i) => { slipA[i].set(seg(sd, 0, wc - gS / 2, rS), 0.115, 0.62); slipB[i].set(seg(sd, wc + gS / 2, SL, 0), 0.115, 0.62); });
        // ---------- ferida ----------
        const cc = k.at(2, 1, 0, S1.r + 0.12, ZC), out = k.at(2, 1, 0, 1, 0).sub(k.at(2, 1, 0, 0, 0)), al = k.at(2, 1, 0, 0, 1).sub(k.at(2, 1, 0, 0, 0)), top0 = (z: number, x = 0) => k.at(2, 1, x, 1.0 - 0.45 * x * x, ZC + z);
        const slash = A('sutura', 1, 0.3, 1.5), open = A('sutura', 1, 1.4, 2.3), shut = A('sutura', 3, 0, 1), L0 = P1 ? 0.35 : 0.32, wound = !act.active ? (inj ? hurt : 0) : 1;
        if (SU) skin.skin.wound(lerp(L0, 1.55, slash), 1, lerp(0.05, 0.56, open) * (1 - shut) + 0.004, act.is('sutura', 4) ? 0.8 : 0); else skin.skin.wound(L0, wound, P1 ? 0.004 : 0.09, P1 ? Math.max(0.4, A('protecao', 2, 0, 3)) : 0);
        glassBit.visible = !act.active && inj && t < 1.4; if (glassBit.visible) orient(glassBit, cc.clone().addScaledVector(out, lerp(3.2, 0.1, sstep(0.1, 0.7, t)) + 3.5 * sstep(0.8, 1.4, t)), out.clone().addScaledVector(X, -0.35), al);
        blade.visible = act.is('sutura', 1) && t < 1.9; if (blade.visible) { const z = lerp(-1.5, 1.5, sstep(0.3, 1.5, t)); blade.set(top0(z).addScaledVector(out, -0.12 + 1.6 * (1 - sstep(0, 0.3, t)) + 2 * sstep(1.5, 1.9, t)), out.clone().addScaledVector(al, 0.7), al); }
        const pull = open * (1 - A('sutura', 3, 0, 0.5)); hooks.forEach((h, i) => { const s = i ? 1 : -1; h.visible = SU && pull > 0.03; h.set(top0(i ? 0.45 : -0.45, s * 0.56 * pull), out.clone().addScaledVector(X, s * 0.2), X.clone().multiplyScalar(s)); });
        points.set(7, A('sutura', 3, 0.7, 1.6) * (SU ? 1 - A('sutura', 4, 0, 0.6) * 0 : 0), u => [top0((u - 0.5) * 2.8), X, out]);
        // guia macia: entra pela ferida, passa sob a polia A2, prende a ponta recuada e a traz de volta
        const reach = A('sutura', 1, 2.1, 3.0), gone = A('sutura', 1, 4.8, 5.3); guide.visible = act.is('sutura', 1) && t > 2.0 && gone < 0.98;
        if (guide.visible) { const w = site - 0.15, a = Math.min(lerp(w, site - 2.35, reach), lerp(site - 2.35, w, bring)), lift = gone * 2.5; const inner = deep.cut(a, w, 14).map(q => q.addScaledVector(out, lift)); guide.set([...inner, deep.at(site + 0.25).addScaledVector(out, 0.5 + lift), deep.at(site + 0.7).addScaledVector(out, 1.4 + lift), deep.at(site + 1.2).addScaledVector(out, 2.8 + lift)], 0.06); }
        // ---------- sutura ----------
        const sew = SU && !act.is('sutura', 1), grab = act.is('sutura', 2) ? sstep(0, 0.5, t) * (1 - sstep(4.4, 4.9, t)) : 0; pinch.visible = pinch2.visible = grab > 0.03;
        if (grab > 0.03) { pinch.set(deep.at(sA - 0.95).addScaledVector(out, 0.1 + 2.5 * (1 - grab)), out.clone().addScaledVector(al, -0.9), 0.17, X); pinch2.set(deep.at(sB + 0.95).addScaledVector(out, 0.1 + 2.5 * (1 - grab)), out.clone().addScaledVector(al, 0.9), 0.17, X); }
        const run = A('sutura', 2, 0.9, 3.7), at = (s: number, x: number, y: number) => deep.at(s).addScaledVector(X, x).addScaledVector(Yof(s), y), H = 0.8, w = 0.1;
        core.forEach((c, i) => {
          const y = i ? -0.05 : 0.06, x = i ? 0.055 : w, loop = [at(sA, x, y), at(sA - H * 0.5, x, y), at(sA - H, x * 1.5, y + 0.1), at(sA - H - 0.08, 0, y + 0.13), at(sA - H, -x * 1.5, y + 0.1), at(sA - H * 0.5, -x, y), at(sA, -x, y), at(sB, -x, y), at(sB + H * 0.5, -x, y), at(sB + H, -x * 1.5, y + 0.1), at(sB + H + 0.08, 0, y + 0.13), at(sB + H, x * 1.5, y + 0.1), at(sB + H * 0.5, x, y), at(sB, x, y), at(sA, x, y)];
          const Q = new Path(loop), q = Math.min(1, Math.max(0, run * 2 - i)); c.visible = sew && q > 0.01; if (c.visible) c.set(Q.cut(0, Q.len * q, 80), 0.026);
          if (act.is('sutura', 2) && run > 0.005 && run < 0.995 && (i === 0 ? run <= 0.5 : run > 0.5)) { ndl.visible = true; ndl.set(Q.at(Q.len * q), Q.tan(Q.len * q), out); } else if (i === 0) ndl.visible = false;
        });
        knot.visible = sew && tight > 0.5; knot.position.copy(at(site, w, 0.1));
        const wrap = A('sutura', 2, 4.5, 6); peri.visible = sew && wrap > 0.01;
        if (peri.visible) { const n = 110, m1 = Math.max(6, Math.round(n * wrap)); peri.set(Array.from({ length: m1 }, (_, i) => { const u = i / n, a = u * Math.PI * 2 * 9, z = 0.13 * Math.sin(a * 0.5 + 0.8 * Math.sin(a)); return at(site + z + 0.02 * Math.sin(a * 3), Math.cos(u * Math.PI * 4) * (RD + 0.012), Math.sin(u * Math.PI * 4) * (RD * 0.84 + 0.012)); }), 0.014); }
        slipSut.forEach((q, i) => { const sd = i ? 1 : -1, k1 = A('sutura', 2, 4.4, 5.4); q.visible = sew && k1 > 0.02; if (!q.visible) return; const z = (o: number, x: number) => slip(sd, wc + o, 0).addScaledVector(X, x).addScaledVector(Yof(site + o), 0.08); const Q = new Path([z(-0.3, -0.045), z(0, -0.05), z(0.3, -0.045), z(0.33, 0), z(0.3, 0.045), z(0, 0.05), z(-0.3, 0.045), z(-0.33, 0), z(-0.3, -0.045)]); q.set(Q.cut(0, Q.len * k1, 40), 0.013); });
        // ---------- corte parcial, inchaço, tala ----------
        const heal = A('protecao', 2, 0.6, 4); nick.visible = p.nick > 0.4 && hurt > 0.5 && heal < 0.97 && !SU; orient(nick, deep.at(site).addScaledVector(X, -0.14).addScaledVector(Yof(site), 0.06), X, al); nick.scale.set(0.42 * (1 - heal * 0.8), 0.95 * (1 - heal * 0.6), 0.75 * (1 - heal));
        const red = p.red * hurt * (SU ? 1 - 0.55 * A('sutura', 3, 1, 3) - 0.3 * A('sutura', 4, 0, 4) : 1 - 0.3 * A('protecao', 1, 1, 4) - 0.45 * heal); halo.position.copy(cc); halo.visible = red > 0.05 && !(SU && pull > 0.05); (halo.material as THREE.MeshStandardMaterial).opacity = red * (0.05 + 0.09 * pulse(t));
        const put = Math.max(A('protecao', 1, 0.6, 2.2), A('sutura', 3, 1.8, 3.3)), tie = Math.max(A('protecao', 1, 2.2, 3.2), A('sutura', 3, 3.3, 4.2)); splint.visible = put > 0.01; splint.position.set(0, -4.5 * (1 - put), 0); (splint.material as THREE.MeshStandardMaterial).opacity = 0.75 * sstep(0, 0.3, put);
        straps.forEach((s, i) => { const q = sstep(i * 0.35, 0.65 + i * 0.35, tie); s.visible = q > 0.02; s.geometry.setDrawRange(0, Math.floor(s.geometry.index!.count / 6 * q) * 6); });
      },
    };
  },
};
/** cola da tala no dorso, na posição de proteção (punho neutro, dedos dobrados na base) */
function grid(P: THREE.Vector3[][], n = 40, m = 60) {
  const rows = P.map(r => new THREE.CatmullRomCurve3(r, false, 'centripetal')), pos: number[] = [], idx: number[] = [];
  for (let j = 0; j <= m; j++) { const c = new THREE.CatmullRomCurve3(rows.map(r => r.getPoint(j / m)), false, 'centripetal'); for (let i = 0; i <= n; i++) pos.push(...c.getPoint(i / n).toArray()); }
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function dorsalSplint(k: Kit) {
  for (const d of [2, 3, 4, 5] as const) k.finger(d, BLOCK);
  const row = (d: 2 | 3 | 4 | 5, x: number, lift: number, fx: number) => { const L = [0, 1, 2, 3].map(i => k.seg(d, i).L), y = (h: number) => -h + lift; return [v(fx, -1.95 + lift, -5.2), v(fx, -2.05 + lift, -2.6), v(fx * 1.02, -2.2 + lift, 0), k.at(d, 0, x, y(1.35), 2.6), k.at(d, 0, x, y(1.2), L[0] - 0.7), k.at(d, 1, x, y(1.12), 0.15), k.at(d, 1, x, y(1.0), L[1] * 0.6), k.at(d, 2, x, y(0.95), 0), k.at(d, 2, x, y(0.85), L[2] * 0.6), k.at(d, 3, x, y(0.78), 0), k.at(d, 3, x, y(0.72), L[3] + 0.1)]; };
  const g = grid([row(2, -0.95, 0.65, -2.9), row(2, -0.5, 0.05, -2.2), row(3, 0, 0, -0.4), row(4, 0, 0, 0.8), row(5, 0.45, 0.05, 2.3), row(5, 0.85, 0.6, 2.9)]);
  for (const d of [2, 3, 4, 5] as const) k.finger(d);
  const m = new THREE.Mesh(g, mat(0x5fa3bd, 0.55, { transparent: true, opacity: 0.75, side: THREE.DoubleSide })); m.renderOrder = 2; m.frustumCulled = false; return m;
}
/** tiras que prendem a tala: antebraço e palma */
function strap(k: Kit, i: number) {
  const ring = (z: number) => Array.from({ length: 9 }, (_, j) => { const a = Math.PI * (1 - j / 8), cx = 0.05, w = i ? 3.05 : 3.0, h = i ? 2.35 : 2.45; return v(cx + Math.cos(a) * w, -1.5 + Math.sin(a) * (h + 1.4), z); }); void k;
  const z = i ? 0.0 : -4.0; const m = new THREE.Mesh(grid([ring(z), ring(z + 0.4), ring(z + 0.8)], 6, 60), mat(0xf1f3f1, 0.85, { side: THREE.DoubleSide, transparent: true, opacity: 0.85 })); m.renderOrder = 7; return m;
}
