// Capturas das doenças da mão em carpal-dev.html. Usa o Chrome instalado se o Chromium do Playwright faltar.
// node tools/hand-shots.mjs '[["nome","p=gatilho&e=trava&tt=2"]]'
import { chromium } from 'playwright';
const URL = process.env.URL || 'http://localhost:5181';
const args = ['--use-gl=angle', '--use-angle=metal', '--ignore-gpu-blocklist'];
const b = await chromium.launch({ args }).catch(() => chromium.launch({ channel: 'chrome', args }));
const p = await b.newPage({ viewport: { width: 1200, height: 800 } }); const errs = [];
p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text().slice(0, 300)); });
await p.goto(`${URL}/carpal-dev.html`); await p.waitForFunction(() => window.__cv, null, { timeout: 60000 }); await p.waitForTimeout(3000);
for (const [n, h] of JSON.parse(process.argv[2])) {
  errs.length = 0; await p.evaluate(h => { location.hash = h; }, h); await p.waitForTimeout(1800);
  await p.screenshot({ path: `docs/shots/mao-${n}.jpg`, quality: 80 }); console.log(n, errs.length ? errs.slice(0, 3) : 'ok');
}
await b.close();
