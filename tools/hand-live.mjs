// Teste ao vivo: clica em todas as doenças, estágios, tratamentos e etapas (sem congelar) e acusa erros, etapa trocada ou tela sem movimento.
import { chromium } from 'playwright';
const URL = process.env.URL || 'http://localhost:5181';
const args = ['--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist'];
const b = await chromium.launch({ args }).catch(() => chromium.launch({ channel: 'chrome', args }));
const open = async vp => { const p = await b.newPage({ viewport: vp }); p.errs = []; p.on('pageerror', e => p.errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' && !/404/.test(m.text())) p.errs.push(m.text().slice(0, 200)); }); await p.goto(`${URL}/carpal-dev.html`); await p.waitForFunction(() => window.__cv, null, { timeout: 60000 }); await p.waitForTimeout(2500); return p; };
let bad = 0, steps = 0;
const run = async (idx) => {
  const p = await open({ width: 1200, height: 800 });
  for (const i of idx) {
    await p.locator('#pts button').nth(i).click(); const name = await p.locator('#ttl').textContent();
    for (let s = 0; s < await p.locator('#sts button').count(); s++) { await p.locator('#sts button').nth(s).click(); await p.waitForTimeout(150); }
    for (let t = 0; t < await p.locator('#trs button').count(); t++) {
      await p.locator('#trs button').nth(t).click();
      const n = +(await p.locator('#stp b').textContent()).match(/\/(\d+)/)[1];
      for (let k = 1; k <= n; k++) {
        if (k > 1) await p.locator('#next').click();
        const txt = await p.locator('#stp b').textContent(); if (!txt.startsWith(`Etapa ${k}/${n}`)) { bad++; console.log('ETAPA', name, t, k, txt); }
        await p.waitForTimeout(500); const a = await p.locator('#v').screenshot(); await p.waitForTimeout(1100); const c = await p.locator('#v').screenshot(); steps++;
        if (a.equals(c)) { bad++; console.log('PARADO', name, t, k); }
      }
      await p.locator('#rep').click();
    }
    if (p.errs.length) { bad++; console.log('ERRO', name, p.errs.slice(0, 3)); p.errs.length = 0; }
  }
  await p.close();
};
const N = 10; await Promise.all([0, 1, 2].map(w => run(Array.from({ length: N }, (_, i) => i).filter(i => i % 3 === w))));
const m = await open({ width: 390, height: 844 }); await m.evaluate(() => { location.hash = 'p=gatilho&t=cirurgia&s=2&tt=4'; }); await m.waitForTimeout(1500); await m.screenshot({ path: 'docs/shots/mao-celular.jpg', quality: 75 });
console.log(`${steps} etapas ao vivo, ${bad} problemas`); await b.close();
