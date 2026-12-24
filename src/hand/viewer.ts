// Viewer da mão com várias doenças. Sem doença escolhida, é exatamente o viewer do túnel do carpo.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { CarpalViewer } from './carpal';
import { buildSkin, rays } from './bones';
import { patch, v, WARP, type Kit } from './ext/kit';
import type { Built, Params, Pathology, View } from './ext/types';

interface Entry { built: Built; root: THREE.Group }

export class HandViewer extends CarpalViewer {
  path: Pathology | null = null; stage = 'normal'; treat: string | null = null; pstep = 0;
  private entry: Entry | null = null;
  private p: Params = {}; private pt: Params = {}; private lastT = 0;
  private hidden = new Set<THREE.Object3D>(); private poseN = 0; private ghosts = new Set<THREE.Mesh>(); private thumbAt = v(0, 0, 0);
  private carpalLabels: { key: string; el: HTMLDivElement }[] | null = null; private carpalAnchors: Map<string, THREE.Vector3> | null = null;

  setPathology(def: Pathology | null) {
    if (def === this.path) return;
    if (this.entry) this.leave();
    this.path = def; this.treat = null; this.pstep = 0; this.stage = def?.stages[0].id ?? 'normal';
    if (!def) return;
    super.setState('normal'); super.setTreatment(null); this.snap();
    // montada a cada escolha: esconder/translucidez voltam a valer sempre
    const root = new THREE.Group(); root.userData.pathRoot = true; this.scene.add(root);
    const e: Entry = { root, built: def.build(this.kit(root)) };
    root.traverse(o => { if (!(o as THREE.Mesh).isMesh) return; if (o.userData.key) this.pickables.push(o); else o.raycast = () => { /* ignora */ }; });
    this.entry = e;
    this.carpalLabels = this.labelEls; this.carpalAnchors = this.anchors;
    this.anchors = new Map(); this.labelLayer.innerHTML = ''; this.labelEls = [];
    const k = this.kit(e.root);
    for (const L of def.labels) {
      const el = document.createElement('div'); el.textContent = L.text;
      el.style.cssText = 'position:absolute;left:0;top:0;white-space:nowrap;font:600 11.5px system-ui,sans-serif;color:#fff;background:rgba(18,64,75,.88);padding:2px 7px;border-radius:6px;pointer-events:none';
      this.labelLayer.appendChild(el); this.labelEls.push({ key: L.text, el }); this.anchors.set(L.text, L.at(k));
    }
    this.apply_(true); this.look(def.view);
  }
  private leave() {
    const old = this.entry!.root; this.scene.remove(old); old.traverse(o => { (o as THREE.Mesh).geometry?.dispose(); });
    this.pickables = this.pickables.filter(o => { let q: THREE.Object3D | null = o; while (q && q !== this.entry!.root) q = q.parent; return !q; });
    this.entry = null; WARP.value.set(-2.4, 0, 0, 0); this.shiftThumb(v(0, 0, 0));
    for (const o of this.hidden) o.visible = true; this.hidden.clear();
    for (const m of this.ghosts) { m.material = m.userData.orig; m.children.forEach(c => { c.visible = true; }); } this.ghosts.clear();
    for (const d of this.digits) this.setFinger(d.ray.digit as 1, []);
    if (this.carpalLabels) { this.labelLayer.innerHTML = ''; this.labelEls = this.carpalLabels; for (const l of this.labelEls) this.labelLayer.appendChild(l.el); this.anchors = this.carpalAnchors!; }
    this.look({ t: [-0.9, 0.2, 5.6], p: [8.5, 27, -15], up: [0, 1, 0] }); this.dirty = true; this.poseDirty = true; this.syncVisibility();
  }
  setStage(id: string) { this.stage = id; this.apply_(false); }
  setPathTreatment(id: string | null) { this.treat = id; this.pstep = id ? 1 : 0; this.apply_(false); const s = this.step_(); this.look(s?.view ?? this.path!.view); }
  setPathStep(k: number) {
    const tr = this.path?.treatments.find(t => t.id === this.treat); if (!tr) return; this.pstep = Math.max(1, Math.min(tr.steps.length, k)); this.apply_(false);
    this.look(this.step_()?.view ?? this.path!.view);
  }
  /** repete a animação da etapa atual, partindo do fim da etapa anterior */
  override replay() {
    const d = this.path; if (!d) { super.replay(); return; }
    this.apply_(false); const tr = d.treatments.find(t => t.id === this.treat), prev = tr?.steps[this.pstep - 2];
    let id = this.stage; if (tr && id === d.stages[0].id) id = d.treatStage;
    // no estágio (sem tratamento) recomeça do normal; na etapa 1, do estágio tratado
    this.p = { ...d.base, ...(tr ? d.stages.find(x => x.id === id)!.p : d.stages[0].p), ...prev?.p }; this.dirty = true;
  }
  private step_() { return this.path?.treatments.find(t => t.id === this.treat)?.steps[this.pstep - 1]; }
  /** recomputa o alvo dos parâmetros */
  private apply_(instant: boolean) {
    const d = this.path; if (!d) return; const s = this.step_();
    let id = this.stage; if (s && id === d.stages[0].id) id = d.treatStage;
    this.pt = { ...d.base, ...d.stages.find(x => x.id === id)!.p, ...s?.p }; if (instant) this.p = { ...this.pt }; this.t0 = performance.now();
  }
  override snap() { super.snap(); if (this.path) this.p = { ...this.pt }; }
  look(w: View) {
    if (!this.controls) return; const up = v(...(w.up ?? [0, 0, 1]));
    if (!this.camera.up.equals(up)) {
      this.controls.dispose(); this.camera.up.copy(up); this.controls = new OrbitControls(this.camera, this.renderer.domElement); this.controls.enableDamping = true; this.controls.minDistance = 3; this.controls.maxDistance = 75;
      this.controls.addEventListener('change', () => { this.dirty = true; });
    }
    this.controls.minDistance = 3; this.plane.constant = 100; this.controls.target.set(...w.t); this.camera.position.set(...w.p); this.controls.update(); this.dirty = true;
  }
  override setView(name: Parameters<CarpalViewer['setView']>[0]) {
    if (this.controls && !this.camera.up.equals(v(0, 1, 0))) this.look({ t: [0, 0, 0], p: [8, 20, -10], up: [0, 1, 0] });
    super.setView(name);
  }
  protected override infoFor(key: string) { return this.path?.info[key] ?? super.infoFor(key); }

