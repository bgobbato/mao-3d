// Fratura do rádio distal: textos + 3D (clean-room).
import * as THREE from 'three';
import { ball, cycle, glass, lerp, pulse, scalpel, sstep, v, type Kit } from './kit';
import { DECISION, type Pathology, type View } from './types';
import { arrow, castSaw, driver, kwire, piece, plane, plaster, plateScrew, retractor, setFrac, setHand, setSoft, skinShell, softU, stepper, still, volarPlate, type Frac, type Hole } from './hardware';

/** perfil (lado do polegar): mostra a inclinação para o dorso e o encurtamento */
const SIDE: View = { t: [-1, -0.2, -1.4], p: [-25, 3.4, -2.6] };
const OBL: View = { t: [-1.0, 0, -2.2], p: [-9.5, 18.5, -7] };
const PALM: View = { t: [-1.0, 0.2, -2.7], p: [-4.5, 17.5, -5.5] };
const SCREWS: View = { t: [-1.0, -0.2, -2.9], p: [-10.5, 9, -4.6] };
const WIRES: View = { t: [-1.1, -0.4, -1.9], p: [-5, -21, -5] };
const OUTW: View = { t: [-1.0, -0.4, -1.4], p: [-19, -14, -5] };
const CAST: View = { t: [-0.6, 0, -0.2], p: [-21, 17, -6] };
const FUNC: View = { t: [-0.8, 0, 0.9], p: [-31, 6, -4] };
/** traço da fratura (cerca de 1,5 cm acima da articulação) */
const ZF = -2.9;

