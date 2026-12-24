// Dedo em gatilho (anelar): polia A1, nódulo no tendão, travamento e estalo; liberação com A2–A4 íntegras (clean-room).
import * as THREE from 'three';
import { ball, glass, lerp, pulse, rod, setRod, sstep, v } from './kit';
import { acts, alongFinger, clamp01, cord, injector, knife, molded, Poly, roof, shell, skinPatch, smooth, type RoofSet } from './release';
import { DECISION, type Pathology, type View } from './types';

const VIEW: View = { t: [1.0, 1.6, 9.5], p: [-17.5, 14.5, 6] };
const NEAR: View = { t: [1.2, 0.9, 7.7], p: [-3.4, 13, 5.2] };
const MOVE: View = { t: [1.0, 1.6, 9.4], p: [-17, 14, 6] };
/** centro da polia → nódulo (cm): dedo esticado, dedo dobrado; TOUCH = encosta na borda da polia */
const S_EXT = 0.95, S_FLEX = -1.45, TOUCH = 0.86, E_TOUCH = (S_EXT + TOUCH) / (S_EXT - S_FLEX);
const CYC = 5.6, REL = (lock: number) => 2.3 + 1.7 * lock;
/** âncoras dos rótulos que acompanham o dedo */
const TAG = { a1: v(0, 0, 0), a2: v(0, 0, 0), nod: v(0, 0, 0) };
interface Pose { m: number; p: number; d: number; s: number; strain: number; snap: number; help: number }
/** ciclo dobrar → esticar. Com lock, o nódulo encosta na polia, a falange média fica presa e solta num estalo */
function motion(t: number, lock: number): Pose {
  const u = t % CYC, all = (e: number): Pose => ({ m: e, p: e, d: e, s: lerp(S_EXT, S_FLEX, e), strain: 0, snap: -1, help: 0 });
  if (lock < 0.02) return all(sstep(0.2, 1.7, u) * (1 - sstep(2.1, 3.8, u)));
  if (u < 1.8) return all(sstep(0.2, 1.4, u));
  const K = Math.min(1, lock * 1.6), rel = REL(lock), pM = lerp(E_TOUCH, 0.3, K), pP = lerp(E_TOUCH, 0.92, K);
  if (u < rel) { const a = sstep(1.8, 2.3, u), w = sstep(2.3, 2.6, u) * lock, tr = w * 0.02 * Math.sin(u * 46); return { m: lerp(1, pM, a) + tr, p: lerp(1, pP, a) + tr, d: lerp(1, pP, a) + tr, s: lerp(S_FLEX, -TOUCH + 0.1 * w, a) + tr, strain: a * lock, snap: -1, help: sstep(2.4, 3.2, u) }; }
  const dur = lerp(1.1, 0.12, Math.min(1, lock * 1.8)), b = sstep(rel, rel + dur, u); return { m: pM * (1 - b), p: pP * (1 - b), d: pP * (1 - b), s: lerp(-TOUCH, S_EXT, b), strain: 0, snap: u - rel, help: 1 - sstep(0.15, 0.6, u - rel) };
}

