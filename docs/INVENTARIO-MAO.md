# Inventário da mão e punho 3D

Gerado por `npx tsx tools/hand-inventario.ts`. Não editar à mão.

## Resumo

| Item | Total |
|---|---|
| Doenças | 10 |
| Estágios (com o normal) | 38 |
| Tratamentos animados | 27 |
| Etapas animadas | 85 |
| Balões explicativos | 77 |
| Rótulos | 39 |

## Doenças e tratamentos

### Túnel do carpo

- Endereço (`p=`): nenhum (é a tela inicial)
- Estágios: Punho normal (`normal`) · Compressão leve (`leve`) · Compressão moderada (`moderada`) · Compressão grave (`grave`)
- Balões: 20. Rótulos: 14

| Tratamento | `t=` | Tipo | Etapas |
|---|---|---|---|
| Liberação do túnel do carpo | `liberacao` | cirurgia | 1. Pequena incisão na palma<br>2. Abertura do ligamento<br>3. O túnel visto por dentro<br>4. Nervo descomprimido<br>5. Cicatrização e movimento |

### De Quervain

- Endereço (`p=`): `dequervain`
- Estágios: Normal (`normal`) · Inflamação inicial (`leve`) · Estreitamento acentuado (`intensa`)
- Balões: 9. Rótulos: 3

| Tratamento | `t=` | Tipo | Etapas |
|---|---|---|---|
| Tala e medidas clínicas | `conservador` | conservador | 1. Tala para polegar e punho<br>2. Redução gradual da inflamação<br>3. Retorno gradual |
| Infiltração | `infiltracao` | procedimento | 1. Aplicação na bainha<br>2. Ação da medicação |
| Liberação cirúrgica | `cirurgia` | cirurgia | 1. Pequena incisão<br>2. Abertura do túnel<br>3. Tendões livres<br>4. Cicatrização |

### Dedo em gatilho

- Endereço (`p=`): `gatilho`
- Estágios: Normal (`normal`) · Grau I: dor (`dor`) · Grau II: trava e estala (`trava`) · Grau III: precisa de ajuda (`passivo`) · Grau IV: rigidez (`fixo`)
- Balões: 4. Rótulos: 4

| Tratamento | `t=` | Tipo | Etapas |
|---|---|---|---|
| Órtese e repouso | `conservador` | conservador | 1. Órtese na base do dedo<br>2. Menos atrito |
| Infiltração | `infiltracao` | procedimento | 1. Aplicação junto à polia<br>2. Redução do inchaço |
| Liberação da polia A1 | `cirurgia` | cirurgia | 1. Pequena incisão na palma<br>2. Abertura da polia A1<br>3. Teste do movimento<br>4. Cicatrização |

### Tenossinovite dos extensores

- Endereço (`p=`): `tenossinovite`
- Estágios: Normal (`normal`) · Inflamação (`leve`) · Sinóvia espessa (`intensa`)
- Balões: 9. Rótulos: 4

| Tratamento | `t=` | Tipo | Etapas |
|---|---|---|---|
| Tala e medicação | `conservador` | conservador | 1. Repouso em tala<br>2. Controle da inflamação |
| Infiltração | `infiltracao` | procedimento | 1. Aplicação na bainha<br>2. Redução do inchaço |
| Sinovectomia | `sinovectomia` | cirurgia | 1. Incisão no dorso<br>2. Abertura do retináculo<br>3. Retirada da sinóvia<br>4. Fechamento e movimento |

### Fratura do escafoide

- Endereço (`p=`): `escafoide`
- Estágios: Normal (`normal`) · Fratura sem desvio (`semdesvio`) · Fratura com desvio (`desviada`) · Não consolidou (pseudartrose) (`pseudo`)
- Balões: 2. Rótulos: 3

| Tratamento | `t=` | Tipo | Etapas |
|---|---|---|---|
| Imobilização com gesso | `gesso` | conservador | 1. Gesso com o polegar<br>2. Consolidação<br>3. Retirada e reabilitação |
| Fixação com parafuso | `parafuso` | cirurgia | 1. Alinhar os pedaços<br>2. Fio-guia<br>3. Passar o parafuso<br>4. Compressão<br>5. Consolidação e movimento |
| Enxerto ósseo e fixação | `enxerto` | cirurgia | 1. Limpeza da falha<br>2. Enxerto ósseo<br>3. Fixação<br>4. Acompanhamento e movimento |

### Fratura do rádio distal

- Endereço (`p=`): `radio`
- Estágios: Normal (`normal`) · Sem desvio (`semdesvio`) · Desviada para o dorso (`desviada`) · Em vários pedaços, na articulação (`articular`)
- Balões: 3. Rótulos: 2

| Tratamento | `t=` | Tipo | Etapas |
|---|---|---|---|
| Redução e gesso | `gesso` | conservador | 1. Redução<br>2. Imobilização<br>3. Consolidação e reabilitação |
| Placa e parafusos | `placa` | cirurgia | 1. Incisão e redução<br>2. Posicionar a placa<br>3. Parafusos<br>4. Fechamento e movimento |
| Fios metálicos e gesso | `fios` | cirurgia | 1. Redução<br>2. Passagem dos fios<br>3. Gesso<br>4. Retirada e movimento |

### Rizartrose (base do polegar)

- Endereço (`p=`): `rizartrose`
- Estágios: Normal (`normal`) · Estágio I (`e1`) · Estágio II (`e2`) · Estágio III (`e3`) · Estágio IV (`e4`)
- Balões: 6. Rótulos: 3

