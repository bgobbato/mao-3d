// Gera docs/INVENTARIO-MAO.md a partir do próprio código. Uso: npx tsx tools/hand-inventario.ts
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { HAND_PATHOLOGIES } from '../src/hand/ext/index';
import { CARPAL_STATES, CARPAL_TREATMENTS, CARPAL_INFO, CARPAL_LABELS } from '../src/hand/catalog';
const cel = (s: string) => s.replace(/\|/g, '/').replace(/\n/g, ' ');
const D = [
  { id: 'nenhum (é a tela inicial)', label: 'Túnel do carpo', stages: CARPAL_STATES as { id: string; label: string }[], tr: CARPAL_TREATMENTS.map(t => ({ ...t, kind: 'cirurgia' })), info: Object.keys(CARPAL_INFO).length, lab: CARPAL_LABELS.length },
  ...HAND_PATHOLOGIES.map(p => ({ id: '`' + p.id + '`', label: p.label, stages: p.stages as { id: string; label: string }[], tr: p.treatments as { id: string; label: string; kind: string; steps: { t: string }[] }[], info: Object.keys(p.info).length, lab: p.labels.length })),
];
const sum = (f: (d: (typeof D)[0]) => number) => D.reduce((a, d) => a + f(d), 0);
const o = ['# Inventário da mão e punho 3D', '', 'Gerado por `npx tsx tools/hand-inventario.ts`. Não editar à mão.', '',
  '## Resumo', '', '| Item | Total |', '|---|---|', `| Doenças | ${D.length} |`, `| Estágios (com o normal) | ${sum(d => d.stages.length)} |`, `| Tratamentos animados | ${sum(d => d.tr.length)} |`, `| Etapas animadas | ${sum(d => d.tr.reduce((a, t) => a + t.steps.length, 0))} |`, `| Balões explicativos | ${sum(d => d.info)} |`, `| Rótulos | ${sum(d => d.lab)} |`, '', '## Doenças e tratamentos'];
for (const d of D) {
  o.push('', `### ${d.label}`, '', `- Endereço (\`p=\`): ${d.id}`, `- Estágios: ${d.stages.map(s => `${s.label} (\`${s.id}\`)`).join(' · ')}`, `- Balões: ${d.info}. Rótulos: ${d.lab}`, '', '| Tratamento | `t=` | Tipo | Etapas |', '|---|---|---|---|');
  for (const t of d.tr) o.push(`| ${cel(t.label)} | \`${t.id}\` | ${t.kind} | ${t.steps.map((s, i) => `${i + 1}. ${cel(s.t)}`).join('<br>')} |`);
}
o.push('', '## Arquivos', '', '| Arquivo | Linhas | O que é |', '|---|---|---|');
const O: Record<string, string> = {
  'bones.ts': 'Ossos do punho e da mão, falanges e pele', 'carpal.ts': 'Cena do túnel do carpo: ligamento, nervo, tendões, músculos', 'catalog.ts': 'Textos do túnel do carpo', 'release.ts': 'Cirurgia do túnel do carpo', 'viewer.ts': 'Visualizador: câmera, camadas, etapas, rótulos e balões',
  'ext/types.ts': 'Formato de uma doença', 'ext/index.ts': 'Lista das doenças', 'ext/kit.ts': 'Peças básicas de desenho', 'ext/proc-kit.ts': 'Instrumentos, feridas e pontos', 'ext/release.ts': 'Abertura de túneis e polias', 'ext/hardware.ts': 'Parafusos, placa, fios, prótese e gesso', 'ext/dorsal.ts': 'Peças do dorso do punho', 'ext/extensors.ts': 'Tendões extensores',
  'ext/dequervain.ts': 'De Quervain', 'ext/trigger.ts': 'Dedo em gatilho', 'ext/tenosynovitis.ts': 'Tenossinovite: textos', 'ext/tenosynovitis.scene.ts': 'Tenossinovite: 3D', 'ext/scaphoid.ts': 'Fratura do escafoide', 'ext/radius.ts': 'Fratura do rádio distal', 'ext/rhizarthrosis.ts': 'Rizartrose', 'ext/mallet.ts': 'Dedo em martelo', 'ext/laceration.ts': 'Corte do tendão flexor', 'ext/ganglion.ts': 'Cisto: textos', 'ext/ganglion.scene.ts': 'Cisto: 3D',
};
const L = (f: string) => readFileSync(f, 'utf8').split('\n').length - 1;
for (const f of [...readdirSync('src/hand').filter(f => f.endsWith('.ts')), ...readdirSync('src/hand/ext').map(f => 'ext/' + f)]) o.push(`| \`src/hand/${f}\` | ${L('src/hand/' + f)} | ${O[f] ?? '(sem descrição)'} |`);
for (const f of readdirSync('tools').filter(f => f.startsWith('hand-'))) o.push(`| \`tools/${f}\` | ${L('tools/' + f)} | ${({ 'hand-live.mjs': 'Clica em tudo e acusa erros', 'hand-sheet.mjs': 'Folha de imagens das etapas', 'hand-shots.mjs': 'Imagens avulsas', 'hand-inventario.ts': 'Gera este inventário', 'hand-video.mjs': 'Grava as animações em MP4', 'hand-guia-videos.ts': 'Gera o guia para vídeos' } as Record<string, string>)[f] ?? ''} |`);
o.push('', '## Imagens, malhas e sons', '', `- Malhas baixadas: nenhuma. Texturas em arquivo: nenhuma. Sons: nenhum. Tudo é desenhado pelo código.`, `- Imagens de demonstração: ${readdirSync('docs/capturas').filter(f => f.startsWith('mao-')).map(f => `\`docs/capturas/${f}\``).join(', ')}.`, '');
writeFileSync('docs/INVENTARIO-MAO.md', o.join('\n'));
