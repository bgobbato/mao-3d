// Fratura do escafoide: textos + 3D (clean-room).
import * as THREE from 'three';
import { ball, cycle, glass, lerp, mat, pivot, pulse, scalpel, sstep, v } from './kit';
import { DECISION, type Pathology, type View } from './types';
import { NOFRAC, PITCH, arrow, castSaw, driver, headless, kwire, piece, plane, plaster, setHand, setSoft, skinShell, softU, steel, stepper, still } from './hardware';

const VIEW: View = { t: [-1.6, 0, 0], p: [-9.5, 17, -4] };
/** vista perpendicular ao eixo longo do escafoide */
const AXIS: View = { t: [-2.0, 0.2, 0.6], p: [-4.5, 10.6, -7.6] };
const CAST: View = { t: [-1.3, 0.2, 1.0], p: [-19, 23, -6] };
const MOVE: View = { t: [-1.4, 0, 0.3], p: [-10.6, 12.2, -8.6] };
/** eixo longo: do polo distal (entrada) ao polo proximal; medido na malha do osso */
const DISTAL = v(-2.48, 0.71, 0.63), PROX = v(-1.09, -1.05, -1.2), LEN = DISTAL.distanceTo(PROX), IN = PROX.clone().sub(DISTAL).normalize(), OUT = IN.clone().negate();
/** cintura e plano da fratura, perpendicular ao eixo */
const P = DISTAL.clone().addScaledVector(IN, 1.45), N = OUT.clone();
/** parafuso: comprimento e profundidade da ponta de entrada (as duas pontas ficam dentro do osso) */
const SCREW_L = 2.1, SUNK = 0.4;