| Tratamento | `t=` | Tipo | Etapas |
|---|---|---|---|
| Órtese e fisioterapia | `conservador` | conservador | 1. Órtese<br>2. Fortalecimento e adaptação |
| Infiltração | `infiltracao` | procedimento | 1. Aplicação na articulação<br>2. Alívio temporário |
| Retirada do trapézio e suspensão | `trapeziectomia` | cirurgia | 1. Incisão na base do polegar<br>2. Retirada do trapézio<br>3. Suspensão do polegar<br>4. Cicatrização |
| Prótese da base do polegar | `protese` | cirurgia | 1. Preparo dos ossos<br>2. Componentes<br>3. Movimento |

### Dedo em martelo

- Endereço (`p=`): `martelo`
- Estágios: Normal (`normal`) · Lesão do tendão (`tendao`) · Com arrancamento de osso (`osseo`)
- Balões: 10. Rótulos: 2

| Tratamento | `t=` | Tipo | Etapas |
|---|---|---|---|
| Tala contínua | `tala` | conservador | 1. Tala na ponta<br>2. Cicatrização<br>3. Desmame |
| Fio metálico | `fio` | cirurgia | 1. Posicionar a ponta<br>2. Passagem do fio<br>3. Retirada do fio |

### Corte do tendão flexor

- Endereço (`p=`): `flexor`
- Estágios: Normal (`normal`) · Corte parcial (`parcial`) · Profundo cortado (`fdp`) · Os dois cortados (`ambos`)
- Balões: 4. Rótulos: 2

| Tratamento | `t=` | Tipo | Etapas |
|---|---|---|---|
| Proteção sem sutura (corte parcial pequeno) | `protecao` | conservador | 1. Tala de proteção<br>2. Cicatrização |
| Sutura do tendão | `sutura` | cirurgia | 1. Encontrar as pontas<br>2. Sutura<br>3. Tala dorsal<br>4. Movimento protegido |

### Cisto dorsal do punho

- Endereço (`p=`): `cisto`
- Estágios: Normal (`normal`) · Cisto pequeno (`pequeno`) · Cisto grande (`grande`)
- Balões: 10. Rótulos: 2

| Tratamento | `t=` | Tipo | Etapas |
|---|---|---|---|
| Acompanhar | `observar` | conservador | 1. Medir e observar<br>2. Pode diminuir |
| Punção (aspiração) | `aspirar` | procedimento | 1. Agulha no cisto<br>2. Retirada do líquido<br>3. Depois |
| Retirada cirúrgica | `retirar` | cirurgia | 1. Incisão no dorso<br>2. Tendões afastados<br>3. Retirada com o pescoço<br>4. Fechamento e movimento |

## Arquivos

| Arquivo | Linhas | O que é |
|---|---|---|
| `src/hand/bones.ts` | 350 | Ossos do punho e da mão, falanges e pele |
| `src/hand/carpal.ts` | 479 | Cena do túnel do carpo: ligamento, nervo, tendões, músculos |
| `src/hand/catalog.ts` | 82 | Textos do túnel do carpo |
| `src/hand/release.ts` | 300 | Cirurgia do túnel do carpo |
| `src/hand/viewer.ts` | 159 | Visualizador: câmera, camadas, etapas, rótulos e balões |
| `src/hand/ext/dequervain.ts` | 119 | De Quervain |
| `src/hand/ext/dorsal.ts` | 165 | Peças do dorso do punho |
| `src/hand/ext/extensors.ts` | 90 | Tendões extensores |
| `src/hand/ext/ganglion.scene.ts` | 118 | Cisto: 3D |
| `src/hand/ext/ganglion.ts` | 44 | Cisto: textos |
| `src/hand/ext/hardware.ts` | 308 | Parafusos, placa, fios, prótese e gesso |
| `src/hand/ext/index.ts` | 12 | Lista das doenças |
| `src/hand/ext/kit.ts` | 143 | Peças básicas de desenho |
| `src/hand/ext/laceration.ts` | 150 | Corte do tendão flexor |
| `src/hand/ext/mallet.ts` | 121 | Dedo em martelo |
| `src/hand/ext/proc-kit.ts` | 224 | Instrumentos, feridas e pontos |
| `src/hand/ext/radius.ts` | 191 | Fratura do rádio distal |
| `src/hand/ext/release.ts` | 177 | Abertura de túneis e polias |
| `src/hand/ext/rhizarthrosis.ts` | 204 | Rizartrose |
| `src/hand/ext/scaphoid.ts` | 133 | Fratura do escafoide |
| `src/hand/ext/tenosynovitis.scene.ts` | 143 | Tenossinovite: 3D |
| `src/hand/ext/tenosynovitis.ts` | 45 | Tenossinovite: textos |
| `src/hand/ext/trigger.ts` | 161 | Dedo em gatilho |
| `src/hand/ext/types.ts` | 30 | Formato de uma doença |
| `tools/hand-inventario.ts` | 27 | Gera este inventário |
| `tools/hand-live.mjs` | 30 | Clica em tudo e acusa erros |
| `tools/hand-sheet.mjs` | 26 | Folha de imagens das etapas |
| `tools/hand-shots.mjs` | 14 | Imagens avulsas |
| `tools/hand-video.mjs` | 70 | Grava as animações em MP4 |

## Imagens, malhas e sons

- Malhas baixadas: nenhuma. Texturas em arquivo: nenhuma. Sons: nenhum. Tudo é desenhado pelo código.
- Imagens de demonstração: `docs/capturas/mao-escafoide-parafuso.jpg`, `docs/capturas/mao-radio-placa.jpg`, `docs/capturas/mao-tunel-ligamento.jpg`, `docs/capturas/mao-tunel-nervo.jpg`.