export const radius: Pathology = {
  id: 'radio', label: 'Fratura do rádio distal',
  base: { gap: 0, tilt: 0, short: 0, art: 0, red: 0, g1: 0, g2: 0, g3: 0, p1: 0, p2: 0, p3: 0, p4: 0, w1: 0, w2: 0, w3: 0, w4: 0 },
  treatStage: 'desviada',
  stages: [
    { id: 'normal', label: 'Normal', resumo: 'O rádio é o osso do antebraço do lado do polegar. A ponta dele, junto ao punho, apoia os ossos do carpo.', sinais: ['Punho alinhado.'], p: {} },
    { id: 'semdesvio', label: 'Sem desvio', resumo: 'Há um traço de fratura, mas o osso mantém o alinhamento.', sinais: ['Dor e inchaço após queda.', 'Dificuldade para mexer o punho.'], p: { gap: 0.07, red: 0.7 } },
    { id: 'desviada', label: 'Desviada para o dorso', resumo: 'O pedaço da ponta inclina para trás e o rádio encurta, o que pode deformar o punho (aspecto de "dorso de garfo"). É o padrão conhecido como fratura de Colles.', sinais: ['Deformidade visível.', 'Dor intensa e inchaço.', 'Às vezes formigamento nos dedos: avise logo.'], p: { gap: 0.07, tilt: 0.45, short: 0.25, red: 1 } },
    { id: 'articular', label: 'Em vários pedaços, na articulação', resumo: 'O traço entra na articulação e há vários fragmentos. O risco de rigidez e de artrose é maior.', sinais: ['Deformidade e dor intensa.'], p: { gap: 0.09, tilt: 0.45, short: 0.38, art: 1, red: 1 } },
  ],
  treatments: [
    { id: 'gesso', label: 'Redução e gesso', kind: 'conservador', resumo: 'O osso é recolocado no lugar sem corte (quando necessário) e imobilizado. Considerado em fraturas estáveis.', recuperacao: 'Gesso ou órtese por cerca de 6 semanas, com radiografias nas primeiras semanas, pois a fratura pode sair do lugar. Recuperação de força em 3 a 6 meses ou mais. ' + DECISION, steps: [
      { t: 'Redução', x: 'Com anestesia local ou sedação, o médico traciona a mão para recuperar o comprimento e depois empurra o pedaço de volta ao alinhamento. A sombra azul mostra a posição normal.', p: { g1: 1 }, view: SIDE },
      { t: 'Imobilização', x: 'Uma camada de algodão protege a pele e o gesso é enrolado por cima. Ele mantém a posição enquanto o osso une. Mexa os dedos desde cedo.', p: { g2: 1 }, view: CAST },
      { t: 'Consolidação e reabilitação', x: 'Com o osso unido, o gesso é aberto e retirado. A fisioterapia trabalha movimento e força. Pode sobrar alguma perda de movimento.', p: { g3: 1 }, view: FUNC },
    ] },
    { id: 'placa', label: 'Placa e parafusos', kind: 'cirurgia', resumo: 'Placa colocada na face da palma do rádio, presa com parafusos, para manter o alinhamento.', recuperacao: 'Movimento orientado nas primeiras semanas; consolidação em cerca de 6 a 12 semanas; recuperação total pode levar 6 a 12 meses. Há riscos, como infecção, irritação de tendões e necessidade de retirar o material. ' + DECISION, steps: [
      { t: 'Incisão e redução', x: 'Pelo lado da palma, o cirurgião abre a pele, expõe o osso e alinha os pedaços.', p: { p1: 1 }, view: OBL },
      { t: 'Posicionar a placa', x: 'A placa é apoiada sobre o osso: a haste no pedaço firme e a parte larga na ponta, antes da borda da articulação.', p: { p2: 1 }, view: PALM },
      { t: 'Parafusos', x: 'Os parafusos entram um a um. Os da ponta sustentam a superfície articular por baixo, sem entrar na articulação; os da haste atravessam os dois lados do osso.', p: { p3: 1 }, view: SCREWS },
      { t: 'Fechamento e movimento', x: 'A pele é fechada. A placa mantém o alinhamento e os movimentos do punho começam conforme orientação.', p: { p4: 1 }, view: FUNC },
    ] },
    { id: 'fios', label: 'Fios metálicos e gesso', kind: 'cirurgia', resumo: 'Fios atravessam a pele e o osso para segurar o pedaço, com gesso por cima. Indicado em casos selecionados.', recuperacao: 'Fios e gesso por cerca de 4 a 6 semanas; depois, fisioterapia. Há risco de infecção no trajeto do fio e de irritação de nervo ou tendão. ' + DECISION, steps: [
      { t: 'Redução', x: 'Com anestesia e radiografia na sala, o pedaço é tracionado e reposicionado, sem abrir a pele.', p: { w1: 1 }, view: SIDE },
      { t: 'Passagem dos fios', x: 'Um fio entra pelo estiloide, do lado do polegar. O outro entra pelo canto de trás, do lado do dedo mínimo. Eles se cruzam acima da fratura e se apoiam no osso firme do lado oposto. As pontas são dobradas e cortadas por fora da pele.', p: { w2: 1 }, view: WIRES },
      { t: 'Gesso', x: 'O gesso protege o conjunto até a retirada dos fios no consultório.', p: { w3: 1 }, view: CAST },
      { t: 'Retirada e movimento', x: 'Com o osso unido, o gesso é aberto, os fios são puxados para fora e começa a recuperação do movimento.', p: { w4: 1 }, view: OUTW },
    ] },
  ],
  view: SIDE,
  info: {
    frag_d: { title: 'Fragmento distal do rádio', text: 'Pedaço da ponta do rádio, junto ao punho.' },
    frag_p: { title: 'Corpo do rádio', text: 'Parte firme do osso, onde a fratura se apoia.' },
    placa: { title: 'Placa volar', text: 'Placa metálica na face da palma do rádio.' },
  },
  labels: [{ key: 'f', text: 'Traço da fratura', at: () => v(-2.3, -0.6, ZF) }, { key: 'r', text: 'Rádio', at: () => v(-1.6, 0.1, -4.4) }],
  build(k) {
    k.hideSoft(); k.ghost(k.bones('metacarpos')[0], 0.2); // o polegar não encobre o perfil do punho
    const orig = k.bones('radio')[0], geo = orig.geometry; k.hide(orig);
    const c1 = v(-1.1, -0.5, ZF), n1 = v(0, 0, 1), c2 = v(-1.15, -0.5, -2.0), n2 = v(1, 0, 0.12).normalize();
    const cut = (s: 1 | -1) => plane(c1, n1, s), D = cut(1), S = cut(-1), Da = cut(1), Db = cut(1), Ca = cut(1), Cb = cut(-1), G = cut(1);
    const shaft = piece(geo, [S], false), whole = piece(geo, [D], false), radial = piece(geo, [Da, plane(c2, n2, -1)], false), ulnar = piece(geo, [Db, plane(c2, n2, 1)], false), callus = piece(geo, [Ca, Cb], false), normal = piece(geo, [G], false);
    const dist = new THREE.Group(); dist.add(whole, radial, ulnar); k.root.add(shaft, dist, callus, normal);
    whole.outer.userData.key = radial.outer.userData.key = ulnar.outer.userData.key = 'frag_d'; shaft.outer.userData.key = 'frag_p';
    const ulna = still_(k); k.root.add(ulna); const teal = new THREE.Color(0x2aa0b4), white = new THREE.Color(0xffffff);

    // ---- medidas no osso ----
    const probe = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster();
    const far = (o: THREE.Vector3, d: THREE.Vector3) => { rc.set(o, d.clone().normalize()); const h = rc.intersectObject(probe, false); return h.length ? h[h.length - 1].distance : 0; };
    const bed = boneBed(geo);

    // ---- placa volar ----
    const T = 0.19, holes = HOLES, plate = volarPlate({ head: HEAD, shaft: [-1.1, -5.22, -2.6, 0.36], holes, T, bed }); plate.body.userData.key = 'placa'; k.root.add(plate);
    const screws = holes.map((h, i) => {
      const d = (h.dist ? v(0, -1, DIST_TILT) : v(0, -1, 0)).normalize(), a = v(h.x, bed(h.x, h.z) + T - 0.015, h.z), L = far(a, d) + (h.dist ? -0.2 : 0.07), s = plateScrew(L); k.root.add(s); return { s, a, d, i };
    });
    const order = [...screws.filter(s => holes[s.i].slot), ...screws.filter(s => holes[s.i].dist), ...screws.filter(s => !holes[s.i].dist && !holes[s.i].slot)];
    const key = driver('chave'); k.root.add(key);

    // ---- pele, incisão e afastadores ----
    const U = softU(), cx = -1.45, cz = -3.15, skin = skinShell(k, U, { c: v(cx, k.skinTop(cx, cz), cz), n: v(0, 1, 0), u: v(0, 0, 1) }); k.root.add(skin);
    const knife = scalpel(v(-0.25, 1, -0.7)), ret = [retractor(), retractor()]; k.root.add(knife, ...ret);

    // ---- fios cruzados ----
    const skinMesh = new THREE.Mesh(skin.geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));
    const wires = WIRE.map(([a, b, hd]) => {
      const A = v(...a), d = v(...b).sub(A).normalize(), B = A.clone().addScaledVector(d, far(A, d) + 0.12), out = d.clone().negate(); rc.set(A, out);
      const h = rc.intersectObject(skinMesh, false), exit = A.clone().addScaledVector(out, h.length ? h[h.length - 1].distance : 1.5), w = kwire(0.065); k.root.add(w);
      return { w, B, out, hd: v(...hd).normalize(), toSkin: B.distanceTo(exit), exit };
    });
    const drill = driver('mandril'); k.root.add(drill);

    const cast = plaster(k, U, { zMax: 2.7, thumb: false, bumps: [] }), castW = plaster(k, U, { zMax: 2.7, thumb: false, bumps: wires.map(w => w.exit) }), saw = castSaw(); k.root.add(cast, castW, saw);
    const pull = arrow(), push = arrow(0xbe7a35), halo = ball(glass(0xff3a22, 0.2), 1.3, [1.15, 0.75, 0.4]); k.root.add(pull, push, halo);
    halo.position.set(-1.1, -0.5, ZF); const step = stepper(['g1', 'g2', 'g3', 'p1', 'p2', 'p3', 'p4', 'w1', 'w2', 'w3', 'w4']);
    still(k.root);

    return {
      update(p, t) {
        const s = step(p), q = (a: number, b: number) => sstep(a, b, t), closed = s === 'g1' || s === 'w1';
        // desvio: some na redução
        let red = 0, hit = 1; if (!s) hit = q(0.5, 0.9);
        let trac = 0; if (closed) { trac = q(0.8, 2.2); red = q(2.1, 3.6); } else if (s === 'p1') { trac = q(2.0, 3.0); red = q(2.8, 4.2); } else if (s) { trac = red = 1; }
        const rest = s[0] === 'g' ? 0.08 : 0, off = lerp(1, rest, red) * hit, len = lerp(1, rest, trac) * hit; // no gesso pode restar pequeno desvio
        const F: Frac = { z: ZF, tilt: p.tilt * off, dors: p.tilt * 0.4 * off, short: p.short * len - (closed || s === 'p1' ? 0.1 * trac * (1 - red) : 0) };
        const func = s === 'g3' ? 3.4 : s === 'p4' ? 2.4 : s === 'w4' ? 5 : 1e9, u = Math.max(0, t - func), bend = u ? 0.5 * Math.sin(u * 1.5) * sstep(0, 0.8, u) : 0;
        setFrac(dist, F); setHand(F, bend); setSoft(U, F, bend);

        // traço, separação articular e consolidação
        const heal = s === 'g3' || s === 'w4' ? 1 : s === 'p4' ? q(0.5, 2.2) : s === 'g2' || s === 'w3' ? q(5, 7) * 0.6 : 0;
        const gap = p.gap * hit * (s ? 0.75 : 1), a = p.art * hit * (1 - red); for (const P of [D, Da, Db, Ca, Cb, S]) P.off.value = gap / 2 * (P === S || P === Ca ? -1 : 1);
        ulnar.position.set(0.13 * a, -0.05 * a, -0.24 * a); radial.position.set(-0.07 * a, 0, 0.03 * a);
        const see = s === 'p3' ? lerp(1, 0.36, q(0, 0.8)) : s === 'p4' ? 0.42 : s === 'w2' ? lerp(1, 0.32, q(0, 0.7)) : s === 'w3' || s === 'w4' ? (s === 'w4' ? lerp(0.32, 1, q(4.2, 5)) : 0.32) : 1;
        const split = p.art * hit > 0.02 && heal < 0.99; const cop = see > 0.95 ? 1 : see * 0.6 * (1 - heal); whole.look(split ? 0 : see, white, cop); radial.look(split ? see : 0, white, split ? cop : 0); ulnar.look(split ? see : 0, white, split ? cop : 0); shaft.look(see, white, cop);
        callus.look(gap > 0.004 && heal > 0.02 ? heal * see : 0, white, 0);
        const ref = (s ? (closed ? 1 : 0) : 1) * (1 - red) * Math.min(1, p.tilt * 3) * (s ? 1 : q(1.2, 2.2)); normal.look(0.24 * ref, teal, 0);

        const uo = !s || closed || s === 'g3' || s === 'p4' ? 0.22 : s === 'p3' ? lerp(1, 0.3, q(0, 0.8)) : 1; ulna.material.opacity = uo; ulna.material.depthWrite = uo > 0.95;

        // forças da redução
        const pt = closed ? q(0.3, 0.7) * (1 - q(3.4, 4)) : 0; pull.set(v(-0.6, -1.2 - 1.1 * p.tilt * off, 3.4 + 0.35 * trac), v(0, -Math.sin(F.tilt), Math.cos(F.tilt)), 1.3, pt);
        push.set(v(-1.4, -3.9 + 0.7 * red, -1.9), v(0, 1, 0), 0.9, closed ? q(1.8, 2.3) * (1 - q(3.7, 4.2)) : 0);

        // pele e incisão
        const op = s === 'p1' ? q(1.0, 2.0) : s === 'p2' || s === 'p3' ? 1 : s === 'p4' ? 1 - q(0.2, 1.4) : 0, incised = s === 'p1' ? q(0.1, 1.0) : 1;
        const showCast = s === 'g2' || s === 'w3', off_ = s === 'g3' || s === 'w4', castGone = off_ ? q(1.7, 2.4) : 0;
        if (s === 'p3') skin.set(0.08, 2.35, 1.3 * (1 - q(0.1, 0.5)), 0, 0);
        else if (s[0] === 'p') skin.set(0.13, 2.35 * incised, Math.max(0.03, 1.3 * op), s === 'p4' ? q(1, 1.6) : 0, s === 'p4' ? lerp(0.6, 0, q(1.4, 2.4)) : 0.6);
        else skin.set(showCast ? 0.13 * (1 - q(1.6, 2.4)) : off_ ? 0.16 * castGone : 0.16);
        knife.visible = s === 'p1' && t < 1.25; if (knife.visible) { const z = cz + 2.35 * (2 * incised - 1); knife.position.set(cx, k.skinTop(cx, z) - 0.12 + q(1, 1.25) * 1.5, z); }
        ret.forEach((r, i) => { const d = i ? 1 : -1; r.set(v(cx + d * (0.1 + 1.15 * op), 1.95, cz), d as 1 | -1, op > 0.3 && s !== 'p4' && s !== 'p3'); });

        // placa e parafusos
        plate.visible = s === 'p2' || s === 'p3' || s === 'p4'; const land = s === 'p2' ? q(0.3, 2.6) : 1; plate.position.set(0, 3.4 * (1 - land) ** 1.5, -0.9 * (1 - land)); plate.rotation.set(0.35 * (1 - land), 0, 0);
        key.visible = false;
        order.forEach((w, i) => {
          const t0 = 0.7 + i * 0.46, f = s === 'p4' ? 1 : s === 'p3' ? clamp01((t - t0) / 0.75) : 0; w.s.visible = f > 0;
          if (!f) return; const e = 1 - (1 - f) ** 1.6, back = (1 - e) * 2.1, at = w.a.clone().addScaledVector(w.d, -back), turn = -back * 22; w.s.set(at, w.d, turn);
          if (f > 0 && f < 1) key.set(at, w.d.clone().negate(), -turn);
        });

        // fios: broca, dobra, corte e retirada
        drill.visible = false;
        wires.forEach((w, i) => {
          const t0 = 0.6 + i * 3, on = s === 'w2' ? t > t0 - 0.3 : s === 'w3' || (s === 'w4' && t < 3.2 + i * 0.8 + 0.7); w.w.visible = on; if (!on) return;
          const f = s === 'w2' ? clamp01((t - t0) / 1.9) : 1, ex = s === 'w4' ? sstep(3 + i * 0.8, 3.7 + i * 0.8, t) : 0, back = (1 - f) * (w.toSkin + 0.25) + ex * (w.toSkin + 1.5), tip = w.B.clone().addScaledVector(w.out, back), L = w.toSkin + 2.5, turn = f * 40;
          if (s === 'w2' && t < t0 + 2.3) { w.w.set(tip, w.out, L, turn); const l = L - 0.9 + 1.6 * sstep(1.95, 2.3, t - t0); drill.set(tip.clone().addScaledVector(w.out, l), w.out, -turn, true); }
          else w.w.set(tip, w.out, L, 0, { at: w.toSkin + 0.22, dir: w.hd, len: 0.5, k: s === 'w2' ? sstep(t0 + 2.35, t0 + 2.8, t) : 1 });
        });

        // gesso
        const xray = lerp(1, 0.3, q(5, 6)), use = s[0] === 'w' ? castW : cast, other = use === cast ? castW : cast; other.set(0, 0, 0);
        if (showCast) use.set(q(0.2, 1.9), q(2.1, 4.6), xray); else if (off_) use.set(1, 1, 1 - q(1.9, 2.5), q(1.3, 2.4), q(0.1, 1.2)); else use.set(0, 0, 0);
        saw.visible = off_ && t < 1.4; if (saw.visible) { const f = q(0.1, 1.2); saw.position.set(-3.35, 0.3, lerp(-4.9, 2.4, f)); saw.rotation.set(Math.sin(t * 60) * 0.12, 0, Math.PI / 2); }

        // dedos: mexer dentro do gesso
        const fl = showCast ? cycle(Math.max(0, t - 5.4), 3.2) : 0; for (const d of [2, 3, 4, 5] as const) if (fl > 0.001) k.finger(d, [9 + 50 * fl, 12 + 62 * fl, 6 + 36 * fl]); else k.finger(d);
        halo.visible = !s && p.red > 0.05; (halo.material as THREE.MeshStandardMaterial).opacity = p.red * hit * (0.05 + 0.1 * pulse(t));
      },
    };
  },
};

