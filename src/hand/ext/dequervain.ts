// Tenossinovite de De Quervain: túnel apertado do 1º compartimento, tala, infiltração e liberação do teto (clean-room).
import * as THREE from 'three';
import { buildExtensors, EXT_INFO, RET_Z } from './extensors';
import { cycle, lerp, pulse, sstep, v } from './kit';
import { acts, clamp01, cord, injector, knife, molded, Poly, roof, skinPatch, smooth, type RoofSet } from './release';
import { DECISION, type Pathology, type View } from './types';

const SIDE: View = { t: [-3.0, -0.2, 1.4], p: [-23, -8, -1.5] };
const CLOSE: View = { t: [-3.3, -0.5, -1.45], p: [-15.5, -2.8, -2.6] };
const THUMB: View = { t: [-3.2, 0.1, 2.5], p: [-23.5, -7, -1] };

export const dequervain: Pathology = {
  id: 'dequervain', label: 'De Quervain',
  base: { sw: 0, red: 0, move: 1, cast: 0, open: 0, sk: 0, skO: 0, nv: 0, nrv: 0, aCast: 0, aCalm: 0, aInj: 0, aSkin: 0, aRoof: 0, aFree: 0, aHeal: 0 },
  treatStage: 'intensa',
  stages: [
    { id: 'normal', label: 'Normal', resumo: 'Dois tendões do polegar (abdutor longo e extensor curto) passam por um túnel apertado na borda do punho: o primeiro compartimento dorsal, coberto pelo retináculo dos extensores.', sinais: ['Os tendões deslizam sem dor.'], p: {} },
    { id: 'leve', label: 'Inflamação inicial', resumo: 'A bainha dos tendões incha e o túnel fica apertado. O deslizamento passa a doer.', sinais: ['Dor na borda do punho do lado do polegar.', 'Piora ao segurar o celular, torcer um pano ou pegar uma criança no colo.'], p: { sw: 0.45, red: 0.5 } },
    { id: 'intensa', label: 'Estreitamento acentuado', resumo: 'O teto do túnel e a bainha ficam espessos. Os tendões engrossam antes da passagem estreita e têm dificuldade para deslizar.', sinais: ['Dor ao mexer o polegar ou o punho.', 'Inchaço visível na borda do punho.', 'Às vezes sensação de rangido ou travamento.'], p: { sw: 1, red: 1, move: 0.7 } },
  ],
  treatments: [
    { id: 'conservador', label: 'Tala e medidas clínicas', kind: 'conservador', resumo: 'Repouso relativo do polegar, ajuste de atividades, medicação quando indicada e fisioterapia.', recuperacao: 'Costuma ser avaliado ao longo de cerca de 4 a 8 semanas. ' + DECISION, steps: [
      { t: 'Tala para polegar e punho', x: 'A tala apoia o antebraço, o punho e o polegar e é presa com faixas. Com menos movimento, há menos atrito dos tendões dentro do túnel.', p: { cast: 1, aCast: 1, move: 0 }, view: { t: [-3.0, 0.2, 2.1], p: [-28, -8, 0] } },
      { t: 'Redução gradual da inflamação', x: 'Com menos atrito, o inchaço pode diminuir ao longo de semanas. A resposta varia.', p: { cast: 1, aCalm: 1, move: 0, sw: 0.4, red: 0.3 }, view: { t: [-3.0, 0.2, 2.1], p: [-28, -8, 0] } },
      { t: 'Retorno gradual', x: 'A tala é retirada aos poucos e os movimentos são retomados com orientação. Os sintomas podem voltar.', p: { sw: 0.3, red: 0.2 }, view: THUMB },
    ] },
    { id: 'infiltracao', label: 'Infiltração', kind: 'procedimento', resumo: 'Aplicação de corticoide dentro da bainha do primeiro compartimento.', recuperacao: 'O efeito pode levar dias a semanas e não é igual para todos. Pode haver clareamento ou afinamento da pele no local, entre outros efeitos. ' + DECISION, steps: [
      { t: 'Aplicação na bainha', x: 'Com a pele limpa, uma agulha fina leva a medicação (em azul) para dentro da bainha dos tendões (às vezes com ajuda de ultrassom). O líquido se espalha pelo túnel.', p: { aInj: 1, sk: 1, move: 0 }, view: CLOSE },
      { t: 'Ação da medicação', x: 'A inflamação tende a diminuir nos dias seguintes. Em algumas pessoas é preciso reavaliar.', p: { aCalm: 1, sw: 0.3, red: 0.2 }, view: THUMB },
    ] },
    { id: 'cirurgia', label: 'Liberação cirúrgica', kind: 'cirurgia', resumo: 'Abertura do teto do primeiro compartimento para dar espaço aos tendões.', recuperacao: 'Curativo por cerca de 2 semanas; esforços maiores em geral após 4 a 8 semanas. Há riscos, como irritação de um ramo sensitivo do nervo, cicatriz dolorosa e instabilidade dos tendões. ' + DECISION, steps: [
      { t: 'Pequena incisão', x: 'Com anestesia, faz-se um corte pequeno sobre o local. O ramo sensitivo do nervo radial (em amarelo) é afastado com cuidado e protegido.', p: { aSkin: 1, sk: 1, skO: 1, nv: 1, nrv: 1, move: 0 }, view: CLOSE },
      { t: 'Abertura do túnel', x: 'O teto do primeiro compartimento é aberto no sentido dos tendões e as bordas se afastam. Se houver uma divisória interna, ela também é aberta.', p: { aRoof: 1, sk: 1, skO: 1, nv: 1, nrv: 1, open: 1, move: 0 }, view: CLOSE },
      { t: 'Tendões livres', x: 'Com mais espaço, o inchaço dos tendões tende a diminuir com o tempo. O polegar é movimentado e os tendões deslizam pelo túnel aberto.', p: { aFree: 1, open: 1, nv: 1.7, nrv: 1, sw: 0.25, red: 0.2 }, view: THUMB },
      { t: 'Cicatrização', x: 'A pele é fechada com pontos. O movimento do polegar é iniciado cedo, conforme orientação.', p: { aHeal: 1, nrv: 1, nv: 0.8, open: 0.7, sk: 1, sw: 0.1, red: 0.1, move: 0.6 }, view: { t: [-3.2, 0, 0.6], p: [-19, -6, -1] } },
    ] },
  ],
  view: SIDE,
  info: { ...EXT_INFO, radialsup: { title: 'Ramo superficial do nervo radial', text: 'Nervo da sensibilidade do dorso do polegar. Passa por cima do túnel e é protegido durante a cirurgia.' } },
  labels: [
    { key: 'apl', text: 'Abdutor longo do polegar', at: () => v(-2.6, -1.05, -2.9) },
    { key: 'epb', text: 'Extensor curto do polegar', at: k => k.at(1, 0, 0, -0.85, 1.6) },
    { key: 'ret', text: 'Retináculo (1º compartimento)', at: () => v(-3.6, -0.75, -1.4) },
  ],
  build(k) {
    k.hideSoft('mediano');
    const Xt = buildExtensors(k), apl = Xt.list.find(e => e.key === 'apl')!, epb = Xt.list.find(e => e.key === 'epb')!; Xt.update('0');
    // os dois tendões e o teto do 1º compartimento são redesenhados; os demais ficam esmaecidos
    for (const e of Xt.list) { if (e.comp === 1) { e.mesh.visible = false; continue; } const m = (e.mesh.material as THREE.MeshPhysicalMaterial).clone(); m.transparent = true; m.opacity = 0.28; m.depthWrite = false; e.mesh.material = m; }
    Xt.ret1.material.visible = false; Xt.ret.renderOrder = 1; (Xt.ret.material as THREE.MeshStandardMaterial).opacity = 0.3;
    const thenar = k.bones('tenar'), veil = (o: number) => new THREE.MeshStandardMaterial({ vertexColors: true, transparent: true, opacity: o, depthWrite: false, roughness: 0.3 });
    const tA = cord(170, 14), tB = cord(170, 14), sheath = cord(80, 18, veil(0.2)), fluid = cord(80, 18, veil(0.75)), nerve = cord(100, 10), twig = cord(50, 8), loop = cord(40, 8, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4 }));
    tA.userData.key = 'apl'; tB.userData.key = 'epb'; nerve.userData.key = twig.userData.key = 'radialsup'; sheath.renderOrder = 1; fluid.renderOrder = 1.5;
    const roofM = new THREE.MeshPhysicalMaterial({ color: 0x7fb0e6, roughness: 0.35, clearcoat: 0.4, transparent: true, opacity: 0.75, side: THREE.DoubleSide }), top = roof(roofM, 100); top.parts.forEach(m => { m.userData.key = 'ret'; });
    const OUT = v(-1, 0, 0), UP = v(0, 1, 0), AX = v(0, 0, 1), patch = skinPatch(k, { c: v(-3.3, -0.42, -1.5), n: v(-1, -0.12, 0), along: AX, W: 1.85, H: 2.1, C: 1.15, gap: 0.8, floor: () => 0.8 }), blade = knife(), needle = injector();
    // tala: calha radial do antebraço até o polegar, com faixas
    const U = { uA: { value: k.at(1, 0, 0, 0, 0.2) }, uB: { value: k.at(1, 1, 0, 0, 0) }, uC: { value: k.at(1, 1, 0, 0, 2.7) } };
    const strap = 'float th = dot(p - uB, normalize(uC - uB)); float near = min(cap(p, uA, uB), cap(p, uB, uC)) - 1.6;';
    // a pele do modelo passa por dentro dos tendões da borda radial: aqui ela é afastada para cobri-los
    const push = 'float hb = (1.0 - smoothstep(-2.6, -1.0, position.x)) * smoothstep(-6.4, -4.4, position.z) * (1.0 - smoothstep(-0.2, 2.2, position.z)); transformed.x -= 1.35 * hb * exp(-pow((position.y + 0.85) / 1.55, 2.0)); vec2 dc = position.xy - vec2(-2.0, -1.0); float dz = 1.0 - smoothstep(-1.6, 0.4, position.z); transformed.xy += vec2(-0.45, -1.0) * dz * exp(-dot(dc, dc) / 2.2);';
    const gutter = molded(k, { push, uniforms: U, off: 0.13, color: 0x5fa9c4, opacity: 0.97, glsl: `${strap} float arm = max(max(p.x + 0.5 + 0.5 * max(0.0, p.z - 1.0), -4.7 - p.z), p.z - 4.2); float t = max(near, th - length(uC - uB)); float a = min(arm, t); float h = clamp(0.5 + 0.5 * (t - arm) / 0.6, 0.0, 1.0); return a - 0.6 * h * (1.0 - h);` });
    const straps = molded(k, { push, uniforms: U, off: 0.2, color: 0x23566a, rough: 0.9, glsl: `${strap} float s = min(abs(p.z + 3.7) - 0.32, abs(p.z + 1.2) - 0.32); if (p.z > 1.0) s = 1.0; return min(s, max(near, abs(th - 1.3) - 0.28));` });
    (gutter.material as THREE.Material).depthWrite = true; const hand = molded(k, { push, off: 0, color: 0xe9b79c, opacity: 0.3, glsl: 'return -1.0;' });
    const lamp = new THREE.DirectionalLight(0xffffff, 1.5); lamp.position.set(-14, -5, 5);
    k.root.add(lamp, tA, tB, sheath, fluid, nerve, twig, loop, top, patch, blade, needle, gutter, straps, hand);

    const on = acts(), pearl = new THREE.Color(0xf4e3bd), pearl2 = new THREE.Color(0xf6ecd6), hot = new THREE.Color(0xe0683c), rose = new THREE.Color(0xe8694f), cyan = new THREE.Color(0x35b3cc), yel = new THREE.Color(0xf2c53d), blue = new THREE.Color(0x3f7fd0);
    const plain = (x: THREE.Color) => (_s: number, c: THREE.Color) => { c.copy(x); };
    return {
      update(p, t) {
        const A = { cast: on(p, 'aCast'), calm: on(p, 'aCalm'), inj: on(p, 'aInj'), skin: on(p, 'aSkin'), roof: on(p, 'aRoof'), free: on(p, 'aFree'), heal: on(p, 'aHeal') };
        // ----- valores da etapa em função do tempo -----
        const from = (a: number, b: number, t0: number, t1: number) => lerp(a, b, sstep(t0, t1, t));
        const sw = A.calm ? from(1, p.sw, 0.3, 3.4) : A.free ? from(1, p.sw, 0.2, 2.6) : p.sw, red = A.calm ? from(1, p.red, 0.3, 3.4) : A.free ? from(1, p.red, 0.2, 2.6) : p.red;
        const cut = A.roof ? sstep(0.7, 3.3, t) : p.open > 0.02 ? 1 : 0, spread = A.roof ? 1 : p.open, free = cut * Math.min(1, spread * 2);
        // ----- polegar: com o túnel apertado o curso é menor e hesitante -----
        const start = A.free ? 2.2 : A.calm ? 3.4 : A.heal ? 3.6 : 0, u = Math.max(0, t - start), jam = sw * (1 - free);
        const e = p.move * cycle(u, 3.4) * (1 - 0.45 * jam) + (u > 0 ? p.move * jam * 0.02 * Math.sin(t * 38) * cycle(u, 3.4) : 0);
        k.finger(1, [4 + 58 * e, 4 + 62 * e]);

        // ----- tendões: a parte inchada desliza com o tendão e encosta na borda do teto -----
        const PA = smooth(apl.path(), 110), PB = smooth(epb.path(), 110), zs = (P: Poly, z: number) => { let a = 0, b = P.len; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (P.at(m).z < z) a = m; else b = m; } return a; };
        const PC = new Poly(Array.from({ length: 41 }, (_, i) => { const z = lerp(-4.3, 0.45, i / 40); return PA.at(zs(PA, z)).lerp(PB.at(zs(PB, z)), 0.5); })), s0 = zs(PC, RET_Z[0]), s1 = zs(PC, RET_Z[1]);
        const go = 0.85 * e;
        const paint = (P: Poly, base: THREE.Color, g: number) => { const m = zs(P, -1.5); return (s: number, c: THREE.Color) => { const d = s - m - g; c.copy(base).multiplyScalar(1 - 0.1 * (0.5 + 0.5 * Math.sin(d * 7.5))).lerp(rose, 0.45 * red * Math.exp(-((d / 1.5) ** 2))).lerp(hot, 0.85 * sw * red * Math.exp(-(((d + 1.45) / 0.5) ** 2))); }; };
        const thick = (P: Poly, r: number, g: number) => { const m = zs(P, -1.5), L = P.len; return (s: number): [number, number] => { const d = s - m, q = d - g, inside = sstep(-0.85, -0.6, d) * (1 - sstep(0.6, 0.85, d)) * (1 - free); const x = (r + sw * (0.12 * Math.exp(-(((q + 1.45) / 0.45) ** 2)) + 0.06 * Math.exp(-(((q - 1.2) / 0.45) ** 2)) + 0.025 * free * Math.exp(-((d / 0.8) ** 2)))) * (1 - 0.35 * sstep(0.75, 1, s / L)); return [lerp(x, Math.min(x, r * (1 - 0.14 * sw)), inside), lerp(x, Math.min(x, r * (1 - 0.14 * sw)), inside)]; }; };
        tA.set(PA, thick(PA, 0.19, go * 0.55), UP, paint(PA, pearl, go * 0.55)); tB.set(PB, thick(PB, 0.145, go), UP, paint(PB, pearl2, go));
        const dome = (P: Poly, s: number) => Math.sqrt(clamp01(Math.sin(Math.PI * clamp01(s / P.len))));
        sheath.visible = sw > 0.05; if (sheath.visible) { (sheath.material as THREE.MeshStandardMaterial).opacity = (0.1 + 0.2 * red) * (0.8 + 0.35 * pulse(t, 0.7)); (sheath.material as THREE.MeshStandardMaterial).color.setHex(0xffffff); const a = s0 - 1.35, P = new Poly(PC.even(50, a, s1 + 1.05)); sheath.set(P, s => { const z = s + a, w = sstep(s0 - 0.15, s0 + 0.1, z) * (1 - sstep(s1 - 0.1, s1 + 0.15, z)) * (1 - free), q = dome(P, s), g = 0.06 + 0.13 * sw * (1 - w); return [(0.36 + g) * q, (0.2 + g) * q]; }, UP, plain(rose)); }

        // ----- teto do compartimento -----
        const R: RoofSet = { path: PC, s0, s1, side: UP, out: OUT, w: 0.4, h: 0.25, leg: 0.32, thick: 0.05 + 0.09 * sw, cut, spread, bulge: s => 0.07 * jam * e * Math.exp(-(((s - s0) / 0.25) ** 2)) };
        top.set(R); roofM.color.setHex(0x7fb0e6).lerp(rose, 0.4 * red * (1 - 0.5 * free)); roofM.opacity = lerp(A.inj ? 0.45 : 0.7, 0.9, cut); roofM.depthWrite = !A.inj;

        // ----- ramo superficial do nervo radial: cruza por cima do compartimento e é afastado -----
        const nv = A.skin ? sstep(3.6, 4.8, t) : p.nv, dy = (z: number) => -0.5 * nv * Math.exp(-(((z + 1.5) / 0.95) ** 2)), N = (x: number, y: number, z: number) => v(x + 0.18 * nv * Math.exp(-(((z + 1.5) / 0.95) ** 2)), y + dy(z), z);
        const PN = smooth([v(-2.1, -1.45, -5.2), v(-3.0, -1.35, -3.9), N(-3.62, -1.0, -2.8), N(-3.84, -0.72, -2.0), N(-3.88, -0.66, -1.2), N(-3.84, -0.78, -0.4), v(-3.75, -1.0, 0.6), k.at(1, 0, 0.45, -1.02, 1.5), k.at(1, 0, 0.42, -0.95, 3.4)], 90);
        nerve.set(PN, () => [0.075, 0.065], UP, plain(yel)); twig.set(smooth([v(-3.8, -0.88, 0.05), v(-3.35, -1.45, 1.2), k.at(2, 0, -0.55, -0.95, 1.2), k.at(2, 0, -0.55, -0.85, 3.2)], 40), () => [0.05, 0.045], UP, plain(yel));
        nerve.visible = twig.visible = p.nrv > 0.4;
        const lp = A.skin ? sstep(3.1, 3.6, t) : A.roof ? 1 : 0; loop.visible = lp > 0.4; if (loop.visible) { const c = PN.at(PN.near(N(-3.88, -0.68, -1.5))), q = Array.from({ length: 11 }, (_, i) => { const a = lerp(-0.25, 1.25, i / 10) * Math.PI; return c.clone().add(v(-0.13 * Math.sin(a), 0.15 * Math.cos(a), 0)); }); loop.set(smooth([c.clone().add(v(-1.1, -1.1, 0.12)), c.clone().add(v(-0.4, -0.45, 0.04)), ...q.reverse(), c.clone().add(v(-0.35, -0.5, -0.05)), c.clone().add(v(-1.0, -1.2, -0.14))], 60), () => [0.035, 0.035], AX, plain(blue)); }

        // ----- pele, bisturi, agulha -----
        const st = A.skin ? { cut: sstep(0.6, 2.0, t), open: sstep(2.2, 3.5, t), alpha: 0.97 } : A.heal ? { cut: 1, open: 1 - sstep(0.2, 1.6, t), alpha: lerp(0.97, 0.55, sstep(3.1, 3.9, t)), sew: sstep(1.6, 3.1, t), scar: true } : A.inj ? { cut: 0, open: 0, alpha: 0.4 } : { cut: p.skO, open: p.skO, alpha: 0.97 * p.sk };
        patch.set({ ...st, hook: A.skin ? sstep(2.2, 2.6, t) : A.roof ? 1 : 0 });
        const hold = v(-0.75, 0.75, -0.6);
        if (A.skin) { const a = sstep(0, 0.6, t), z = sstep(2.0, 2.5, t); blade.set(patch.at(lerp(patch.C, -patch.C, st.cut), 0, 0.02 + (1 - a + z) * 1.8), hold, v(0, 0, -1), t < 2.5); }
        else if (A.roof) { const a = sstep(0.1, 0.7, t), z = sstep(3.3, 4.0, t); blade.set(top.edge(R, clamp01(cut * 1.05 - 0.02)).add(v(-(1 - a + z) * 1.8, 0, 0)), hold, AX, t < 4.0); }
        else blade.visible = false;
        const nIn = A.inj ? sstep(0.2, 1.5, t) * (1 - sstep(4.4, 5.2, t)) : 0, push = A.inj ? sstep(1.7, 4.0, t) : 0;
        needle.set(PC.at(s0 - 0.25).add(v(-0.22, 0, 0)), v(-0.75, 0.3, -1), nIn, push);
        fluid.visible = push > 0.02; if (fluid.visible) { const c0 = s0 - 0.25, P = new Poly(PC.even(50, c0 - 0.9 * push, c0 + 2.7 * push)); fluid.set(P, s => { const q = dome(P, s); return [0.52 * q, 0.38 * q]; }, UP, plain(cyan)); }

        // ----- tala -----
        const cs = p.cast > 0.3, away = A.cast ? 1 - sstep(0.2, 1.7, t) : 0, see = A.cast ? sstep(2.8, 3.8, t) : 1; hand.visible = gutter.visible = cs; straps.visible = cs && (!A.cast || t > 1.9);
        gutter.position.set(-3.5 * away, 0, 0); (gutter.material as THREE.Material).opacity = lerp(0.97, 0.45, see); (straps.material as THREE.Material).opacity = 1; thenar.forEach(m => k.ghost(m, cs ? 0.03 : 1));
      },
    };
  },
};
