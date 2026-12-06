# Backlog da versão 3.1.0: Quiz ao Vivo

**Autor:** Product Owner · **Data:** 05/12/2026 · **Base:** produção 3.0.0 (commit `cb72d26`)
**Fonte da verdade:** `docs/escopo-v3.1.md` (citado como "Escopo §"). Onde o escopo não decide, a opção mais simples está marcada como **decisão provisória do PO (DP)**.
**Estimativa:** P = até meio dia · M = cerca de 1 dia · G = mais de 1 dia.

## Validação do PM (05/12/2026)
**Backlog aprovado.** Onde este quadro diverge do resto do documento, vale este quadro.
- **DP-02: aprovada.** Só migra como "sem branding" (fundo `#ffffff`, texto `#14142b`, logo mantido) o quiz com `enabled: false` **e** `bg = "#1d2a6b"` **e** sem `textColor`. Quiz com `enabled: true` mantém a cor, mesmo que seja `#1d2a6b` (foi uma escolha do cliente). Precisa de teste automatizado dos dois casos.
- **DP-09: ajustada.** Com imagem de fundo, o "Automático" do fundo do logo compara o logo com a **luminância média da imagem já escurecida/clareada** (a mesma da DP-11), calculada no navegador do editor; o servidor continua sem ler pixels. Sem imagem, vale a cor de fundo. No celular, que não tem imagem, a placa é decidida pela cor de fundo. Basta cada tela usar a regra do próprio fundo, sem campo novo.
- **DP-01, DP-03, DP-04, DP-05, DP-06, DP-07, DP-08, DP-10, DP-11: aprovadas sem alteração.**

## Definição de Pronto (vale para todas)
- Critérios Gherkin da história passam (manual ou automatizado) e `npm test` continua passando.
- A prévia do editor (`editor.js:294-297`) e `preview.html` mostram o mesmo resultado do palco real.
- Nenhuma requisição a domínio externo. Nenhum arquivo fora do escopo da história alterado.

## Ordem de implementação

| Ordem | História | Estim. | Depende de |
|---|---|---|---|
| 1 | H01 Normalizador 3.1 e migração | M | — |
| 2 | H02 Palco padrão branco e preto | M | — |
| 3 | H03 Borda das alternativas e do pódio | P | H02 |
| 4 | H04 Marca só na capa | M | H01, H02 |
| 5 | H05 Aparência: cores, sugestão e aviso de contraste | M | H01, H04 |
| 6 | H06 Fontes da capa | M | H01, H04 |
| 7 | H07 Tamanho do texto da capa | P | H04 |
| 8 | H08 Imagem de fundo: envio, guarda e exibição | G | H01, H04 |
| 9 | H09 Escurecer / clarear o fundo | P | H05, H08 |
| 10 | H10 Versão 3.1.0 e regressão | P | todas |

H02/H03 e H01 podem andar em paralelo. H06, H07 e H08 são independentes entre si.

---

## H01 Normalizador do `branding` 3.1 e migração — M (prioridade 1)
*Como apresentador com quizzes antigos, quero que eles abram sem erro na 3.1.0, para não refazer a marca dos meus clientes.*

Código: `branding.js:13-16` (DEFAULTS, `scope`), `branding.js:66-79` (`normalize`), `quiz.js:43`, `session.js:555` (restauração usa `normalizeQuiz`), `host.js:89-95`.

