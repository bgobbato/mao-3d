// Cisto (gânglio) dorsal do punho: textos, câmeras e etapas. A cena 3D está em ganglion.scene.ts (clean-room).
import { EXT_INFO } from './extensors';
import { buildGanglion, GANGLION_STEPS } from './ganglion.scene';
import { v } from './kit';
import { DECISION, type Pathology, type View } from './types';

const VIEW: View = { t: [-0.6, -1.5, 0.4], p: [-13, -14, -7] };
const MED: View = { t: [-0.6, -1.5, 0.4], p: [-5, -21, -3] };
const PUNC: View = { t: [-1.7, -2.4, 0.4], p: [-4, -15.5, -9] };
const CIR: View = { t: [-0.5, -2.1, 0.2], p: [-4.5, -14, -5.5] };
const OUT: View = { t: [-0.2, -2.8, 0], p: [2.5, -16.5, -7] };
const FIM: View = { t: [0, -0.8, 3], p: [-12, -28, -7] };

export const ganglion: Pathology = {
  id: 'cisto', label: 'Cisto dorsal do punho',
  base: { size: 0, ...Object.fromEntries(GANGLION_STEPS.map(k => [k, 0])) },
  treatStage: 'grande',
  stages: [
    { id: 'normal', label: 'Normal', resumo: 'Entre os ossos do punho há cápsula e ligamentos que envolvem um líquido lubrificante.', sinais: ['Sem caroço.'], p: {} },
    { id: 'pequeno', label: 'Cisto pequeno', resumo: 'Uma bolsa com líquido espesso sai da articulação, em geral da região entre o escafoide e o semilunar, por um "pescoço". É benigno.', sinais: ['Caroço pequeno ou nenhum.', 'Desconforto ao apoiar a mão.'], p: { size: 0.45 } },
    { id: 'grande', label: 'Cisto grande', resumo: 'O cisto aparece como um caroço no dorso do punho. O tamanho pode variar e às vezes ele diminui sozinho.', sinais: ['Caroço visível, firme e arredondado.', 'Dor ou pressão ao estender o punho.'], p: { size: 1 } },
  ],
  treatments: [
    { id: 'observar', label: 'Acompanhar', kind: 'conservador', resumo: 'Se não dói nem atrapalha, pode-se apenas observar, depois de confirmado o diagnóstico.', recuperacao: 'Alguns cistos diminuem ou somem; outros permanecem. Não aperte nem bata no cisto. ' + DECISION, steps: [
      { t: 'Medir e observar', x: 'O médico mede o caroço e acompanha o tamanho e os sintomas.', p: { ob1: 1 }, view: MED },
      { t: 'Pode diminuir', x: 'Em parte das pessoas o cisto reduz com o tempo.', p: { ob2: 1 }, view: MED },
    ] },
    { id: 'aspirar', label: 'Punção (aspiração)', kind: 'procedimento', resumo: 'O líquido é retirado com uma agulha, no consultório.', recuperacao: 'Retorno rápido às atividades; a chance de o cisto voltar é considerável, porque a bolsa e o pescoço permanecem. ' + DECISION, steps: [
      { t: 'Agulha no cisto', x: 'Com a pele limpa e anestesiada, a agulha atravessa a pele e entra no cisto.', p: { as1: 1 }, view: PUNC },
      { t: 'Retirada do líquido', x: 'O líquido espesso e claro passa para a seringa. A bolsa murcha e o caroço diminui.', p: { as2: 1 }, view: PUNC },
      { t: 'Depois', x: 'A parede e o pescoço continuam ali. Por isso a bolsa pode voltar a encher, como mostra a animação.', p: { as3: 1 }, view: PUNC },
    ] },
    { id: 'retirar', label: 'Retirada cirúrgica', kind: 'cirurgia', resumo: 'Retira o cisto junto com o pescoço e um pequeno pedaço da cápsula. Aberta ou por artroscopia.', recuperacao: 'Pontos por cerca de 2 semanas; punho pode ficar rígido ou dolorido por 1 a 3 meses. O cisto pode voltar. ' + DECISION, steps: [
      { t: 'Incisão no dorso', x: 'Com anestesia, o cirurgião abre a pele sobre o cisto.', p: { ci1: 1 }, view: CIR },
      { t: 'Tendões afastados', x: 'Os tendões são afastados com cuidado. Aparecem o cisto e o pescoço que o liga à articulação.', p: { ci2: 1 }, view: CIR },
      { t: 'Retirada com o pescoço', x: 'O pescoço é cortado na origem, junto com um pequeno pedaço da cápsula, e o cisto sai inteiro.', p: { ci3: 1 }, view: OUT },
      { t: 'Fechamento e movimento', x: 'Os tendões voltam ao lugar e a pele é fechada com pontos. O movimento dos dedos e do punho é retomado conforme orientação.', p: { ci4: 1 }, view: FIM },
    ] },
  ],
  view: VIEW,
  info: { ...EXT_INFO, cisto: { title: 'Cisto (gânglio)', text: 'Bolsa de líquido espesso, benigna, que sai da articulação.' }, pediculo: { title: 'Pescoço do cisto', text: 'Ligação entre o cisto e a articulação.' } },
  labels: [{ key: 'c', text: 'Cisto', at: () => v(-0.85, -3.1, 0) }, { key: 'r', text: 'Retináculo dos extensores', at: () => v(0.8, -2.2, -1.9) }],
  build: buildGanglion,
};