  protected override tick(t: number) {
    if (this.entry) {
      const dt = Math.min(0.1, this.lastT ? (t - this.lastT) / 1000 : 0.016);
      for (const k of Object.keys(this.pt)) { const d = this.pt[k] - (this.p[k] ?? 0); this.p[k] = Math.abs(d) < 1e-3 ? this.pt[k] : (this.p[k] ?? 0) + d * (1 - Math.exp(-dt * 2.4)); }
      this.entry.built.update(this.p, this.freeze ?? Math.max(0, (performance.now() - this.t0) / 1000));
      // incisão/cicatriz precisam da pele como referência
      this.skin.visible = this.skinOn || this.p.inc > 0.5 || this.p.scar > 0.5;
    }
    this.lastT = t; super.tick(t);
  }
  protected override syncVisibility() { super.syncVisibility(); for (const o of this.hidden) o.visible = false; }

  private shiftThumb(d: THREE.Vector3) {
    if (d.distanceTo(this.thumbAt) < 1e-4) return;
    const delta = d.clone().sub(this.thumbAt); this.thumbAt.copy(d);
    this.thumbMc().position.add(delta); const root = this.digits[0].joints[0].parent!; root.position.add(delta); root.updateMatrixWorld(true);
    this.poseN++; this.poseDirty = true; this.dirty = true;
  }
  private bonesOf(key: string) { return this.pickables.filter(o => o.userData.key === key && (o as THREE.Mesh).isMesh && !this.isOwn(o)) as THREE.Mesh[]; }
  private isOwn(o: THREE.Object3D) { for (let q = o.parent; q; q = q.parent) if (q.userData.pathRoot) return true; return false; }
  private thumbMc() { return this.bonesOf('metacarpos')[0]; }

