// Textos para o paciente — síndrome do túnel do carpo (PT-BR simples).
// Regras (CFM 2.336/2023): sem promessa de resultado, sem "cura", sem superlativos, prazos aproximados.

export interface CarpalStateInfo { id: 'normal' | 'leve' | 'moderada' | 'grave'; label: string; resumo: string; sintomas: string[]; nota: string }
export interface CarpalStep { t: string; x: string }
export interface CarpalTreatment { id: 'liberacao'; label: string; resumo: string; steps: CarpalStep[]; recuperacao: string; nota: string }

export const CARPAL_DECISION = 'A decisão sobre o tratamento é individual e deve ser tomada em conversa com o seu médico, depois do exame e, quando indicado, da eletroneuromiografia.';

export const CARPAL_STATES: CarpalStateInfo[] = [
  {
    id: 'normal', label: 'Punho normal',
    resumo: 'O túnel do carpo é um espaço estreito na base da mão. O fundo e as laterais são formados pelos ossos do carpo e o teto é um ligamento forte, o ligamento transverso do carpo. Por dentro passam o nervo mediano e nove tendões que dobram os dedos.',
    sintomas: ['Sem formigamento nem dormência.', 'Força de pinça e de preensão preservadas.'],
    nota: 'No punho sem alterações há espaço suficiente para o nervo e para os tendões deslizarem.',
  },
  {
    id: 'leve', label: 'Compressão leve',
    resumo: 'O espaço fica um pouco mais apertado e o nervo mediano começa a ser pressionado, muitas vezes por inchaço da bainha dos tendões. Os sintomas vão e voltam.',
    sintomas: ['Formigamento nos dedos polegar, indicador e médio, principalmente à noite ou ao acordar.', 'Costuma melhorar ao sacudir a mão.', 'Pode piorar ao dirigir, usar o celular ou segurar objetos por muito tempo.'],
    nota: 'Nesta fase, o médico pode considerar medidas como tala noturna, ajuste de atividades e, em alguns casos, infiltração. A escolha depende de cada pessoa.',
  },
  {
    id: 'moderada', label: 'Compressão moderada',
    resumo: 'A pressão sobre o nervo é mais frequente. O nervo fica achatado sob o ligamento e a bainha dos tendões fica mais espessa. Os sintomas aparecem durante o dia e atrapalham o sono.',
    sintomas: ['Formigamento e dormência frequentes, inclusive durante o dia.', 'Acordar à noite com a mão dormente.', 'Sensação de mão desajeitada: objetos escorregam, dificuldade com botões e chaves.', 'Diminuição da sensibilidade na ponta dos dedos.'],
    nota: 'O médico avalia o exame físico e, quando necessário, a eletroneuromiografia para definir o grau da compressão.',
  },
  {
    id: 'grave', label: 'Compressão grave',
    resumo: 'O nervo permanece comprimido por bastante tempo e pode ficar com alteração de sua função. Os músculos da base do polegar, que dependem desse nervo, podem emagrecer (atrofia tenar).',
    sintomas: ['Dormência quase constante nos dedos.', 'Perda de força na pinça entre polegar e indicador.', 'Afundamento e perda de volume na base do polegar (atrofia tenar).', 'Dificuldade importante para tarefas finas.'],
    nota: 'Quando há perda de força ou atrofia, o tempo importa: o médico discute com você as opções, os riscos e as chances de melhora, que variam de pessoa para pessoa.',
  },
];

export const CARPAL_TREATMENTS: CarpalTreatment[] = [
  {
    id: 'liberacao', label: 'Liberação do túnel do carpo',
    resumo: 'Cirurgia que abre o teto do túnel (o ligamento transverso do carpo) para dar mais espaço ao nervo mediano. Pode ser feita por incisão aberta na palma ou por técnica endoscópica; a escolha é do cirurgião.',
    steps: [
      { t: 'Pequena incisão na palma', x: 'Com anestesia, o cirurgião faz um pequeno corte na pele da palma da mão, na região acima do túnel do carpo. As bordas da pele são afastadas com delicadeza até aparecer o ligamento, a faixa esbranquiçada que forma o teto do túnel. O procedimento costuma durar cerca de 15 a 30 minutos.' },
      { t: 'Abertura do ligamento', x: 'O ligamento transverso do carpo é cortado aos poucos, no sentido do comprimento. Um instrumento fino por baixo dele protege o nervo e os tendões. À medida que o corte avança, as duas bordas se afastam.' },
      { t: 'O túnel visto por dentro', x: 'O mesmo momento, agora como se o punho fosse visto em fatia. A área verde é o espaço do túnel e a linha tracejada mostra onde ficava o teto. Com o ligamento aberto, o espaço aumenta e o nervo (amarelo) e os tendões (brancos) ficam menos apertados.' },
      { t: 'Nervo descomprimido', x: 'Sem o ligamento apertando, o nervo mediano volta a ter espaço e a recuperar o formato mais arredondado. Quando os dedos dobram, os tendões deslizam ao lado dele (as faixas coloridas nos tendões servem só para mostrar esse movimento). Aqui a mudança aparece em segundos; na vida real, a melhora dos sintomas pode levar de dias a vários meses e varia de pessoa para pessoa.' },
      { t: 'Cicatrização e movimento', x: 'A pele é fechada com pontos, que costumam ser retirados em cerca de 2 semanas. O ligamento cicatriza com um tecido novo, mais frouxo, e o túnel permanece mais amplo. O movimento dos dedos e o retorno às atividades são orientados pelo médico.' },
    ],
    recuperacao: 'Em geral, atividades leves são retomadas nas primeiras semanas e esforços maiores depois de cerca de 1 a 3 meses. Prazos aproximados: cada caso tem seu ritmo. Pode haver dor na cicatriz, rigidez e, raramente, outras complicações, que o médico explica antes do procedimento.',
    nota: CARPAL_DECISION,
  },
];