export const trigger: Pathology = {
  id: 'gatilho', label: 'Dedo em gatilho',
  base: { nod: 0, lock: 0, fixed: 0, a1: 0, red: 0, move: 1, help: 0, splint: 0, open: 0, sk: 0, skO: 0, aSplint: 0, aCalm: 0, aInj: 0, aSkin: 0, aCut: 0, aTest: 0, aHeal: 0 },
  treatStage: 'trava',
  stages: [
    { id: 'normal', label: 'Normal', resumo: 'Os tendões que dobram o dedo passam por anéis (polias) que os mantêm junto ao osso. A primeira polia, A1, fica na base do dedo, na palma.', sinais: ['O dedo dobra e estica de forma contínua.'], p: {} },
    { id: 'dor', label: 'Grau I: dor', resumo: 'A polia fica espessa e o tendão começa a inchar. Há dor na base do dedo, ainda sem travar.', sinais: ['Dor ou caroço na palma, na base do dedo.', 'Sensação de atrito.'], p: { nod: 0.55, a1: 0.5, red: 0.5, lock: 0.05 } },
    { id: 'trava', label: 'Grau II: trava e estala', resumo: 'O nódulo do tendão passa pela polia ao dobrar, mas engancha na volta. O dedo para e de repente solta, com um estalo.', sinais: ['Estalo ao esticar.', 'Dedo que trava, mais ao acordar.', 'A própria pessoa consegue destravar.'], p: { nod: 1, a1: 1, red: 0.8, lock: 0.75 } },
    { id: 'passivo', label: 'Grau III: precisa de ajuda', resumo: 'O dedo trava dobrado e só estica com ajuda da outra mão.', sinais: ['Travamento frequente.', 'Precisa puxar o dedo para esticar.'], p: { nod: 1.15, a1: 1.1, red: 1, lock: 1, help: 1 } },
    { id: 'fixo', label: 'Grau IV: rigidez', resumo: 'O dedo permanece parcialmente dobrado e não estica por completo, mesmo com ajuda.', sinais: ['Dedo dobrado e rígido.', 'Perda de movimento na articulação do meio do dedo.'], p: { nod: 1.15, a1: 1.1, red: 0.8, lock: 1, fixed: 1 } },
  ],
  treatments: [
    { id: 'conservador', label: 'Órtese e repouso', kind: 'conservador', resumo: 'Órtese (sobretudo à noite), ajuste de atividades e medicação quando indicada. Costuma ser considerada nos graus iniciais.', recuperacao: 'Avaliação em cerca de 6 a 10 semanas. ' + DECISION, steps: [
      { t: 'Órtese na base do dedo', x: 'A órtese segura a articulação da base e deixa a ponta livre. Assim o nódulo faz um vai e vem menor junto da polia.', p: { splint: 1, aSplint: 1, move: 0 }, view: { t: [0.8, 1.1, 8.4], p: [-9, 18.5, 4] } },
      { t: 'Menos atrito', x: 'O inchaço pode diminuir ao longo de semanas e o dedo prender menos. A resposta varia e o travamento pode persistir.', p: { nod: 0.5, a1: 0.5, red: 0.3, lock: 0.2, aCalm: 1 }, view: MOVE },
    ] },
    { id: 'infiltracao', label: 'Infiltração', kind: 'procedimento', resumo: 'Aplicação de corticoide na bainha do tendão, junto à polia A1.', recuperacao: 'O efeito pode levar algumas semanas; os sintomas podem voltar. Em quem tem diabetes a glicose pode subir por alguns dias. ' + DECISION, steps: [
      { t: 'Aplicação junto à polia', x: 'Uma agulha fina atravessa a pele da palma e leva a medicação (em azul) para dentro da bainha, perto da polia A1. O líquido se espalha em volta do tendão.', p: { aInj: 1, sk: 1, move: 0 }, view: NEAR },
      { t: 'Redução do inchaço', x: 'Com menos inflamação, o nódulo tende a desinchar e a passar com menos dificuldade.', p: { nod: 0.4, a1: 0.35, red: 0.2, lock: 0.05, aCalm: 1 }, view: MOVE },
    ] },
    { id: 'cirurgia', label: 'Liberação da polia A1', kind: 'cirurgia', resumo: 'Abertura da polia A1 para o tendão deslizar livremente. Pode ser aberta ou percutânea, conforme o caso.', recuperacao: 'Movimento do dedo desde os primeiros dias; pontos por cerca de 2 semanas; a palma pode ficar sensível por 1 a 3 meses. No grau IV pode sobrar rigidez e ser necessária fisioterapia. Há riscos, como infecção e lesão de nervo digital. ' + DECISION, steps: [
      { t: 'Pequena incisão na palma', x: 'Com anestesia local, um corte pequeno na base do dedo expõe a polia A1. Os nervos (em amarelo), um de cada lado, são protegidos.', p: { aSkin: 1, sk: 1, skO: 1, move: 0, fixed: 0 }, view: NEAR },
      { t: 'Abertura da polia A1', x: 'A polia A1 é cortada no sentido do comprimento e as bordas se afastam. As outras polias (A2, A3 e A4) são preservadas e mantêm o tendão junto ao osso.', p: { aCut: 1, sk: 1, skO: 1, open: 1, move: 0, fixed: 0 }, view: { t: [1.3, 0.9, 7.7], p: [-1.9, 11, 5.4] } },
      { t: 'Teste do movimento', x: 'O dedo é dobrado e esticado várias vezes. Com a polia A1 aberta, o nódulo passa sem enganchar. As outras polias continuam no lugar.', p: { aTest: 1, open: 1, lock: 0, red: 0.3, fixed: 0 }, view: MOVE },
      { t: 'Cicatrização', x: 'A pele é fechada com pontos. O movimento é estimulado cedo, conforme orientação.', p: { aHeal: 1, open: 0.7, sk: 1, lock: 0, red: 0.1, nod: 0.5, a1: 0.6, fixed: 0 }, view: { t: [1.0, 1.4, 8.4], p: [-11, 15, 4] } },
    ] },
  ],
  view: VIEW,
  info: {
    a1: { title: 'Polia A1', text: 'Anel fibroso na base do dedo que segura os tendões flexores junto ao osso. No dedo em gatilho ela fica espessa.' },
    polias: { title: 'Polias A2, A3 e A4', text: 'Anéis que mantêm os tendões junto às falanges quando o dedo dobra. Não são abertos na liberação da polia A1.' },
    nervodig: { title: 'Nervos digitais', text: 'Um de cada lado do dedo, dão a sensibilidade. São protegidos durante a cirurgia.' },
    nodulo: { title: 'Nódulo do tendão', text: 'Inchaço localizado no tendão flexor que tem dificuldade de passar pela polia.' },
  },
  labels: [
    { key: 'a1', text: 'Polia A1', at: () => TAG.a1 },
    { key: 'flexores', text: 'Tendões flexores', at: k => k.at(4, 0, 0, 1.3, 2.5) },
    { key: 'polias', text: 'Polia A2', at: () => TAG.a2 },
    { key: 'nodulo', text: 'Nódulo do tendão', at: () => TAG.nod },
  ],
  build(k) {
    const D = 4, S = k.seg(D, 0), L1 = k.seg(D, 1).L, O0 = k.at(D, 0, 0, 0, 0), X = k.at(D, 0, 1, 0, 0).sub(O0), Y = k.at(D, 0, 0, 1, 0).sub(O0), Z = k.at(D, 0, 0, 0, 1).sub(O0);
    k.hideSoft('mediano', 'tenar', 'fpl');
    // tendões do anelar redesenhados rentes ao osso; os outros raios ficam esmaecidos
    const preP = k.flexor(4, 'fdp').pts.slice(0, 11), preS = k.flexor(4, 'fds').pts.slice(0, 11), kids = k.root.parent!.children;
    for (const d of [2, 3, 4] as const) {
      for (const w of ['fdp', 'fds'] as const) { const q = k.flexor(d, w); k.hide(q.mesh); if (q.sheath) k.hide(q.sheath); }
      const j = kids.indexOf(k.flexor(d, 'fds').mesh); for (const i of [j + 2, j + 3]) if (kids[i]?.userData.key === 'flexores') k.hide(kids[i]); // bandas do superficial
    }
    k.bones('falanges').slice(0, 8).forEach(m => k.ghost(m, 0.1)); k.bones('metacarpos').slice(0, 3).forEach(m => k.ghost(m, 0.12));

    const yP = (g: number, u: number) => g === 0 ? lerp(0.87, 0.81, sstep(0.62, 1, u)) : g === 1 ? lerp(0.79, 0.54, sstep(0, 0.5, u)) : g === 2 ? lerp(0.52, 0.44, sstep(0, 0.5, u)) : lerp(0.42, 0.2, sstep(0.1, 0.6, u));
    const yS = (g: number, u: number) => yP(g, u) + (g === 0 ? 0.3 : 0.27), yC = (g: number, u: number) => yP(g, u) + (g === 0 ? 0.15 : g === 1 ? 0.14 * (1 - sstep(0.25, 0.7, u)) : 0);
    const veil = (o: number) => new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: o, depthWrite: false, roughness: 0.3 });
    const fdp = cord(190, 14), fds = cord(150, 14), slips = [cord(40, 10), cord(40, 10)], sheath = cord(60, 16, veil(0.2)), fluid = cord(70, 16, veil(0.78));
    sheath.renderOrder = 1; fluid.renderOrder = 1.5; fdp.userData.key = fds.userData.key = 'nodulo';
    const nerves = [cord(60, 8), cord(60, 8)]; nerves.forEach(n => { n.userData.key = 'nervodig'; });
    const roofMat = (c: number, o: number) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.35, clearcoat: 0.4, transparent: true, opacity: o, side: THREE.DoubleSide });
    const a1M = roofMat(0x7fb0e6, 0.72), a1 = roof(a1M), okM = roofMat(0xb9d2ea, 0.55), others = [roof(okM, 180), roof(okM, 180), roof(okM, 180)];
    a1.parts.forEach(m => { m.userData.key = 'a1'; }); others.forEach(o => o.parts.forEach(m => { m.userData.key = 'polias'; }));
    const patch = skinPatch(k, { c: k.at(D, 0, 0, 0.9, S.L - 0.45), n: Y, along: Z, W: 1.85, H: 2.0, C: 0.95, gap: 0.85, floor: () => 0.8 }), blade = knife(), needle = injector();
    const ringM = new THREE.MeshBasicMaterial({ color: 0xff7a1a, transparent: true, depthWrite: false }), burst = new THREE.Mesh(new THREE.TorusGeometry(1, 0.05, 8, 40), ringM); burst.renderOrder = 7;
    // dedo da outra mão, que ajuda a esticar (grau III)
    const helpM = glass(0xe6b093, 0.8), helper = rod(helpM, 0.55), helperTip = ball(helpM, 0.55), helperEnd = ball(helpM, 0.55); helpM.depthWrite = true;
    // órtese: anel na base do dedo + apoio na palma + faixa; a ponta do dedo tem pele própria para poder dobrar
    const uB = { value: k.at(D, 1, 0, 0.05, 0) }, uC = { value: k.at(D, 1, 0, 0.05, 2.75) }, near4 = (z: number, g: number) => ({ value: k.at(g, 1, 0, 0.05, z) }), U = { uB, uC, uL: near4(0, 3), uM: near4(2.75, 3), uR: near4(0, 5), uS: near4(2.75, 5) };
    const own = 'float r = cap(p, uB, uC); bool mine = r < cap(p, uL, uM) && r < cap(p, uR, uS); vec3 d = normalize(uC - uB); float t = dot(p - uB, d);';
    const mold = new THREE.MeshStandardMaterial({ color: 0x5fa9c4, roughness: 0.55, transparent: true, opacity: 0.85, side: THREE.DoubleSide }), ring = shell(mold, 40, 10), plate = shell(mold, 16, 24); ring.renderOrder = plate.renderOrder = 6;
    ring.fill((u, w, l) => { const a = u * Math.PI * 2, R1 = 1.0 + l * 0.11; return k.at(D, 1, Math.cos(a) * R1, 0.08 + Math.sin(a) * R1, lerp(1.0, 2.7, w)); });
    plate.fill((u, w, l) => { const x = lerp(-1, 1, u) * lerp(1.25, 0.95, sstep(0.45, 0.9, w)), z = lerp(0.42 * S.L, S.L + 1.25, w), e = sstep(S.L + 0.1, S.L + 1.1, z), q = k.at(D, 0, x, 1.2, Math.min(z, S.L)), top = Math.max(k.skinTop(q.x, q.z) + 0.06, q.y + 0.35 * sstep(S.L - 1.8, S.L - 1, z)); const A1 = v(q.x, top, q.z), B1 = k.at(D, 1, x, 0.08 + Math.sqrt(Math.max(0.05, 1.03 - x * x * 0.8)) + 0.3 * (1 - sstep(S.L + 0.9, S.L + 1.25, z)), Math.max(0, z - S.L)); return A1.lerp(B1, e).addScaledVector(Y, l * 0.11); });
    const brace: THREE.Mesh[] = [ring, plate, molded(k, { uniforms: U, off: 0.2, color: 0x23566a, rough: 0.9, glsl: 'return max(abs(p.z - 0.04 * p.x - 5.6) - 0.3, -2.6 - p.x);' })];
    const hand = molded(k, { uniforms: U, off: 0, color: 0xe9b79c, opacity: 0.34, glsl: `${own} return (mine && t > length(uC - uB) - 0.1) ? 1.0 : -1.0;` }), tip = cord(60, 20, veil(0.34)); tip.renderOrder = 5;
    k.root.add(fdp, fds, ...slips, sheath, fluid, ...nerves, a1, ...others, patch, blade, needle, burst, helper, helperTip, helperEnd, ...brace, hand, tip);

    const on = acts(), pearl = new THREE.Color(0xf4eddc), hot = new THREE.Color(0xe0683c), rose = new THREE.Color(0xe8694f), cyan = new THREE.Color(0x35b3cc), yel = new THREE.Color(0xf2c53d), skinC = new THREE.Color(0xe9b79c);
    const plain = (x: THREE.Color) => (_s: number, c: THREE.Color) => { c.copy(x); };
    return {
      update(p, t) {
        const A = { splint: on(p, 'aSplint'), calm: on(p, 'aCalm'), inj: on(p, 'aInj'), skin: on(p, 'aSkin'), cut: on(p, 'aCut'), test: on(p, 'aTest'), heal: on(p, 'aHeal') };
        // ----- valores da etapa em função do tempo -----
        const calm = A.calm ? sstep(0.3, 3.2, t) : 1, nod = lerp(A.calm ? 1 : p.nod, p.nod, calm), th = lerp(A.calm ? 1 : p.a1, p.a1, calm), red = lerp(A.calm ? 0.8 : p.red, p.red, calm);
        const cut = A.cut ? sstep(0.7, 3.2, t) : p.open > 0.02 ? 1 : 0, spread = A.cut ? 1 : p.open;
        // ----- movimento -----
        let q: Pose; const idle = { strain: 0, snap: -1, help: 0 };
        if (p.fixed > 0.5) { const e = 0.06 * Math.sin(t * 2.2); q = { m: 0.5 + e, p: 0.72 + e * 0.5, d: 0.6, s: -TOUCH - 0.12 + e, strain: 0.7, snap: -1, help: 0 }; }
        else if (A.test) { const u = Math.max(0, t - 0.5) % 3, e = sstep(0, 1.25, u) * (1 - sstep(1.4, 2.7, u)); q = { m: e, p: e, d: e, s: lerp(S_EXT, S_FLEX, e), ...idle }; }
        else if (A.calm) q = motion(Math.max(0, t - 3.2), p.lock);
        else if (A.splint) { const u = Math.max(0, t - 2.6) % 3.4, e = sstep(0, 1.2, u) * (1 - sstep(1.7, 3, u)); q = { m: 0.12, p: 0.06 + 0.5 * e, d: 0.06 + 0.4 * e, s: S_EXT - 0.05 - 0.3 * e, ...idle }; }
        else if (A.heal) { const u = Math.max(0, t - 3.4) % 3.4, e = sstep(0, 1.3, u) * (1 - sstep(1.7, 3, u)); q = { m: 0.12 * e, p: 0.65 * e, d: 0.6 * e, s: S_EXT - 0.95 * e, ...idle }; }
        else { q = motion(t, p.lock); const m = p.move; q = { m: q.m * m, p: q.p * m, d: q.d * m, s: lerp(S_EXT, q.s, m), strain: q.strain * m, snap: m > 0.9 ? q.snap : -1, help: q.help * m }; }
        const flex = A.splint ? [13, lerp(3, 100, q.p), lerp(2, 55, q.d)] : [lerp(4, 62, q.m), lerp(3, 98, q.p), lerp(2, 55, q.d)]; k.finger(D, flex);

        // ----- tendões -----
        const mcz = S.L * 0.62, near = (pre: THREE.Vector3[], y: number) => smooth([...pre, k.at(D, 0, 0, y, mcz - 0.2), k.at(D, 0, 0, y, mcz)], 60).pts.slice(0, -1);
        const PP = new Poly(alongFinger(k, D, flex, { pre: near(preP, 0.87), from: [0, mcz], to: [3, 0.85], y: yP })), PS = new Poly(alongFinger(k, D, flex, { pre: near(preS, 1.17), from: [0, mcz], to: [1, L1 * 0.31], y: yS })), PC = new Poly(alongFinger(k, D, flex, { from: [0, mcz], to: [3, 0.5], y: yC }));
        const mid = k.at(D, 0, 0, 0.95, S.L - 0.28), sP = PP.near(mid), sS = PS.near(mid), sC = PC.near(mid);
        const over = clamp01(1 - Math.abs(q.s) / 0.75) * (1 - cut * clamp01(spread * 2)), sq = 1 - 0.28 * over, lump = (ds: number) => Math.exp(-(((ds - q.s) / 0.34) ** 2));
        const paint = (s0: number) => (s: number, c: THREE.Color) => { const ds = s - s0, l = lump(ds); c.copy(pearl).multiplyScalar(1 - 0.07 * (0.5 + 0.5 * Math.sin((ds - q.s) * 8))).lerp(rose, 0.3 * red * Math.exp(-((ds / 1.6) ** 2))).lerp(hot, Math.min(0.95, l * nod * 1.1)); };
        const endS = PS.len; fds.set(PS, s => { const w = sstep(endS - 1, endS, s), l = lump(s - sS) * nod * 0.19 * sq; return [0.18 * (1 + 0.45 * w) + l, 0.18 * (1 - 0.55 * w) + l]; }, X, paint(sS));
        const endP = PP.len; fdp.set(PP, s => { const f = sstep(sP + 1, sP + 2.5, s), e = 1 - 0.35 * sstep(endP - 0.6, endP, s), l = lump(s - sP) * nod * 0.1 * sq; return [0.19 * (1 + 0.12 * f) + l, 0.19 * (1 - 0.3 * f) * e + l]; }, X, paint(sP));
        slips.forEach((m, i) => { const sg = i ? 1 : -1; m.set(new Poly(alongFinger(k, D, flex, { from: [1, L1 * 0.28], to: [2, 0.98], soft: 0.3, y: (g, u) => g === 1 ? lerp(0.86, 0.42, sstep(0.28, 0.75, u)) : lerp(0.36, 0.2, sstep(0, 0.36, u)), x: (g, u) => sg * (g === 1 ? lerp(0.1, 0.31, sstep(0.26, 0.6, u)) : 0.27) })), () => [0.11, 0.07], X, plain(pearl)); });
        const dome = (P: Poly, s: number) => Math.sqrt(clamp01(Math.sin(Math.PI * clamp01(s / P.len))));
        sheath.visible = red > 0.05; if (sheath.visible) { (sheath.material as THREE.MeshStandardMaterial).opacity = red * (0.16 + 0.12 * pulse(t, 0.7)); const P = new Poly(PC.even(40, sC - 1.7, sC + 1.5)); sheath.set(P, s => { const e = dome(P, s), l = lump(s - 1.7) * nod * 0.15; return [0.27 * e + l, 0.4 * e + l]; }, X, plain(rose)); }
        nerves.forEach((m, i) => { const sg = i ? 1 : -1; m.set(new Poly(alongFinger(k, D, flex, { from: [0, S.L * 0.45], to: [2, 1.95], y: (g, u) => g === 0 ? lerp(1.05, 0.72, sstep(0.5, 1, u)) : g === 1 ? lerp(0.68, 0.46, u) : lerp(0.4, 0.25, g - 2), x: (g, u) => sg * (g === 0 ? lerp(0.45, 0.8, sstep(0.45, 0.95, u)) : g === 1 ? lerp(0.8, 0.62, u) : lerp(0.55, 0.42, g - 2)) })), () => [0.065, 0.065], X, plain(yel)); });

        // ----- polias -----
        const thick = 0.06 + 0.075 * Math.min(1.2, th), R: RoofSet = { path: PC, s0: sC - 0.5, s1: sC + 0.5, side: X, out: Y, w: 0.31, h: 0.4, leg: 0.42, thick, cut, spread, bulge: s => nod * 0.13 * lump(s - sC) * (1 - cut) + 0.05 * q.strain * Math.exp(-(((s - sC + 0.5) / 0.2) ** 2)) };
        a1.set(R); a1M.color.setHex(0x7fb0e6).lerp(rose, 0.4 * red + 0.25 * q.strain * (0.6 + 0.4 * Math.sin(t * 20))); a1M.opacity = lerp(A.inj ? 0.45 : 0.7, 0.88, cut); a1M.depthWrite = !A.inj;
        const at = (g: number, z: number, y: number) => PC.near(k.at(D, g, 0, y, z)), e1 = PC.near(k.at(D, 1, 0, 0.65, L1)), rig = (s0: number, s1: number, w: number, h: number, leg: number): RoofSet => ({ path: PC, s0, s1, side: X, out: Y, w, h, leg, thick: 0.055, cut: 0, spread: 0 });
        others[0].set(rig(at(1, 1.22, 0.75), at(1, 2.75, 0.56), 0.29, 0.31, 0.34)); others[1].set(rig(e1 - 0.1, e1 + 0.1, 0.3, 0.22, 0.3)); others[2].set(rig(at(2, 1.15, 0.45), at(2, 1.8, 0.44), 0.27, 0.2, 0.28));
        const out = (s: number) => { const T = PC.dir(s); return Y.clone().addScaledVector(T, -Y.dot(T)).normalize(); };

        TAG.a1.copy(PC.at(sC).addScaledVector(X, -0.5)); TAG.nod.copy(PC.at(sC + q.s).addScaledVector(X, 0.5)); TAG.a2.copy(k.at(D, 1, 0, 0.8, 2.2));

        // ----- pele, bisturi, agulha -----
        const st = A.skin ? { cut: sstep(0.6, 2.0, t), open: sstep(2.2, 3.6, t), alpha: 0.97 } : A.heal ? { cut: 1, open: 1 - sstep(0.2, 1.6, t), alpha: lerp(0.97, 0.6, sstep(3, 3.8, t)), sew: sstep(1.6, 3.0, t), scar: true } : A.inj ? { cut: 0, open: 0, alpha: 0.42 } : { cut: p.skO, open: p.skO, alpha: 0.97 * p.sk };
        patch.set({ ...st, hook: A.skin ? sstep(2.2, 2.6, t) : A.cut ? 1 : 0 });
        const hold = Z.clone().multiplyScalar(-0.55).addScaledVector(Y, 0.75).addScaledVector(X, 0.65);
        if (A.skin) { const a = sstep(0, 0.6, t), z = sstep(2.0, 2.5, t); blade.set(patch.at(lerp(0.9, -0.9, st.cut), 0, 0.02 + (1 - a + z) * 1.8), hold, Z.clone().negate(), t < 2.5); }
        else if (A.cut) { const a = sstep(0.1, 0.7, t), z = sstep(3.2, 3.9, t), s = lerp(R.s0, R.s1, clamp01(cut * 1.05 - 0.02)); blade.set(PC.at(s).addScaledVector(out(s), 0.36 + (1 - a + z) * 1.8), hold, Z, t < 3.9); }
        else blade.visible = false;
        const nIn = A.inj ? sstep(0.2, 1.5, t) * (1 - sstep(4.4, 5.2, t)) : 0, push = A.inj ? sstep(1.7, 4.0, t) : 0;
        needle.set(PC.at(sC - 0.75).addScaledVector(out(sC), 0.32), Z.clone().multiplyScalar(-0.75).addScaledVector(Y, 0.8).addScaledVector(X, 0.35), nIn, push);
        fluid.visible = push > 0.02; if (fluid.visible) { const c0 = sC - 0.75, P = new Poly(PC.even(50, c0 - 1.1 * push, c0 + 2.1 * push)); fluid.set(P, s => { const e = dome(P, s); return [(0.3 + 0.06 * push) * e, (0.42 + 0.06 * push) * e]; }, X, plain(cyan)); }

        // ----- estalo e ajuda -----
        burst.visible = q.snap >= 0 && q.snap < 0.5 && p.lock > 0.3; if (burst.visible) { burst.position.copy(PC.at(sC)); burst.quaternion.setFromUnitVectors(v(0, 0, 1), PC.dir(sC)); burst.scale.setScalar(0.6 + 2.2 * q.snap); ringM.opacity = 0.9 * (1 - q.snap / 0.5); }
        helper.visible = helperTip.visible = helperEnd.visible = p.help > 0.5 && q.help > 0.02; if (helper.visible) { const o = v(1.6, 2.6, -1.4).multiplyScalar(1 - q.help), a = k.at(D, 3, -0.1, 0.95, 0.75).add(o), b = a.clone().add(v(1.2, 2.2, -4.2)); helperTip.position.copy(a); helperEnd.position.copy(b); setRod(helper, 0.55, a, b); }

        // ----- órtese -----
        const sp = p.splint > 0.3, away = A.splint ? 1 - sstep(0.2, 1.7, t) : 1 - p.splint; [...brace, hand, tip].forEach(m => { m.visible = sp; });
        if (sp) { ring.position.copy(Z).multiplyScalar(4.5 * away).addScaledVector(Y, 1.2 * away); plate.position.copy(ring.position); brace[2].visible = A.splint ? t > 1.9 : p.splint > 0.9; const P = new Poly(alongFinger(k, D, flex, { from: [1, 2.6], to: [3, k.seg(D, 3).L - 0.35], y: () => 0.08 })); tip.set(P, s => { const w = lerp(0.96, 0.62, s / P.len) * Math.sqrt(clamp01((P.len + 0.02 - s) / 0.35)); return [w, w * 0.94]; }, X, plain(skinC)); }
      },
    };
  },
};