  private kit(root: THREE.Group): Kit {
    const at = (d: number, s: number, x: number, y: number, z: number) => this.at(d, s, x, y, z);
    const self = this; const rc = new THREE.Raycaster(); let skinData: ReturnType<typeof buildSkin> | null = null;
    const skin = () => skinData ??= buildSkin(rays.map(r => r.seg.map((s, k) => at(r.digit, k, 0, 0, k === r.seg.length - 1 ? s.L - 0.25 : s.L))));
    const solid = () => ['radio', 'ulna', 'escafoide', 'semilunar', 'piramidal', 'trapezio', 'trapezoide', 'capitato', 'hamato', 'metacarpos'].flatMap(k => this.bonesOf(k));
    // todos os materiais originais precisam acompanhar a deformação (fratura do rádio); a ulna fica parada
    const ulna = this.bonesOf('ulna'); for (const m of ulna) if (!m.userData.own) { m.material = (m.material as THREE.Material).clone(); m.userData.own = true; }
    this.scene.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || ulna.some(u => u === m || u === m.parent)) return; patch(m.material as THREE.Material); m.frustumCulled = false; });
    return {
      root, at,
      seg: (d, i) => rays[d - 1].seg[i],
      finger: (d, flex) => {
        const dg = this.digits[d - 1], next = dg.ray.rest.map((r, i) => flex?.[i] ?? r);
        if (next.every((a, i) => Math.abs(a - dg.pose[i]) < 0.15)) return; this.setFinger(d, next); this.poseN++;
      },
      bones: k => this.bonesOf(k),
      hide: o => { this.hidden.add(o); o.visible = false; },
      thumbShift: d => this.shiftThumb(d),
      hideSoft: (...keys) => { for (const o of this.softObjs) if (!keys.length || keys.includes(o.userData.key)) { this.hidden.add(o); o.visible = false; } },
      ghost: (m, opacity) => {
        if (!m.userData.orig) { m.userData.orig = m.material; const g = (m.material as THREE.Material).clone(); g.userData = { ...g.userData, patched: false }; g.transparent = true; m.userData.ghost = patch(g); }
        const on = opacity < 0.99; m.material = on ? m.userData.ghost : m.userData.orig; (m.userData.ghost as THREE.Material).opacity = opacity; (m.userData.ghost as THREE.Material).depthWrite = opacity > 0.6;
        m.children.forEach(c => { c.visible = !on; }); this.ghosts.add(m);
      },
      skin: (opacity = 0.22) => {
        const g = skin().geo.clone(); g.deleteAttribute('color');
        const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ color: 0xe9b79c, roughness: 0.6, transparent: true, opacity, depthWrite: false }))); m.renderOrder = 5; m.frustumCulled = false; m.raycast = () => { /* ignora */ };
        return m;
      },
      surf: (x, z, side, fb) => { rc.set(v(x, side * 12, z), v(0, -side, 0)); const h = rc.intersectObjects(solid(), false)[0]; return h ? h.point.y : fb; },
      skinTop: (x, z) => this.skinTop(x, z),
      skinDorsal: (x, z) => { const g = skin().geo.attributes.position; let y = 4; for (let i = 0; i < g.count; i++) if (Math.abs(g.getX(i) - x) < 0.3 && Math.abs(g.getZ(i) - z) < 0.3) y = Math.min(y, g.getY(i)); return y > 3 ? -2 : y; },
      flexor: (d, which) => { const T = this.tendons[(d - 2) * 4 + (which === 'fdp' ? 0 : 1)]; const mesh = this.pickables.find(o => (o as THREE.Mesh).geometry === T.tube.geo)!; const sheath = this.softObjs.find(o => (o as THREE.Mesh).geometry === T.sheath!.geo) ?? null; return { pts: T.path(), mesh, sheath }; },
      cast: (color, zMax, thumb) => {
        const g = skin().geo.clone(); g.deleteAttribute('color'); const p = g.attributes.position, n = g.attributes.normal, src = g.index!.array, idx: number[] = [];
        for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * 0.14, p.getY(i) + n.getY(i) * 0.14, p.getZ(i) + n.getZ(i) * 0.14);
        const end = thumb ? at(1, 1, 0, 0, this.digits[0].ray.seg[1].L * 0.8) : null, base = thumb ? at(1, 0, 0, 0, 0) : null, ax = end ? end.clone().sub(base!) : null;
        const inside = (i: number) => {
          const q = v(p.getX(i), p.getY(i), p.getZ(i)); if (q.z < -4.9) return false; if (q.z < zMax && !(thumb && q.x < -3.4 && q.z > 2)) return true; if (!ax) return false;
          const u = q.clone().sub(base!).dot(ax) / ax.lengthSq(); return u > 0 && u < 1 && q.distanceTo(base!.clone().addScaledVector(ax, u)) < 1.7;
        };
        for (let i = 0; i < src.length; i += 3) if (inside(src[i]) && inside(src[i + 1]) && inside(src[i + 2])) idx.push(src[i], src[i + 1], src[i + 2]);
        g.setIndex(idx);
        const m = new THREE.Mesh(g, patch(new THREE.MeshStandardMaterial({ color, roughness: 0.7, transparent: true, opacity: 0.55, depthWrite: false, side: THREE.DoubleSide }))); m.renderOrder = 6; m.frustumCulled = false; m.raycast = () => { /* ignora */ };
        return m;
      },
      get pose() { return self.poseN; },
    };
  }
}

let inst: HandViewer | null = null;
export function getHandViewer(): HandViewer { return inst ??= new HandViewer(); }
