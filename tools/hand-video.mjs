// Grava as animações da mão em MP4, quadro a quadro (relógio virtual: não perde quadros, mesmo em computador lento).
//   node tools/hand-video.mjs '[{"nome":"placa-3","hash":"p=radio&t=placa&s=3","seg":9}]'
//   node tools/hand-video.mjs lista.json          (o mesmo JSON, em arquivo)
//   node tools/hand-video.mjs --medir             (mede quanto dura cada etapa → docs/mao-duracoes.json)
// Campos: nome, hash, seg (padrão 8), rotulos (true mostra nomes), fundo (cor CSS), giro (graus por segundo em volta do alvo), zoom (1 = padrão; 1.3 = mais perto).
// Ambiente: URL (http://localhost:5181), OUT (docs/shots/video), W, H, FPS (1920, 1080, 30). Vertical (Shorts): W=1080 H=1920.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const E = process.env, URL = E.URL || 'http://localhost:5181', OUT = E.OUT || 'docs/shots/video', FPS = +(E.FPS || 30), arg = process.argv[2];
if (!arg) { console.error('Informe a lista de cenas (JSON ou arquivo) ou --medir'); process.exit(1); }
const medir = arg === '--medir', W = medir ? 480 : +(E.W || 1920), H = medir ? 360 : +(E.H || 1080);
const args = ['--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist'];
const b = await chromium.launch({ args }).catch(() => chromium.launch({ channel: 'chrome', args }));
const open = async () => {
  const p = await b.newPage({ viewport: { width: W, height: H } }); p.errs = []; p.on('pageerror', e => p.errs.push(e.message));
  // relógio virtual: a página só anda quando o gravador manda
  await p.addInitScript(() => {
    const now = performance.now.bind(performance), raf = window.requestAnimationFrame.bind(window); let at = null, q = [];
    performance.now = () => at ?? now();
    window.requestAnimationFrame = f => at === null ? raf(t => at === null ? f(t) : q.push(f)) : q.push(f);
    window.__clock = { take() { at = now(); }, step(ms) { at += ms; const r = q; q = []; for (const f of r) f(at); } };
  });
  await p.goto(`${URL}/carpal-dev.html`); await p.waitForFunction(() => window.__cv, null, { timeout: 60000 }); await p.waitForTimeout(2000);
  await p.addStyleTag({ content: '#hud,#tip{display:none!important}#v{inset:0!important}' });
  await p.evaluate(() => dispatchEvent(new Event('resize'))); await p.waitForTimeout(400);
  await p.evaluate(() => window.__clock.take()); await p.waitForTimeout(100);
  return p;
};
const start = async (p, c) => {
  await p.evaluate(({ c }) => new Promise((ok, falha) => {
    const h = c.hash + (c.rotulos ? '&labels=1' : ''), go = () => {
      const V = window.__cv; if (c.fundo) document.getElementById('v').style.background = c.fundo;
      window.__clock.step(1); V.replay(); if (c.zoom) { V.camera.zoom = c.zoom; V.camera.updateProjectionMatrix(); } V.dirty = true; ok(0);
    };
    if (location.hash === '#' + h) return go(); addEventListener('hashchange', () => setTimeout(() => { try { go(); } catch (e) { falha(e); } }, 0), { once: true }); location.hash = h;
  }), { c });
};
const step = (p, ms, giro = 0) => p.evaluate(({ ms, giro }) => {
  const V = window.__cv;
  if (giro) { const o = V.camera.position.clone().sub(V.controls.target); o.applyAxisAngle(V.camera.up, giro * Math.PI / 180); V.camera.position.copy(V.controls.target).add(o); V.dirty = true; }
  window.__clock.step(ms);
}, { ms, giro });
const pool = async (list, n, fn) => { const q = [...list]; await Promise.all(Array.from({ length: Math.min(n, q.length) }, async () => { const p = await open(); while (q.length) await fn(p, q.shift()); await p.close(); })); };

if (medir) {
  const p0 = await open();
  const list = await p0.evaluate(async () => {
    const { HAND_PATHOLOGIES: P } = await import('/src/hand/ext/index.ts'), { CARPAL_TREATMENTS: C } = await import('/src/hand/catalog.ts');
    return [...C.flatMap(t => t.steps.map((_, i) => `t=${t.id}&s=${i + 1}`)), ...P.flatMap(p => p.treatments.flatMap(t => t.steps.map((_, i) => `p=${p.id}&t=${t.id}&s=${i + 1}`)))];
  }); await p0.close();
  const res = {}, MAX = 15;
  await pool(list, 4, async (p, hash) => {
    await start(p, { hash }); let last = 0, prev = null;
    for (let s = 0.5; s <= MAX; s += 0.5) { for (let i = 0; i < 5; i++) await step(p, 100); const a = await p.screenshot(); if (prev && !a.equals(prev)) last = s; prev = a; }
    res[hash] = last >= MAX - 1 ? 'contínua' : last; if (p.errs.length) console.log('ERRO', hash, p.errs.splice(0));
  });
  writeFileSync('docs/mao-duracoes.json', JSON.stringify(Object.fromEntries(list.map(h => [h, res[h]])), null, 1) + '\n'); console.log(`${list.length} etapas medidas`);
} else {
  const list = JSON.parse(existsSync(arg) ? readFileSync(arg, 'utf8') : arg); mkdirSync(OUT, { recursive: true });
  await pool(list, 3, async (p, c) => {
    const n = Math.round((c.seg || 8) * FPS), file = `${OUT}/${c.nome}.mp4`;
    const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-r', FPS, '-i', '-', '-c:v', 'libx264', '-crf', '16', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', file].map(String), { stdio: ['pipe', 'inherit', 'inherit'] });
    await start(p, c);
    for (let i = 0; i < n; i++) { await step(p, 1000 / FPS, (c.giro || 0) / FPS); if (!ff.stdin.write(await p.screenshot({ type: 'jpeg', quality: 95 }))) await once(ff.stdin, 'drain'); }
    ff.stdin.end(); const [code] = await once(ff, 'close'); console.log(file, code || p.errs.length ? `ERRO ${code} ${p.errs.splice(0)}` : `ok (${n} quadros)`);
  });
}
await b.close();