```gherkin
Cenário: quiz da 3.0.0 com marca
  Dado um quiz salvo na 3.0.0 com branding { enabled: true, bg: "#7a1f3d", logo: <png>, scope: "all" }
  Quando ele é aberto, importado ou duplicado no editor, ou restaurado no servidor
  Então branding mantém enabled, bg, logo e logoPlate
  E textColor = "#ffffff" (o mesmo branco/preto que Branding.textOn daria na 3.0.0)
  E font = "atkinson", scale = 100, bgImage = null, overlay = 0
  E o campo scope não existe mais

Cenário: quiz da 1.0.0 (sem branding) e backup version 1
  Dado um quiz ou backup sem o campo branding
  Quando ele é aberto ou importado
  Então branding = { enabled: false, bg: "#ffffff", logo: null, logoPlate: "auto", textColor: "#14142b", font: "atkinson", scale: 100, bgImage: null, overlay: 0 }

Esquema do Cenário: valores inválidos voltam ao padrão sem erro
  Dado um branding com <campo> = <valor>
  Quando o normalizador roda
  Então <campo> vale <padrão> e nenhum erro é mostrado
  Exemplos:
    | campo     | valor                   | padrão                         |
    | font      | "comic"                 | "atkinson"                     |
    | scale     | 79                      | 100                            |
    | scale     | 201                     | 100                            |
    | scale     | "abc"                   | 100                            |
    | overlay   | 61                      | 0                              |
    | overlay   | -61                     | 0                              |
    | textColor | "azul"                  | automático sobre bg (3.0.0) ou "#14142b" |
    | textColor | "ffffff"                | "#ffffff" (aceito sem "#", PD-25) |
    | bgImage   | data:image/svg+xml...   | null                           |
    | bgImage   | data:image/gif...       | null                           |
    | bgImage   | "https://externo/x.jpg" | null                           |
    | bgImage   | PNG com MIME trocado    | null                           |

Cenário: limites aceitos
  Quando scale = 80 ou 200 e overlay = -60 ou 60
  Então os valores são mantidos

Cenário: restauração de sessão iniciada na 3.0.0
  Dado uma cópia de sessão da 3.0.0 guardada no telão (branding com scope)
  Quando o servidor reinicia e o telão restaura a sessão
  Então a sessão volta com a marca normalizada e a cor/logo só na capa
```
- O mesmo módulo roda no navegador e no servidor (já é assim em `branding.js:5-8`). Testes novos em `branding.test.js`.
- **DP-01:** "o apresentador já escolheu a cor do texto" não ganha campo novo. Regra: a sugestão automática só troca `textColor` se ele for igual à sugestão para o fundo anterior; se for diferente, é escolha do apresentador e prevalece.
- **DP-02 (confirmar com o PM):** na 3.0.0 todo quiz salvo ganhou `branding` com `bg: "#1d2a6b"` mesmo com a marca desligada (`quiz.js:43`). Para não reaparecer o azul-noite ao ligar o interruptor, branding com `enabled: false`, `bg = "#1d2a6b"` e sem `textColor` migra como "sem branding" (fundo `#ffffff`, texto `#14142b`), mas mantém o logo se houver.

---

## H02 Palco padrão branco e preto — M (prioridade 1)
*Como participante no fundo da sala, quero ler perguntas e ranking em fundo branco com texto escuro, para enxergar bem com a luz acesa.*

Código: `app.css:36-39` (tokens `--stage-*` atuais, azul-noite), `app.css:61-62` (`--stage-track`, `--stage-overlay`), `app.css:243` (gradiente do palco), `host.html:65-68` e `play.css:48-56` (timer dos últimos 5 s), `play.css:82` (sobreposição de pausa).

```gherkin
Cenário: palco sem marca no telão e no celular
  Dado um quiz sem marca
  Quando passo por capa, pergunta, revelação, classificação, pódio, pausa e reconexão
  Então o fundo computado é #ffffff e o texto principal é #14142b, no telão e no celular

Cenário: tokens novos
  Então --stage-bg = #ffffff e --stage-ink = #14142b
  E --stage-ink-2 tem contraste ≥ 7:1 sobre branco (referência #3f3f55, valor final do CX)
  E pílulas, chips e caixas usam cinza claro sólido com texto ≥ 7:1

Cenário: timer nos últimos 5 s
  Quando faltam 5 s ou menos
  Então o arco e o número usam --danger-ink (≥ 4,5:1 sobre branco), no telão e no celular

Cenário: sem resquício de azul-noite
  Quando busco no código por #0f1535, #1d2a6b e #c9cdf2 em tokens --stage-*
  Então não há ocorrência no palco (área de trabalho e primária #3b3fd8 não mudam)

Cenário: acerto e erro no celular
  Então os fundos verde e vermelho do resultado continuam como na 3.0.0
```
- Os seletores `[data-brand-ink] .timer.low` (`host.html:67-68`, `play.css:55-56`) continuam valendo só na capa personalizada.