/** ulna própria: fica parada e pode ficar translúcida nas vistas de perfil */
function still_(k: Kit) {
  const o = k.bones('ulna')[0]; k.hide(o); return new THREE.Mesh(o.geometry, new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.66, transparent: true }));
}
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** contorno da cabeça da placa: fica antes da borda palmar da articulação (linha divisória) */
const HEAD: [number, number][] = [[-2.12, -1.95], [-1.5, -1.89], [-0.9, -1.93], [-0.05, -2.13], [-0.02, -2.36], [-0.62, -2.78], [-1.55, -2.78], [-2.08, -2.42]];
const DIST_TILT = 0.13;
const HOLES: (Hole & { dist?: boolean })[] = [
  { x: -2.02, z: -2.03, r: 0.135, dist: true }, { x: -1.4, z: -1.96, r: 0.135, dist: true }, { x: -0.77, z: -2.05, r: 0.135, dist: true }, { x: -0.16, z: -2.21, r: 0.135, dist: true },
  { x: -1.72, z: -2.35, r: 0.135, dist: true }, { x: -1.08, z: -2.37, r: 0.135, dist: true }, { x: -0.48, z: -2.46, r: 0.135, dist: true },
  { x: -1.1, z: -3.38, r: 0.145 }, { x: -1.1, z: -3.95, r: 0.145, slot: 0.13 }, { x: -1.1, z: -4.5, r: 0.145 }, { x: -1.1, z: -4.93, r: 0.145 },
];
/** [entrada, ponto de mira, direção da ponta dobrada] */
const WIRE: [[number, number, number], [number, number, number], [number, number, number]][] = [
  [[-2.62, -0.36, -1.0], [-0.35, -0.5, -4.5], [-0.35, 0.1, -1]],
  [[0.2, -1.05, -1.95], [-1.9, -0.38, -4.35], [0.5, -0.1, -1]],
];
/** leito palmar do rádio, suavizado: a placa segue esta superfície */
function boneBed(geo: THREE.BufferGeometry) {
  const X0 = -3, Z0 = -5.6, h = 0.1, NX = 45, NZ = 48, P = geo.attributes.position, N = geo.attributes.normal; let g = new Float32Array(NX * NZ), w = new Float32Array(NX * NZ);
  for (let i = 0; i < P.count; i++) {
    if (N.getY(i) < 0.35) continue; const x = (P.getX(i) - X0) / h, z = (P.getZ(i) - Z0) / h;
    for (let a = Math.floor(x) - 1; a <= x + 2; a++) for (let b = Math.floor(z) - 1; b <= z + 2; b++) { if (a < 0 || b < 0 || a >= NX || b >= NZ) continue; const e = Math.exp(-((a - x) ** 2 + (b - z) ** 2) * 1.6); g[a + b * NX] += e * P.getY(i); w[a + b * NX] += e; }
  }
  for (let i = 0; i < g.length; i++) if (w[i] > 0.02) { g[i] /= w[i]; w[i] = 1; } else w[i] = 0;
  // fora do osso: continua a partir dos vizinhos
  for (let it = 0; it < 30; it++) { const G = g.slice(), W = w.slice(); for (let b = 0; b < NZ; b++) for (let a = 0; a < NX; a++) { if (w[a + b * NX]) continue; let s = 0, n = 0; for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = a + i, r = b + j; if (q >= 0 && r >= 0 && q < NX && r < NZ && w[q + r * NX]) { s += g[q + r * NX]; n++; } } if (n) { G[a + b * NX] = s / n - 0.03; W[a + b * NX] = 1; } } g = G; w = W; }
  return (x: number, z: number) => { const a = Math.min(NX - 1.001, Math.max(0, (x - X0) / h)), b = Math.min(NZ - 1.001, Math.max(0, (z - Z0) / h)), i = Math.floor(a), j = Math.floor(b), f = a - i, e = b - j, q = (m: number, n: number) => g[m + n * NX]; return lerp(lerp(q(i, j), q(i + 1, j), f), lerp(q(i, j + 1), q(i + 1, j + 1), f), e) + 0.012; };
}
