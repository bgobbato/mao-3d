// Rizartrose (artrose da base do polegar): textos + 3D (clean-room).
import * as THREE from 'three';
import { ball, glass, lerp, mat, pivot, pulse, rod, setRod, sstep, tube, v, type Kit } from './kit';
import { belt, boneCut, driver, forceps, hook, injector, knife, metal, orient, Path, repeat, script, setMatrix, stitches, woundSkin } from './proc-kit';
import { DECISION, type Pathology, type View } from './types';

const C = v(-2.82, 0.04, 2.14), N = v(-0.56, 0.2, 0.8).normalize();
// eixos da sela (U, V), direção da via cirúrgica (A), lateral da ferida (W) e entrada da agulha (B)
const U = v(0, 1, 0).addScaledVector(N, -N.y).normalize(), V = N.clone().cross(U), A = v(-0.86, -0.15, -0.55).addScaledVector(N, -v(-0.86, -0.15, -0.55).dot(N)).normalize(), W = A.clone().cross(N), B = v(-0.6, -0.75, -0.25).normalize();
const pt = (x: number, y: number, h: number) => C.clone().addScaledVector(U, x).addScaledVector(V, y).addScaledVector(N, 0.34 * (x * x - y * y) + h);
const from = (t: THREE.Vector3, d: THREE.Vector3, l: number): View => ({ t: t.toArray() as View['t'], p: t.clone().addScaledVector(d.clone().normalize(), l).toArray() as View['p'] });
const VIEW = from(v(-3.2, 0.3, 2.6), v(-0.8, 0.42, -0.12), 14), OP = from(v(-3.2, 0.1, 2.3), A, 11.5), PINCH = from(v(-2.9, 2.7, 5.6), v(-0.86, 0.42, -0.1), 27), JOINT = from(v(-3.3, -0.3, 2.4), v(-0.8, 0.42, -0.12), 14), BRACE = from(v(-2.8, 0.4, 2.8), v(-0.8, 0.3, -0.2), 24);