---

## H03 Borda das alternativas e do pódio — P (prioridade 2)
*Como participante, quero que a alternativa amarela e o bloco de prata não sumam no fundo branco, para distinguir todas as opções.*

Código: `host.html:80` (`.hopt`), `host.html:87` (`.hopt.right`), `host.html:100` (`.pod .blk`), `play.css:33` e `play.css:38` (seleção/correta no celular), `app.css:43-47` (cores fixas).

```gherkin
Cenário: borda em todas as alternativas e blocos do pódio
  Então cada alternativa (telão e celular) e cada bloco do pódio tem borda de 2 px #5c5c75
  E as cores de fundo e de texto das alternativas e do pódio são as mesmas da 3.0.0

Cenário: seleção e correta
  Quando o participante seleciona uma alternativa ou a correta é revelada
  Então o contorno usa --stage-ink (#14142b)

Cenário: alternativas com 6 opções e texto longo
  Então a borda não corta texto nem muda a grade em 16:9 e 4:3
```

---

## H04 Marca só na capa — M (prioridade 2)
*Como apresentador, quero a marca do cliente só na entrada, para que o quiz em si fique sempre legível.*

Código: `branding.js:147-153` (`ALWAYS` inclui `ended`; `scope "all"`), `host.js:148-163`, `play-ui.js:74-79`, `play.html:35` e `play.html:56-60`, `preview.html:90`, `session.js:49`, `host.html:37` (QR).

```gherkin
Cenário: onde a marca aparece
  Dado um quiz com marca ligada
  Então ela aparece na sala de espera do telão e nas telas de nome e de aguardo do celular
  E não aparece na tela de código (/join sem código), nas perguntas, revelação, classificação, pódio e encerramento (telão e celular)

Cenário: da primeira pergunta em diante
  Quando o apresentador inicia a primeira pergunta
  Então telão e celulares voltam ao branco e preto, inclusive após reconectar e após reinício com restauração

Cenário: celular que entra com o quiz já encerrado
  Quando abro /j/CODIGO de um quiz encerrado
  Então vejo "Este quiz já foi encerrado." no padrão branco, sem logo

Cenário: QR sempre na caixa branca
  Dado qualquer cor de fundo, cor de texto ou imagem
  Então o QR fica dentro da caixa branca com margem e é lido por um celular

Cenário: marca desligada
  Então telão e celular não recebem nem baixam o logo (como na 3.0.0)
```
- A opção "Usar também durante as perguntas" (`editor.html:73-74`) é removida (H05).
- **DP-03:** a pílula do logo no topo do telão (`host.js:153`, `top-logo`) deixa de aparecer fora da capa.

---

## H05 Aparência: cor de fundo, cor do texto, sugestão e aviso de contraste — M (prioridade 3)
*Como apresentador, quero escolher a cor de fundo e a cor do texto da capa e ser avisado se ficar ilegível, para personalizar sem ser impedido.*

Código: `editor.html:50-79` (cartão), `editor.js:243-347` (`brandingCard`, `setColor`, "Voltar ao padrão"), `branding.js:90-110` (`textOn`, `theme`), `contrast.js:34`.

