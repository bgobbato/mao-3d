// Tenossinovite dos extensores (compartimentos dorsais): textos, câmeras e etapas. A cena 3D está em tenosynovitis.scene.ts (clean-room).
import { EXT_INFO } from './extensors';
import { v } from './kit';
import { buildTenosynovitis, TENO_STEPS } from './tenosynovitis.scene';
import { DECISION, type Pathology, type View } from './types';

const VIEW: View = { t: [0, -1, 0.4], p: [-8, -23, -6] };
const TALA: View = { t: [0, -0.6, 0.6], p: [-13, -27, -9] };
const INJ: View = { t: [0.3, -1.8, 0.3], p: [-9, -16, -7] };
const CIR: View = { t: [0, -1.8, -1.1], p: [-3.5, -18.5, -5] };
const FIM: View = { t: [0, -0.8, 2.2], p: [-9, -29, -6] };

export const tenosynovitis: Pathology = {
  id: 'tenossinovite', label: 'Tenossinovite dos extensores',
  base: { sw: 0, red: 0, move: 1, ...Object.fromEntries(TENO_STEPS.map(k => [k, 0])) },
  treatStage: 'intensa',
  stages: [
    { id: 'normal', label: 'Normal', resumo: 'No dorso do punho, os tendões que esticam o punho e os dedos passam por seis túneis (compartimentos) sob o retináculo, envoltos por uma bainha lubrificante.', sinais: ['Movimento sem dor e sem inchaço.'], p: {} },
    { id: 'leve', label: 'Inflamação', resumo: 'A bainha (sinóvia) inflama e produz líquido, muitas vezes após esforço repetido.', sinais: ['Dor no dorso do punho ao mexer os dedos.', 'Inchaço leve.'], p: { sw: 0.5, red: 0.55 } },
    { id: 'intensa', label: 'Sinóvia espessa', resumo: 'A sinóvia fica espessa e forma volume antes e depois do retináculo. Pode estar ligada a doenças reumáticas, que precisam ser investigadas; em alguns casos há risco de o tendão se romper.', sinais: ['Inchaço que se move quando os dedos esticam.', 'Rangido, dor e perda de força.'], p: { sw: 1, red: 1 } },
  ],
  treatments: [
    { id: 'conservador', label: 'Tala e medicação', kind: 'conservador', resumo: 'Repouso relativo, tala, medicação quando indicada, fisioterapia e tratamento da causa (quando há doença reumática, junto com o reumatologista).', recuperacao: 'Acompanhamento ao longo de semanas a meses. ' + DECISION, steps: [
      { t: 'Repouso em tala', x: 'A tala apoia o punho e reduz o deslizamento dos tendões e o atrito.', p: { tm1: 1 }, view: TALA },
      { t: 'Controle da inflamação', x: 'Com repouso e medicação, o inchaço pode diminuir e a tala deixa de ser usada quando o médico orientar. Se não diminuir, o médico reavalia.', p: { tm2: 1 }, view: TALA },
    ] },
    { id: 'infiltracao', label: 'Infiltração', kind: 'procedimento', resumo: 'Aplicação de corticoide na bainha, em casos selecionados.', recuperacao: 'Efeito em dias a semanas; há riscos, incluindo enfraquecimento do tendão com aplicações repetidas. ' + DECISION, steps: [
      { t: 'Aplicação na bainha', x: 'A agulha entra na bainha e a medicação se espalha ao redor dos tendões, não dentro deles.', p: { in1: 1 }, view: INJ },
      { t: 'Redução do inchaço', x: 'A inflamação tende a ceder gradualmente. A resposta varia.', p: { in2: 1 }, view: INJ },
    ] },
    { id: 'sinovectomia', label: 'Sinovectomia', kind: 'cirurgia', resumo: 'Cirurgia que retira a sinóvia doente ao redor dos tendões, considerada quando a inflamação persiste.', recuperacao: 'Movimento orientado desde cedo; pontos por cerca de 2 semanas; reabilitação de 6 a 12 semanas. Pode haver rigidez e a sinovite pode voltar. ' + DECISION, steps: [
      { t: 'Incisão no dorso', x: 'Com anestesia, o cirurgião faz um corte no dorso do punho.', p: { si1: 1 }, view: CIR },
      { t: 'Abertura do retináculo', x: 'O retináculo é aberto, como duas abas, para alcançar os tendões.', p: { si2: 1 }, view: CIR },
      { t: 'Retirada da sinóvia', x: 'O tecido inflamado é removido aos poucos em volta dos tendões, e cada tendão é conferido.', p: { si3: 1 }, view: CIR },
      { t: 'Fechamento e movimento', x: 'O retináculo é recolocado (às vezes parte dele passa por baixo dos tendões, como proteção) e a pele é fechada. Os dedos voltam a se mover de forma orientada.', p: { si4: 1 }, view: FIM },
    ] },
  ],
  view: VIEW,
  info: { ...EXT_INFO, sinovia: { title: 'Sinóvia inflamada', text: 'Tecido que reveste os tendões. Quando inflama, fica espesso e produz líquido.' } },
  labels: [
    { key: 'edc', text: 'Extensores dos dedos (4º)', at: () => v(0.3, -2.3, -3) }, { key: 'ret', text: 'Retináculo dos extensores', at: () => v(1.2, -2.2, -1.5) },
    { key: 'ecu', text: 'Extensor ulnar (6º)', at: () => v(2.45, -1.6, 0.4) }, { key: 'epl', text: 'Extensor longo do polegar (3º)', at: () => v(-2, -1.9, 0.2) },
  ],
  build: buildTenosynovitis,
};