export interface CarpalInfo { title: string; text: string }
export const CARPAL_INFO: Record<string, CarpalInfo> = {
  escafoide: { title: 'Escafoide', text: 'Osso do lado do polegar, na fileira de cima do carpo. Forma parte da parede radial do túnel. É o osso do punho mais ligado a fraturas por queda sobre a mão.' },
  semilunar: { title: 'Semilunar', text: 'Osso no centro da fileira de cima do carpo, logo abaixo do rádio. Ajuda a formar o fundo do túnel.' },
  piramidal: { title: 'Piramidal', text: 'Osso do lado do dedo mínimo, na fileira de cima. Apoia o pisiforme.' },
  pisiforme: { title: 'Pisiforme', text: 'Pequeno osso arredondado, sobre o piramidal, que dá ponto de fixação ao ligamento transverso do lado do dedo mínimo.' },
  trapezio: { title: 'Trapézio', text: 'Osso da fileira de baixo, junto ao polegar. Sua saliência (tubérculo) é um dos pontos de fixação do ligamento transverso.' },
  trapezoide: { title: 'Trapezoide', text: 'Pequeno osso da fileira de baixo, entre o trapézio e o capitato, ligado ao dedo indicador.' },
  capitato: { title: 'Capitato', text: 'O maior osso do carpo, no centro. Forma o fundo do túnel, onde ficam apoiados os tendões.' },
  hamato: { title: 'Hamato', text: 'Osso da fileira de baixo, do lado do dedo mínimo.' },
  hamulo: { title: 'Hâmulo do hamato', text: 'Projeção óssea em forma de gancho. É o ponto de fixação do ligamento transverso do lado do dedo mínimo e protege o nervo ulnar.' },
  ligamento: { title: 'Ligamento transverso do carpo', text: 'Faixa forte e resistente que fecha o túnel como um teto. Na liberação do túnel do carpo, é esse ligamento que é aberto.' },
  mediano: { title: 'Nervo mediano', text: 'Leva sensibilidade para o polegar, indicador, médio e metade do anelar, e comanda alguns músculos da base do polegar. É o nervo comprimido na síndrome do túnel do carpo.' },
  flexores: { title: 'Tendões flexores dos dedos', text: 'Quatro superficiais e quatro profundos, que dobram os dedos. Ficam envoltos por uma bainha lubrificante (sinóvia); quando ela incha, o espaço do túnel diminui.' },
  fpl: { title: 'Tendão flexor longo do polegar', text: 'Dobra a ponta do polegar. Passa pelo túnel do lado radial, junto com os demais tendões.' },
  radio: { title: 'Rádio (parte final)', text: 'Osso do antebraço do lado do polegar. Forma, com os ossos do carpo, a articulação do punho.' },
  ulna: { title: 'Ulna (parte final)', text: 'Osso do antebraço do lado do dedo mínimo.' },
  metacarpos: { title: 'Metacarpos', text: 'Ossos da palma da mão, que ligam a fileira de baixo do carpo aos dedos.' },
  falanges: { title: 'Falanges', text: 'Ossos dos dedos: três em cada dedo (proximal, média e distal) e dois no polegar.' },
  tenar: { title: 'Músculos da base do polegar (tenar)', text: 'Dão força e movimento de pinça ao polegar. Dependem do nervo mediano; na compressão grave e prolongada podem perder volume (atrofia).' },
  hipotenar: { title: 'Músculos da base do dedo mínimo', text: 'Músculos do lado ulnar da palma. Não dependem do nervo mediano.' },
  cicatriz: { title: 'Cicatriz', text: 'Linha onde a pele foi fechada. Com o tempo, tende a ficar menos evidente.' },
};

export const CARPAL_LABELS: { key: string; text: string }[] = [
  { key: 'escafoide', text: 'Escafoide' }, { key: 'semilunar', text: 'Semilunar' }, { key: 'piramidal', text: 'Piramidal' }, { key: 'pisiforme', text: 'Pisiforme' },
  { key: 'trapezio', text: 'Trapézio' }, { key: 'trapezoide', text: 'Trapezoide' }, { key: 'capitato', text: 'Capitato' }, { key: 'hamulo', text: 'Hâmulo do hamato' },
  { key: 'ligamento', text: 'Ligamento transverso' }, { key: 'mediano', text: 'Nervo mediano' }, { key: 'flexores', text: 'Tendões flexores' }, { key: 'tenar', text: 'Eminência tenar' },
  { key: 'radio', text: 'Rádio' }, { key: 'ulna', text: 'Ulna' },
];