```gherkin
Cenário: sugestão automática da cor do texto
  Dado que o apresentador nunca escolheu a cor do texto (DP-01)
  Quando ele troca a cor de fundo para #0b4fa8
  Então a cor do texto passa para branco
  E quando troca para #ffd84d, passa para preto

Cenário: escolha manual prevalece
  Dado que o apresentador escolheu o texto #f5a524
  Quando ele troca a cor de fundo
  Então o texto continua #f5a524

Esquema do Cenário: aviso de contraste, sem bloqueio
  Dado texto e fundo com contraste <razão>
  Então o editor mostra <mensagem>
  E salvar e iniciar o quiz continuam permitidos
  Exemplos:
    | razão  | mensagem                                                           |
    | 4,5:1  | "Bom contraste"                                                    |
    | 4,49:1 | "Contraste baixo: pode ficar difícil de ler no projetor"           |
    | 3:1    | "Contraste baixo: pode ficar difícil de ler no projetor"           |
    | 2,99:1 | "Contraste muito baixo: o texto pode ficar ilegível"               |

Cenário: logo como na 3.0.0
  Então adicionar, trocar, remover e "Fundo do logo" funcionam como na 3.0.0

Cenário: Voltar ao padrão
  Quando clico em "Voltar ao padrão"
  Então a capa volta ao branco (#ffffff) com texto #14142b, Atkinson, 100%, sem imagem e sem logo, e o interruptor é desligado (como PD-24)

Cenário: prévia
  Então as miniaturas do telão e do celular mostram a capa com as escolhas atuais
```
- **DP-04:** "preto" da sugestão é `#000000` e "branco" é `#ffffff` (o mesmo de `branding.js:22`), para coincidir com a migração da 3.0.0.
- **DP-05:** pílulas e chips da capa personalizada usam a cor do texto translúcida sobre o fundo, como na 3.0.0 (`branding.js:23-25`). Sem garantia extra de contraste: o aviso orienta.
- As sugestões de cores (`branding.js:17-20`) continuam como atalho.

---

## H06 Fontes da capa — M (prioridade 3)
*Como apresentador, quero escolher uma fonte para os textos da capa, para combinar com a identidade do cliente.*

Código: `server.js:213` (licença OFL), `server.js:218-223` (`FONTS`, só Atkinson), `app.css:2` (`@font-face`).

```gherkin
Cenário: lista fechada
  Então o seletor oferece Atkinson Hyperlegible Next (padrão), Montserrat, Merriweather e Oswald
  E cada nome aparece escrito na própria fonte

Cenário: aplicação
  Dado a fonte Oswald escolhida
  Então título, instrução de entrada, código, "Aguardando participantes" e nomes da capa do telão usam Oswald
  E no celular a fonte vale nos textos fora do cartão branco das telas de nome e de aguardo
  E fora da capa o palco volta à Atkinson

Cenário: só a escolhida é baixada
  Dado um quiz com Merriweather
  Quando abro o telão e o celular
  Então a aba Rede mostra só a Merriweather (além da Atkinson) e nenhuma requisição externa
  E um quiz sem personalização não baixa nenhuma fonte nova

Cenário: peso e licença
  Então cada fonte nova tem ≤ 90 KB, as três somam ≤ 250 KB, e há arquivo de licença OFL servido junto

Cenário: fonte fora do teto ou sem acentuação completa
  Dado que uma fonte passa do teto ou não renderiza "ãõçéêíóúàÂÊÔ"
  Então ela sai da lista (mínimo de 3 fontes) e não é substituída
  E quiz que a tinha escolhido abre com Atkinson (normalizador, H01)
```
- **DP-06:** no editor, as 4 fontes podem ser baixadas para mostrar os nomes; a regra "só a escolhida" vale para telão e celular.

---

## H07 Tamanho do texto da capa — P (prioridade 3)
*Como apresentador, quero ajustar o tamanho de todos os textos da capa, para caber nomes longos de evento ou dar destaque.*

Código: `host.html:24-43` (`.joinbar`, `h1.title`, `.names .wait` usando `--tv-*`), `app.css:16` (`--tv-caption`).