export const rhizarthrosis: Pathology = {
  id: 'rizartrose', label: 'Rizartrose (base do polegar)',
  base: { wear: 0, osteo: 0, sub: 0, red: 0, conservador1: 0, conservador2: 0, infiltracao1: 0, infiltracao2: 0, trapeziectomia1: 0, trapeziectomia2: 0, trapeziectomia3: 0, trapeziectomia4: 0, protese1: 0, protese2: 0, protese3: 0 },
  treatStage: 'e3',
  stages: [
    { id: 'normal', label: 'Normal', resumo: 'Na base do polegar, o trapézio e o primeiro metacarpo se encaixam como uma sela, com cartilagem lisa. É ela que permite a pinça e a oposição do polegar. A animação afasta os ossos por um instante só para mostrar a cartilagem.', sinais: ['Pinça forte e sem dor.'], p: {} },
    { id: 'e1', label: 'Estágio I', resumo: 'Cartilagem quase preservada; pode haver frouxidão dos ligamentos e um pouco de líquido (classificação radiográfica de Eaton).', sinais: ['Dor ao fazer força de pinça.'], p: { wear: 0.15, sub: 0.25, red: 0.35 } },
    { id: 'e2', label: 'Estágio II', resumo: 'O espaço da articulação começa a diminuir e aparecem pequenos bicos de osso (osteófitos).', sinais: ['Dor ao abrir potes e girar chaves.', 'Inchaço na base do polegar.'], p: { wear: 0.45, sub: 0.45, osteo: 0.45, red: 0.6 } },
    { id: 'e3', label: 'Estágio III', resumo: 'Desgaste importante, osteófitos maiores e o metacarpo começa a escorregar para fora do encaixe.', sinais: ['Dor frequente e perda de força.', 'Saliência na base do polegar.'], p: { wear: 0.85, sub: 0.8, osteo: 0.85, red: 0.9 } },
    { id: 'e4', label: 'Estágio IV', resumo: 'Além da base do polegar, a articulação vizinha (entre o trapézio e o escafoide) também está desgastada.', sinais: ['Dor, rigidez e deformidade.'], p: { wear: 1, sub: 1, osteo: 1.15, red: 0.8 } },
  ],
  treatments: [
    { id: 'conservador', label: 'Órtese e fisioterapia', kind: 'conservador', resumo: 'Órtese para a base do polegar, exercícios, adaptação de utensílios e medicação quando indicada.', recuperacao: 'Melhora avaliada em semanas; o desgaste da cartilagem não é revertido. ' + DECISION, steps: [
      { t: 'Órtese', x: 'A órtese estabiliza a base do polegar durante as tarefas ou à noite.', p: { conservador1: 1 }, view: BRACE },
      { t: 'Fortalecimento e adaptação', x: 'Exercícios e mudanças nas tarefas diminuem a sobrecarga da pinça.', p: { conservador2: 1 }, view: PINCH },
    ] },
    { id: 'infiltracao', label: 'Infiltração', kind: 'procedimento', resumo: 'Corticoide ou ácido hialurônico dentro da articulação; a evidência varia entre as opções.', recuperacao: 'O efeito, quando ocorre, é temporário. ' + DECISION, steps: [
      { t: 'Aplicação na articulação', x: 'A agulha entra na junta da base do polegar, às vezes guiada por imagem.', p: { infiltracao1: 1 }, view: JOINT },
      { t: 'Alívio temporário', x: 'A inflamação pode diminuir por semanas a meses.', p: { infiltracao2: 1 }, view: PINCH },
    ] },
    { id: 'trapeziectomia', label: 'Retirada do trapézio e suspensão', kind: 'cirurgia', resumo: 'O trapézio é retirado e o polegar é sustentado com um tendão ou fio de suspensão (há variações da técnica).', recuperacao: 'Imobilização por cerca de 4 a 6 semanas; recuperação de força em 6 a 12 meses. Há riscos, como dor persistente, encurtamento do polegar e irritação de nervo. ' + DECISION, steps: [
      { t: 'Incisão na base do polegar', x: 'Com anestesia, o cirurgião chega à articulação protegendo nervos e artéria.', p: { trapeziectomia1: 1 }, view: OP },
      { t: 'Retirada do trapézio', x: 'O osso desgastado é removido, acabando com o atrito osso contra osso.', p: { trapeziectomia2: 1 }, view: OP },
      { t: 'Suspensão do polegar', x: 'Uma fita de tendão sustenta a base do primeiro metacarpo, ligando-a à base do segundo. O restante da fita é enrolado no espaço onde ficava o trapézio.', p: { trapeziectomia3: 1 }, view: OP },
      { t: 'Cicatrização', x: 'O espaço é preenchido por tecido cicatricial. O movimento volta aos poucos.', p: { trapeziectomia4: 1 }, view: PINCH },
    ] },
    { id: 'protese', label: 'Prótese da base do polegar', kind: 'cirurgia', resumo: 'Substitui a articulação por componentes artificiais. Depende da qualidade e do tamanho do trapézio e do estágio.', recuperacao: 'Movimento em geral iniciado cedo; recuperação em cerca de 2 a 4 meses. Há riscos, como luxação, soltura e nova cirurgia. ' + DECISION, steps: [
      { t: 'Preparo dos ossos', x: 'As superfícies desgastadas são retiradas e os canais preparados.', p: { protese1: 1 }, view: OP },
      { t: 'Componentes', x: 'Uma taça vai no trapézio e uma haste com cabeça no metacarpo.', p: { protese2: 1 }, view: OP },
      { t: 'Movimento', x: 'A nova junta é testada e a pele é fechada.', p: { protese3: 1 }, view: PINCH },
    ] },
  ],
  view: VIEW,
  info: {
    cart: { title: 'Cartilagem da base do polegar', text: 'Revestimento liso entre o trapézio e o metacarpo. Na artrose ela se gasta.' },
    osteofito: { title: 'Osteófitos', text: 'Bicos de osso que se formam na borda da articulação desgastada.' },
    nervo: { title: 'Ramo sensitivo do nervo radial', text: 'Dá sensibilidade ao dorso do polegar. É protegido durante a cirurgia.' },
    arteria: { title: 'Artéria radial', text: 'Passa junto à base do polegar. É protegida durante a cirurgia.' },
    susp: { title: 'Suspensão', text: 'Fita de tendão que sustenta a base do polegar depois da retirada do trapézio.' },
    protese: { title: 'Prótese', text: 'Componentes artificiais que substituem a articulação.' },
  },
  labels: [{ key: 't', text: 'Trapézio', at: () => v(-3.1, 0.9, 1.3) }, { key: 'm', text: '1º metacarpo', at: k => k.at(1, 0, 0, 0.6, 2) }, { key: 'e', text: 'Escafoide', at: () => v(-2.4, 0.9, 0.1) }],
  build(k) {
    k.hideSoft();
    const trap = k.bones('trapezio')[0], mc = k.bones('metacarpos')[0], fal = k.bones('falanges')[0], root = fal.parent!.parent!;
    // ---------- 1º raio: o metacarpo gira e desliza sobre a sela; volta ao lugar quando a doença é trocada ----------
    const rest0 = { p: mc.position.clone(), q: mc.quaternion.clone(), rp: root.position.clone(), rq: root.quaternion.clone(), m: root.matrix.clone() }, T = new THREE.Matrix4(); let sig = '';
    k.root.addEventListener('removed', () => { mc.position.copy(rest0.p); mc.quaternion.copy(rest0.q); root.position.copy(rest0.rp); root.quaternion.copy(rest0.rq); mc.updateMatrixWorld(true); root.updateMatrixWorld(true); });
    const place = (q: THREE.Quaternion, d: THREE.Vector3) => {
      const s = [...q.toArray(), ...d.toArray()].map(x => x.toFixed(4)).join(); if (s === sig) return; sig = s;
      T.makeTranslation(C.x + d.x, C.y + d.y, C.z + d.z).multiply(new THREE.Matrix4().makeRotationFromQuaternion(q)).multiply(new THREE.Matrix4().makeTranslation(-C.x, -C.y, -C.z));
      setMatrix(mc, T); setMatrix(root, T.clone().multiply(rest0.m)); mc.updateMatrixWorld(true); root.updateMatrixWorld(true);
    };
    const at1 = (x: number, y: number, z: number) => k.at(1, 0, x, y, z).applyMatrix4(T), ax1 = k.at(1, 0, 0, 0, 1).sub(k.at(1, 0, 0, 0, 0)).normalize();
    const add = <M extends THREE.Object3D>(o: M, key = '') => { if (key) o.traverse(c => { c.userData.key = key; }); k.root.add(o); return o; };
    // ---------- cartilagem (duas camadas em sela), osteófitos, cápsula ----------
    const cart = [saddleLayer(-0.034, 1), saddleLayer(0.034, -1)].map(m => add(m, 'cart')), rims = [rimBone(C, U, V, N, 0.34, -0.1, 0.6), rimBone(C, U, V, N, 0.34, 0.1, 2.9), rimBone(v(-2.24, -0.02, 0.98), v(0, 1, 0), v(0.84, 0, 0.54), v(-0.54, 0, 0.84), 0, 0, 1.7)].map(m => add(m, 'osteofito'));
    const qN = new THREE.Quaternion().setFromUnitVectors(v(0, 0, 1), N), fluid = add(ball(glass(0x35b6e6, 0.55), 1, [0.9, 0.86, 0.36])); fluid.quaternion.copy(qN); fluid.position.copy(C);
    const halo = add(ball(glass(0xff3a22, 0.25), 1.15)), halo2 = add(ball(glass(0xff3a22, 0.2), 0.75)); halo.position.copy(C); halo2.position.set(-2.24, 0, 0.98);
    // ---------- pele junto à base do polegar, com a via de acesso ----------
    const probe = new THREE.Mesh(k.skin(0.2).geometry, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide })), rc = new THREE.Raycaster();
    const onSkin = (u: number, w: number, lift = 0) => { rc.set(C.clone().addScaledVector(A, 9).addScaledVector(N, u).addScaledVector(W, w), A.clone().negate()); const h = rc.intersectObject(probe, false)[0]; return (h ? h.point : C.clone().addScaledVector(A, 1.6)).clone().addScaledVector(A, lift); };
    const S0 = onSkin(0, 0), sg = probe.geometry.clone(), sp = sg.attributes.position, aH = new Float32Array(sp.count * 3);
    for (let i = 0; i < sp.count; i++) { const q = v(0, 0, 0).fromBufferAttribute(sp, i).sub(S0), depth = q.dot(A), near = depth > -1.6; aH[i * 3] = near ? q.dot(N) : 99; aH[i * 3 + 1] = q.dot(W); aH[i * 3 + 2] = near ? 1 - sstep(2.6, 4.6, q.length()) : 0; }
    sg.setAttribute('aH', new THREE.BufferAttribute(aH, 3)); const sm = woundSkin(0.4), skin = add(new THREE.Mesh(sg, sm)); skin.renderOrder = 6; skin.frustumCulled = false;
    const lineAt = Array.from({ length: 7 }, (_, i) => onSkin(((i + 0.5) / 7 - 0.5) * 2.7, 0, 0.01)), hk = [-1, 1].map(s => onSkin(s * 0.15, s * 0.78)), knifeAt = Array.from({ length: 13 }, (_, i) => onSkin((i / 12 - 0.5) * 3, 0));
    const blade = add(knife()), hooks = [add(hook()), add(hook())], pts = add(stitches()), grip = add(forceps()), motor = add(driver());
    const nerve = add(tube(mat(0xf2d23d, 0.4), 40, 8), 'nervo'), artery = add(tube(mat(0xc23028, 0.4), 40, 8), 'arteria');
    // ---------- conservador ----------
    const brace = add(new THREE.Mesh(braceGeo(k), mat(0x5fa3bd, 0.6, { transparent: true, opacity: 0.6, side: THREE.DoubleSide, depthWrite: false }))); brace.renderOrder = 5; brace.frustumCulled = false;
    const X1 = k.at(1, 0, 1, 0, 0).sub(k.at(1, 0, 0, 0, 0)), Y1 = k.at(1, 0, 0, 1, 0).sub(k.at(1, 0, 0, 0, 0)), bands = [belt(k.at(1, 0, 0, 0.1, 2.7), X1, Y1, ax1, 1.42, 1.42, 0.5), belt(v(0.0, 0.25, -1.4), v(-1, 0, 0), v(0, 1, 0), v(0, 0, 1), 3.35, 2.1, 0.7)].map(b => add(b)), syr = add(injector()), pen = add(rod(mat(0xe08a3c, 0.8), 0.36)), penCore = add(rod(mat(HAND, 0.5), 0.09));
    // ---------- retirada do trapézio e suspensão ----------
    const TC = v(-2.6, -0.1, 1.55), split = W.clone().addScaledVector(N, 0.25), pieces = [1, -1].map(s => add(boneCut(trap.geometry, [{ p: TC, n: split.clone().multiplyScalar(s) }], 0.03 * s))), saw = add(new THREE.Group());
    saw.add(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.42, 1.5).translate(0, 0, 0.75), metal()), rod(mat(HAND), 0.17, v(0, 0, 1.5), v(0, 0, 3.8)));
    const gold = new THREE.MeshPhysicalMaterial({ color: 0xf0b45a, roughness: 0.32, clearcoat: 0.5 }), fcr = add(tube(new THREE.MeshPhysicalMaterial({ color: 0xefe6d2, roughness: 0.35 }), 50, 10), 'susp'), strip = add(tube(gold, 130, 12), 'susp'), roll = add(tube(gold, 170, 12), 'susp'), scarT = add(ball(glass(0xe6a79a, 0.4), 0.78, [1, 0.95, 0.9]));
    const holes = [0, 1].map(() => add(ball(mat(0x5a2a20, 0.8), 0.13, [1, 1, 0.35]))), bit = add(rod(metal(), 0.07)); scarT.position.copy(TC);
    // ---------- prótese ----------
    const cutP = k.at(1, 0, 0, 0, 0.42), shaft = add(boneCut(mc.geometry, [{ p: cutP, n: ax1 }], 0)), slice = add(boneCut(mc.geometry, [{ p: cutP, n: ax1.clone().negate() }], 0));
    const H0 = C.clone().addScaledVector(N, 0.02), cav = add(new THREE.Mesh(new THREE.SphereGeometry(0.44, 28, 14, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), mat(0xb5623f, 0.9, { side: THREE.DoubleSide }))), steel = metal(), poly = mat(0xf4f6f6, 0.35, { side: THREE.DoubleSide }); steel.side = THREE.DoubleSide; cav.position.copy(C).addScaledVector(N, 0.02); cav.quaternion.setFromUnitVectors(v(0, 1, 0), N);
    const cup = add(new THREE.Group(), 'protese'); cup.add(new THREE.Mesh(new THREE.SphereGeometry(0.46, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), steel), new THREE.Mesh(new THREE.SphereGeometry(0.36, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), poly), new THREE.Mesh(new THREE.RingGeometry(0.36, 0.46, 36).rotateX(-Math.PI / 2), poly)); cup.quaternion.setFromUnitVectors(v(0, 1, 0), N); cup.traverse(o => { o.userData.key = 'protese'; });
    const stem = add(new THREE.Group(), 'protese'); { const a = k.at(1, 0, 0, 0, 0.35), b = k.at(1, 0, 0, -0.05, 2.3), sh = tube(metal(), 40, 16); sh.set([a, a.clone().lerp(b, 0.5), b], u => 0.33 * (1 - 0.6 * u)); const head = ball(mat(0xe6ebef, 0.15, { metalness: 0.3 }), 0.34); head.position.copy(H0); stem.add(sh, rod(metal(), 0.13, H0, a), rod(metal(), 0.36, a.clone().addScaledVector(ax1, -0.05), a.clone().addScaledVector(ax1, 0.06)), head); stem.traverse(o => { o.userData.key = 'protese'; }); }
    const burr = add(ball(metal(), 0.37)), burrRod = add(rod(metal(), 0.07)), broach = add(rod(metal(), 0.2)), push = add(rod(mat(HAND), 0.16));
    const act = script(['conservador1', 'conservador2', 'infiltracao1', 'infiltracao2', 'trapeziectomia1', 'trapeziectomia2', 'trapeziectomia3', 'trapeziectomia4', 'protese1', 'protese2', 'protese3']);
    const I = new THREE.Quaternion(), pinchQ = new THREE.Quaternion().setFromAxisAngle(v(-0.217, 0.352, -0.066).normalize(), 0.419), exposeQ = new THREE.Quaternion().setFromAxisAngle(ax1.clone().negate().cross(A).normalize(), 0.75), circ = new THREE.Quaternion();
    let osSig = -1;
    return {
      update(p, t) {
        act.read(p, t); const a = act.ph.bind(act), TR = act.in('trapeziectomia'), PR = act.in('protese');
        // ---------- fases ----------
        const show = act.active ? 0 : sstep(0.4, 1.3, t) * (1 - sstep(3.4, 4.3, t)); // afasta os ossos para mostrar a cartilagem
        const inc = Math.max(a('trapeziectomia', 1, 0.8, 2.2), a('protese', 1, 0.2, 1)), open = Math.max(a('trapeziectomia', 1, 2.2, 3.6), a('protese', 1, 1, 1.7)), shut = Math.max(a('trapeziectomia', 4, 0, 1), a('protese', 3, 2.6, 3.5)), gone = Math.max(a('trapeziectomia', 4, 1.9, 2.8), a('protese', 3, 4.1, 4.8));
        const sawn = a('trapeziectomia', 2, 0.3, 1.4), out1 = a('trapeziectomia', 2, 1.6, 3.2), out2 = a('trapeziectomia', 2, 3.2, 4.9), sink = a('trapeziectomia', 2, 4.9, 5.7), tense = a('trapeziectomia', 3, 2.7, 3.5);
        const exp = Math.max(0, a('protese', 1, 1.7, 2.5) - a('protese', 2, 3.6, 4.7)), sliced = a('protese', 1, 2.5, 3.2), away = a('protese', 1, 3.2, 4.0);
        // ---------- movimento de pinça ----------
        let m = 0; if (!act.active) m = repeat(t, 4.6, 3.6); if (act.is('conservador', 2)) m = lerp(0.55, 0.88, repeat(t, 1, 2.8)) * sstep(0, 1, t); if (act.is('infiltracao', 2)) m = repeat(t, 2.6, 3.6); if (act.is('trapeziectomia', 4)) m = repeat(t, 3, 3.8); if (act.is('protese', 3)) m = repeat(t, 5, 3.8);
        const cq = act.is('protese', 3) ? sstep(0.3, 0.8, t) * (1 - sstep(2.1, 2.6, t)) : 0, an = t * Math.PI * 2 / 1.6; circ.setFromEuler(new THREE.Euler(0.22 * Math.sin(an) * cq, 0.22 * Math.cos(an) * cq, 0));
        k.finger(1, [lerp(8, 24, m), lerp(10, 42, m)]); k.finger(2, [lerp(9, 50, m), lerp(12, 65, m), lerp(6, 40, m)]);
        const wear = TR || PR ? Math.max(p.wear, 0.6) : p.wear, sub0 = act.in('conservador') ? p.sub * (1 - 0.5 * a('conservador', 1, 2.2, 3.4)) : PR ? p.sub * (1 - a('protese', 1, 1.7, 2.5)) : TR ? p.sub * (1 - 0.8 * tense) : p.sub;
        const d = v(-0.3, -0.33, -0.1).multiplyScalar(sub0 * (1 + 0.45 * m)).addScaledVector(N, 0.12 * (1 - wear) + 1.15 * show + (act.is('infiltracao', 1) ? 0.16 * sstep(0.3, 1.2, t) : 0) - 0.42 * sink * (1 - 0.8 * tense) + (PR ? 0.06 : 0)).addScaledVector(N, 1.0 * exp).addScaledVector(W, -0.55 * exp);
        place(I.clone().slerp(pinchQ, m).multiply(new THREE.Quaternion().slerp(exposeQ, exp)).premultiply(circ), d);
        // ---------- superfícies articulares ----------
        const cartOn = !(sawn > 0.5 && TR) && !(PR && away > 0.02); cart.forEach((c, i) => { c.visible = cartOn && (i === 0 ? out1 < 0.01 : true); c.wear(wear); }); setMatrix(cart[1], T);
        const osA = p.osteo * (1 - (TR ? a('trapeziectomia', 2, 0, 0.8) : 0)) * (1 - (PR ? a('protese', 1, 1.9, 2.6) : 0)), os = Math.round(osA * 60) / 60; if (os !== osSig) { osSig = os; rims[0].grow(os); rims[1].grow(os * 0.85); rims[2].grow(Math.max(0, p.osteo - 1) * 4.5 * (TR ? 1 - sawn : 1)); } setMatrix(rims[1], T);
        const calm = 1 - 0.55 * a('conservador', 1, 2, 4.5) - 0.2 * a('conservador', 2, 0, 3) - 0.65 * a('infiltracao', 2, 0.3, 3), red = p.red * calm * (TR || PR ? 1 - open : 1) * (1 - show * 0.7);
        halo.visible = red > 0.05; (halo.material as THREE.MeshStandardMaterial).opacity = red * lerp(0.05, 0.2, pulse(t) * 0.4 + m * 0.6); halo2.visible = p.osteo > 1.05 && red > 0.05; (halo2.material as THREE.MeshStandardMaterial).opacity = red * 0.18;
        // ---------- órtese e adaptação ----------
        const put = a('conservador', 1, 0.3, 1.9), tie = a('conservador', 1, 2, 3.4); brace.visible = act.is('conservador', 1) && put > 0.01; brace.position.copy(v(-3.6, -1.6, -0.2).multiplyScalar(1 - put));
        bands.forEach((b, i) => { const q = sstep(i * 0.4, 0.6 + i * 0.4, tie); b.show(brace.visible ? q : 0); });
        const tool = act.is('conservador', 2); pen.visible = penCore.visible = tool; if (tool) { const c = k.at(1, 2, 0, 0.62, 1.75).lerp(k.at(2, 3, 0, 0.6, 1.35), 0.5), dr = v(0.75, 0.35, -0.55).normalize(), r = Math.min(0.62, Math.max(0.3, k.at(1, 2, 0, 0.62, 1.75).distanceTo(k.at(2, 3, 0, 0.6, 1.35)) * 0.5)); setRod(pen, r, c.clone().addScaledVector(dr, -1.5), c.clone().addScaledVector(dr, 1.6)); setRod(penCore, 0.11, c.clone().addScaledVector(dr, -2.3), c.clone().addScaledVector(dr, 4.5)); }
        // ---------- infiltração ----------
        const near = a('infiltracao', 1, 0.4, 2) * (act.is('infiltracao', 1) ? 1 : 0), flow = a('infiltracao', 1, 2.3, 4.6), back = act.is('infiltracao', 1) ? sstep(5.2, 6.2, t) : 1; syr.visible = act.is('infiltracao', 1) && back < 0.98; if (syr.visible) syr.set(C.clone().addScaledVector(B, -0.12).add(d.clone().multiplyScalar(0.4)), B, near * (1 - back), flow);
        const fl = flow * (1 - 0.9 * a('infiltracao', 2, 0.5, 3)); fluid.visible = act.in('infiltracao') && fl > 0.03; fluid.scale.set(0.9, 0.86, 0.36).multiplyScalar(0.25 + 0.75 * fl); fluid.position.copy(C).add(d.clone().multiplyScalar(0.5)).addScaledVector(B, 0.35 * (1 - fl)); (fluid.material as THREE.MeshStandardMaterial).opacity = 0.55 * Math.min(1, fl * 2);
        // ---------- via de acesso ----------
        const S = TR || PR, vis = S ? 1 - gone : act.is('infiltracao', 1) ? 0.8 : 0; skin.visible = vis > 0.02; sm.opacity = 0.42 * vis; sm.wound(1.5, S ? inc : 0, 0.8 * open * (1 - shut) + 0.004, shut * 0.7);
        const cutT = act.is('trapeziectomia', 1) ? (t - 0.8) / 1.4 : act.is('protese', 1) ? (t - 0.2) / 0.8 : 9; blade.visible = cutT > -0.5 && cutT < 1.35; if (blade.visible) { const u = Math.min(1, Math.max(0, cutT)), e = u * u * (3 - 2 * u) * 11.99, i = Math.floor(e); blade.set(knifeAt[i].clone().lerp(knifeAt[i + 1], e - i).addScaledVector(A, -0.1 + Math.max(0, -cutT) * 3 + Math.max(0, cutT - 1) * 6), A.clone().addScaledVector(N, 0.8).addScaledVector(W, 0.3), N); }
        const hold = open * (1 - shut); hooks.forEach((h, i) => { h.visible = S && hold > 0.03; const s = i ? 1 : -1; h.set(S0.clone().lerp(hk[i], hold).addScaledVector(A, 0.06), A.clone().addScaledVector(W, s * 0.25), W.clone().multiplyScalar(s)); });
        pts.set(7, S ? sstep(0.6, 1, shut) * (1 - gone) : 0, u => [lineAt[Math.min(6, Math.floor(u * 7))], W, A], 0.18);
        nerve.visible = artery.visible = S && vis > 0.3 && inc > 0.05; if (nerve.visible) { const s = 0.62 * hold; nerve.set([-2.6, -1.2, 0, 1.2, 2.6].map((u, i) => S0.clone().addScaledVector(N, u).addScaledVector(W, -0.25 - s * [0.2, 0.8, 1.15, 0.8, 0.2][i]).addScaledVector(A, -0.32 - 0.12 * Math.abs(u))), 0.055); artery.set([-2.6, -1.2, 0, 1.2, 2.6].map((u, i) => S0.clone().addScaledVector(N, u).addScaledVector(W, 0.3 + s * [0.2, 0.75, 1.1, 0.75, 0.2][i]).addScaledVector(A, -0.42 - 0.12 * Math.abs(u))), 0.075); }
        // ---------- trapézio sai em partes ----------
        const whole = !(TR && sawn > 0.02), cupIn = a('protese', 2, 0.3, 1.5); k.ghost(trap, !whole ? 0 : PR ? lerp(1, 0.55, a('protese', 1, 3.6, 4.2)) : 1);
        pieces.forEach((g, i) => { const o = i ? out2 : out1, s = i ? -1 : 1; g.fade(!whole && !act.is('trapeziectomia', 3) && !act.is('trapeziectomia', 4) ? 1 - sstep(0.86, 1, o) : 0); const mv = split.clone().multiplyScalar(s * 0.05 * sawn).addScaledVector(A, 3.1 * sstep(0, 0.6, o)).addScaledVector(W, 3.6 * sstep(0.45, 1, o)).addScaledVector(N, -0.8 * sstep(0.45, 1, o)); pivot(g, TC, mv, new THREE.Euler(0.5 * o, 0.7 * o * s, 0.4 * o)); });
        const sawing = act.is('trapeziectomia', 2) && t < 1.7; saw.visible = sawing; if (sawing) orient(saw, TC.clone().addScaledVector(A, 0.95 - 1.15 * sawn + 1.4 * (1 - sstep(0, 0.3, t)) + 3 * sstep(1.4, 1.7, t) + 0.05 * Math.sin(t * 40)), A.clone().addScaledVector(N, -0.2), split);
        const which = out1 < 0.99 ? 0 : 1, carry = act.is('trapeziectomia', 2) && t > 1.4 && t < 4.9; grip.visible = carry;
        if (carry) { const g = pieces[which], c = TC.clone().addScaledVector(split, which ? -0.35 : 0.35).addScaledVector(A, 0.6).applyQuaternion(g.quaternion).add(g.position); grip.set(c, A.clone().addScaledVector(N, -0.7).addScaledVector(W, 0.5), 0.2, N); }
        // ---------- fita de tendão: base do 2º metacarpo → túnel no 1º metacarpo → volta → enrolada no espaço ----------
        fcr.visible = TR && open > 0.5 && gone < 0.5; if (fcr.visible) fcr.set([v(-1.75, 0.9, -3), v(-2.05, 0.95, -0.6), v(-2.12, 0.8, 0.7), v(-1.98, 0.6, 1.8), k.at(2, 0, 0, 0.62, 0.35)], 0.15);
        const drill = a('trapeziectomia', 3, 0.2, 0.9), pass = a('trapeziectomia', 3, 1.2, 2.8), coil = a('trapeziectomia', 3, 3.5, 5.6), hIn = at1(0.4, 0.42, 0.42), hOut = at1(-0.32, -0.76, 0.85), hd = hOut.clone().sub(hIn).normalize();
        holes[0].visible = holes[1].visible = TR && drill > 0.6; orient(holes[0], hIn, hd); orient(holes[1], hOut, hd);
        const drilling = act.is('trapeziectomia', 3) && t < 1.25; bit.visible = motor.visible = drilling; if (drilling) { const e = hOut.clone().addScaledVector(hd, lerp(0.6, -1.4, drill) + 3 * sstep(0.95, 1.25, t)); setRod(bit, 0.07, e, e.clone().addScaledVector(hd, 2.4)); motor.set(e.clone().addScaledVector(hd, 2.4), hd, N); }
        k.ghost(mc, TR && act.is('trapeziectomia', 3) ? lerp(1, 0.58, sstep(0.1, 0.7, t)) : TR && act.is('trapeziectomia', 4) ? 0.58 + 0.42 * gone : PR && sliced > 0.02 ? 0 : 1);
        strip.visible = roll.visible = TR && pass > 0.01; const last = TC.clone().addScaledVector(W, 0.42).addScaledVector(N, 0.25).addScaledVector(A, 0.1);
        if (strip.visible) { const P = new Path([k.at(2, 0, 0, 0.62, 0.35), k.at(2, 0, -0.35, 0.5, 0.05).lerp(hIn, 0.45), hIn, hIn.clone().lerp(hOut, 0.5), hOut, at1(-0.72, -0.62, 0.45), at1(-0.55, -0.2, -0.22), last]); strip.set(P.cut(0, P.len * pass, 100), 0.1, 0.75); }
        roll.visible = TR && coil > 0.02; if (roll.visible) { const n = 90, k1 = Math.max(8, Math.round(n * coil)); roll.set(Array.from({ length: k1 }, (_, i) => { const u = i / n, g = u * Math.PI * 2 * 4.2, r = 0.49 - 0.4 * (u % 0.5) * 2 * 0.85; return TC.clone().addScaledVector(W, Math.cos(g) * r).addScaledVector(N, Math.sin(g) * r + 0.1).addScaledVector(A, 0.28 - 0.5 * Math.floor(u * 2) * 0.5); }), 0.095); }
        const heal = a('trapeziectomia', 4, 1, 2.8); scarT.visible = heal > 0.02; (scarT.material as THREE.MeshStandardMaterial).opacity = 0.45 * heal;
        // ---------- prótese ----------
        const cutMc = PR && sliced > 0.02, stemIn = a('protese', 2, 1.8, 3.2); shaft.fade(cutMc ? lerp(1, 0.5, stemIn) : 0); slice.fade(cutMc ? 1 - sstep(0.7, 1, away) : 0); setMatrix(shaft, T); setMatrix(slice, T); slice.position.addScaledVector(A, 2.4 * away).addScaledVector(W, 2.6 * sstep(0.3, 1, away)).addScaledVector(ax1, -0.06 * sliced);
        const cutting = act.is('protese', 1) && t > 2.2 && t < 3.3; if (cutting) { saw.visible = true; orient(saw, cutP.clone().applyMatrix4(T).addScaledVector(A, 1.0 - 1.6 * sliced + 1.5 * (1 - sstep(2.2, 2.5, t)) + 0.05 * Math.sin(t * 40)), A, ax1.clone().transformDirection(T)); }
        const ream = a('protese', 1, 4.0, 5.0), rs = act.is('protese', 1) && t > 3.7 && t < 5.4; burr.visible = burrRod.visible = rs; if (rs) { const e = C.clone().addScaledVector(N, lerp(1.0, -0.02, ream) + 1.2 * sstep(5.05, 5.4, t)), up = N.clone().addScaledVector(A, 0.9).normalize(); burr.position.copy(e); setRod(burrRod, 0.07, e, e.clone().addScaledVector(up, 1.5)); motor.visible = true; motor.set(e.clone().addScaledVector(up, 1.5), up, W); }
        cav.visible = PR && ream > 0.6 && cupIn < 0.9;
        const br = act.is('protese', 1) ? sstep(5.4, 6.2, t) * (1 - sstep(6.5, 7, t)) : 0, axT = ax1.clone().transformDirection(T); broach.visible = br > 0.02; if (broach.visible) { const e = cutP.clone().applyMatrix4(T).addScaledVector(axT, lerp(-2.2, 1.5, br)); setRod(broach, 0.2, e, e.clone().addScaledVector(axT, -2.6)); }
        cup.visible = PR && cupIn > 0.01; const cp = C.clone().addScaledVector(N, 0.02 + 1.5 * (1 - cupIn)).addScaledVector(A, 1.6 * (1 - cupIn)); cup.position.copy(cp);
        push.visible = act.is('protese', 2) && t < 1.9; if (push.visible) { const o = cp.clone().addScaledVector(N, 0.05 + 3 * sstep(1.55, 1.9, t)); setRod(push, 0.16, o, o.clone().addScaledVector(N.clone().addScaledVector(A, 0.7).normalize(), 2.8)); }
        stem.visible = PR && stemIn > 0.01; setMatrix(stem, T); stem.position.addScaledVector(axT, -2.9 * (1 - stemIn));
      },
    };
  },
};
const HAND = 0x2f4a55;
/** camada de cartilagem em sela; wear afina, racha e deixa o osso exposto */
function saddleLayer(h0: number, side: 1 | -1) {
  const R = 26, S = 56, pos = new Float32Array((R + 1) * S * 3), col = new Float32Array(pos.length), idx: number[] = [];
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) { const a = i * S + j, b = i * S + (j + 1) % S, c = a + S, d = b + S; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, mat(0xffffff, 0.3, { vertexColors: true, side: THREE.DoubleSide })); m.frustumCulled = false; let was = -1; const good = new THREE.Color(0x74c4ec), pale = new THREE.Color(0xc9d9c8), raw = new THREE.Color(0xa8402f), c = new THREE.Color();
  return Object.assign(m, {
    wear(w: number) {
      if (Math.abs(w - was) < 0.004) return; was = w;
      for (let i = 0; i <= R; i++) for (let j = 0; j < S; j++) {
        const r = Math.min(1, i / (R - 2)), a = j / S * Math.PI * 2, x = Math.cos(a) * r * 0.62, y = Math.sin(a) * r * 0.6, n = 0.5 + 0.28 * Math.sin(5.3 * x + 2.1 + side) * Math.cos(4.7 * y - 1.3) + 0.22 * Math.sin(11 * x - 7 * y + side);
        const loss = Math.min(1, Math.max(0, w * (0.55 + 1.15 * n) - 0.12)), th = i >= R - 1 ? 0 : 0.012 + 0.085 * (1 - loss) * Math.sqrt(Math.max(0, 1 - r * r * 0.6)), q = pt(x, y, h0 + side * th).toArray(); q.forEach((e, z) => { pos[(i * S + j) * 3 + z] = e; });
        c.copy(good).lerp(pale, sstep(0.05, 0.45, loss)).lerp(raw, sstep(0.45, 0.7, loss)); c.toArray(col, (i * S + j) * 3);
      }
      g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true; g.computeVertexNormals();
    },
  });
}
/** osteófitos: rebordo ósseo irregular em torno da articulação, com bicos maiores em alguns pontos */
function rimBone(c0: THREE.Vector3, u: THREE.Vector3, w: THREE.Vector3, n: THREE.Vector3, curve: number, h: number, seed: number) {
  const NA = 96, M = 12, pos = new Float32Array(NA * M * 3), idx: number[] = []; for (let i = 0; i < NA; i++) for (let j = 0; j < M; j++) { const a = i * M + j, b = i * M + (j + 1) % M, c = ((i + 1) % NA) * M + j, d = ((i + 1) % NA) * M + (j + 1) % M; idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); const m = new THREE.Mesh(g, mat(0xdcc394, 0.75, { side: THREE.DoubleSide })); m.frustumCulled = false;
  return Object.assign(m, {
    grow(o: number) {
      m.visible = o > 0.03; if (!m.visible) return;
      for (let i = 0; i < NA; i++) {
        const a = i / NA * Math.PI * 2, bump = Math.pow(0.5 + 0.5 * Math.sin(3 * a + seed), 3) * 0.6 + Math.pow(0.5 + 0.5 * Math.sin(5 * a + seed * 2.3), 4) * 0.4 + 0.12 * Math.sin(11 * a + seed), r = Math.min(0.3, o * (0.07 + 0.2 * Math.max(0, bump))), R = 0.63 + r * 0.55, x = Math.cos(a) * R, y = Math.sin(a) * R * 0.95;
        const cc = c0.clone().addScaledVector(u, x).addScaledVector(w, y).addScaledVector(n, curve * (x * x - y * y) * 0.8 + h), e = u.clone().multiplyScalar(Math.cos(a)).addScaledVector(w, Math.sin(a));
        for (let j = 0; j < M; j++) { const b = j / M * Math.PI * 2, k1 = r * (1 + 0.14 * Math.sin(3 * b + 7 * a)), q = cc.clone().addScaledVector(e, Math.cos(b) * k1 * 1.15).addScaledVector(n, Math.sin(b) * k1 * 0.8); q.toArray(pos, (i * M + j) * 3); }
      }
      g.attributes.position.needsUpdate = true; g.computeVertexNormals();
    },
  });
}
/** órtese curta: concha que vai do punho à articulação do meio do polegar, aberta do lado da palma */
function braceGeo(k: Kit) {
  const c = new THREE.CatmullRomCurve3([v(-1.35, 0.15, -2.4), v(-1.75, 0.15, -0.8), v(-2.3, 0.2, 0.9), k.at(1, 0, 0, 0.1, 0.5), k.at(1, 0, 0, 0.1, 2.4), k.at(1, 0, 0, 0.1, 4.0), k.at(1, 1, 0, 0.1, 0.9)]), R = [2.0, 1.9, 1.75, 1.6, 1.38, 1.22, 1.12], n = 60, m = 44, pos: number[] = [], idx: number[] = [], hint = v(0.55, 0.83, 0);
  for (let i = 0; i <= n; i++) {
    const u = i / n * (R.length - 1), a = Math.min(R.length - 2, Math.floor(u)), r = lerp(R[a], R[a + 1], u - a), p = c.getPoint(i / n), t = c.getTangent(i / n), y = hint.clone().addScaledVector(t, -hint.dot(t)).normalize(), x = new THREE.Vector3().crossVectors(y, t), round = 1 - 0.18 * Math.pow(Math.abs(i / n * 2 - 1), 8);
    for (let j = 0; j <= m; j++) { const g = (j / m - 0.5) * 2 * 2.3 * round; pos.push(...p.clone().addScaledVector(y, -Math.cos(g) * r).addScaledVector(x, Math.sin(g) * r).toArray()); if (i < n && j < m) { const b = i * (m + 1) + j; idx.push(b, b + 1, b + m + 1, b + 1, b + m + 2, b + m + 1); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