export const scaphoid: Pathology = {
  id: 'escafoide', label: 'Fratura do escafoide',
  base: { gap: 0, rec: 0, disp: 0, nec: 0, red: 0, c1: 0, c2: 0, c3: 0, s1: 0, s2: 0, s3: 0, s4: 0, s5: 0, e1: 0, e2: 0, e3: 0, e4: 0 },
  treatStage: 'desviada',
  stages: [
    { id: 'normal', label: 'Normal', resumo: 'O escafoide é um osso pequeno do punho, do lado do polegar, que liga as duas fileiras do carpo. Recebe sangue principalmente pela parte mais distante do antebraço.', sinais: ['Sem dor.'], p: {} },
    { id: 'semdesvio', label: 'Fratura sem desvio', resumo: 'O osso se quebra, em geral na parte do meio (cintura), após queda sobre a mão, mas os pedaços continuam alinhados. A primeira radiografia pode não mostrar.', sinais: ['Dor na base do polegar, na chamada tabaqueira anatômica.', 'Inchaço discreto; pode parecer só uma torção.'], p: { gap: 0.1, red: 0.7 } },
    { id: 'desviada', label: 'Fratura com desvio', resumo: 'Os pedaços se afastam ou rodam. Isso diminui o contato entre eles e dificulta a consolidação.', sinais: ['Dor e perda de força.', 'Dor ao apoiar a mão.'], p: { gap: 0.15, disp: 1, red: 1 } },
    { id: 'pseudo', label: 'Não consolidou (pseudartrose)', resumo: 'Depois de meses, o osso não uniu. O pedaço mais próximo do antebraço pode sofrer falta de sangue (necrose) e, com o tempo, o punho pode desenvolver artrose.', sinais: ['Dor ao esforço que persiste.', 'Perda de movimento.'], p: { rec: 0.09, disp: 0.65, nec: 1, red: 0.5 } },
  ],
  treatments: [
    { id: 'gesso', label: 'Imobilização com gesso', kind: 'conservador', resumo: 'Gesso ou órtese incluindo o polegar, considerado principalmente em fraturas sem desvio.', recuperacao: 'Em geral 8 a 12 semanas de imobilização, às vezes mais, com radiografias ou tomografia de controle. Depois, fisioterapia. Há chance de não consolidar. ' + DECISION, steps: [
      { t: 'Gesso com o polegar', x: 'Uma camada de algodão protege a pele e o gesso é enrolado por cima, incluindo a base do polegar, para os pedaços não se moverem.', p: { c1: 1, disp: 0 }, view: CAST },
      { t: 'Consolidação', x: 'O osso vai unindo ao longo de semanas. O controle é feito por imagem.', p: { c2: 1, disp: 0 }, view: AXIS },
      { t: 'Retirada e reabilitação', x: 'Confirmada a união, retira-se o gesso e começa a recuperação do movimento e da força.', p: { c3: 1, disp: 0 }, view: CAST },
    ] },
    { id: 'parafuso', label: 'Fixação com parafuso', kind: 'cirurgia', resumo: 'Um parafuso sem cabeça fica dentro do osso, comprimindo os pedaços. Pode ser feito por pequena incisão ou aberto.', recuperacao: 'Imobilização por 2 a 6 semanas, conforme o caso; consolidação em cerca de 2 a 4 meses; esforço e esporte depois de confirmada por imagem. Há riscos, como infecção, não consolidação e incômodo do material. ' + DECISION, steps: [
      { t: 'Alinhar os pedaços', x: 'Com anestesia e radiografia na sala, os pedaços são reposicionados. A fresta entre eles é o traço da fratura. Faz-se um pequeno corte na pele.', p: { s1: 1 }, view: AXIS },
      { t: 'Fio-guia', x: 'Um fio fino entra pelo polo mais distante e segue o eixo mais longo do escafoide, atravessando o traço da fratura.', p: { s2: 1 }, view: AXIS },
      { t: 'Passar o parafuso', x: 'O parafuso é oco e desliza sobre o fio. Ele avança girando pelo mesmo caminho e passa para o outro pedaço.', p: { s3: 1 }, view: AXIS },
      { t: 'Compressão', x: 'Nas últimas voltas, as roscas das duas pontas aproximam os pedaços e a fresta fecha. O parafuso fica inteiro por dentro do osso e o fio é retirado.', p: { s4: 1 }, view: AXIS },
      { t: 'Consolidação e movimento', x: 'O osso une ao longo de semanas, com controle por imagem. O movimento do punho é retomado conforme orientação.', p: { s5: 1 }, view: MOVE },
    ] },
    { id: 'enxerto', label: 'Enxerto ósseo e fixação', kind: 'cirurgia', resumo: 'Usada quando o osso não consolidou: limpa-se a falha, coloca-se enxerto (do rádio ou da bacia, às vezes com vaso) e fixa-se.', recuperacao: 'Imobilização por 6 a 12 semanas e recuperação de 4 a 6 meses ou mais. A consolidação pode não ocorrer. ' + DECISION, steps: [
      { t: 'Limpeza da falha', x: 'O tecido fibroso entre os pedaços é retirado até osso com aspecto saudável.', p: { e1: 1, rec: 0.09, gap: 0, nec: 0.6 }, view: AXIS },
      { t: 'Enxerto ósseo', x: 'O enxerto preenche o espaço e devolve o formato do escafoide.', p: { e2: 1, rec: 0.09, gap: 0, nec: 0.5 }, view: AXIS },
      { t: 'Fixação', x: 'Parafuso ou fios seguram o conjunto enquanto o osso tenta unir. Aqui, o exemplo com parafuso.', p: { e3: 1, rec: 0.09, gap: 0, nec: 0.4 }, view: AXIS },
      { t: 'Acompanhamento e movimento', x: 'A união é acompanhada por imagem. Quando o médico libera, o punho volta a se mover aos poucos.', p: { e4: 1, rec: 0.09, gap: 0, nec: 0.25 }, view: MOVE },
    ] },
  ],
  view: VIEW,
  info: {
    frag_d: { title: 'Escafoide: parte distal', text: 'Pedaço próximo à base do polegar. Costuma ter boa circulação.' },
    frag_p: { title: 'Escafoide: parte proximal', text: 'Pedaço próximo ao rádio. Recebe pouco sangue e pode sofrer necrose.' },
  },
  labels: [
    { key: 'd', text: 'Parte distal', at: () => v(-2.4, 0.5, 0.6) }, { key: 'p', text: 'Parte proximal', at: () => v(-1.0, 0.1, -1.1) }, { key: 'r', text: 'Rádio', at: () => v(-1.2, 0.3, -2.6) },
  ],
  build(k) {
    k.hideSoft();
    const orig = k.bones('escafoide')[0], geo = orig.geometry; k.hide(orig);
    const pD = plane(P, N, 1), pP = plane(P, N, -1), sD = plane(P, N, 1), sP = plane(P, N, -1), dist = piece(geo, [pD], true), prox = piece(geo, [pP], true), slab = piece(geo, [sD, sP], true);
    dist.outer.userData.key = 'frag_d'; prox.outer.userData.key = 'frag_p'; const bones = new THREE.Group(); bones.add(dist, prox, slab); k.root.add(bones);
    // rádio próprio, parado e translúcido: o punho se move sobre ele
    const rad = k.bones('radio')[0]; k.hide(rad); const radius = new THREE.Mesh(rad.geometry, mat(0xffffff, 0.66, { vertexColors: true, transparent: true })); k.root.add(radius);
    const near = ['semilunar', 'trapezio', 'trapezoide', 'capitato'].flatMap(q => k.bones(q)), mc1 = k.bones('metacarpos')[0];

    const screw = headless(SCREW_L), wire = kwire(0.04), drill = driver('mandril'), key = driver('chave'); k.root.add(screw, wire, drill, key);
    const U = softU(), entry = DISTAL.clone(); while (entry.y < k.skinTop(entry.x, entry.z)) entry.addScaledVector(OUT, 0.02);
    const small = entry.clone(), wideAt = v(-2.2, k.skinTop(-2.2, -0.5), -0.5);
    const skin = skinShell(k, U, { c: entry, n: v(-0.45, 0.89, 0).normalize(), u: v(0, 0, 1) }), cast = plaster(k, U, { zMax: 2.7, thumb: true }), saw = castSaw(), knife = scalpel(v(-0.5, 1, 0.3)); k.root.add(skin, cast, saw, knife);
    const pull = arrow(), halo = ball(glass(0xff3a22, 0.25), 0.85); halo.position.copy(P); k.root.add(pull, halo);
    // cureta e bloco de enxerto
    const curette = new THREE.Group(), cs = steel(), loop = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 10, 24), cs), stem = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 1.8, 14), cs), grip = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 1.8, 16), mat(0x2b6b78, 0.45)); stem.position.y = 1.03; grip.position.y = 2.8; curette.add(loop, stem, grip); k.root.add(curette);
    const side = v(-0.62, 0.78, 0).addScaledVector(N, -v(-0.62, 0.78, 0).dot(N)).normalize(); curette.quaternion.setFromUnitVectors(v(0, 1, 0), side);
    still(bones); still(radius); still(skin); still(cast);
    const white = new THREE.Color(0xffffff), dead = new THREE.Color(0xb3a78f), fib = new THREE.Color(0x9c6a63), graftC = new THREE.Color(0xe0a765), tone = new THREE.Color(), c2 = new THREE.Color();
    const step = stepper(['c1', 'c2', 'c3', 's1', 's2', 's3', 's4', 's5', 'e1', 'e2', 'e3', 'e4']);

    return {
      update(p, t) {
        const s = step(p), q = (a: number, b: number) => sstep(a, b, t), g = s[0] ?? '', hit = s ? 1 : q(0.5, 0.8);
        const func = s === 's5' ? 2.8 : s === 'e4' ? 2.8 : s === 'c3' ? 3 : 1e9, u = Math.max(0, t - func), bend = u ? 0.45 * Math.sin(u * 1.5) * sstep(0, 0.8, u) : 0; setHand(NOFRAC, bend); setSoft(U, NOFRAC, bend);
        // posição dos fragmentos
        const al = s === 's1' ? 1 - q(1, 2.8) : s === 'e1' ? 1 - 0.75 * q(3.2, 4.4) : s === 'e2' ? 0.25 * (1 - q(0.3, 1.4)) : s ? 0 : 1, d = p.disp * hit * al, wob = !s && p.disp > 0.3 ? 0.03 * Math.sin(t * 2.2) * hit : 0;
        const comp = s === 's4' ? q(0.6, 2.8) : s === 's5' ? 1 : 0, gap = lerp(p.gap * hit, -2 * p.rec, comp);
        pivot(dist, P, N.clone().multiplyScalar(gap / 2).add(v(-0.06 * d, 0.2 * d + wob, 0)), new THREE.Euler(0.3 * d, 0.08 * d, wob)); pivot(prox, P, N.clone().multiplyScalar(-gap / 2), new THREE.Euler(-0.12 * d, 0, 0));
        const rec = g === 'e' ? (s === 'e1' ? lerp(p.rec, 0.17, q(1.2, 3.6)) : 0.17) : p.rec * hit; pD.off.value = rec; pP.off.value = -rec;

        // entre os pedaços: tecido fibroso, enxerto ou osso novo
        const heal = s === 'c2' ? q(0.8, 4.2) : s === 'c3' || s === 'e4' ? 1 : 0, wall = rec + (heal ? Math.max(0, gap) / 2 + 0.02 : 0); sD.off.value = -wall; sP.off.value = wall;
        let so = 0, sc = 1; slab.position.set(0, 0, 0);
        const graftIn = s === 'e2' ? q(1.4, 3.4) : 1;
        if (s === 'c2' || s === 'c3') { so = gap + rec > 0.004 ? heal : 0; tone.copy(white); }
        else if (g === 'e' && s !== 'e1') { so = s === 'e2' ? q(1.2, 1.5) : 1; tone.copy(graftC).lerp(white, s === 'e4' ? q(0.3, 2.4) : 0); slab.position.copy(side).multiplyScalar(1.9 * (1 - graftIn)); }
        else if (p.rec > 0.01) { const gone = s === 'e1' ? q(1.2, 3.6) : comp; so = 1 - gone; sc = 0.93 - 0.35 * gone; tone.copy(fib); }
        slab.scale.setScalar(sc); if (sc !== 1) slab.position.add(P.clone().multiplyScalar(1 - sc));

        // transparência: vizinhos somem quando atrapalham; escafoide deixa ver o metal
        const op = s === 's1' ? q(2.2, 3) * 0.35 : s === 's2' ? 0.35 + 0.65 * q(0, 0.6) : s === 's3' || s === 's4' ? 1 : s === 's5' ? 1 - 0.45 * q(1, 2.6) : s === 'e3' ? q(0, 0.6) : s === 'e4' ? 1 - 0.45 * q(1, 2.6) : 0, see = 1 - 0.6 * op;
        const nec = p.nec, capO = (see < 0.95 ? see * 0.75 : 1) * (1 - (s === 's5' || s === 'e4' ? q(0.4, 1.8) : sstep(0.6, 1, heal))); dist.look(see, white, capO); c2.copy(white).lerp(dead, nec); prox.look(see, c2, capO);
        slab.look(so * (see < 0.95 ? Math.min(1, see + 0.12) : 1), tone, g === 'c' || s === 'e4' ? 0 : undefined);
        const open = s === 's1' ? q(0, 0.8) : s === 's5' || s === 'e4' ? 1 - 0.5 * q(0.2, 1.8) : s === 'c1' ? 0 : s === 'c3' ? 1 - q(2, 2.8) : s ? 1 : 0, nb = lerp(!s && p.disp + p.gap + p.rec > 0.01 ? lerp(1, 0.45, hit) : 1, 0.13, open);
        for (const m of near) k.ghost(m, nb); k.ghost(mc1, Math.min(nb, lerp(1, 0.13, open))); const ro = lerp(1, 0.2, open); radius.material.opacity = ro; radius.material.depthWrite = ro > 0.95;

        // tração do polegar para alinhar
        pull.set(v(-3.0, 1.2, 1.7 + 0.25 * q(1, 2.8)), v(-0.45, 0.25, 0.85), 0.7, s === 's1' ? q(0.4, 0.9) * (1 - q(2.8, 3.3)) : 0);

        // pele
        entry.copy(g === 'e' ? wideAt : small); const big = g === 'e', hl = big ? 1.7 : 0.5, cutT = s === 's1' ? q(3.3, 4.1) : s === 'e1' ? q(0.1, 0.8) : 1, wide = s === 's1' ? q(4.1, 4.6) * 0.16 : s === 'e1' ? q(0.7, 1.3) * 0.8 : big ? 0.8 : 0.16, end = s === 's5' || s === 'e4';
        if (g === 's' || big) skin.set(0.1, hl * cutT, cutT < 0.02 ? 0 : end ? 0.03 : Math.max(0.035, wide), end ? q(0.2, 1.2) : 0, end ? 0 : 0.35 * cutT);
        else skin.set(s === 'c1' ? 0.13 * (1 - q(1.6, 2.4)) : s === 'c2' ? 0 : s === 'c3' ? 0.13 * q(1.7, 2.4) : 0.13);
        knife.visible = (s === 's1' && t > 3.2 && t < 4.3) || (s === 'e1' && t < 0.95); if (knife.visible) { const z = entry.z + hl * (2 * cutT - 1); knife.position.set(entry.x, k.skinTop(entry.x, z) - 0.05 + (cutT > 0.99 ? 0.6 : 0), z); }

        // fio-guia e parafuso, sempre no eixo longo
        const e3 = s === 'e3', tipIn = LEN - 0.3, WL = 5.6; let wf = 0, sf = 0, out = 0;
        if (s === 's2') wf = clamp((t - 0.7) / 2.8); else if (s === 's3') { wf = 1; sf = clamp((t - 0.6) / 3.6) * 0.9; } else if (s === 's4') { wf = 1; sf = 0.9 + 0.1 * q(0.6, 2.8); out = q(3.1, 4.2); } else if (s === 's5' || s === 'e4') { sf = 1; out = 1; } else if (e3) { wf = clamp((t - 0.4) / 1.6); sf = clamp((t - 2.2) / 2.6); out = q(5, 5.8); }
        wire.visible = wf > 0 && out < 1; if (wire.visible) { const a = lerp(-1.7, tipIn, wf) - out * 5.5; wire.set(DISTAL.clone().addScaledVector(IN, a), OUT, WL, wf * 34); }
        const running = wf > 0 && wf < 1, dr = s === 's2' ? q(3.5, 4) : e3 ? q(2, 2.25) : 1; drill.visible = running || (dr > 0 && dr < 1); if (drill.visible) drill.set(DISTAL.clone().addScaledVector(IN, lerp(-1.7, tipIn, wf) - WL + 1.3 - dr * 1.6), OUT, -wf * 34);
        screw.visible = sf > 0; if (sf > 0) { const START = -3.0, a = sf < 0.9 ? lerp(START, SUNK - 0.22, sf / 0.9) : lerp(SUNK - 0.22, SUNK, (sf - 0.9) / 0.1), at = DISTAL.clone().addScaledVector(IN, a + Math.max(0, gap) / 2), turn = (a - SUNK) / PITCH * 2.4; screw.set(at, IN, turn);
          const kr = s === 's4' ? q(2.8, 3.1) : e3 ? q(4.8, 5) : 0; key.visible = (s === 's3' || s === 's4' || e3) && kr < 1; if (key.visible) key.set(at.clone().addScaledVector(OUT, kr * 1.5), OUT, -turn); } else key.visible = false;

        // cureta
        curette.visible = s === 'e1' && t > 0.9 && t < 4; if (curette.visible) { const w = q(3.5, 4), a = t * 7; curette.position.copy(P).addScaledVector(side, 0.12 + 0.28 * Math.sin(a) + 1.6 * w + 1.4 * (1 - q(0.9, 1.3))).addScaledVector(v(0.5, 0.4, 0), 0.25 * Math.sin(a * 0.37)); }

        // gesso
        if (s === 'c1') cast.set(q(0.2, 1.9), q(2.1, 5), lerp(1, 0.3, q(5.4, 6.4))); else if (s === 'c2') cast.set(1, 1, 0.12); else if (s === 'c3') cast.set(1, 1, 1 - q(1.9, 2.5), q(1.3, 2.4), q(0.1, 1.2)); else cast.set(0, 0, 0);
        saw.visible = s === 'c3' && t < 1.4; if (saw.visible) { const f = q(0.1, 1.2); saw.position.set(lerp(-3.35, -4.6, sstep(0.5, 1, f)), 0.3, lerp(-4.9, 2.6, f)); saw.rotation.set(Math.sin(t * 60) * 0.12, 0, Math.PI / 2); }
        const fl = s === 'c3' || s === 's5' || s === 'e4' ? cycle(u, 4.2) : 0; if (fl > 0.001) k.finger(1, [8 + 34 * fl, 10 + 40 * fl]); else k.finger(1);
        halo.visible = !s && p.red > 0.05; (halo.material as THREE.MeshStandardMaterial).opacity = p.red * hit * (0.06 + 0.12 * pulse(t));
      },
    };
  },
};
const clamp = (x: number) => Math.min(1, Math.max(0, x));