```gherkin
Cenário: escala única
  Quando ajusto o tamanho entre 80% e 200% (padrão 100%)
  Então todos os textos da capa do telão mudam na mesma proporção

Cenário: piso no telão
  Dado o tamanho em 80%
  Então nenhum texto da capa fica abaixo de --tv-caption

Cenário: teto sem corte
  Dado o tamanho em 200% e um título longo
  Então nada é cortado em 16:9 nem em 4:3 (emulação) e o QR continua visível

Cenário: celular ignora a escala
  Então as telas de nome e de aguardo têm os mesmos tamanhos com 80% ou 200%
```
- **DP-07:** controle em passos de 10%.

---

## H08 Imagem de fundo: envio, guarda e exibição — G (prioridade 4)
*Como apresentador, quero usar uma imagem como fundo da capa no telão, para deixar a entrada com a cara do evento.*

Código: `common.js:66-80` (`uploadImage`, 1024 px JPEG) e `common.js:83-114` (proteções do logo), `branding.js:47-63` (assinaturas), `session.js:524-541` (`extractImages`), `server.js:197-202` (`/img/:code/:id`), `host.js:84-95` (`withLocalImages`), `common.js:136` (salvamento local).

```gherkin
Cenário: imagem grande é reduzida
  Dado um JPEG de 4000×3000 px e 3 MB
  Quando eu o adiciono como imagem de fundo
  Então ela é guardada com lado maior ≤ 1920 px e ≤ 300 KB

Cenário: segunda tentativa e recusa
  Dado uma imagem que passa de 300 KB em 1920 px
  Então o sistema refaz em 1280 px
  E se ainda passar de 300 KB, mostra mensagem e a imagem não é aceita (a anterior continua)

Esquema do Cenário: formatos recusados
  Quando envio <arquivo>
  Então a imagem é recusada com mensagem e nada muda
  Exemplos:
    | arquivo                |
    | SVG                    |
    | GIF                    |
    | PNG renomeado com MIME trocado |
    | URL externa colada/importada   |

Cenário: trocar e remover
  Então posso trocar ou remover a imagem; removida, a capa usa a cor de fundo

Cenário: exibição só no telão
  Dado uma capa com imagem
  Então o telão mostra a imagem em "cover"
  E o celular mostra a cor de fundo e não baixa a imagem (aba Rede)

Cenário: guarda e restauração
  Quando a sessão é iniciada
  Então a imagem é separada e servida pelo servidor em /img/CODIGO/ID (só com a marca ligada)
  E após reinício do servidor a imagem é reposta a partir do quiz local na restauração

Cenário: sem espaço no navegador
  Quando o salvamento local falha por falta de espaço
  Então aparece a mensagem atual de salvamento

Cenário: carga
  Então o loadtest com 250 participantes e capa com imagem termina com 0 erros
```
- **DP-08:** a imagem guardada é JPEG (como `uploadImage`), sem transparência.
- **DP-09:** com imagem, o "Automático" do fundo do logo continua calculado sobre a cor de fundo (o servidor não lê pixels). Dúvida técnica para o Desenvolvedor/CX se isso deixar logos invisíveis em imagens.

---

## H09 Escurecer / clarear o fundo — P (prioridade 4)
*Como apresentador, quero escurecer ou clarear a imagem de fundo, para o texto ficar legível sobre ela.*

Código: `editor.js:243-311` (prévia e mensagens), `contrast.js:39-43` (`blend`).

```gherkin
Cenário: controle
  Dado uma imagem de fundo
  Quando ajusto "Escurecer / clarear o fundo" de -60 (clarear) a +60 (escurecer), padrão 0
  Então a prévia e o telão mudam conforme

Cenário: aviso e sugestão consideram a imagem
  Quando altero o controle
  Então o aviso de contraste e a sugestão de cor do texto usam a luminância média da imagem já escurecida/clareada

Cenário: sem imagem
  Então o controle fica desabilitado e overlay não afeta a cor de fundo
```
- **DP-10:** valor n > 0 = camada preta com opacidade n%; n < 0 = camada branca com opacidade |n%|; passos de 10.
- **DP-11:** a luminância da imagem é calculada no editor quando preciso, sem campo novo no quiz. Com imagem, o aviso mostra o pior caso entre telão (imagem) e celular (cor de fundo).

