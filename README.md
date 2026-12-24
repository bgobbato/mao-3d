# Mão 3D

Modelo 3D animado da mão e do punho, para explicar doenças e tratamentos a pacientes. Feito em TypeScript + [three.js](https://threejs.org). Toda a geometria é desenhada por código: não há malhas nem texturas baixadas.

*Animated 3D hand and wrist model for patient education (10 conditions, 27 treatments, 85 animated steps). Texts in Brazilian Portuguese. Code: MIT. Texts and images: CC BY 4.0.*

![Placa no rádio](docs/capturas/mao-radio-placa.jpg)

## Aviso
Material **educativo e ilustrativo**. Não substitui consulta e não serve para diagnóstico, planejamento cirúrgico ou treinamento. As animações simplificam a anatomia e a técnica, e aceleram o tempo. **Os textos e as técnicas ainda estão em revisão médica**: confira tudo antes de mostrar a pacientes.

## Como usar
```bash
npm install
npm run dev
```
Abra http://localhost:5181/. Para gerar a versão estática, em `dist/`: `npm run build`.

Cada etapa tem endereço próprio: `carpal-dev.html#p=<doença>&e=<estágio>&t=<tratamento>&s=<etapa>`. Extras: `labels=1`, `skin=1`, `ossos=1`, `tt=<segundos>` (congela).

## O que tem
Túnel do carpo, De Quervain, dedo em gatilho, tenossinovite dos extensores, fratura do escafoide, fratura do rádio distal, rizartrose, dedo em martelo, corte do tendão flexor e cisto dorsal do punho. Lista completa em [docs/INVENTARIO-MAO.md](docs/INVENTARIO-MAO.md).

## Usar no seu projeto
```ts
import { getHandViewer } from './src/hand/viewer';
import { HAND_PATHOLOGIES } from './src/hand/ext';

const V = getHandViewer();
V.mount(document.getElementById('palco')!);
await V.ready;
V.setPathology(HAND_PATHOLOGIES.find(p => p.id === 'radio')!);
V.setPathTreatment('placa');
V.setPathStep(3);
```
**Nova doença:** crie um arquivo em `src/hand/ext/` seguindo `types.ts` e inclua em `ext/index.ts`.

## Gravar vídeos
Com a página ligada (precisa de ffmpeg e Google Chrome):
```bash
node tools/hand-video.mjs '[{"nome":"placa","hash":"p=radio&t=placa&s=3","seg":8}]'
node tools/hand-video.mjs docs/mao-cenas.json
```

## Conferir
```bash
npm run check
node tools/hand-live.mjs
```

## Limites conhecidos
- Feridas mais abertas que na vida real, sem sangramento e sem fáscia palmar.
- A pele não acompanha todos os movimentos dos dedos; o polegar só dobra nas duas últimas articulações.
- Faltam adutor do polegar, interósseos e lumbricais.
- Não testado em celular ou tablet reais.

## Licença
- Código: [MIT](LICENSE).
- Textos para pacientes (dentro do código) e conteúdo de `docs/`: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/deed.pt-br). Crédito sugerido: "Mão 3D, github.com/bgobbato/mao-3d".

Geometria, código e textos foram feitos do zero, com ajuda de IA, a partir de anatomia e técnica cirúrgica de conhecimento geral. Referências de forma: [placa volar](https://pmc.ncbi.nlm.nih.gov/articles/PMC7047294) e [fios de Kirschner](https://pmc.ncbi.nlm.nih.gov/articles/PMC6382040).
