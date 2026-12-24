// Folha de contato: todas as etapas de todos os tratamentos da mão, em vários instantes. Confere erros no console.
// node tools/hand-sheet.mjs <pasta de saída> [doença,doença]   (servidor em URL, padrão http://localhost:5181)
import { chromium } from 'playwright';
const URL = process.env.URL || 'http://localhost:5181', out = process.argv[2] || 'docs/shots', only = process.argv[3]?.split(',');
const args = ['--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist'];
const b = await chromium.launch({ args }).catch(() => chromium.launch({ channel: 'chrome', args }));
const p = await b.newPage({ viewport: { width: 1200, height: 800 } }); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text().slice(0, 200)); });
await p.goto(`${URL}/carpal-dev.html`); await p.waitForFunction(() => window.__cv, null, { timeout: 60000 }); await p.waitForTimeout(2500);
const defs = await p.evaluate(async () => (await import('/src/hand/ext/index.ts')).HAND_PATHOLOGIES.map(d => ({ id: d.id, t: d.treatments.map(t => ({ id: t.id, n: t.steps.length })) })));
const TT = [0.6, 2, 4, 7];
for (const d of defs) {
  if (only && !only.includes(d.id)) continue;
  for (const t of d.t) {
    const rows = [];
    for (let s = 1; s <= t.n; s++) for (const tt of TT) {
      await p.evaluate(h => { location.hash = h; }, `p=${d.id}&t=${t.id}&s=${s}&tt=${tt}`); await p.waitForTimeout(700);
      rows.push([`${d.id}/${t.id} ${s} @${tt}s`, (await p.screenshot({ type: 'jpeg', quality: 70 })).toString('base64')]);
    }
    const q = await b.newPage({ viewport: { width: 1640, height: 100 } });
    await q.setContent(`<body style="margin:0;display:grid;grid-template-columns:repeat(4,410px);font:12px sans-serif">${rows.map(r => `<div>${r[0]}<br><img width=406 src="data:image/jpeg;base64,${r[1]}"></div>`).join('')}`);
    await q.waitForTimeout(200); await q.screenshot({ path: `${out}/folha-${d.id}-${t.id}.jpg`, quality: 80, fullPage: true }); await q.close();
    console.log(d.id, t.id, t.n, 'erros:', errs.length, errs[0] ?? ''); errs.length = 0;
  }
}
await b.close();