---

## H10 Versão 3.1.0 e regressão — P (prioridade 5)
*Como investidor, quero ver a versão 3.1.0 publicada e as funções antigas intactas.*

Código: `package.json:3`, `server.js:30` e `server.js:119` (`/api/version`).

```gherkin
Cenário: versão
  Então package.json = 3.1.0, o rodapé e o login do /admin mostram 3.1.0, e /api/version responde 3.1.0 após o deploy

Cenário: regressão
  Então npm test, o E2E com reinício e o loadtest de 250 (com e sem capa personalizada e com imagem) passam com 0 erros
  E gabarito, avanço duplo, exportação segura e segurança do logo continuam como na 3.0.0
```

---

## Critérios de homologação (time; bloqueiam a publicação) — Escopo §4
| # | Critério | Histórias |
|---|---|---|
| 1 | `npm test` passa com testes novos do normalizador (tabela 1.2 e inválidos) e do aviso de contraste (limites 3 e 4,5); E2E com reinício; loadtest 250 com 0 erros, com e sem capa personalizada e com imagem | H01, H05, H08, H10 |
| 2 | Sem marca: capa, perguntas, revelação, classificação e pódio brancos com texto `#14142b` (estilos computados), telão e celular; grep sem valores antigos de `--stage-*` | H02 |
| 3 | Com marca: só na sala de espera do telão e nas telas de nome e aguardo; da 1ª pergunta em diante, branco e preto, inclusive reconexão e restauração | H04 |
| 4 | Alternativas e pódio com cores fixas e borda 2 px; contraste do texto igual à 3.0.0; seleção/correta em preto | H03 |
| 5 | ≥ 7:1 para texto do palco padrão (`--stage-ink`, `--stage-ink-2`, superfícies); ≥ 4,5:1 no timer em alerta | H02 |
| 6 | Aviso nas três faixas certas, nunca impede salvar ou iniciar; sugestão para de mudar o texto após escolha | H05 |
| 7 | Escala: 80% sem texto abaixo de `--tv-caption`; 200% sem corte em 16:9 e 4:3; sem efeito no celular | H07 |
| 8 | Fontes do próprio servidor, no teto de peso, licença OFL, acentos corretos; só a escolhida é baixada | H06 |
| 9 | Imagem ≤ 1920 px e ≤ 300 KB; SVG, GIF, MIME trocado e URL externa recusados; celular não baixa a imagem; escurecer/clarear altera prévia e aviso | H08, H09 |
| 10 | QR na caixa branca com qualquer fundo, cor ou imagem | H04 |
| 11 | Quiz 3.0.0 com marca: mesma cor, logo e texto automático, só na capa; quiz e backup 1.0.0 em branco e preto; restauração de sessão da 3.0.0 funciona | H01 |
| 12 | Regressões da 3.0.0 e Sprint 1 passam; `package.json` e `/api/version` = 3.1.0 | H10 |

## Verificação do investidor (pós-publicação; não bloqueia) — Escopo §5
Sala com projetor e 3 celulares, cerca de 30 minutos:
1. Quiz sem marca: do fundo da sala, luz acesa, ler pergunta, alternativas (amarela C, prata no pódio), código e ranking.
2. Capa com cor e logo de cliente, imagem de fundo e outra fonte: fica como o cliente espera; QR lido por 3 celulares a cerca de 5 m.
3. Da primeira pergunta em diante, telão e celulares brancos e pretos.
4. Quiz feito na 3.0.0 continua com a marca na capa.
5. Opinião de 2 clientes sobre a capa personalizada.

Falhas: anotar tela, aparelho e foto; correção numa 3.1.x.

## Dúvidas em aberto
- **DP-02 (PM):** confirmar a migração de quizzes 3.0.0 com marca desligada e `bg` azul-noite padrão.
- **DP-09 (Dev/CX):** placa automática do logo sobre imagem de fundo.
- **CX:** valor final de `--stage-ink-2` e do cinza das superfícies (H02).
