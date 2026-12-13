# Backlog da linha 4: QuizHiro (nome, vermelho, telão + controle, celular com tema, editor em abas)

**Autor:** Product Owner · **Data:** 11/12/2026 · **Base:** produção 3.3.1
**Fonte da verdade:** `docs/cx-proposta-kahiro.md` (resumo) e `docs/cx-proposta-kahiro.html` (mockups; seções D e H), aprovados pelo investidor em 11/12/2026 com **todas** as recomendações do CX. Citados como "CX §letra". Na dúvida de produto, o PM decide.
**Código lido:**
- `admin.html`: header `.logo`, `<title>`, cartão do quiz (`load`, botões `data-act`), `liveRow`, `interruptedRow`, resultados, `renderImportPanel`, rodapé `#appVersion`;
- `editor.html` e `editor.js`: header, `#saveStatus`/`setStatus`, `showErrors` (pendências em `.errors`), `CONTRAST_MSG`, botões `.danger`, miniaturas `.mini-tv`/`.mini-phone`;
- `app.css`: bloco `:root` (tokens), `.primary`, `.badge`, `.topbar`, `.logo`/`.wm`, `.errors`, `#toast.bad`, `.modal`, `.import-panel.is-error`, `.mini-btn`, `.quiz-card .cover`;
- `common.js`: `toast`, `confirmDialog` (hoje o foco vai para o botão de confirmar, linha 54), `choiceDialog`, `pickResultsDialog`;
- `host.html`/`host.js`, `play.html`/`play.css`/`play-ui.js`, `preview.html`, `stress.html`: onde usam `--color-primary`, `.primary` e `--focus-ring`;
- `favicon.svg`, `server.js` (log de início, nome do modelo de planilha), `export.js` e `sheet.js` (`wb.creator` e texto da aba "Como usar"), `README.md`, `package.json`;
- testes: `design.test.js` (H01, H07, L01 a L05), `server.test.js` (H10), `server-flags.test.js` (H25), `import.test.js` (nome do modelo).

**Estimativa:** P = até meio dia · M = cerca de 1 dia · G = mais de 1 dia.
**IDs:** 4.0 usa o prefixo **K** (K01 a K10); 4.1 usa **T**; 4.2 usa **C**; 4.3 usa **E**. Os testes novos citam o ID (ex.: `test('K03: ...')`).
**Prioridade:** MoSCoW. Must = bloqueia a publicação da versão. Should = entra se couber. Could = só depois de todos os Must e Should.

---

## Épicos e ordem de entrega (decidida pelo PM)

| Versão | Épico | Objetivo | Estim. total | Depende de |
|---|---|---|---|---|
| **4.0** | **QuizHiro + vermelho** | Nome e logo novos; admin e editor em vermelho #C8102E com regras para o vermelho não ser lido como erro | ~6 dias | — |
| 4.1 | Telão só exibição + controle separado | Telão sem botões; controle no notebook e no celular (login + QR de uso único, 10 min); modo simples | ~10 a 12 dias | 4.0 |
| 4.2 | Celular com o tema do telão e com a pergunta | Tema vale no jogo inteiro (bloqueio < 4,5:1); temas prontos; pergunta e alternativas no celular (opção por quiz, ligada por padrão) | ~8 a 10 dias | 4.0 (4.1 recomendada) |
| 4.3 | Editor em 4 abas | Informações · Perguntas · Aparência · Regras, com barra fixa, salvamento automático e prévia ao vivo | ~8 a 10 dias | 4.0 e 4.2 (temas e opção do celular) |

Cada versão é publicada e homologada separadamente (fluxo CX → PM → PO → Dev → QA → PM homologa → push/Render).

---

# ETAPA 1 · Versão 4.0.0 "QuizHiro + vermelho" (detalhada)

## Premissas do PO (decididas a partir da CX e do código; registrar e seguir)

- **PK-01. Escopo da cor.** O vermelho vale **só** em `/admin` (`admin.html`) e no editor (`editor.html`/`editor.js`). Nesta etapa **não mudam**: telão (`host.html`/`host.js`, inclusive a barra de controles), celular (`play.html`/`play.css`/`play-ui.js`), pré-visualização (`preview.html`) e teste de carga (`stress.html`). Essas páginas só ganham o nome/logo novos (K01 e K02).
- **PK-02. Tokens novos, palco intocado.** `app.css` é compartilhado por todas as páginas, e `--color-primary`, `.primary` e `--focus-ring` são usados no telão (`host.html:121-122`), no celular (`play.html:42/71`, `play.css:8`) e na prévia (`preview.html:16/23`). Por isso:
  - as cores novas entram como **tokens novos no `:root`** (a regra H07 proíbe cor fixa fora dele);
  - elas são ligadas **por escopo** (ex.: uma classe no `<body>` de `admin.html` e `editor.html`), sem trocar o valor global de `--color-primary` (#3b3fd8), que o teste H01 e o palco continuam usando;
  - a técnica exata (classe, nomes dos tokens) é do Dev; o critério é o resultado (K03 e K09).
- **PK-03. Miniaturas do editor seguem o palco real.** As prévias "telão" e "celular" do cartão Aparência (`.mini-tv`, `.mini-phone`, `.mini-btn`) mostram o que o público verá. Como o celular continua azul nesta etapa, `.mini-btn` (hoje `--color-primary`, `app.css:279`) **não** pode ficar vermelho: passa a usar o token do palco (`--stage-cta-bg`).
- **PK-04. O que não muda de nome (identificadores técnicos).** Mudar estes itens quebraria dados ou deploy, e ninguém de fora os vê:
  - `name` do `package.json` (`quiz-ao-vivo`) e do `package-lock.json`;
  - chaves do `localStorage` (`quiz_q_*`, `quiz_p_*` etc.): mudar apagaria os quizzes salvos;
  - o campo `app: 'quiz-ao-vivo'` dentro do backup `.json` (`admin.html:208`), para backups antigos e novos continuarem compatíveis;
  - o repositório, o serviço e a URL do Render (`quiz-ao-vivo-36lq.onrender.com`), e o nome da imagem Docker no README.
- **PK-05. Celular do participante.** Conferido no código: nenhuma tela do celular (`play.html`, `play-ui.js`) escreve "Quiz ao Vivo". O título da aba é "Participar do quiz" e continua assim. A tela de código continua só com o símbolo (o "Q"), sem wordmark (regra da 3.2 e decisão 8). **Nada muda no celular nesta etapa.**
- **PK-06. Favicon e manifest.** Não há `manifest.json` nem `apple-touch-icon` no projeto; nenhum é criado nesta etapa. O favicon continua sendo só o "Q" (CX §B); muda apenas o `<title>` interno do SVG.
- **PK-07. "um quiz ao vivo" minúsculo é frase, não marca.** Ex.: `admin.html:193` ("quando um quiz ao vivo é encerrado"). Frases descritivas com "ao vivo" ficam; só o **nome do produto** muda.
- **PK-08. Diálogos de perigo são compartilhados.** `confirmDialog`, `choiceDialog` e `pickResultsDialog` (`common.js`) também abrem no telão ("Encerrar", "Remover", "Reiniciar sem salvar"). A regra de segurança (foco em **Cancelar**, botão com ícone e verbo, tom #A8202A) vale para **todos** os diálogos, inclusive os do telão: é comportamento, não paleta, e não aparece para o público. Ver a dúvida DK-02.
- **PK-09. Textos já aprovados da 3.3 não mudam.** Mensagens do painel de importação, do modelo de planilha e dos selos seguem `docs/cx-planilha.md`; só o estilo visual de erro e pendência muda (K06 e K07).

## Definição de Pronto (vale para todas as histórias da 4.0)

- Os critérios Gherkin da história passam, de forma manual ou automatizada.
- `npm test` passa. Os testes existentes só mudam quando a regra mudou de propósito; cada ajuste é listado na revisão, com o motivo. Ajustes previstos:
  - `design.test.js`: L02 e L03 (wordmark e nome acessível), contrastes novos em H01/H02 (sem remover os antigos do palco), regra nova de escopo do vermelho;
  - `server.test.js` H10: versão 4.0.0;
  - `server-flags.test.js` H25: log com "QuizHiro";
  - `import.test.js`: nome do arquivo do modelo de planilha.
- Testes novos cobrem, no mínimo: (a) contrastes da tabela da CX §D (K09); (b) nenhuma página do palco usa os tokens vermelhos da área do apresentador (K03); (c) nome "QuizHiro" nos `<title>` e ausência de "Quiz ao Vivo" nos arquivos do produto (K01); (d) estrutura e nome acessível do logo (K02); (e) diálogo de perigo abre com foco em Cancelar (K05, pode ser teste de leitura do `common.js` ou E2E).
- **Vermelho nunca é o único sinal:** todo perigo tem ícone + verbo; todo erro tem ícone + título + caminho de saída; toda pendência tem ⚠ + texto.
- Contraste WCAG 2.1 AA: texto ≥ 4,5:1, texto grande e componentes gráficos (bordas, anel de foco, ícones) ≥ 3:1, calculado com `contrast.js`.
- Telão, celular, prévia e teste de carga ficam **visualmente idênticos** à 3.3.1 (fora o logo/nome em `preview.html` e `stress.html`). Conferência lado a lado pelo QA.
- Funciona em 360 px de largura (header sem logo quebrado) e em 1280 px; teclado e leitor de tela (NVDA ou Narrador) conferidos no admin e no editor.
- E2E de reinício e loadtest de 250 participantes com 0 erros. Nenhuma dependência nova no `package.json`. A pasta `archive/` não é tocada. Nenhum arquivo fora do escopo da história é alterado.

## Ordem de implementação

| Ordem | História | Estim. | MoSCoW | Depende de |
|---|---|---|---|---|
| 1 | K01 Nome QuizHiro em títulos, textos, metadados e documentação | M | Must | — |
| 2 | K02 Logotipo QuizHiro nos cabeçalhos | M | Must | — |
| 3 | K03 Tokens vermelhos com escopo só no admin e no editor | M | Must | — |
| 4 | K04 Admin e editor em vermelho (cabeçalho, botões, links, foco, seleção, selos neutros) | M | Must | K02, K03 |
| 5 | K05 Diálogo de confirmação de perigo | P | Must | K03 |
| 6 | K06 Ações de perigo: menu "⋯" no cartão do quiz e regra para as demais | M | Must | K04, K05 |
| 7 | K07 Pendência em âmbar | P | Must | K03 |
| 8 | K08 Erro de sistema: faixa com ícone, título e saída | M | Must | K03 |
| 9 | K09 Contraste WCAG AA e testes de design atualizados | M | Must | K02 a K08 |
| 10 | K10 Versão 4.0.0 e regressão | P | Must | todas |

- K01, K02 e K03 podem andar em paralelo. K09 é escrito junto com cada história (os testes de contraste de K03 entram com K03), e fechado ao final.
- Não há Should/Could na 4.0: o investidor pediu o pacote "nome + vermelho" completo. A busca e a faixa "Ao vivo agora" (CX §D) ficam para a 4.1 (ver T08 e E07).

---

## K01 Nome QuizHiro em títulos, textos, metadados e documentação — M (Must)
*Como investidor, quero que o produto se chame QuizHiro em todos os lugares onde o nome aparece, para lançar a marca nova sem resquícios do nome antigo.*

Arquivos prováveis: `admin.html:6` e `:434`, `editor.html:6`, `host.html:6`, `preview.html:6`, `stress.html:6`, `favicon.svg:2`, `server.js:2`, `:209` e `:370`, `export.js:35`, `sheet.js:397` e `:425`, `admin.html:278`, `README.md` (título, introdução e linha 70), `package.json:4` (`description`), e os testes `server-flags.test.js` (H25) e `import.test.js:64`.

```gherkin
Esquema do Cenário: título da aba do navegador
  Quando abro <página>
  Então o <title> é "<título>"
  Exemplos:
    | página                | título                        |
    | /admin                | QuizHiro · Administração      |
    | /admin/quiz/{id}      | Editar quiz · QuizHiro        |
    | /host/{código}        | Apresentação · QuizHiro       |
    | /admin/preview/{id}   | Pré-visualização · QuizHiro   |
    | /stress               | Teste de carga · QuizHiro     |
    | /j/{código} (celular) | Participar do quiz            |

Cenário: favicon
  Então o favicon.svg continua sendo só o "Q" (mesmo desenho e cores da 3.2, inclusive na aba escura)
  E o <title> interno do SVG é "QuizHiro"

Cenário: rodapé do /admin
  Dado o servidor na versão 4.0.0
  Quando abro /admin
  Então o rodapé mostra "QuizHiro 4.0.0", com a versão vinda de /api/version (regra do H10)

Cenário: log de inicialização do servidor
  Quando o servidor sobe
  Então o log mostra "QuizHiro 4.0.0 rodando em http://localhost:{porta}  (apresentador: /admin)"

Cenário: arquivos gerados
  Quando baixo o modelo de planilha em /admin
  Então o arquivo se chama "modelo-quizhiro.xlsx"
  E a aba "Como usar" diz "crie o quiz no QuizHiro" no passo 1
  E as propriedades do arquivo (autor/criador) dizem "QuizHiro"
  Quando exporto um resultado em Excel
  Então o criador do arquivo é "QuizHiro"

Cenário: modelo de planilha antigo continua aceito
  Dado um "modelo-quiz-ao-vivo.xlsx" baixado na 3.3
  Quando importo esse arquivo numa sala de espera
  Então a importação funciona como na 3.3 (o nome do arquivo não importa)

Cenário: backup continua compatível
  Quando faço "⬇ Backup"
  Então o .json continua com app = "quiz-ao-vivo" (PK-04)
  E um backup feito na 3.3.1 é restaurado na 4.0.0 sem erro

Cenário: documentação
  Então o README começa com "# QuizHiro" e explica, na introdução, que o produto se chamava "Quiz ao Vivo"
  E o README cita "modelo-quizhiro.xlsx"
  E a description do package.json começa com "QuizHiro"
  E o name do package.json continua "quiz-ao-vivo" (PK-04), e o deploy no Render continua funcionando

Cenário: nenhum resquício do nome antigo
  Quando procuro "Quiz ao Vivo" (sem diferenciar maiúsculas) nos arquivos do produto, fora de archive/, docs/ e node_modules/
  Então só aparecem: a frase descritiva de admin.html "quando um quiz ao vivo é encerrado" (PK-07), a menção histórica no README e o nome técnico "quiz-ao-vivo" dos itens da PK-04
  E nenhum texto visível nas telas usa "Quiz ao Vivo"

Cenário: celular do participante não muda
  Então nenhuma tela do celular passa a mostrar "QuizHiro" (PK-05 e decisão 8)
  E a tela de código continua com o símbolo de 32 px, sem wordmark
```
- "KaHiro" não aparece em nenhum arquivo do produto (CX §B: só apelido interno).

---

## K02 Logotipo QuizHiro nos cabeçalhos — M (Must)
*Como apresentador, quero ver o logotipo QuizHiro no topo das telas de trabalho, para reconhecer a nova marca no dia a dia.*

Arquivos prováveis: `admin.html:12`, `editor.html:12`, `preview.html:28`, `stress.html:22` (link `.logo`), `app.css:172-182` (`.logo`, `.wm`, `.wm-ao`, `.logo-mark`), `design.test.js` L02/L03/L04. Referência visual: CX §B (lockups positivo e negativo) e CX §D (cabeçalho vermelho).

```gherkin
Cenário: construção do logotipo
  Então o "Q" é o símbolo "Q de votos" da 3.2 (mesmo SVG: 4 fatias + perna, cores --logo-*, sem verde, sem girar)
  E logo depois vem "uiz" em peso 700 e "Hiro" em peso 900, sem espaço entre eles, lidos como "QuizHiro"
  E a fonte do wordmark é a Montserrat já servida pelo projeto (a Atkinson só vai até 800)
  E não há ®, ™, imagem <img> nem texto em caixa alta

Cenário: versão sobre o vermelho (admin e editor)
  Dado o cabeçalho vermelho #C8102E (K04)
  Então o "Q" fica numa placa branca de cantos arredondados, para a fatia vermelha não sumir
  E "uiz" é #FFD9DE (4,6:1 sobre #C8102E) e "Hiro" é branco (5,9:1)

Cenário: versão sobre o branco (pré-visualização e teste de carga)
  Dado o cabeçalho branco de preview.html e stress.html
  Então "uiz" é #14142B e "Hiro" é #C8102E (5,9:1 sobre o branco)
  E o "Q" fica sem placa

Cenário: nome acessível
  Então o link do logo leva a /admin e tem o nome acessível "QuizHiro" (não "uizHiro" nem "Q uiz Hiro")
  E o SVG do "Q" continua aria-hidden="true" e focusable="false"
  E o alvo de toque do link tem pelo menos 44 px de altura

Cenário: o logo não quebra
  Dado a janela com 360 px de largura
  Então "QuizHiro" fica numa linha só (white-space: nowrap)
  E os demais itens da barra (Entrar como participante, Sair, Voltar aos quizzes, status de salvamento) podem ir para a segunda linha, dentro da barra

Cenário: favicon e celular sem mudança de desenho
  Então favicon.svg mantém o desenho da 3.2 (só o "Q")
  E a tela de código do celular mantém o símbolo de 32 px da 3.2, sem wordmark (L05 continua passando)

Cenário: telão sem logo do produto
  Então host.html, host.js e play-ui.js continuam sem o símbolo e sem o wordmark do produto (regra da 3.2)
```
- A classe `.wm-ao` deixa de existir; os testes L02/L03 passam a verificar a estrutura nova (ver K09).
- **Busca no INPI** (classes 9 e 41) é pré-requisito de uso externo; ver DK-01.

---

## K03 Tokens vermelhos com escopo só no admin e no editor — M (Must)
*Como Desenvolvedor e QA, queremos as cores da marca em tokens próprios, ligados só na área do apresentador, para pintar o admin e o editor de vermelho sem tocar no telão nem no celular.*

Arquivos prováveis: `app.css` (bloco `:root` e um bloco de escopo), `admin.html:10` e `editor.html:10` (`<body>`), `app.css:279` (`.mini-btn`, PK-03), `design.test.js`.

```gherkin
Cenário: tokens novos no :root, com os valores da CX §D
  Então o :root de app.css tem tokens novos para:
    | papel                                | valor   |
    | marca (superfície, botão, aba ativa) | #C8102E |
    | marca hover/pressionado e links      | #A30D25 |
    | marca suave (seleção, fundo)         | #FDECEE |
    | texto sobre a marca                  | #FFFFFF |
    | texto secundário no cabeçalho        | #FFD9DE |
    | perigo (texto, contorno, sólido)     | #A8202A |
  E o perigo reaproveita --danger-ink (#a8202a), que já existe
  E nenhuma cor nova aparece fora do :root (H07 continua passando)

Cenário: escopo
  Dado as páginas admin.html e editor.html
  Então elas ativam o escopo da área do apresentador (ex.: classe no <body>)
  E dentro dele a cor primária, o hover, o suave e o anel de foco passam a ser os vermelhos
  Dado as páginas host.html, play.html, preview.html e stress.html
  Então elas não ativam o escopo
  E os valores globais de --color-primary (#3b3fd8), --stage-*, --focus-ring-stage, --opt-* e --rank-* continuam os da 3.3.1 (H01 continua passando)

Cenário: o palco não usa tokens da área do apresentador
  Então host.html, host.js, play.css, play-ui.js, play.html e preview.html não citam nenhum dos tokens novos
  E isso é verificado por teste automatizado

Cenário: prévias do editor continuam fiéis ao palco (PK-03)
  Dado o editor em vermelho
  Então as miniaturas "Prévia: telão" e "Prévia: celular" ficam iguais às da 3.3.1
  E o botão da miniatura do celular usa o token do palco (--stage-cta-bg), não o vermelho

Cenário: cores das alternativas e do logo não mudam
  Então --opt-1 continua #c8303a (alternativa A, só no palco) e --logo-2 continua #c8303a
  E o vermelho da marca #C8102E não é usado em nenhuma alternativa
```

---

## K04 Admin e editor em vermelho (cabeçalho, botões, links, foco, seleção, selos neutros) — M (Must)
*Como apresentador, quero a área de trabalho com a identidade QuizHiro em vermelho, para que ela se diferencie do que o público vê e tenha a cara da nova marca.*

Arquivos prováveis: `app.css` (`.topbar`, `.logo`, `.primary`, `a`, `.badge`, `:focus-visible`, `.check input`, `.brand-range input`, `.q-num`, `.q-card.drop-*`, `.sheet-help summary`, `.quiz-card .cover`, `.savebar`), `admin.html:11-16`, `editor.html:11-16` e `:108-113`. Referência: CX §D (mockup do admin e tabela "Como separar vermelho marca de vermelho perigo").

```gherkin
Cenário: cabeçalho sólido vermelho
  Quando abro /admin ou o editor
  Então a barra do topo tem fundo #C8102E e o logo na versão negativa (K02)
  E "Entrar como participante", "Sair", "← Voltar aos quizzes" e o status de salvamento ficam em branco ou #FFD9DE (≥ 4,5:1 sobre #C8102E)
  E no hover/foco esses itens ganham fundo #A30D25, sem perder o contraste

Cenário: botão principal
  Então os botões principais ("+ Novo quiz", "Abrir sala", "Entrar", "Importar perguntas (planilha)", "Salvar resultado", "▶ Iniciar sessão") têm fundo #C8102E e texto branco (5,9:1)
  E no hover/pressionado o fundo é #A30D25 (8,0:1)
  E nenhum botão principal tem ícone de alerta

Cenário: links e destaques
  Então links de texto, o número da pergunta no editor (.q-num), a linha de soltar ao arrastar perguntas e os controles (checkbox, deslizantes) usam o vermelho da marca
  E todo texto vermelho sobre fundo claro tem pelo menos 4,5:1 (#C8102E sobre #FFFFFF, #F4F4F8 e #FDECEE)

Cenário: anel de foco duplo
  Quando navego por Tab no admin e no editor
  Então todo elemento focado mostra anel de 2 px branco + 2 px #C8102E
  E o anel é visível tanto sobre o fundo branco quanto sobre o cabeçalho vermelho (≥ 3:1 contra o fundo vizinho)
  E dentro dos diálogos o anel segue a mesma regra

Cenário: selos neutros não ficam vermelhos
  Dado selos sem significado de estado ("Sem perguntas: importe na sala", "Encerrado · sem respostas", a contagem de quizzes)
  Então eles ficam em cinza neutro (texto --ink-2 sobre --surface-2, ≥ 4,5:1), não em vermelho suave
  E "Pronto", "Sala de espera" e "n perguntas" continuam verdes (badge ok)

Cenário: capa padrão do cartão
  Dado um quiz sem imagem de capa
  Então o cartão em Meus quizzes mostra a capa padrão neutra (clara), não o degradê azul da 3.3 nem um bloco vermelho

Cenário: o que continua igual
  Então textos, ordem dos botões, comportamento do Painel, importação pela planilha, backup e Resultados funcionam como na 3.3.1
  E a fonte de leitura continua a Atkinson Hyperlegible Next

Cenário: telão e celular continuam iguais
  Quando abro o telão, o celular e a pré-visualização depois da mudança
  Então a aparência é idêntica à 3.3.1 (comparação lado a lado pelo QA), exceto o logo/nome do header de preview.html
```
- **Fora desta história:** o redesenho do cartão com "⋯" é K06; a nova barra do editor (abas, ações fixas) é da 4.3.

---

## K05 Diálogo de confirmação de perigo — P (Must)
*Como apresentador, quero que a confirmação de uma ação destrutiva comece em "Cancelar" e diga claramente o que vai acontecer, para não apagar nada por um Enter apressado.*

Arquivos prováveis: `common.js:43-56` (`confirmDialog`, hoje com foco no botão de confirmar e fundo `var(--danger)`), `common.js:303-317` (`choiceDialog` com `danger`), `common.js:323-341` (`pickResultsDialog`), `app.css:325-328` (`.modal`), chamadas em `admin.html:247`, `:257`, `:272`, `editor.js:171`, `host.js:351`, `:365`, `:448`, `:457`. Referência: CX §D ("Confirmação de exclusão").

```gherkin
Cenário: excluir quiz
  Dado o quiz "Semana de Segurança" com 8 perguntas
  Quando escolho "Excluir quiz…" (K06)
  Então abre um diálogo com role="alertdialog", aria-modal="true" e nome acessível igual ao título
  E o título é "Excluir "Semana de Segurança"?"
  E o texto é "As 8 perguntas e a aparência serão apagadas deste navegador. Não dá para desfazer. Os resultados já salvos continuam em Resultados."
  E os botões são "Cancelar" e "🗑 Excluir quiz" (ícone de lixeira + verbo), nessa ordem
  E o foco começa em "Cancelar"

Cenário: único lugar com vermelho sólido de perigo
  Então o botão de confirmar perigo tem fundo #A8202A e texto branco (7,2:1), com o ícone de lixeira
  E esse fundo sólido só aparece dentro de diálogos de confirmação

Esquema do Cenário: todos os diálogos de perigo seguem a regra
  Quando aciono <ação>
  Então o foco começa em "Cancelar"
  E o botão de confirmar tem ícone e o verbo "<botão>" (nunca "OK" nem "Confirmar")
  Exemplos:
    | ação                                         | botão                |
    | Excluir quiz (admin)                         | Excluir quiz         |
    | Excluir resultado (admin › Resultados)       | Excluir resultado    |
    | Descartar sessão interrompida (admin)        | Descartar cópia      |
    | Excluir pergunta com conteúdo (editor)       | Excluir pergunta     |
    | Excluir selecionados (liberar espaço)        | Excluir selecionados |
    | Encerrar quiz (telão, PK-08)                 | Encerrar             |
    | Remover participante (telão, PK-08)          | Remover              |

Cenário: sair sem confirmar
  Quando aperto Esc ou clico fora do diálogo
  Então nada é apagado e o foco volta para o botão que abriu o diálogo

Cenário: Enter não apaga
  Dado o diálogo recém-aberto
  Quando aperto Enter
  Então o diálogo fecha sem apagar (Enter aciona "Cancelar")

Cenário: diálogos sem perigo não mudam
  Quando abro um diálogo comum (ex.: "Voltar ao padrão" da aparência, "Baixar", "Entendi")
  Então o comportamento é o da 3.3.1 (foco no botão principal)
```
- Os textos novos de título e corpo vêm da CX §D para "Excluir quiz". Para os demais, o Dev reaproveita o texto atual como corpo e só ajusta o verbo do botão (ver DK-03).

---

## K06 Ações de perigo: menu "⋯" no cartão do quiz e regra para as demais — M (Must)
*Como apresentador, quero que "Excluir" fique separado das ações do dia a dia e com aparência própria, para não confundir o vermelho da marca com uma ação perigosa e não excluir um quiz por engano.*

Arquivos prováveis: `admin.html:174-180` (ações do cartão), `admin.html:147`, `:192` (Descartar, Excluir resultado), `editor.js:42`, `:93`, `:123`, `:301`, `:310` (botões `.danger`), `app.css:141` (`.danger`) e estilos novos do menu. Referência: CX §D (cartão com "⋯" e menu).

```gherkin
Cenário: ações do cartão
  Dado um quiz em Meus quizzes
  Então o rodapé do cartão mostra "▶ Abrir sala" (principal), "Editar" e um botão "⋯" com aria-label "Mais ações de {título}"
  E "Pré-visualizar", "Duplicar" e "Excluir quiz…" ficam dentro do menu "⋯"

Cenário: menu "⋯"
  Quando abro o "⋯"
  Então aparece um menu (aria-haspopup="menu", aria-expanded) com "👁 Pré-visualizar", "⧉ Duplicar", uma linha separadora e "🗑 Excluir quiz…"
  E "Excluir quiz…" é o último item, separado pela linha
  E o menu abre e navega por teclado (Enter/Espaço abre, setas movem, Esc fecha e devolve o foco ao "⋯")
  E fecha ao clicar fora
  E cada item tem pelo menos 44 px de altura

Cenário: aparência do perigo fora do diálogo
  Então "Excluir quiz…" tem texto #A8202A (7,2:1 sobre o branco), ícone de lixeira e o verbo no texto
  E não tem fundo vermelho sólido
  E ao passar o mouse ou focar ganha contorno #A8202A (≥ 3:1)
  Quando escolho "Excluir quiz…"
  Então abre o diálogo de K05

Esquema do Cenário: demais ações destrutivas
  Dado <ação> em <onde>
  Então ela aparece como <tratamento>
  E nunca com fundo vermelho sólido
  Exemplos:
    | ação                          | onde                          | tratamento                                                                 |
    | Excluir (resultado)           | admin › Resultados            | botão com contorno #A8202A, ícone de lixeira e texto "Excluir"             |
    | Descartar (sessão interrompida)| admin › Sessões ao vivo       | botão com contorno #A8202A, ícone de lixeira e texto "Descartar"           |
    | Excluir pergunta              | editor, cabeçalho da pergunta | botão com contorno #A8202A, ícone de lixeira e texto "Excluir" (sai o ✕ só com title) |
    | Remover imagem/logo/fundo     | editor                        | botão neutro (sem vermelho) com texto "Remover": é reversível              |
    | Remover alternativa (✕)       | editor                        | ícone neutro (--ink-2) com aria-label "Remover alternativa {letra}": é reversível |

Cenário: o vermelho da marca não é perigo
  Então nenhum botão vermelho sólido (#C8102E) executa uma ação destrutiva
  E nenhum elemento de perigo usa #C8102E
```
- **Fora desta história:** "⬇ Exportar" por quiz, busca e "Backup ▾" do mockup da CX §D não existem hoje e não entram na 4.0 (ver E07).
- Os ícones (lixeira etc.) são SVG inline ou caractere, com `aria-hidden="true"`; o verbo é sempre texto visível.

---

## K07 Pendência em âmbar — P (Must)
*Como apresentador, quero que o que falta preencher apareça em âmbar com ⚠, para entender que é uma pendência e não um erro, agora que o vermelho é a cor da marca.*

Arquivos prováveis: `editor.js:25-31` (`showErrors`, lista em `.errors`), `app.css:164` (`.badge.warn`) e `:218` (`.errors`, hoje vermelho), `admin.html:163-165` (selo "Incompleto"), `admin.html:134` (selo "Sem perguntas" da sessão). Referência: CX §D (tabela, linha "Pendência").

```gherkin
Cenário: selo de pendência no cartão do quiz
  Dado um quiz com 2 pendências
  Então o selo é "⚠ Incompleto: 2 pendências" em âmbar (#8A5A00 sobre #FFF3D6, ≥ 4,5:1)
  E "Abrir sala" continua desabilitado com "Corrija as pendências no editor"

Cenário: pendências no editor
  Dado o editor com 3 pendências
  Então o resumo na barra inferior é "⚠ 3 pendências antes de iniciar" em âmbar
  Quando abro o resumo
  Então a lista aparece com fundo âmbar suave, borda âmbar e texto #8A5A00 (ou --ink), sem vermelho
  E "▶ Iniciar sessão" continua desabilitado

Cenário: sem pendências
  Então aparece "✓ Pronto para iniciar" em verde, como hoje (com o ✓ como sinal além da cor)

Cenário: selo "Sem perguntas" da sala de espera
  Então o selo da linha em Sessões ao vivo continua âmbar e ganha o ⚠ ("⚠ Sem perguntas")

Cenário: aviso de contraste da capa
  Dado a cor da capa com contraste baixo
  Então o aviso "Contraste baixo: …" é âmbar com ⚠
  Dado contraste muito baixo
  Então o aviso "Contraste muito baixo: …" mantém o texto atual, com ícone ⚠ e o tom #A8202A sobre #FDE3E4 (≥ 4,5:1)
  E ele continua sem impedir salvar ou iniciar (decisão 6 da 3.1)
```
- A regra de bloqueio de contraste (< 4,5:1 impede "Abrir sala") é da 4.2 (C01), não desta etapa.

---

## K08 Erro de sistema: faixa com ícone, título e saída — M (Must)
*Como apresentador, quero que um erro de verdade apareça numa faixa com ícone, título e o que fazer, para distinguir erro de marca e saber como sair do problema.*

Arquivos prováveis: `editor.js:6-19` (`setStatus('Erro ao salvar')`), `common.js:34-41` (`toast` com `bad`) e `:179` (espaço cheio), `app.css:284-286` (`#toast.bad`) e `:350-351` (`.import-panel.is-error`), `admin.html:23` (`#loginErr`). Referência: CX §D (tabela, linha "Erro do sistema").

```gherkin
Cenário: erro ao salvar no editor
  Dado o armazenamento do navegador cheio
  Quando o editor tenta salvar
  Então aparece uma faixa (role="alert") com fundo branco, borda esquerda #A8202A, ícone ⛔ e o título "Não foi possível salvar"
  E abaixo o que fazer: "Espaço do navegador cheio. Use imagens menores ou exclua quizzes antigos (faça backup antes)."
  E a faixa tem um botão "Tentar de novo"
  E o status do cabeçalho deixa de mostrar só "Erro ao salvar" em texto solto

Cenário: avisos rápidos de erro (toast) no admin e no editor
  Quando um erro aparece como aviso rápido (ex.: "Arquivo de backup inválido.")
  Então ele começa com o ícone ⛔ e usa fundo #A8202A com texto branco (7,2:1)
  E não usa o vermelho da marca #C8102E
  E toasts de sucesso continuam escuros (--ink), sem ícone de erro

Cenário: erro de login
  Quando a senha está errada ou há muitas tentativas
  Então a mensagem aparece com ícone ⛔ e texto #A8202A, em role="alert"
  E o texto da mensagem é o da 3.3.1

Cenário: painel de importação com erro
  Dado uma importação que falhou
  Então o painel usa o mesmo padrão de faixa: borda esquerda #A8202A, ícone e título em #A8202A
  E os textos são exatamente os da 3.3 (PK-09), inclusive "Importar de novo" como saída
  E o foco continua indo para o título do erro

Cenário: telão e celular não mudam
  Então os avisos do telão (.notice, toast no telão) e do celular ficam como na 3.3.1
```
- **Dúvida DK-04 (CX):** o painel de importação hoje usa "✕" no título ("✕ Nada foi trocado…"). Pela PK-09 o texto fica; a CX confirma se troca o glifo por ⛔.

---

## K09 Contraste WCAG AA e testes de design atualizados — M (Must)
*Como QA, quero os contrastes da paleta nova e as regras de escopo verificados por teste automatizado, para que nenhuma mudança futura quebre a acessibilidade nem vaze o vermelho para o palco.*

Arquivos prováveis: `design.test.js` (H01, H01/H02, H07, L02, L03, L04 e testes novos com prefixo K), `contrast.js` (só uso, sem mudança de fórmula).

```gherkin
Esquema do Cenário: contrastes da tabela da CX §D
  Então <texto> sobre <fundo> tem pelo menos <mínimo>:1, calculado com contrast.js
  Exemplos:
    | texto            | fundo            | mínimo | uso                                        |
    | #FFFFFF          | #C8102E          | 5,9    | botão principal, cabeçalho, "Hiro"         |
    | #FFFFFF          | #A30D25          | 8,0    | hover/pressionado                          |
    | #C8102E          | #FFFFFF          | 5,9    | "Hiro" no branco, links                    |
    | #C8102E          | #F4F4F8          | 4,5    | número da pergunta, barra inferior         |
    | #C8102E          | #FDECEE          | 5,2    | seleção                                    |
    | #14142B          | #FDECEE          | 15,8   | texto sobre a marca suave                  |
    | #FFD9DE          | #C8102E          | 4,5    | "uiz" e links do cabeçalho                 |
    | #A8202A          | #FFFFFF          | 7,2    | perigo fora do diálogo, erro               |
    | #FFFFFF          | #A8202A          | 7,2    | botão do diálogo de perigo, toast de erro  |
    | #A8202A          | #FDE3E4          | 4,5    | aviso de contraste muito baixo             |
    | #8A5A00          | #FFF3D6          | 4,5    | pendência                                  |
    | #5C5C75          | #F4F4F8          | 4,5    | selos neutros                              |
  E o anel de foco #C8102E tem pelo menos 3:1 contra o branco, e o anel branco pelo menos 3:1 contra #C8102E

Cenário: escopo do vermelho (K03)
  Então nenhum arquivo do palco (host.html, host.js, play.css, play-ui.js, play.html, preview.html) cita os tokens novos
  E os valores de H01 para --color-primary, --stage-*, --opt-*, --rank-* e --logo-* continuam os mesmos

Cenário: logo (K02)
  Então L02 verifica a nova estrutura: símbolo antes do texto, "uiz" e "Hiro" com os pesos 700 e 900 em app.css, Montserrat, sem caixa alta
  E L03 verifica o nome acessível "QuizHiro" nos 4 headers
  E L04 continua: logo com nowrap e barra com flex-wrap
  E L01 e L05 continuam passando sem mudança

Cenário: regras que continuam
  Então H07 (nenhuma cor fixa fora do :root) e "nenhum domínio externo" continuam passando
  E nenhum teste existente é apagado; os que mudaram estão listados na revisão com o motivo
```

---

## K10 Versão 4.0.0 e regressão — P (Must)
*Como investidor, quero a 4.0.0 publicada com o nome e a cor novos sem perder nada do que já funcionava, para apresentar o QuizHiro com segurança.*

Arquivos prováveis: `package.json:3`, `package-lock.json` (versão), `server.test.js` (H10), `/api/version`.

```gherkin
Cenário: versão
  Então package.json = 4.0.0
  E /api/version responde { "version": "4.0.0" } depois do deploy
  E o rodapé do /admin mostra "QuizHiro 4.0.0"
  E a versão não é escrita à mão em nenhum arquivo do cliente (regra do H10)

Cenário: dados da 3.3.1 continuam
  Dado quizzes, resultados e cópias de sessão salvos no navegador pela 3.3.1
  Quando abro /admin na 4.0.0
  Então todos continuam lá, com as mesmas perguntas, imagens e aparência

Cenário: quiz roda igual
  Dado um quiz criado no editor, com imagens e capa personalizada
  Quando abro a sala, importo uma planilha e rodo até o fim
  Então o fluxo, a pontuação, o ranking, a restauração e a exportação funcionam como na 3.3.1
  E telão e celular ficam visualmente iguais à 3.3.1

Cenário: regressão automatizada
  Então npm test passa
  E o E2E com reinício e o loadtest de 250 terminam com 0 erros
  E nenhuma dependência nova foi adicionada ao package.json
```

## Critérios de homologação da 4.0 (bloqueiam a publicação)

| # | Critério | Histórias |
|---|---|---|
| 1 | "QuizHiro" em todos os títulos, no rodapé, no log e nos arquivos gerados; nenhum "Quiz ao Vivo" visível | K01 |
| 2 | Logo QuizHiro correto no branco e no vermelho, sem quebrar em 360 px, com nome acessível "QuizHiro" | K02 |
| 3 | Admin e editor em vermelho; telão, celular e prévia idênticos à 3.3.1 | K03, K04 |
| 4 | Excluir só pelo "⋯", com ícone e verbo; diálogo abre em "Cancelar"; vermelho sólido de perigo só no diálogo | K05, K06 |
| 5 | Pendência em âmbar com ⚠; erro com faixa, ícone, título e saída | K07, K08 |
| 6 | Contrastes da tabela ≥ AA verificados por teste; `npm test`, E2E e loadtest 250 com 0 erros; `/api/version` = 4.0.0 | K09, K10 |

## Verificação do investidor (pós-publicação; não bloqueia)
Em 10 min: abrir /admin, criar um quiz, editar, tentar excluir (conferir que o foco está em Cancelar), abrir a sala e conferir no celular que nada mudou para o participante.

## Dúvidas em aberto e dependências da 4.0
- **DK-01 (PM), INPI:** a CX pede a busca no INPI (classes 9 e 41) antes de **uso externo**. Na 4.0 o nome aparece só na área do apresentador, no `<title>` do telão e no README. O PO assume que a publicação da 4.0 **pode** acontecer antes da busca, porque o público não vê o nome. **PM confirma**, ou a publicação espera a busca.
- **DK-02 (PM), diálogos do telão (PK-08):** a regra "foco em Cancelar + verbo + #A8202A" passa a valer também nos diálogos do telão ("Encerrar", "Remover", "Reiniciar sem salvar"). Isso muda levemente o tom do botão (de #c8303a para #a8202a) e o Enter deixa de confirmar. O PO recomenda aplicar (é segurança e não aparece para o público). **PM confirma**; se não, o Dev limita a mudança ao admin e ao editor.
- **DK-03 (CX), textos dos demais diálogos de perigo:** a CX escreveu só o de "Excluir quiz". Para os outros (resultado, cópia interrompida, pergunta, liberar espaço), o PO propôs o verbo do botão em K05 e mantém o corpo atual. CX revisa se quiser títulos no mesmo formato ("Excluir resultado de 08/12?").
- **DK-04 (CX), glifo do erro na importação:** "✕" (3.3) ou "⛔" (CX §D)? Não bloqueia; padrão é manter "✕".
- **DK-05 (CX), pré-visualização e teste de carga:** ficam neutros (azul) na 4.0 com o logo novo no branco. Na 4.1 a pré-visualização pode virar parte da área vermelha. CX decide.
- **Dependências:** K04 precisa de K02 (logo negativo) e K03 (tokens). K06 precisa de K05 (diálogo). K09 depende de todas as visuais. Nenhuma dependência de servidor, exceto os textos de K01 (`server.js`, `export.js`, `sheet.js`).

---

# ETAPA 2 · Versão 4.1.0 "Telão só exibição + controle separado" (resumo)

**Status:** detalhada em 11/12/2026, depois da publicação da 4.0 (commit 7a3cde3, `docs/qa-v4.0.md`). Base: produção 4.0.0.
**Objetivo:** o público vê só o telão, sem botões; o apresentador comanda por um controle no notebook ou no celular. O modo de uma tela continua como "modo simples". Referência: CX §C (fluxo e matriz de estados), §F (estados 1 a 5, telão e controle) e §G (lançamento, modo simples, regras e microcopy); itens 1 a 4 da CX §H.

**Decisões do investidor/PM já tomadas (não reabrir):**
- telão sem botões, em tela cheia, com atalhos invisíveis de reserva (Espaço, P, F);
- controle no notebook ou no celular, com a identidade QuizHiro vermelha;
- gabarito e distribuição parcial dos votos **só no controle**;
- controle no celular = login do admin + QR de uso único válido por 10 min;
- ao "Abrir sala", a tela "Como você vai apresentar?" (Duas telas, recomendado: Abrir telão / Abrir controle aqui / QR do controle; Uma tela só = modo simples, com barra que some sozinha); o navegador lembra a última escolha.

**Código lido para esta etapa:**
- `host.js`: `watch`/`host:watch`, `restoreSession` e `withLocalImages`, `host:snapshot` → `LiveStore.saveSnap`, `keepAwake` (ping X06), `act`/`advance` (trava + `from`), `renderControls`, `startBlocker`, gabarito (`showGab`, "aparece no telão"), gaveta de participantes, chips com "✕" na sala de espera, `showNotice`, `toggleFs`/`toggleCtl` e atalhos (`ADVANCE_KEYS`, F, H, P), `saveResult`, `confirmRestart`;
- `host.html`: barra `.controls`, `#showCtl`, `.drawer`, `.notice`, `#pausedBanner`;
- `server.js`: `checkToken`/`requireAdmin` (token só no cabeçalho), `revokeHostSockets`, `host:watch`, `host:action`, `/api/sessions/restore`, rotas de página (`/host/:code`), `/healthz`;
- `session.js`: `action` (só `next` confere `from`), `isAt`, `hostView` (sempre com `correctIds`; `participants[].answered`; `fullRanking`), `pushHost` (com atraso de `HOST_THROTTLE_MS`), `scheduleSnapshot`/`snapshotNow` (vão para a sala `h:{código}`), `snapshot` (com gabarito e tokens dos participantes), `SessionManager.restore` (idempotente: a mesma `sessionId` devolve `restored: false`);
- `common.js`: `startSession` (abre `about:blank` antes do `await` para fugir do bloqueador de pop-up e depois vai para `/host/{código}`), `LiveStore` (`claim`, `saveSnap`, `dropSnap`), `Auth`, `confirmDialog`/`choiceDialog`;
- `admin.html`: `liveRow` e `interruptedRow` (links "Abrir telão" e "Abrir telão para restaurar");
- testes que usam `host:watch`: `server.test.js` (linhas 79, 190 e 237) e `loadtest.js:59`.

**Achados no código que moldam a 4.1:**
1. **Hoje o telão recebe o gabarito.** `hostView()` manda `correctIds` durante a pergunta para todo socket da sala `h:{código}`. Com o telão só de exibição, o servidor precisa mandar ao telão uma visão **sem** gabarito e sem distribuição parcial (proteção no servidor, não só na tela).
2. **A distribuição parcial não existe durante a pergunta.** As contagens por alternativa só são calculadas na revelação (`session.js:346`). O controle precisa de um campo novo.
3. **Só o `next` é protegido contra repetição** (`from` + `isAt`). Com vários controles, `restart`, `pause`/`resume` e `end` também precisam ser idempotentes.
4. **Cópia de segurança, ping e salvamento do resultado moram no `host.js`.** Com telão e controle no mesmo navegador, os dois compartilham o mesmo `localStorage` (`LiveStore`, `ResultStore`): sem regra, gravariam a mesma cópia duas vezes e poderiam salvar o resultado em duplicidade.
5. **As imagens da restauração vêm do quiz salvo no navegador** (`withLocalImages`). O celular do apresentador não tem esse quiz, então não serve como fonte de restauração.
6. **No telão há elementos interativos para o público ver:** "✕" de remover em cada nome da sala de espera, `.notice` (avisos de falha de salvamento), toasts de erro e a tela de erro com "Voltar ao painel".

## Premissas do PO (4.1)

- **PT-01. Três papéis de tela para a mesma sala.** Nomes técnicos ficam com o Dev; neste backlog:
  - **telão** (`display`): só exibição;
  - **controle** (`control`): notebook ou celular, sem palco;
  - **modo simples** (`simple`): palco + barra de controle na mesma janela, como hoje.

  O `host:watch` **sem papel** continua valendo como modo simples. Assim os testes atuais (`server.test.js`, `loadtest.js`) e links antigos `/host/{código}` não quebram.
- **PT-02. Rotas.** Sugestões (o Dev registra os nomes finais na revisão):
  - lançamento em `/admin/sala/{código}` (URL da CX §G);
  - telão em `/host/{código}`;
  - controle em `/controle/{código}`;
  - modo simples em `/host/{código}?modo=simples`.

  Ver a dúvida DT-01 sobre o que `/host/{código}` aberto sozinho deve mostrar.
- **PT-03. Sem mudança de cores no palco e no celular.** O palco do telão (inclusive no modo simples) e o celular do participante ficam **visualmente iguais à 4.0**. O tema no jogo inteiro é da 4.2. O telão só **perde** elementos de controle; não ganha layout novo.
  - O controle é área do apresentador: usa o escopo vermelho da 4.0 (K03). Os testes K03/H07 tratam o arquivo do controle como área do apresentador, não como palco.
  - A barra do modo simples continua com as cores `--bar-*` atuais.
- **PT-04. Só funcionalidades que já existem.** Os mockups da CX §F mostram recursos de jogo novos que **não entram na 4.1** (ver "Fora do escopo"). A 4.1 reorganiza as telas com as ações e os dados de hoje, mais o que a separação exige: distribuição parcial, situação do telão e QR do controle.
- **PT-05. Rótulos existentes.** Os botões do controle mantêm os textos atuais do telão ("▶ Iniciar quiz", "Encerrar pergunta", "Próxima pergunta →", "Classificação →", "Resultado final →", "⏸ Pausar", "▶ Retomar", "■ Encerrar quiz", "↻ Reiniciar sessão", "⬇ Excel", "⬇ CSV", "🔒 Bloquear entradas"). Os textos novos vêm da CX §G (microcopy) ou são listados em DT-05 para a CX revisar.
- **PT-06. Teclado.**
  - No controle do notebook: os mesmos atalhos do telão de hoje (Espaço, →, PageDown e Enter avançam; P pausa/retoma). Durante a pergunta, o teclado **não** encerra a pergunta, como hoje; ver a dúvida DT-03 sobre o "Espaço" no "Encerrar tempo" do mockup.
  - No telão: só as reservas decididas, Espaço, P e F (sem H, porque não há barra). O passador de slides (PageDown/→) vai no telão? Ver DT-02.
- **PT-07. Token do QR fora do caminho da URL.** O token de uso único vai no **fragmento** (`#…`) do link do QR. O fragmento não é enviado ao servidor nem aparece em log ou Referer. A página lê o fragmento, apaga da barra de endereço (`history.replaceState`) e envia o token no corpo de uma requisição autenticada. A regra "token só no cabeçalho, nunca na URL" (`server.js:67`) continua valendo para o token de login.
- **PT-08. QR gerado no servidor, sem dependência nova.** O SVG do QR do controle é gerado pelo `qrcode`, que já existe, e devolvido no corpo de uma requisição autenticada (POST). Nunca existe uma URL GET pública com o token.

## Decisão do PM registrada (T09): dono da cópia de segurança, do ping e do salvamento do resultado

*Recomendação do PO, aceita pelo PM conforme a orientação de 11/12/2026. Não vejo risco que impeça; os riscos residuais estão no fim.*

1. **A cópia de segurança, o ping de 5 min e o salvamento automático do resultado ficam no navegador do notebook**, onde está o quiz com as imagens. Podem fazer isso a aba do **telão**, a do **controle aqui** e a do **modo simples**. O **controle no celular nunca** guarda cópia, nunca faz ping e nunca restaura; ele declara isso ao conectar (`remote: true`) e o servidor não manda `host:snapshot` para ele (economiza dados no celular), mesmo que peça.
   - **Ajuste após o QA da 4.1 (B3):** o telão só é dono da cópia quando é a **única tela do apresentador no notebook** (o controle no celular não conta). Com um controle do notebook ou um modo simples conectado, o servidor não manda a cópia ao telão, mesmo que ele peça, e não aceita do telão a situação "cópia/resultado" mostrada no controle. Quando o controle do notebook fecha, o telão que pediu a cópia volta a recebê-la na hora.
   - **Ajuste após a reconferência do QA 4.1 (N1):** com controle do notebook (ou modo simples) conectado, sempre há um guardião da cópia. Se ficar sem guardião (ex.: a trava do navegador foi para o telão, que o servidor recusa), o servidor pede a guarda depois de 1 s ao controle do notebook mais antigo (`host:backup-needed`), que toma a trava do navegador. Se ainda faltar guardião depois de 3 s (fora do encerramento), o controle mostra "Cópia de segurança parada" com "Tentar de novo", que pede de novo a todos os controles do notebook.
   - **Ajuste após o QA da 4.1 (B2):** a aba que chegou por um QR fica marcada como celular (sessionStorage) antes de usar o token. Recarregar depois de um QR recusado mostra de novo "QR do controle recusado" e nunca abre o controle completo de notebook.
2. **Um único "dono" por navegador, eleito automaticamente** com a Web Locks API (`navigator.locks.request('quizhiro-sala-{código}')`; Chrome, Edge, Firefox ≥ 96 e Safari ≥ 15.4):
   - a aba que tem o lock grava a cópia no `LiveStore`, faz o ping e salva o resultado ao encerrar;
   - as outras abas do mesmo navegador ficam de **reserva**; se a aba dona fechar ou cair, o navegador passa o lock para a reserva **na hora**, sem buraco e sem gravação dupla;
   - qualquer papel pode ser o dono (o primeiro a abrir); não há preferência, porque a cópia é a mesma.
3. **Rede de proteção contra gravação dupla** (se o navegador não tiver Web Locks): a cópia leva um número de sequência crescente, gerado pelo servidor, e o `LiveStore` só grava se o número for **maior** que o guardado. Gravar duas vezes vira um no-op; uma cópia mais velha nunca sobrescreve uma mais nova. O salvamento do resultado continua protegido por `ResultStore.has(sessionId)`.
4. **Restauração após reinício do servidor:**
   - só a aba dona chama `/api/sessions/restore`; as outras esperam e tentam o `watch` de novo (a cada 2 s, por até 60 s);
   - se mesmo assim duas abas ou dois navegadores restaurarem ao mesmo tempo, o servidor já é idempotente (`restored: false` para a mesma `sessionId`);
   - o controle no celular, ao receber "sessão não encontrada", mostra "O servidor reiniciou. A sala volta assim que o telão ou o controle do notebook se reconectar." e tenta o `watch` de novo a cada 5 s, sem restaurar.
5. **Situação no controle:** o dono informa ao servidor se a última cópia foi gravada (ok/falhou). O controle mostra a falha de espaço, que hoje aparece no `.notice` do telão, onde o público veria.

**Riscos residuais (aceitos; nenhum bloqueia):**
- **R-01.** Se o apresentador fechar o telão **e** usar só o controle no celular, não sobra aba no notebook: sem cópia nova e sem ping. Mitigação: o controle mostra "⚠ O telão desconectou. Os participantes continuam na sala. [Reabrir telão]" (CX §G) e, no celular, "Reabra o telão no notebook". O Render dorme só após 15 min sem tráfego, e o próprio controle conectado gera tráfego por WebSocket (hipótese a medir no QA, como na X06).
- **R-02.** A cópia de segurança, que contém o gabarito, continua indo para a aba do telão quando ela é a dona. É o navegador autenticado do próprio apresentador e nada disso é **desenhado** no telão. A visão de estado do telão (o que ele desenha) não leva o gabarito (T02).

## Definição de Pronto (vale para todas as histórias da 4.1)

- Os critérios Gherkin da história passam, de forma manual ou automatizada.
- `npm test` passa. Os testes existentes só mudam com motivo registrado na revisão:
  - H10 vai para 4.1.0;
  - as listas de arquivos do palco em `design.test.js` e `server.test.js` (linhas 288 e 292) ganham ou perdem arquivos se o Dev separar `host.js` em telão e controle.
- Testes automatizados novos cobrem, no mínimo:
  - (a) a visão do telão sem `correctIds` e sem contagens durante a pergunta (T02);
  - (b) o telão recusando ações que não são de reserva (T02);
  - (c) as ações repetidas por dois controles sendo ignoradas (T05);
  - (d) o QR de uso único: válido, usado, expirado, sala errada, sem login e o QR anterior invalidado (T06);
  - (e) o controle no celular sem receber `host:snapshot` (T09);
  - (f) a gravação da cópia "só se mais nova" (T09);
  - (g) o `host:watch` sem papel funcionando como na 4.0 (T02).
- **O público nunca vê:** gabarito, distribuição parcial, situação do telão, avisos de salvamento, nomes de botões ou "Voltar ao painel". Isso é conferido pelo QA com o telão projetado.
- Palco do telão, modo simples e celular do participante **visualmente iguais à 4.0** (comparação lado a lado), exceto os elementos de controle removidos do telão.
- Acessibilidade do controle: foco visível (anel duplo da 4.0), teclado em tudo, `role="status"` na situação do telão e nas mudanças de fase, alvos ≥ 44 px no notebook e **56 px no botão principal do controle no celular**, `prefers-reduced-motion`.
- E2E de reinício com **telão + controle aqui + controle no celular** restaurando a sala; loadtest de 250 participantes com 1 telão e 2 controles conectados, com **0 erros**. Nenhuma dependência nova no `package.json`. A pasta `archive/` não é tocada.

## Ordem de implementação (4.1)

| Ordem | História | Estim. | MoSCoW | Depende de |
|---|---|---|---|---|
| 1 | T02 Papéis no servidor: telão, controle e modo simples (visões e permissões) | G | Must | — |
| 2 | T05 Vários controles ao mesmo tempo (vale o primeiro comando) e situação do telão | M | Must | T02 |
| 3 | T09 Cópia de segurança, ping, resultado e restauração com telas separadas | M | Must | T02 |
| 4 | T03 Telão só exibição | G | Must | T02, T09 |
| 5 | T04 Controle no notebook | G | Must | T02, T05, T09 |
| 6 | T01 Tela "Como você vai apresentar?" e links do Painel | M | Must | T03, T04, T08 |
| 7 | T06 QR do controle: token de uso único (10 min) + login | M | Must | T02 |
| 8 | T07 Controle no celular | M | Must | T04, T06 |
| 9 | T08 Modo simples (barra que some sozinha) | M | Must | T02, T09 |
| 10 | T10 Versão 4.1.0 e regressão | P | Must | todas |

- T02, T05 e T09 são a base de servidor e de dados: andam juntas e primeiro.
- T06 pode andar em paralelo com T03/T04 depois de T02.
- Itens marcados como **Should** *dentro* das histórias (importar planilha no controle, prévia da próxima pergunta, abrir direto na segunda tela) podem ficar para uma 4.1.x sem bloquear a publicação.

---

## T01 Tela "Como você vai apresentar?" e links do Painel — M (Must)
*Como apresentador, quero escolher, ao abrir a sala, se vou usar duas telas ou uma, para que o público veja só o telão e os botões fiquem comigo.*

Arquivos prováveis:
- `common.js:465-477` (`startSession`: deixa de abrir `/host/{código}` em janela nova e passa a ir para a tela de lançamento na mesma aba; não precisa mais do `about:blank`);
- página nova de lançamento (ex.: `launch.html` ou uma seção nova) e a rota nova em `server.js` (perto das linhas 291-294);
- `admin.html:139` e `:147` (`liveRow`, `interruptedRow`), `editor.js` (botão "▶ Iniciar sessão", que usa `startSession`);
- `app.css` (escopo vermelho da 4.0).

Referência: CX §G (mockup e microcopy).

```gherkin
Cenário: abrir sala leva à tela de lançamento
  Dado um quiz pronto em Meus quizzes
  Quando clico em "▶ Abrir sala" (ou em "▶ Iniciar sessão" no editor)
  Então a sala é criada como hoje e, na mesma aba, abre a tela "Como você vai apresentar?" (em /admin/sala/{código})
  E o cabeçalho vermelho mostra o logo QuizHiro e "Sala aberta · {título}"
  E aparece o selo "Sala {código formatado} pronta · {n} perguntas" (ou "Sala {código} pronta · sem perguntas" com 0)
  E o texto "Com um projetor ou TV ligado ao notebook, use duas telas: o público vê só o telão, e os botões ficam com você."

Cenário: cartão "Duas telas" (recomendado)
  Então o cartão "Duas telas" tem o selo "Recomendado" e três blocos:
    | bloco                  | conteúdo                                                                                        |
    | ① Telão                | "Abre numa janela nova. Arraste para o projetor e clique nela para tela cheia." + "Abrir telão ↗" |
    | ② Controle aqui        | "Nesta janela, no notebook. Atalhos: Espaço avança, P pausa." + "Abrir controle"                 |
    | ou Controle no celular | botão "Mostrar QR do controle" (T06) + "QR exclusivo do apresentador · vale 10 min · pede sua senha" |
  E abaixo de "Abrir telão ↗" aparece a situação do telão: "● conectado" (verde, com o ponto e o texto) ou "Telão ainda não aberto"

Cenário: abrir as duas telas
  Quando clico em "Abrir telão ↗"
  Então o telão abre numa janela nova (o clique do usuário evita o bloqueador de pop-up)
  E a situação muda para "● conectado" em até 2 s
  Quando clico em "Abrir controle"
  Então esta aba vira o controle da sala (T04)

Cenário: cartão "Uma tela só (modo simples)"
  Então o cartão explica "Para quem só tem o notebook ou espelha a tela. O telão ganha uma barra de controle discreta, que some sozinha depois de 3 s sem mexer o mouse."
  E o botão "Abrir em uma tela" abre o modo simples (T08) nesta aba

Cenário: o navegador lembra a última escolha
  Dado que da última vez escolhi "Duas telas" com telão + controle aqui
  Quando abro outra sala
  Então a tela mostra no topo o botão principal "Abrir como da última vez"
  E com um clique ele abre o telão numa janela nova e transforma esta aba no controle
  Dado que da última vez escolhi o modo simples
  Então "Abrir como da última vez" abre o modo simples
  E a escolha fica guardada só neste navegador (sem dados pessoais)

Cenário: pop-up bloqueado
  Dado o navegador bloqueando a janela do telão
  Quando clico em "Abrir telão ↗" ou em "Abrir como da última vez"
  Então aparece "O navegador bloqueou a janela do telão. Permita pop-ups para este site e clique de novo." com ícone (padrão de erro da 4.0)
  E o controle não é aberto sozinho sem o telão

Cenário: voltar à tela de lançamento
  Dado a sala aberta e o controle ativo
  Então o controle tem o link "Como apresentar…", que volta para esta tela sem fechar a sala

Cenário: Painel › Sessões ao vivo
  Dado uma sala aberta em Sessões ao vivo
  Então a linha mostra "Abrir controle" (principal) e "Abrir telão"
  E as linhas da sala de espera mantêm "Importar perguntas (planilha)" da 3.3 como principal
  Dado uma sessão "Interrompida" (servidor reiniciou)
  Então o botão principal se chama "Abrir controle para restaurar" e também restaura (T09)
  E "Abrir telão" continua disponível

Cenário: acessibilidade
  Então os cartões são navegáveis por Tab, cada botão tem nome que diz o destino ("Abrir telão em nova janela")
  E a situação do telão é anunciada (role="status") quando muda
```
- **Should (pode ir para 4.1.x):** com a permissão de "gerenciar janelas" (Window Management API, Chrome/Edge), "Abrir telão ↗" já abre na segunda tela. Sem a permissão, vale o comportamento acima (CX §G, regras).

---

## T02 Papéis no servidor: telão, controle e modo simples (visões e permissões) — G (Must)
*Como apresentador, quero que o servidor mande a cada tela só o que ela pode mostrar, para que o gabarito e os votos parciais nunca cheguem ao telão, nem por engano.*

Arquivos prováveis:
- `server.js:323-345` (`host:watch` ganha o papel; `host:action` passa a conferir o papel) e `:85-96` (`revokeHostSockets` vale para todos os papéis);
- `session.js:425-457` (`hostView` dividida em visão do controle e visão do telão; `pushHost` para as duas salas) e `:459-480` (cópia só para quem pediu, ver T09);
- `session.js:346-356`: contagem por alternativa reaproveitada durante a pergunta.

```gherkin
Cenário: papel na conexão
  Quando uma tela faz host:watch com { code, token, role }
  Então role pode ser "display" (telão), "control" (controle) ou "simple" (modo simples)
  E sem role, ou com role desconhecido, vale "simple" (compatível com a 4.0, com os testes atuais e com o loadtest)
  E token inválido continua respondendo "Faça login novamente." para qualquer papel

Cenário: visão do controle
  Dado uma pergunta aberta com 38 participantes e 27 respostas
  Então o controle recebe o estado atual (como o hostView de hoje) e mais:
    | campo novo     | conteúdo                                                         |
    | liveCounts     | votos por alternativa até agora (ex.: A 2, B 6, C 16, D 3)       |
    | displays       | quantos telões estão conectados à sala                           |
  E correctIds da pergunta atual
  E a lista de participantes com "respondeu/aguardando"

Cenário: visão do telão sem gabarito e sem votos parciais
  Dado uma pergunta aberta
  Então o estado enviado ao telão NÃO contém correctIds nem liveCounts (verificado no payload, não só na tela)
  Quando a pergunta é revelada
  Então o telão recebe as contagens finais e os correctIds, seguindo "Mostrar a resposta correta" (igual ao que o telão mostra hoje)
  E o telão recebe os nomes da sala de espera, o ranking e o pódio como hoje

Cenário: visão do modo simples
  Então o modo simples recebe a visão do controle (é palco + controle na mesma janela, como na 4.0)
  E o gabarito continua escondido até o apresentador clicar em "👁 Mostrar gabarito (aparece no telão)", como hoje

Esquema do Cenário: permissões por papel
  Dado uma tela com papel <papel>
  Quando ela envia a ação <ação>
  Então o servidor <resultado>
  Exemplos:
    | papel   | ação                                             | resultado                                |
    | display | next (com from), pause, resume                   | executa (atalhos de reserva)             |
    | display | closeQuestion, end, restart, lock, kick          | recusa com "Não autorizado." e não muda nada |
    | control | todas as ações de hoje                           | executa                                  |
    | simple  | todas as ações de hoje                           | executa                                  |

Cenário: logout derruba todas as telas
  Quando o apresentador clica em "Sair" no /admin
  Então telão, controles e modo simples com aquele token saem da sala do apresentador, como hoje (revokeHostSockets)
  E o telão mostra só a mensagem neutra de T03, sem dados da sala

Cenário: custo com 250 participantes
  Dado 250 participantes respondendo ao mesmo tempo
  Então o estado do controle e do telão continua limitado pelo HOST_THROTTLE_MS atual (sem um envio por resposta)
  E o cálculo de liveCounts não aumenta o tempo de resposta do loadtest (comparar com a 4.0)
```
- A técnica (duas salas Socket.IO, uma por papel, ou um filtro por socket) é do Dev. O critério é o conteúdo recebido por cada papel.

---

## T03 Telão só exibição — G (Must)
*Como apresentador, quero um telão sem nenhum botão nem aviso de operação, para projetar só o quiz, com a cara de um produto profissional.*

Arquivos prováveis:
- `host.html:116-172` (barra `.controls`, `#showCtl`, `.drawer`, `.notice`), que saem no papel telão;
- `host.js`: `draw` (chips com "✕" nas linhas 181), `renderControls`, `renderDrawer`, `showNotice`, `toast`, tela de erro das linhas 30-31, atalhos das linhas 397-414, `toggleFs`, `fitStage` (sem `--bar-h`);
- o Dev decide se separa em arquivos (`display.js`/`control.js`) ou usa o papel dentro de `host.js`. Se separar, atualiza as listas de arquivos do palco nos testes.

Referência: CX §F (colunas "Telão") e §G (regras).

```gherkin
Cenário: palco sem controles
  Dado o telão aberto em duas telas
  Então não há barra de controles, botão "☰", gaveta de participantes, botão de tela cheia nem link "Voltar ao painel"
  E os nomes da sala de espera aparecem sem o "✕ Remover"
  E nenhum elemento do palco é focável por Tab (só o aviso de tela cheia, antes do primeiro clique)
  E o palco ocupa a altura toda (sem o espaço reservado da barra)
  E o restante do palco (QR, código, faixa de entrada, pergunta, timer, "n de m responderam", revelação, classificação, pódio, pausa) fica idêntico à 4.0

Cenário: aviso de tela cheia
  Quando o telão abre
  Então aparece por cima "Clique em qualquer lugar para tela cheia · ou aperte F"
  Quando clico em qualquer lugar ou aperto F
  Então o telão entra em tela cheia e o aviso some
  E o aviso nunca mais aparece nesta janela, mesmo saindo da tela cheia com Esc

Esquema do Cenário: atalhos invisíveis de reserva
  Dado o telão em foco
  Quando aperto <tecla>
  Então <efeito>
  Exemplos:
    | tecla  | efeito                                                                                      |
    | F      | entra ou sai da tela cheia                                                                  |
    | Espaço | avança com as mesmas regras da 4.0 (sala de espera só com perguntas e participantes; revelação e classificação avançam; durante a pergunta, nada) |
    | P      | pausa ou retoma a pergunta aberta                                                           |
    | H      | nada (não há barra)                                                                         |
  E tecla mantida pressionada avança uma vez só (trava e from, como hoje)
  E nenhum atalho mostra dica ou texto na tela

Cenário: controle caiu, telão parado
  Dado o telão numa pergunta e o único controle desconectado
  Então o telão continua mostrando o estado atual, e o timer segue como no servidor
  E nada muda sozinho além do que o servidor já faz hoje (ex.: encerrar quando todos responderam)

Cenário: nada de operação na frente do público
  Dado uma falha ao gravar a cópia de segurança ou ao salvar o resultado
  Então nenhum aviso aparece no telão; o aviso vai para o controle (T04 e T09)
  E erros de ação (toast) não aparecem no telão

Cenário: reinício do servidor visto pelo público
  Dado o servidor reiniciando
  Então o telão mostra só "Reconectando…" em texto neutro, nas cores do palco, sem citar cópia, servidor ou navegador
  E volta sozinho quando a sala é restaurada (T09)

Cenário: sessão inexistente ou login expirado
  Quando o telão não consegue entrar na sala
  Então o palco mostra só "Esta sala não está disponível." (texto a revisar pela CX, DT-05), sem botão
  E o motivo detalhado aparece no controle ou no /admin
```

---

## T04 Controle no notebook — G (Must)
*Como apresentador, quero um painel de controle no notebook com tudo o que preciso em cada momento (respostas, votos parciais, gabarito, participantes), para conduzir o quiz sem que o público veja nada disso.*

Arquivos prováveis: página nova do controle (HTML + JS; ou `host.js` com papel `control`), `session.js` (`liveCounts`, T02), `common.js` (`confirmDialog`, `downloadSessionExport`, `persistResult`), `app.css` (escopo vermelho da 4.0 e layout do controle). Pode reaproveitar a importação da 3.3 (`admin.html:383-470`, `renderImportPanel`) se ela for movida para `common.js`. Referência: CX §F (colunas "Controle · notebook").

```gherkin
Cenário: cabeçalho e situação do telão
  Dado o controle aberto no notebook
  Então o cabeçalho vermelho mostra o logo QuizHiro, "{título} · {código formatado}" e a situação do telão
  E a situação é "● Telão conectado" quando há telão (ou modo simples) na sala
  Quando o último telão desconecta
  Então aparece a faixa "⚠ O telão desconectou. Os participantes continuam na sala. [Reabrir telão]" (role="status")
  E "Reabrir telão" abre /host/{código} numa janela nova
  E a situação aparece só no controle, nunca no telão

Cenário: sala de espera
  Então o controle mostra o número de participantes, "{n} perguntas prontas ✓" (ou "⚠ Sem perguntas") e "Vale até {dd/mm às hh:mm}"
  E os botões "🔒 Bloquear entradas"/"🔓 Liberar entradas" e "⧉ Copiar link de entrada"
  E a lista de participantes com busca, ponto de conectado/desconectado e "Remover" (com o diálogo de perigo da 4.0)
  E o principal "▶ Iniciar quiz" com o motivo visível quando bloqueado (regras X03: "Importe as perguntas para iniciar" / "Aguardando participantes")
  E [Should] "⬆ Importar planilha", com o mesmo resultado, as mesmas mensagens e as mesmas regras da 3.3 (X04 a X08)

Cenário: pergunta aberta
  Então o controle mostra o número e o texto da pergunta, o timer (sincronizado com o telão), "{x} de {y} responderam" com barra de progresso
  E "Votos parciais · só você vê", com uma linha por alternativa: letra com a cor da alternativa, barra e número (letra + número, não só cor)
  E "Gabarito", sempre visível no controle: "✓ {letras} · {texto}"
  E "Ainda sem resposta · {n}", com até 3 nomes e "+{resto}"
  E os botões "⏸ Pausar"/"▶ Retomar", "■ Encerrar quiz" e o principal "Encerrar pergunta"
  E os números se atualizam em até 1 s depois de cada resposta (limite do throttle)

Cenário: revelação
  Então o controle mostra o resumo: "{p}% acertaram", "{n} sem resposta" e a distribuição final, com ✓ na correta
  E o principal segue a regra de hoje: "Classificação →", "Próxima pergunta →" ou "Resultado final →"

Cenário: classificação
  Então o controle mostra o Top 10 (o telão mostra o tamanho configurado no quiz) e a busca de qualquer participante com posição e pontos (fullRanking)
  E [Should] "Próxima": número, texto e gabarito da próxima pergunta
  E o principal "Próxima pergunta →" ou "Resultado final →"

Cenário: encerramento
  Então o controle mostra "✓ Resultado salvo em Resultados" quando o dono da cópia salvou (T09)
  Ou "⚠ O resultado NÃO foi salvo neste navegador. Exporte agora em Excel ou CSV." com "Tentar de novo"
  E os botões "⬇ Excel", "⬇ CSV", "↻ Reiniciar sessão" (com o diálogo atual de salvar antes) e "Voltar aos quizzes"

Cenário: atalhos no controle (PT-06)
  Então Espaço, →, PageDown e Enter avançam com as regras de hoje; P pausa/retoma
  E Enter/Espaço sobre um botão focado acionam só o botão
  E atalhos não funcionam com um diálogo aberto ou com o foco num campo de texto (busca)

Cenário: avisos de operação vêm para o controle
  Dado uma falha ao gravar a cópia de segurança no navegador do notebook (espaço cheio)
  Então o controle mostra a faixa de erro da 4.0 com o texto atual do .notice do telão
  E o telão não mostra nada (T03)

Cenário: identidade
  Então o controle usa o escopo vermelho da 4.0 (cabeçalho, botão principal, foco duplo)
  E as cores das alternativas (A, B, C, D) nas barras são os tokens --opt-* de sempre
```

---

## T05 Vários controles ao mesmo tempo (vale o primeiro comando) — M (Must)
*Como apresentador com o controle aberto no notebook e no celular, quero que um toque nos dois ao mesmo tempo conte uma vez só, para nunca pular uma pergunta nem reiniciar a sessão duas vezes.*

Arquivos prováveis: `session.js:167-187` (`action` e `isAt`), `host.js:60-76` (`act`/`advance` enviam `from` em todas as ações), `server.js:337-345`.

```gherkin
Cenário: dois avanços quase juntos
  Dado o controle do notebook e o do celular na revelação da pergunta 3
  Quando os dois enviam "avançar" com from = { reveal, 2 } com 100 ms de diferença
  Então só o primeiro é executado (vai para a classificação ou para a pergunta 4)
  E o segundo é ignorado sem erro e sem toast ("ignorado", não "falha")
  E os dois controles mostram o novo estado em até 1 s

Esquema do Cenário: todas as ações que mudam a fase conferem a etapa
  Dado dois controles na mesma etapa
  Quando os dois enviam <ação> para a mesma etapa
  Então a ação acontece uma vez só
  Exemplos:
    | ação                |
    | next                |
    | closeQuestion       |
    | end                 |
    | restart             |
    | pause               |
    | resume              |

Cenário: ações idempotentes por natureza
  Quando os dois enviam "Bloquear entradas" (com o valor desejado, não "inverter")
  Então as entradas ficam bloqueadas, sem alternar duas vezes
  Quando os dois removem o mesmo participante
  Então ele é removido uma vez e o segundo pedido é ignorado sem erro

Cenário: controle desatualizado
  Dado um controle que perdeu a conexão por 20 s
  Quando ele reconecta
  Então recebe o estado atual antes de permitir nova ação
  E um comando enviado com a etapa antiga é ignorado

Cenário: telão também respeita
  Quando o telão (atalho de reserva) e um controle avançam juntos
  Então vale o primeiro, igual entre controles
```

---

## T06 QR do controle: token de uso único (10 min) + login — M (Must)
*Como apresentador, quero abrir o controle no meu celular lendo um QR no notebook, com segurança, para conduzir o quiz andando pela sala sem que alguém que fotografe o QR consiga entrar.*

Arquivos prováveis:
- `server.js`: rota autenticada nova para gerar o QR, com o SVG do `qrcode` no corpo da resposta (PT-08); rota autenticada nova para usar o token; mapa em memória `{ token → código, validade, usado }`, limpo no `setInterval` que já existe nas linhas 81-84;
- página do controle (lê o fragmento, PT-07); login reaproveitado de `admin.html:19-27`;
- tela de lançamento (T01) e controle do notebook (T04), com o botão "Mostrar QR do controle".

```gherkin
Cenário: gerar o QR
  Dado o apresentador logado no notebook, na tela de lançamento ou no controle
  Quando clica em "Mostrar QR do controle"
  Então aparece o QR e "QR exclusivo do apresentador · vale 10 min · pede sua senha", com a contagem regressiva "vale por mais mm:ss"
  E o token tem pelo menos 128 bits aleatórios, fica só na memória do servidor e vai no fragmento do link (/controle/{código}#c=...)
  E gerar um QR novo invalida o anterior da mesma sala

Cenário: celular sem login
  Dado um celular sem login de admin
  Quando leio o QR
  Então a página tira o token da barra de endereço na hora
  E pede a senha ("Área do apresentador", mesmo formulário e mesmo limite de tentativas do /admin)
  Quando acerto a senha
  Então o token de uso único é enviado no corpo de uma requisição autenticada e marcado como usado
  E o celular abre o controle da sala (T07)

Cenário: celular já logado
  Dado um celular com login de admin ainda válido
  Quando leio o QR
  Então o controle abre direto, sem pedir a senha de novo, e o token é marcado como usado

Esquema do Cenário: token recusado
  Dado <situação>
  Quando leio o QR e faço login
  Então aparece "<mensagem>" e o controle não abre
  E nada é revelado sobre a sala
  Exemplos:
    | situação                                   | mensagem                                                                   |
    | QR gerado há mais de 10 min                 | Este QR do controle expirou. Gere outro no notebook, em Sala aberta.       |
    | QR já usado (ex.: foto lida depois)         | Este QR do controle expirou. Gere outro no notebook, em Sala aberta.       |
    | QR substituído por um mais novo             | Este QR do controle expirou. Gere outro no notebook, em Sala aberta.       |
    | servidor reiniciou depois de gerar o QR     | Este QR do controle expirou. Gere outro no notebook, em Sala aberta.       |
    | token de outra sala no link                 | Este QR do controle expirou. Gere outro no notebook, em Sala aberta.       |
    | senha errada                                | Senha incorreta. (mensagem atual do login; o token continua válido até expirar) |

Cenário: o token não vaza
  Então o token nunca aparece no log do servidor, no histórico do navegador depois de lido, nem em Referer
  E o token de login continua só no cabeçalho Authorization

Cenário: sair
  Quando o apresentador clica em "Sair" no controle do celular (ou no /admin aberto no próprio celular)
  Então o controle do celular perde o acesso na hora (revokeHostSockets)

Cenário: sair no notebook não derruba o celular (B4 do QA 4.1, aceito pelo PM)
  Dado o controle no celular com o login feito no celular
  Quando o apresentador clica em "Sair" no /admin do notebook
  Então só as telas do notebook (mesmo login) perdem o acesso
  E o celular continua comandando, porque cada aparelho tem o próprio login (logins independentes, válidos por até 24 h)
  E para tirar o celular, use "Sair" no próprio celular
```
- Sem PIN de 6 dígitos (decisão 5: fica para depois).

---

## T07 Controle no celular — M (Must)
*Como apresentador em pé, segurando o microfone, quero um controle no celular operável com o polegar, para avançar o quiz sem voltar ao notebook.*

Arquivos prováveis: a mesma página do controle (T04), com layout responsivo; `app.css` (escopo vermelho). Referência: CX §F (colunas "Controle · celular") e §H (56 px).

```gherkin
Cenário: layout com uma mão
  Dado o controle aberto num celular de 360 px
  Então o cabeçalho vermelho mostra o logo QuizHiro menor (sem quebrar) e, em texto menor, o código e a etapa ("Perg. 3/10"), cortados com "…" se faltar espaço
  E o botão principal fica fixo na parte de baixo, com pelo menos 56 px de altura e largura total
  E os outros botões têm pelo menos 44 px

Esquema do Cenário: conteúdo por etapa
  Dado a etapa <etapa>
  Então o controle no celular mostra <conteúdo> e o principal "<principal>"
  Exemplos:
    | etapa            | conteúdo                                                                   | principal                         |
    | sala de espera   | "Na sala: {n}", "{n} perguntas prontas ✓", situação do telão, 👥 Pessoas, 🔒 Bloquear | ▶ Iniciar quiz                    |
    | pergunta         | tempo, respostas x/y, votos parciais, "✓ Correta: {letras}", ⏸ Pausar     | Encerrar pergunta                 |
    | revelação        | % de acertos, "{c} de {r} · {n} sem resposta", correta                    | Classificação → / Próxima pergunta → / Resultado final → |
    | classificação    | Top 5 e a busca em 👥 Pessoas                                              | Próxima pergunta → / Resultado final → |
    | encerramento     | situação do resultado salvo (vinda do notebook), ⬇ Excel, ⬇ CSV            | (nenhum; "↻ Reiniciar sessão" como secundário) |

Cenário: o celular não guarda nada da sala
  Então o controle no celular não grava cópia de segurança, não faz ping e não restaura (T09)
  E "⬇ Excel"/"⬇ CSV" baixam no próprio celular, pelo servidor, com o token no cabeçalho
  E "Salvar resultado" não existe no celular (o resultado é salvo no notebook)

Cenário: telão caiu, visto do celular
  Quando o telão desconecta
  Então aparece "⚠ O telão desconectou. Os participantes continuam na sala. Reabra o telão no notebook."

Cenário: rede instável
  Dado o celular sem rede por alguns segundos
  Então o controle mostra "Reconectando…", desabilita os botões de ação e volta sozinho com o estado atual

Cenário: confirmações
  Então "■ Encerrar quiz", "Remover" e "↻ Reiniciar sessão" usam o diálogo de perigo da 4.0 (foco em Cancelar), com botões de pelo menos 44 px
```
- **Moderação no celular:** só "Remover" e "Bloquear entradas". A importação de planilha fica só no notebook.

---

## T08 Modo simples (uma tela, barra que some sozinha) — M (Must)
*Como apresentador que só tem o notebook ou espelha a tela, quero continuar usando uma tela só, com a barra de controle discreta, para apresentar sem precisar de duas telas.*

Arquivos prováveis: `host.html` (barra `.controls`, `#showCtl`) e `host.js` (`toggleCtl`, atalhos, `syncBarHeight`, `fitStage`), com o papel `simple` (T02).

```gherkin
Cenário: igual à 4.0, com a barra que se esconde
  Dado o modo simples aberto
  Então o palco e a barra de controles têm o conteúdo e as cores da 4.0 (botões, gabarito sob demanda, participantes, tela cheia)
  E as cores da barra continuam as --bar-* atuais

Cenário: barra some sozinha
  Dado o modo simples sem mexer o mouse nem o teclado por 3 s
  Então a barra desliza para fora (sem animação com prefers-reduced-motion) e o palco ocupa a altura toda
  Quando mexo o mouse, toco na tela ou aperto Tab
  Então a barra volta na hora
  E a barra não some enquanto o ponteiro está sobre ela, enquanto um botão dela tem o foco ou com um diálogo ou a gaveta abertos

Cenário: atalhos de sempre
  Então Espaço, →, PageDown, Enter, P, F e H funcionam como na 4.0
  E H fixa a barra escondida até apertar H de novo

Cenário: avisos
  Dado o modo simples (o apresentador já projeta a própria tela)
  Então os avisos de operação (.notice, toasts) continuam aparecendo como na 4.0

Cenário: misturar com controle no celular
  Dado o modo simples aberto no notebook
  Quando abro também o controle no celular (QR mostrado pelo botão "📱 Controle no celular" da barra)
  Então os dois comandam a sala com a regra de T05
```

---

## T09 Cópia de segurança, ping, resultado e restauração com telas separadas — M (Must)
*Como apresentador no Render Free, quero que a sala continue sendo protegida e restaurada depois de um reinício do servidor, mesmo com telão e controle em janelas ou aparelhos diferentes, para não perder a sala nem o resultado na frente do público.*

Arquivos prováveis:
- `common.js:267-287` (`LiveStore.saveSnap` com a regra "só se mais nova");
- `host.js:51-58` (ping), `:78-130` (`host:snapshot`, `restoreSession`), `:416-440` (`saveResult`): trechos que vão para um módulo comum às telas do notebook (telão, controle aqui, modo simples), com a eleição do dono por Web Locks;
- `session.js:459-509` (número de sequência na cópia; envio só para quem pediu);
- `server.js:324-335` (`host:watch` com `snapshot: false` vindo do celular).

Ver a "Decisão do PM registrada (T09)" acima.

```gherkin
Cenário: um dono por navegador
  Dado o telão e o controle aqui abertos no mesmo notebook
  Então só uma das duas abas grava a cópia de segurança, faz o ping de 5 min e salva o resultado
  Quando fecho a aba dona
  Então a outra assume em até 2 s, sem perder nenhuma cópia nova

Cenário: cópia nunca regride
  Dado a cópia guardada com a sequência 41
  Quando chega uma cópia com a sequência 40 (atrasada) ou 41 (repetida)
  Então o LiveStore não grava
  Quando chega a 42
  Então grava

Cenário: o controle no celular não recebe cópia
  Dado o controle no celular conectado
  Então ele não recebe host:snapshot e não grava nada no celular
  E não faz ping

Cenário: reinício do servidor com telão + controle aqui + controle no celular
  # Ajustado após o QA da 4.1 (M1, aceito pelo PM como limitação herdada da 4.0): os logins do apresentador ficam só
  # na memória do servidor e se perdem no reinício. Sessões de login persistentes ficam para o backlog futuro.
  Dado uma pergunta aberta e o servidor reiniciando
  Então o controle do notebook mostra o formulário de login com "Sua sessão de apresentador expirou (por exemplo, o servidor reiniciou). Entre de novo com a senha: se o servidor reiniciou, a sala é restaurada com a cópia guardada neste navegador."
  E o telão mostra "Reconectando…" enquanto o servidor está fora e depois "Aguardando o apresentador", com a orientação discreta "Para continuar, abra o controle neste computador e entre com a senha." (nunca o formulário de login, B6)
  E o controle no celular mostra o formulário de login com "Seu login neste celular expirou (por exemplo, o servidor reiniciou). Entre de novo com a senha. Se o servidor reiniciou, a sala volta quando o apresentador também entrar de novo no notebook."
  Quando o apresentador entra de novo com a senha no controle do notebook
  Então a aba dona restaura a sala com a cópia (perguntas, participantes, pontuação, imagens do quiz local), uma vez só
  E o telão do mesmo navegador volta sozinho, sem pedir login (o login feito no controle vale para as abas do navegador)
  E a pergunta volta pausada, como hoje, e o controle mostra "Sessão restaurada. A pergunta foi pausada: clique em Retomar quando os participantes voltarem." (some sozinho em alguns segundos)
  Quando o apresentador entra de novo com a senha no celular
  Então o celular volta para a sala restaurada; se o notebook ainda não entrou, mostra "O servidor reiniciou. A sala volta assim que o apresentador entrar de novo no notebook (controle ou telão), com a senha." e tenta de novo a cada 5 s
  E login e mensagem de espera nunca aparecem juntos na mesma tela
  E os participantes voltam como na 4.0

Cenário: só o telão e o controle no celular (sem controle no notebook)
  Dado o servidor reiniciando
  Então o telão (dono da cópia) mostra "Aguardando o apresentador" e o link "Abrir o controle"
  Quando o apresentador abre o controle no notebook e entra com a senha
  Então a sala é restaurada e o telão volta sozinho

Cenário: restauração só pelo controle aqui
  Dado o telão fechado e só o controle aqui aberto no notebook
  Quando o servidor reinicia
  Então o controle restaura a sala com a cópia deste navegador

Cenário: duas restaurações ao mesmo tempo
  Dado dois navegadores com cópia da mesma sala
  Quando os dois pedem a restauração juntos
  Então a sala é restaurada uma vez (o segundo recebe restored = false) e ninguém recebe erro

Cenário: ping
  Dado a sala aberta e nenhuma fase "ended"
  Então existe exatamente um ping de 5 min por navegador do notebook (o da aba dona), mesmo com telão e controle abertos
  E o ping para ao encerrar, como na X06

Cenário: resultado salvo uma vez
  Quando a sessão é encerrada com telão e controle aqui abertos
  Então o resultado aparece uma vez só em Resultados
  E o controle (notebook e celular) mostra "✓ Resultado salvo em Resultados"

Cenário: navegador sem Web Locks
  Dado um navegador sem navigator.locks
  Então cada aba do notebook grava a cópia pela regra "só se mais nova" e o resultado pela regra ResultStore.has
  E o ping pode ser feito por mais de uma aba (aceito; é uma requisição leve)
```

---

## T10 Versão 4.1.0 e regressão — P (Must)
*Como investidor, quero a 4.1.0 publicada sem perder nada do que já funcionava, para apresentar com telão e controle separados com segurança.*

Arquivos prováveis: `package.json:3`, `server.test.js` (H10), `loadtest.js` (1 telão e 2 controles), roteiro E2E do QA.

```gherkin
Cenário: versão
  Então package.json = 4.1.0, /api/version responde { "version": "4.1.0" } e o rodapé do /admin mostra "QuizHiro 4.1.0"

Cenário: compatibilidade
  Dado links antigos /host/{código} e o host:watch sem papel
  Então eles funcionam (o link conforme a decisão de DT-01; o socket como modo simples)
  E quizzes, resultados e cópias da 4.0 continuam no navegador

Cenário: regressão do jogo
  Dado um quiz com imagens e capa personalizada
  Quando rodo do começo ao fim em duas telas, depois em modo simples
  Então fluxo, pontuação, ranking, importação pela planilha, exportação e restauração funcionam como na 4.0
  E telão e celular ficam visualmente iguais à 4.0 (menos os controles retirados do telão)

Cenário: carga
  Então o loadtest de 250 participantes com 1 telão e 2 controles conectados termina com 0 erros
  E o tempo de resposta não piora mais de 10% em relação à 4.0

Cenário: regressão automatizada
  Então npm test passa e nenhuma dependência nova foi adicionada
```

## Fora do escopo da 4.1 (aparecem nos mockups da CX §F; candidatos a 4.1.x ou depois, decisão do PM)
- **Sessões de login persistentes após reinício do servidor** (M1 do QA 4.1, aceito pelo PM como limitação herdada da 4.0): hoje os logins do apresentador ficam só na memória do servidor; depois de um reinício (deploy ou Render Free "acordando"), notebook e celular precisam entrar de novo com a senha para a sala ser restaurada. Backlog futuro: manter os logins válidos depois do reinício, sem guardar segredo em texto claro.
- Estado "Prepare-se" (contagem 3·2·1) e o botão "Pular contagem".
- "+10 s" durante a pergunta.
- "⏭ Pular ranking" e "🏆 Mostrar ranking" escolhidos na hora (hoje vale a regra do quiz).
- Pódio revelado em sequência (3º → 2º → 1º) com "Revelar próximo lugar" e "Mostrar encerramento →".
- "Mais rápidos", tempo médio e "% de acertos no geral".
- Avatares com a inicial, setas de subida/descida no ranking, faixa "58% acertaram" no telão (mudam o palco; combinam com o tema da 4.2).
- Faixa "Ao vivo agora" no /admin (fica com E07).

## Critérios de homologação da 4.1 (bloqueiam a publicação)

| # | Critério | Histórias |
|---|---|---|
| 1 | "Abrir sala" leva a "Como você vai apresentar?"; duas telas e modo simples abrem; o navegador lembra a última escolha | T01, T08 |
| 2 | Telão projetado sem nenhum botão, aviso ou dado de operação; tela cheia pelo clique ou F; Espaço/P/F funcionam invisíveis | T03 |
| 3 | Gabarito e votos parciais só no controle, **conferidos no payload** do telão | T02, T04 |
| 4 | Notebook + celular comandando juntos: 20 toques duplos sem pular etapa nem reiniciar duas vezes | T05, T07 |
| 5 | QR do controle: entra com login; recusado depois de usado, depois de 10 min e depois de gerar outro | T06 |
| 6 | Reinício do servidor com telão + controle aqui + controle no celular: tudo volta; uma cópia, um ping e um resultado por navegador | T09 |
| 7 | Telão, modo simples e celular do participante visualmente iguais à 4.0; `npm test`, E2E e loadtest 250 (1 telão + 2 controles) com 0 erros; `/api/version` = 4.1.0 | T08, T10 |

## Verificação do investidor (pós-publicação; não bloqueia)
Em 15 min, com o notebook ligado a uma TV e 2 celulares:
1. Abrir a sala em duas telas.
2. Pôr o telão em tela cheia.
3. Abrir o controle no celular pelo QR.
4. Rodar 3 perguntas alternando notebook e celular.
5. Conferir que a TV nunca mostrou o gabarito nem os votos parciais.
6. Repetir uma pergunta em modo simples.

## Dúvidas em aberto da 4.1
- **DT-01 (PM/CX), `/host/{código}` aberto sozinho:** quem abrir só o telão (link antigo, favorito, "Abrir telão" do Painel) fica sem botões. O PO propõe que, **antes do primeiro clique**, o aviso de tela cheia traga também um link pequeno "Abrir o controle nesta janela"; depois do clique ele some como o resto. A alternativa é abrir o modo simples quando não houver nenhum controle conectado. **PM/CX decidem.**
- **DT-02 (PM), passador de slides no telão:** a decisão fala em Espaço, P e F. Passadores enviam PageDown/→ para a janela em foco, que costuma ser o telão (em tela cheia). O PO recomenda aceitar também PageDown e → no telão, com a mesma regra do Espaço.
- **DT-03 (CX/PM), Espaço durante a pergunta:** o mockup do controle mostra "■ Encerrar tempo [Espaço]". Hoje o teclado não encerra a pergunta, para evitar encerramento por engano (regra de produto da 3.x). O PO manteve a regra de hoje (PT-06). Mudar exige decisão.
- **DT-04 (CX), rótulos:** "Encerrar pergunta" (hoje) × "■ Encerrar tempo" (mockup). O PO manteve o atual (PT-05).
- **DT-05 (CX), textos novos sem microcopy:** "Telão ainda não aberto", "Mostrar QR do controle", "vale por mais mm:ss", "O navegador bloqueou a janela do telão…", "O servidor reiniciou. A sala volta assim que…", "Esta sala não está disponível.", "Reabra o telão no notebook", "Como apresentar…". O PO propôs textos nos cenários; a CX revisa antes do Dev fechar as telas.
- **DT-06 (Dev), medir R-01:** com só o controle no celular conectado por WebSocket (sem telão e sem ping), o Render Free dorme? Medir como na X06; se dormir, o controle no celular passa a fazer o ping (mudança pequena).
- **Dependências:** T02/T05/T09 antes das telas. T01 precisa de T03, T04 e T08 prontos. T07 precisa de T04 e T06. Nada da 4.1 depende da 4.2.

---

# ETAPA 3 · Versão 4.2.0 "Celular com o tema do telão e com a pergunta" (detalhada)

**Status:** detalhada em 13/12/2026, depois da publicação da 4.1.0 (commit 2d94026, `docs/qa-v4.1.md`). Base: produção 4.1.0.
**Objetivo:** o celular do participante usa o mesmo tema do telão em todos os estados (fundo, logo do quiz, fonte, cores e letras A/B/C/D), mostra a pergunta e as alternativas (opção por quiz, ligada por padrão) e, no ranking, só a posição da própria pessoa. Referência: CX §C (matriz "O que cada tela mostra em cada estado"), §F (estados 1 a 5, coluna "Celular do participante"), §H (acessibilidade; decisões 2, 3, 7 e 8; itens 5 a 7).

**Decisões do investidor/PM já tomadas (não reabrir):**
- o celular usa o mesmo tema do telão em **todos** os estados; alternativas com as letras A/B/C/D e as cores de sempre, **sem** formas (triângulo, losango etc.);
- o tema vale no jogo inteiro (revoga a decisão da 3.1 de "pergunta em branco e preto"), com **bloqueio** de "Abrir sala" quando o texto do tema ficar abaixo de 4,5:1;
- temas prontos: Claro, Noite, Oceano, QuizHiro + "Minha cor";
- "Mostrar pergunta e alternativas no celular": opção por quiz, **ligada por padrão**;
- ranking completo e pódio só no telão; no celular, a própria posição, quantas posições subiu, quanto falta para o próximo lugar e o resumo final;
- a resposta correta no celular segue a regra existente "Mostrar a resposta correta";
- o logo do produto (QuizHiro) aparece no celular só na tela de código, nunca dentro do quiz.

**Código lido para esta etapa:**
- `play.html`: `screenCode` (tema padrão e símbolo de 32 px), `screenName` (marca só na tela de nome, via `/info`), `message` (encerrado, removido e reconectando sempre no padrão), `tryJoin`/`#conn`;
- `play-ui.js`: `draw` (marca só na capa, linhas 74-79), pergunta (96-107), revelação (111-128), classificação e fim com lista (131-147), `lbList`/`myRankLine` (49-57), `optionButtons` (35-47), `updateTimer`;
- `play.css`: `.pv-opt` e `.sel`/`.right`/`.dim` (29-41), `.timer` e `[data-brand-ink] .timer.low` (47-57), `.pv-logo` (59-60), `.lb` (70-75), `.overlay` (83-84), `.conn` (85);
- `branding.js`: `DEFAULTS`, `SUGGESTIONS`, `contrastInfo` (pior caso telão × celular), `CAPA`/`activeFor` (157-161), `publicView` (166-172, sem imagem de fundo e sem escala para o celular), `apply` (`--client-*`, `data-brand-ink`, `theme-color`);
- `session.js`: `brandHost`/`brandPlayer` (57-60), `brandFor` (503-507, marca só no lobby), `baseView`, `publicQuestion` (471-480), `revealInfo` (482-496), `canSeeRanking`, `viewFor` (528-551), `pushAll` (553-561), `extractImages` (743-764);
- `server.js`: `/api/sessions/:code/info` (283-288, marca só no lobby), criação da sala com `validateForLive` (139-140);
- `host.js`: marca só na capa (129-131), `lobby-logo` (143), classificação e pódio (170-181);
- `editor.html`/`editor.js`: cartão "Configurações" (30-49), cartão "Aparência" (51-99, texto "Durante o quiz, telão e celular ficam em branco e preto", interruptor "Personalizar a capa deste quiz"), `CONTRAST_MSG`/`contrastNote` (265-323), `drawPreviews` (350-360), "Voltar ao padrão" (421-426), ligação dos `data-s` (447-456);
- `app.css`: tokens do palco (69-97), `[data-brand-ink]` e `[data-brand-image]` (321-333), `.mini-*`;
- `quiz.js` (`settings` 33-41, `validateForLive` 68-82), `common.js` (`QuizStore.create.defaults` 223/230, `validateQuiz` 303-317), `sheet.js` (aba "Configurações", 438-455), `preview.html` (simulação do celular: 76, 91, 106, 151), `loadtest.js`;
- testes que travam o comportamento atual: `branding.test.js:120-130` (marca só em `lobby`/`entry`), `quiz.test.js:28` e `branding.test.js:20` ("branco e preto"), `design.test.js` (H02 palco 3.1, L05).

**Achados no código que moldam a 4.2:**
1. **O celular já mostra a pergunta.** Hoje o estado do participante leva o texto, a imagem e o texto das alternativas, e `play-ui.js:96-106` desenha tudo isso. O resumo anterior dizia que, com a opção desligada, o celular mostraria "só os blocos A/B/C/D como hoje"; isso está errado. Com a opção **ligada (padrão)**, o comportamento é o de hoje, agora com o tema. A novidade da C03 é poder **desligar**.
2. **A marca só sai do servidor na sala de espera.** `brandFor` devolve `null` fora do lobby, `/info` só manda a marca no lobby e `play-ui`/`host.js` usam `activeFor` (só `lobby` e `entry`). A regra precisa mudar no servidor e nas duas telas, e o teste `branding.test.js:125-130` muda **de propósito**.
3. **O celular recebe a lista de classificação.** `viewFor` põe `leaderboard` (Top N, ou **todos** com "Todos os participantes") em cada estado do participante. Com 250 pessoas e "Todos", são cerca de 250 linhas para cada um dos 250 celulares a cada envio. Tirar a lista do celular (decisão) também **reduz** o payload.
4. **Com o ranking visível, a pontuação vai ao celular mesmo com "Mostrar pontuação individual" desligada** (`session.js:546`). Ver DC-06.
5. **A imagem de fundo já é "só no telão"** (`publicView('player')` sem `bgImage`; o editor diz "Imagem de fundo (só no telão)" e "No celular a capa usa sempre esta cor"). O contraste já é calculado no pior caso entre o telão e o celular (`contrastInfo`). As imagens viajam por URL curta (`/img/…`), nunca em base64 no WebSocket.
6. **Gabarito no celular:** `publicQuestion` não leva `correct`; na revelação, `correctIds` e `result.correct` seguem "Mostrar a resposta correta" (`null` com a regra desligada). A 4.2 não pode piorar isso.
7. **Não existe fase "pódio" separada:** `ended` é pódio + encerramento no telão (a revelação 3º → 2º → 1º ficou fora da 4.1).
8. **Não há histórico de posição:** para "subiu 2 posições", o servidor precisa guardar a posição anterior de cada participante (dado novo, pequeno).
9. **O modelo de marca é de cor sólida:** `enabled`, `bg`, `textColor`, `font`, `logo`, `logoPlate`, `scale`, `bgImage`, `overlay`. Não há gradiente nem identificador de tema.
10. **O contraste hoje só avisa** (decisão 6 da 3.1, `CONTRAST_MSG`). As pendências que bloqueiam "Abrir sala" vêm de `validateQuiz` (navegador) e `validateForLive` (servidor).
11. **Nos temas escuros, algumas alternativas somem contra o fundo.** Cálculo do PO com a fórmula da WCAG: a alternativa A (#C8303A) tem 2,0:1 contra o vinho #7A0F24, e a A e a D ficam em cerca de 1,8:1 contra #0E4D64 (Oceano). No Noite (#1A1240) todas passam de 3:1, como a CX calculou. Ver DC-03.

## Premissas do PO (4.2)

- **PC-01. O tema é dado do quiz, não token.** As cores de cada tema ficam em `branding.js` como **dados** (do mesmo jeito que `SUGGESTIONS`) e chegam ao palco pelas `--client-*` (o mecanismo da 3.1). H07 continua valendo: nenhuma cor fixa nova fora do `:root` em CSS.
- **PC-02. O que NÃO muda com o tema:**
  - cores e letras das alternativas (`--opt-*`, A a F);
  - cores do pódio (`--rank-*`);
  - caixas de "Resposta correta"/"Resposta incorreta" (`--success`/`--danger`, texto branco);
  - faixa "Reconectando…" (`--warning`);
  - cartão branco das telas de código e de nome.
- **PC-03. Imagem de fundo continua só no telão (recomendação do PO; ver DC-12).** Motivos:
  - desempenho: uma imagem de até 300 KB × 250 celulares dá cerca de 75 MB saindo do Render no mesmo minuto, além do plano de dados de cada pessoa;
  - legibilidade: numa tela pequena, a pergunta fica sobre a imagem.

  O celular usa a **cor de fundo** do tema, como já faz hoje, e o editor já avisa isso. Logo (até 150 KB) e fonte são baixados uma vez e ficam no cache.
- **PC-04. Quizzes antigos:**
  - sem `branding` (1.0) ou com a capa desligada → tema **Claro**, visualmente **idêntico à 4.1** em todos os estados, **sem logo** (mesmo que haja um logo guardado; regra PD-13 da 3.1);
  - capa personalizada ligada (3.1+) → **"Minha cor"**, com as mesmas cores, fonte e logo. A diferença, que foi decidida, é que agora o tema vale no jogo inteiro;
  - quiz criado pela planilha → Claro.
- **PC-05. Escala do texto** (`scale`, "Tamanho do texto da capa") continua valendo **só na sala de espera do telão**, para não quebrar o encaixe da pergunta (`fitStage`). A **fonte** passa a valer no jogo inteiro, no telão e no celular.
- **PC-06. Logo do cliente (recomendação; CX confirma em DC-10):**
  - no telão: sala de espera e encerramento (como o `lobby-logo` de hoje);
  - no celular: telas de nome, de aguardo, de posição pessoal e final;
  - nunca durante a pergunta e o resultado da pergunta, onde o espaço é da pergunta (CX §F, estado 2).
- **PC-07. Logo do produto:** só na tela de código do celular (L05). O tema pronto "QuizHiro" é **só uma paleta**: não coloca o símbolo nem o wordmark no palco.
- **PC-08. Onde fica a opção nova:** até a 4.3, no cartão **"Configurações"** do editor (que vira a aba "Regras" na E05), logo abaixo de "Mostrar pontuação individual".
- **PC-09. Nada de dado de outros participantes no celular.** Os campos novos do celular (posição anterior, distância para o próximo lugar) são **do próprio participante**. Nenhuma lista de nomes ou pontuações de outras pessoas vai para o celular em nenhuma fase.
- **PC-10. A sala é um retrato do quiz.** Como hoje (`LiveSession` copia o quiz ao abrir), mudar o tema ou a opção C03 no editor **não** afeta uma sala já aberta. Restaurar uma sala (cópia de segurança) usa o tema e as opções guardados na cópia, **sem** passar pelo bloqueio de contraste.

## Definição de Pronto (vale para todas as histórias da 4.2)

- Os critérios Gherkin da história passam, de forma manual ou automatizada.
- `npm test` passa. Os testes existentes só mudam com motivo registrado na revisão. Ajustes previstos:
  - `branding.test.js:120-130` (`activeFor`: a marca passa a valer em todas as fases);
  - `branding.test.js:20` e `quiz.test.js:28` ("branco e preto" passa a ser "tema Claro, igual à 4.1");
  - testes que conferem `leaderboard` no estado do participante;
  - H10 vai para 4.2.0.
- Testes automatizados novos cobrem, no mínimo:
  - (a) os 5 temas: texto ≥ 4,5:1 e alternativas ≥ 3:1 contra o fundo, ou com contorno (C02);
  - (b) o bloqueio de contraste no navegador **e** no servidor (C01);
  - (c) o padrão "ligada" da opção C03 em quiz novo, antigo, planilha e backup;
  - (d) o payload do celular com a C03 desligada, sem textos (C03);
  - (e) o payload do celular **sem** `leaderboard` em nenhuma fase e com os campos pessoais de C05;
  - (f) o payload do celular **sem** gabarito antes da revelação, e sem `correctIds` na revelação com a regra desligada;
  - (g) o logo do produto só em `screenCode` (C07).
- **Segurança da 4.1 preservada:** o celular do participante nunca recebe gabarito antes da revelação, e o telão continua sem gabarito e sem votos parciais durante a pergunta. O QA confere **no payload**, como na 4.1.
- **Quizzes antigos:** um quiz sem tema fica idêntico à 4.1 em todos os estados do telão e do celular (comparação lado a lado pelo QA).
- **Acessibilidade WCAG 2.1 AA:**
  - texto ≥ 4,5:1 em todos os temas;
  - alternativas, contorno de seleção e anel de foco ≥ 3:1;
  - alvos ≥ 44 px;
  - leitor de tela conferido no Android (TalkBack) e no iPhone (VoiceOver);
  - `prefers-reduced-motion`;
  - 360 px de largura e zoom de 200% sem cortar a pergunta nem o "Confirmar resposta".
- **Desempenho:**
  - loadtest de 250 participantes (1 telão + 2 controles, tema com logo e fonte não padrão) com **0 erros**;
  - latência p95/p99 não piora mais de 10% em relação à 4.1.0 na mesma máquina;
  - tamanho das mensagens `state` medido e registrado (C08).
- Nenhuma dependência nova no `package.json`. Nenhum domínio externo (fontes servidas pelo próprio servidor). A pasta `archive/` não é tocada.

## Ordem de implementação (4.2)

| Ordem | História | Estim. | MoSCoW | Depende de |
|---|---|---|---|---|
| 1 | C03 Opção "Mostrar pergunta e alternativas no celular" (padrão ligada) | M | Must | — |
| 2 | C01 Tema no jogo inteiro (telão e celular) + bloqueio de contraste < 4,5:1 | G | Must | — |
| 3 | C02 Temas prontos (Claro, Noite, Oceano, QuizHiro) + "Minha cor" | M | Must | C01 |
| 4 | C05 Posição pessoal no celular (sem lista) | M | Must | — |
| 5 | C06 Estados do celular (sala, pausa, resultado, encerramento, reconexão) | M | Must | C01, C03, C05 |
| 6 | C04 Pergunta no celular com acessibilidade | M | Must | C03, C06 |
| 7 | C07 Logo do produto só na tela de código | P | Must | C01, C06 |
| 8 | C08 Versão 4.2.0, desempenho, segurança do payload e regressão | P | Must | todas |

- **Total estimado:** cerca de 8 a 10 dias, mantido.
- C03 e C05 são quase só servidor e andam em paralelo com C01.
- C01 é a maior. Se não couber numa sprint, divide em **C01a**, aplicação do tema em todos os estados, e **C01b**, bloqueio de contraste, sem mudar os critérios.
- Itens marcados como **Should** dentro das histórias podem ficar para uma 4.2.x sem bloquear a publicação:
  - linha da C03 na planilha;
  - miniatura "pergunta" na prévia do editor;
  - tema guardado para a reconexão;
  - novos textos da sala de espera.

### Recomendação do PO: "Minha cor" entra na 4.2

Os campos de "Minha cor" **já existem** desde a 3.1: cor de fundo com sugestões, cor do texto com sugestão automática, imagem de fundo, escurecer/clarear e fonte. Na 4.2 o custo é só pôr o cartão "Minha cor" ao lado dos 4 temas prontos e mostrar os campos atuais quando ele for escolhido.

Deixar "Minha cor" para a 4.3 obrigaria a 4.2 a esconder ou migrar a capa personalizada dos quizzes da 3.1, o que contraria a PC-04. Fica para a 4.3 só o **redesenho** da Aparência: abas internas "Fundo · Logo · Texto", opções avançadas recolhidas e prévia ao vivo com os estados (E04).

---

## C01 Tema no jogo inteiro (telão e celular) + bloqueio de contraste — G (Must)
*Como apresentador, quero que o tema do meu quiz apareça no telão e no celular do começo ao fim, para que o evento tenha a cara da minha empresa e o público reconheça no celular o que vê no telão.*

Arquivos prováveis:
- `session.js:503-507` (`brandFor` passa a valer em todas as fases), `:57-60`;
- `server.js:283-288` (`/info` com o tema também fora do lobby, inclusive no encerramento) e `:139-140` (bloqueio no servidor);
- `branding.js:157-161` (`activeFor`/`CAPA`) e `:116-124` (nível "bloqueia");
- `play-ui.js:74-79`;
- `play.html:58-62` e `:88-90`;
- `host.js:129-131`;
- `app.css:321-333` (os tokens do palco sob `[data-brand-ink]` valem nas telas de pergunta, revelação, classificação e pódio);
- `play.css` (`.pv-opt`, `.timer`, `.overlay`);
- `quiz.js:68-82` e `common.js:303-317` (pendência de contraste);
- `editor.js:265-323` (texto do aviso e botão "Usar cor sugerida");
- `admin.html` (selo "⚠ Incompleto");
- `preview.html:91`;
- testes `branding.test.js` e `design.test.js`.

```gherkin
Cenário: tema no telão em todos os estados
  Dado um quiz com tema (fundo, cor do texto, fonte, logo e, se houver, imagem de fundo)
  Quando o quiz passa por sala de espera, pergunta, pausa, resultado da pergunta, classificação e encerramento/pódio
  Então o telão usa em todos esses estados o fundo, a cor do texto e a fonte do tema
  E a imagem de fundo, com o escurecer/clarear, aparece em todos os estados do telão
  E o tamanho do texto ("scale") só vale na sala de espera (PC-05)
  E o logo do cliente aparece na sala de espera e no encerramento (PC-06)

Cenário: tema no celular em todos os estados
  Dado o mesmo quiz
  Então o celular usa o fundo (sempre a cor, nunca a imagem: PC-03), a cor do texto e a fonte do tema
  E isso vale nas telas de nome, aguardo, pergunta, "Resposta registrada", resultado da pergunta, posição pessoal, encerramento, pausa, "Você foi removido" e "Este quiz já foi encerrado"
  E a cor da barra do navegador (theme-color) acompanha o fundo do tema
  E a tela de código ("Entrar no quiz") continua com o tema padrão, porque o quiz ainda não é conhecido (C07)

Cenário: o que não muda com o tema (PC-02)
  Então as alternativas mantêm as cores --opt-* e as letras A a F, sem formas
  E o pódio mantém ouro, prata e bronze, e as caixas de certo/errado mantêm verde e vermelho com texto branco
  E selecionada e correta continuam com contorno e ✓, com o contorno na cor do texto do tema (≥ 3:1 contra o fundo)

Cenário: servidor manda o tema em todas as fases
  Dado uma sala com tema
  Então o estado do participante leva o tema (cor, cor do texto, fonte, logo, placa) em todas as fases, sem imagem de fundo e sem escala
  E o estado do telão leva o tema com imagem de fundo e escala em todas as fases
  E /api/sessions/{código}/info leva o tema do celular também com o quiz encerrado
  E o tema nunca leva o gabarito nem dados de participantes

Cenário: quiz antigo sem tema fica igual à 4.1
  Dado um quiz sem branding (1.0), com a capa desligada (3.x) ou criado pela planilha
  Quando rodo o quiz do começo ao fim
  Então telão e celular ficam idênticos à 4.1.0 em todos os estados (tema Claro, comparação lado a lado)
  E nenhum logo do cliente aparece, mesmo que haja um logo guardado no quiz

Cenário: quiz da 3.1 com capa personalizada
  Dado um quiz com a capa personalizada ligada (fundo #1D2A6B, texto branco, fonte Montserrat)
  Quando rodo o quiz
  Então esse tema aparece agora também na pergunta, no resultado, na classificação e no encerramento (mudança decidida)

Cenário: bloqueio de contraste no editor e no painel
  Dado um tema com contraste entre o texto e o fundo menor que 4,5:1 (pior caso entre telão e celular)
  Então o editor mostra a pendência em âmbar (padrão K07): "⚠ Aparência: o texto tem contraste de {r}:1 com o fundo. O mínimo é 4,5:1."
  E ao lado aparece o botão "Usar cor sugerida", que troca a cor do texto por branco ou preto (a de maior contraste)
  E "▶ Iniciar sessão" no editor e "▶ Abrir sala" em Meus quizzes ficam desabilitados, com o selo "⚠ Incompleto: 1 pendência"
  Quando clico em "Usar cor sugerida"
  Então a pendência some e "Abrir sala" volta a ficar disponível

Cenário: bloqueio também no servidor
  Dado um quiz com contraste < 4,5:1 enviado direto para a API de criação de sala
  Então o servidor responde 400 com "Corrija o quiz antes de iniciar." e a mesma pendência na lista de erros
  E a sala não é criada

Cenário: imagem de fundo em que a cor sugerida não resolve
  Dado uma imagem de fundo escura no telão e a cor de fundo branca (usada no celular)
  E o texto branco
  Então a pendência diz onde está o problema: "⚠ Aparência: no celular, que usa a cor de fundo, o texto tem {r}:1. Troque a cor de fundo ou a cor do texto."
  E "Usar cor sugerida" só aparece quando uma cor de texto resolve telão e celular ao mesmo tempo

Cenário: o bloqueio não derruba sala aberta nem restauração (PC-10)
  Dado uma sala aberta antes da 4.2, ou a cópia de segurança de uma sala com contraste < 4,5:1
  Quando o servidor reinicia e a sala é restaurada
  Então a sala volta normalmente, sem passar pelo bloqueio

Cenário: aviso de 3 a 4,5:1 deixa de ser só orientação
  Então os níveis "Contraste baixo" e "Contraste muito baixo" da 3.1 passam a bloquear
  E o texto "orienta, nunca impede" e a regra da decisão 6 da 3.1 saem do código e dos testes, com o motivo na revisão
```
- **Telão no modo simples e no telão de duas telas:** mesmo comportamento (a barra `--bar-*` do modo simples e o controle não mudam).

---

## C02 Temas prontos (Claro, Noite, Oceano, QuizHiro) + "Minha cor" — M (Must)
*Como apresentador sem designer, quero escolher um tema pronto com um clique, para ter um telão e um celular bonitos e legíveis sem precisar entender de cores.*

Arquivos prováveis:
- `branding.js` (lista fechada de temas como dados, campo novo com o tema escolhido, normalização e migração);
- `editor.html:51-99` (cartão "Aparência": grupo de temas no topo, novo texto de introdução, interruptor "Personalizar a capa" substituído pela escolha do tema; ver DC-04);
- `editor.js:275-430` (`brandingCard`, `drawPreviews`, `bReset`);
- `app.css` (`.themes`, cartões de tema);
- `branding.test.js`, `design.test.js`.

Referência: CX §E (cartão "Tema") e valores de §F/§H.

```gherkin
Cenário: escolha do tema
  Quando abro o cartão "Aparência" do editor
  Então o topo mostra "Tema · vale para o telão e o celular, do começo ao fim" e 5 cartões: Claro, Noite, Oceano, QuizHiro e Minha cor
  E cada cartão mostra uma amostra do fundo com duas alternativas e o nome escrito (não só a cor)
  E o grupo é um role="radiogroup" com setas, e o tema escolhido tem aria-checked="true" e um ✓ visível
  E o texto antigo "Durante o quiz, telão e celular ficam em branco e preto" sai

Esquema do Cenário: valores dos temas prontos (propostos pelo PO a partir da CX; a CX confirma em DC-02)
  Quando escolho <tema>
  Então o fundo é <fundo>, o texto é <texto>, e o contraste do texto é pelo menos <contraste>:1
  Exemplos:
    | tema     | fundo   | texto   | contraste |
    | Claro    | #FFFFFF | #14142B | 18,0      |
    | Noite    | #1A1240 | #FFFFFF | 17,4      |
    | Oceano   | #0E4D64 | #FFFFFF | 9,2       |
    | QuizHiro | #7A0F24 | #FFFFFF | 10,9      |

Cenário: Claro é o visual padrão
  Então o tema Claro tem as mesmas cores do palco padrão da 4.1 (--stage-*)
  E um quiz novo começa no Claro

Cenário: alternativas visíveis em todos os temas
  Para cada tema pronto e cada alternativa A a F
  Então o bloco da alternativa tem pelo menos 3:1 contra o fundo do tema
  Ou, quando não tem (ex.: A e D no Oceano, A no QuizHiro), a alternativa ganha um contorno de 2 px na cor do texto do tema (≥ 3:1), no telão e no celular (DC-03)
  E isso é verificado por teste automatizado com contrast.js

Cenário: "Minha cor"
  Quando escolho "Minha cor"
  Então aparecem os campos que já existem: cor de fundo com as sugestões, cor do texto com a sugestão automática, imagem de fundo (só no telão) e escurecer/clarear
  E o selo de contraste e o bloqueio de C01 valem para eles
  Quando escolho um tema pronto e depois mudo a cor de fundo ou a cor do texto
  Então o tema passa sozinho para "Minha cor", com as cores que escolhi

Cenário: logo e fonte valem para qualquer tema
  Então logo, fundo do logo e fonte podem ser usados com qualquer tema, inclusive o Claro
  E trocar de tema não apaga o logo nem a fonte

Cenário: imagem de fundo e temas prontos
  Dado um quiz em "Minha cor" com imagem de fundo
  Quando escolho um tema pronto
  Então a imagem de fundo deixa de ser usada (os temas prontos são de cor sólida)
  E a imagem continua guardada no quiz enquanto eu estiver no editor; se eu voltar a "Minha cor", ela volta

Cenário: migração de quizzes antigos (PC-04)
  Dado um quiz sem tema ou com a capa desligada
  Então o editor mostra "Claro" escolhido e nenhum logo é exibido
  Dado um quiz com a capa personalizada ligada
  Então o editor mostra "Minha cor" escolhido, com as cores, a fonte e o logo dele
  E um backup da 4.1 restaurado na 4.2, um quiz duplicado e um quiz exportado continuam com o mesmo tema

Cenário: valor desconhecido
  Dado um quiz com um nome de tema que não existe na lista
  Então ele abre como "Minha cor" com as cores gravadas, ou como Claro se não houver cor válida, sem erro

Cenário: prévias do editor
  Então "Prévia: telão" e "Prévia: celular" mostram o tema escolhido
  E [Should] a prévia do celular ganha um segundo quadro "Pergunta", com o timer e duas alternativas no tema

Cenário: voltar ao padrão
  Quando clico em "Voltar ao padrão" e confirmo
  Então o tema volta a ser Claro, sem logo, sem imagem e com a fonte padrão
```
- **Gradientes:** os mockups da CX mostram Noite, Oceano e QuizHiro com degradê. O PO recomenda **cor sólida** na 4.2: o modelo atual é de cor sólida, e o contraste de um degradê precisa do pior caso entre as cores (DC-02).
- O nome do tema "QuizHiro" é só o nome da paleta. Ele não coloca o logo do produto no palco (PC-07).

---

## C03 Opção "Mostrar pergunta e alternativas no celular" (padrão ligada) — M (Must)
*Como apresentador, quero decidir por quiz se o celular mostra o texto da pergunta e das alternativas, para ajudar quem está longe do telão ou tem baixa visão, ou, quando eu preferir, manter todos olhando para o telão.*

Arquivos prováveis:
- `quiz.js:33-41` (campo novo em `settings`, padrão ligado com `!== false`);
- `common.js:223` e `:230` (`QuizStore.create.defaults`);
- `editor.html:30-49` (caixa nova no cartão "Configurações");
- `session.js:471-480` e `:528-551` (visão do participante sem os textos quando desligada);
- `play-ui.js:35-47` e `:94-128`;
- `play.css` (alternativas só com a letra);
- `preview.html:91-106`;
- `sheet.js:438-455` e a leitura da aba "Configurações" (Should);
- testes de `quiz.test.js`, `session.test.js` e `sheet.test.js`.

```gherkin
Cenário: padrão ligado em todos os caminhos
  Então a opção vem ligada em: quiz novo, quiz antigo sem o campo, quiz criado pela planilha sem a linha, backup restaurado e quiz duplicado
  E só fica desligada se o apresentador desligar

Cenário: onde fica no editor (PC-08)
  Então o cartão "Configurações" mostra, abaixo de "Mostrar pontuação individual", a caixa "Mostrar pergunta e alternativas no celular"
  E a dica "Recomendado. Ajuda quem está longe do telão ou tem baixa visão."

Cenário: ligada (padrão)
  Dado a opção ligada
  Quando uma pergunta abre
  Então o celular mostra "Pergunta {n} de {total}", o timer, a imagem da pergunta (se houver), o texto da pergunta e as alternativas com letra e texto, como hoje, no tema do quiz

Cenário: desligada
  Dado a opção desligada
  Quando uma pergunta abre
  Então o celular mostra "Pergunta {n} de {total}", o timer e "Leia a pergunta no telão 👀"
  E mostra botões grandes só com as letras (A, B, C, D…), nas cores de sempre, com pelo menos 64 px de altura
  E "Selecione todas as corretas e confirme" (várias corretas) ou "Toque em uma alternativa e confirme" continuam
  E "Confirmar resposta" funciona como hoje

Cenário: payload com a opção desligada
  Dado a opção desligada
  Então o estado enviado ao celular não contém o texto da pergunta, a imagem nem o texto das alternativas (só o id de cada alternativa, a ordem e o tipo)
  E isso é verificado no payload, em todas as fases
  E telão e controle continuam recebendo os textos como hoje

Cenário: resultado com a opção desligada
  Dado a opção desligada e a pergunta revelada
  Então o celular mostra certo/errado e os pontos pela regra atual, e as letras (a sua e, se "Mostrar a resposta correta" estiver ligada, a correta com ✓), sem texto

Cenário: sala aberta não muda (PC-10)
  Dado uma sala aberta com a opção ligada
  Quando desligo a opção no editor
  Então a sala aberta continua mostrando a pergunta no celular até ser reaberta

Cenário: pré-visualização
  Então /admin/preview/{id} mostra o celular simulado conforme a opção do quiz

Cenário: [Should] planilha
  Então o modelo de planilha ganha, na aba "Configurações", a linha "Mostrar pergunta no celular" com o valor "Sim" e as opções "Sim ou Não"
  E vazio ou ausente vale "Sim"
  E ao importar numa sala já aberta, a linha é ignorada como as demais ("Configurações da planilha ignoradas: a sessão já está aberta.")
```

---

## C04 Pergunta no celular com acessibilidade — M (Must)
*Como participante que usa leitor de tela ou tem baixa visão, quero ouvir a pergunta quando ela chega e responder com facilidade, para participar em pé de igualdade.*

Arquivos prováveis: `play-ui.js` (região `aria-live`, nomes dos botões, anúncios do timer, `role="status"` no resultado), `play.css` (tamanhos, quebra de texto, `prefers-reduced-motion` também no `transform` da selecionada), `play.html` (região de anúncio fora do `#root`, para não ser recriada a cada desenho). Referência: CX §H ("Leitor de tela no celular").

```gherkin
Cenário: pergunta anunciada ao chegar
  Dado um leitor de tela ligado
  Quando uma pergunta nova abre
  Então é anunciado uma vez, de forma educada (aria-live="polite"): "Pergunta 3 de 10. Em quantos países a Atlas tem escritório?"
  E com a opção C03 desligada: "Pergunta 3 de 10. Leia a pergunta no telão."
  E o mesmo anúncio não se repete quando chegam estados repetidos da mesma pergunta (reconexão, contagem de respostas)
  E o foco não é movido à força

Cenário: alternativas como botões com nome claro
  Então cada alternativa é um <button> com o nome "Alternativa C, 8" (com a C03 desligada: "Alternativa C")
  E o estado selecionado é anunciado (aria-pressed)
  E em várias corretas o grupo tem o rótulo "Selecione todas as corretas"
  E a letra visível não é lida duas vezes

Cenário: timer anunciado só no fim
  Então o leitor anuncia "10 segundos" e "5 segundos" (aria-live="polite"), e nada a cada segundo
  E o número visual do timer fica fora da árvore de acessibilidade
  E a pausa é anunciada como "Quiz pausado. Aguarde o apresentador." e a retomada como "Quiz retomado"

Cenário: resultado anunciado
  Quando a pergunta é revelada
  Então o resultado ("Resposta correta! +870 pontos", "Resposta incorreta", "Tempo esgotado" ou "Resposta registrada") está num role="status"

Cenário: toque e leitura
  Então todo elemento tocável do celular tem pelo menos 44 × 44 px (as alternativas mantêm pelo menos 64 px de altura)
  E com 360 px de largura e zoom de 200%, uma pergunta de 500 caracteres e 6 alternativas de 200 caracteres rolam sem cortar texto, e "Confirmar resposta" continua fixo no rodapé
  E o anel de foco e o contorno da selecionada têm pelo menos 3:1 contra o fundo do tema e contra o bloco da alternativa

Cenário: movimento reduzido
  Dado prefers-reduced-motion: reduce
  Então "pulsar", indicador de carregamento, aumento da selecionada e transições das telas novas ficam desligados

Cenário: conferência manual
  Então o QA percorre uma pergunta de escolha única e uma de várias corretas com TalkBack (Android/Chrome) e VoiceOver (iPhone/Safari), em pelo menos um tema escuro
```

---

## C05 Posição pessoal no celular (sem lista) — M (Must)
*Como participante, quero ver no meu celular a minha posição, se subi e quanto falta para o próximo lugar, para me manter motivado sem precisar procurar meu nome numa lista.*

Arquivos prováveis:
- `session.js:528-551` (`viewFor`: tira `leaderboard`; acrescenta posição anterior, variação e distância);
- `session.js` (guardar a posição de cada participante a cada classificação mostrada; entra na cópia de segurança para sobreviver ao reinício);
- `scoring.js` (só uso de `rank`);
- `play-ui.js:49-57` e `:131-147`;
- `play.css` (`.lb` deixa de ser usada no celular);
- `preview.html:76` e `:106`;
- `loadtest.js:166` (continua contando `me.rank`).

Referência: CX §F, estado 4.

```gherkin
Cenário: classificação parcial no celular
  Dado o ranking "Durante o quiz", a fase de classificação e "Mostrar pontuação individual" ligada
  E Ana em 4º de 38, com 2.940 pontos, que estava em 6º na classificação anterior
  Então o celular de Ana mostra "Sua posição", "4º", "de 38 participantes", "▲ subiu 2 posições", "2.940 pontos"
  E "Faltam 110 pts para o 3º lugar." (pontos do 3º menos os dela)
  E nenhuma lista de outros participantes

Esquema do Cenário: variação da posição
  Dado a posição anterior <antes> e a atual <agora>
  Então o celular mostra "<texto>"
  Exemplos:
    | antes | agora | texto                         |
    | 6     | 4     | ▲ subiu 2 posições            |
    | 3     | 4     | ▼ caiu 1 posição              |
    | 4     | 4     | = manteve a posição           |
    | —     | 4     | (nada: primeira classificação) |
  E a seta sempre vem com o texto (não só cor ou símbolo)

Cenário: base da comparação (DC-05)
  Então a posição anterior é a da última classificação mostrada a esse participante
  E na primeira classificação, ou para quem entrou depois dela, não aparece variação

Esquema do Cenário: distância para o próximo lugar
  Dado <situação>
  Então o celular mostra "<texto>"
  Exemplos:
    | situação                                   | texto                                           |
    | 4º com 2.940; o 3º tem 3.050               | Faltam 110 pts para o 3º lugar.                 |
    | 1º sozinho                                 | Você está na liderança!                         |
    | empatado em 1º com outra pessoa            | Você divide a liderança.                        |
    | empatado em 4º; o 3º tem 3.050             | 4º (empatado) · Faltam 110 pts para o 3º lugar. |
  E "próximo lugar" é sempre o de pontuação estritamente maior (empates têm a mesma posição, regra de scoring.rank)

Cenário: quando a posição aparece (regra "Exibir classificação" existente)
  Dado "Durante o quiz"
  Então a posição aparece nas classificações escolhidas e no encerramento
  Dado "Somente no final"
  Então a posição aparece só no encerramento
  Dado "Nunca"
  Então a posição nunca aparece no celular (só os pontos, se "Mostrar pontuação individual" estiver ligada)

Cenário: "Mostrar pontuação individual" desligada (DC-06)
  Dado o ranking visível e a pontuação individual desligada
  Então o celular mostra a posição e a variação, sem pontos e sem "Faltam X pts"
  E o estado do celular não leva a pontuação

Cenário: payload sem lista
  Então em nenhuma fase o estado do participante contém leaderboard ou qualquer nome ou pontuação de outra pessoa
  E contém só os dados dele: posição, total de participantes, pontos (se a regra permitir), posição anterior e distância para o próximo lugar
  E o cálculo é feito uma vez por envio (o ranking já é calculado uma vez em pushAll), não uma vez por participante

Cenário: reinício do servidor
  Dado o servidor reiniciando depois de uma classificação
  Quando a sala é restaurada
  Então a próxima classificação ainda mostra a variação certa (a posição anterior vai na cópia de segurança)
  E uma cópia da 4.1, sem posição anterior, é restaurada sem erro (apenas sem variação na próxima classificação)

Cenário: telão e controle não mudam
  Então o telão continua mostrando o Top N configurado e o pódio, e o controle o Top 10 e a busca, como na 4.1
```

---

## C06 Estados do celular (sala, pausa, resultado, encerramento, reconexão) — M (Must)
*Como participante, quero que cada momento do quiz no meu celular me diga o que está acontecendo e para onde olhar, para não ficar perdido nem estragar a surpresa do pódio.*

Arquivos prováveis:
- `play-ui.js:82-91` (sala de espera), `:107` (pausa), `:111-128` (resultado), `:140-147` (encerramento);
- `play.html:88-97` (`message`, removido, encerrado) e `:149` (reconexão);
- `session.js` (dados do resumo: acertos e total de perguntas, já em `correctCount`/`questions.length`);
- `play.css`.

Referência: CX §C (matriz, coluna "Celular"), §F e §G (microcopy).

```gherkin
Cenário: sala de espera
  Então o celular mostra o logo do cliente (se houver), "Você está dentro!", "Aguarde o apresentador iniciar o quiz…" e a mensagem de abertura, no tema
  E [Should] o título vira "Você está dentro, {nome}!" com a linha "Procure seu nome no telão" (CX §F, estado 1)

Cenário: pausa
  Dado uma pergunta aberta
  Quando o apresentador pausa
  Então o celular mostra por cima "⏸ Quiz pausado · aguarde o apresentador", no tema (sobreposição com o contraste do tema)
  E a alternativa que eu já tinha marcado, sem confirmar, continua marcada quando a pergunta volta
  E a resposta já confirmada continua confirmada

Cenário: resultado da pergunta com "Mostrar a resposta correta" ligada
  Então o celular mostra "Resposta correta!" com "+{pontos} pontos" (se a pontuação individual estiver ligada), "Resposta incorreta" ou "Tempo esgotado"
  E abaixo, só a alternativa correta com ✓ e, se errei, também a minha, marcada como "Sua resposta" (CX §F, estado 3), com o texto se a C03 estiver ligada
  E "Olhe para o telão…"

Cenário: resultado da pergunta com "Mostrar a resposta correta" desligada
  Então o celular mostra "Resposta registrada" (ou "Tempo esgotado") e só a minha alternativa, sem ✓ e sem indicar se está certa
  E o estado do celular não contém correctIds nem se a minha resposta estava certa (verificado no payload)
  E a minha alternativa mostra a letra e "Sua escolha" (sem ✓)
  E o celular não mostra os pontos da pergunta, e o estado não leva result.points nem o total atualizado (me.score fica no total da última classificação mostrada) (QA 4.2 M3, decisão do PM)
  E o total acumulado pode aparecer na classificação e no fim, se "Mostrar pontuação individual" estiver ligada

Cenário: classificação
  Então vale a C05

Cenário: encerramento e pódio (DC-07)
  Quando o quiz termina
  Então o celular mostra "Olhe para o telão! 👀" no topo
  E abaixo o resumo pessoal: "Você ficou em {n}º!" e "de {total}" (se o ranking for exibido no fim), "{pontos} pontos" (se a pontuação individual estiver ligada), "✓ {c} de {t} acertos" (só com "Mostrar a resposta correta" ligada, DC-08)
  E a mensagem de encerramento, se houver, e o logo do cliente (PC-06)
  E nenhuma lista de classificação nem pódio no celular

Cenário: reconexão sem perder a resposta
  Dado que confirmei a resposta e a rede caiu
  Então o celular mantém a última tela, no tema, com a faixa "Reconectando…" no topo
  E ao voltar mostra "Resposta registrada!" com a minha alternativa, sem reabrir "Confirmar resposta"
  E [Should] ao recarregar a página com a sala em andamento, a tela "Reconectando…" já aparece no tema do quiz (guardado junto do token), sem piscar o tema padrão

Cenário: removido e encerrado
  Quando sou removido pelo apresentador
  Então "🚫 Você foi removido da sessão" aparece no tema do quiz
  Quando abro o link de um quiz já encerrado
  Então "🏁 Este quiz já foi encerrado." aparece no tema do quiz, sem logo do produto
```
- **Fora desta história:** "🔥 3 acertos seguidos", "⚡ resposta mais rápida", medalha animada, avatar com a inicial e "Trocar meu nome" (CX §F) pedem dado ou função nova. Ficam fora da 4.2.

---

## C07 Logo do produto no celular só na tela de código — P (Must)
*Como investidor, quero que a marca QuizHiro apareça no celular só na porta de entrada, para que o quiz seja do cliente e a nossa marca não dispute espaço com a dele.*

Arquivos prováveis: `play.html:35-49` (`screenCode`, com o símbolo de 32 px), `play-ui.js`, `play.css:11`, `design.test.js` (L05 ampliado).

```gherkin
Cenário: tela de código
  Quando abro /join sem código, ou digito um código inválido
  Então aparece o símbolo "Q" de 32 px (aria-hidden) acima de "Entrar no quiz", no tema padrão, sem wordmark (L05)

Cenário: dentro do quiz, nunca
  Então as telas de nome, aguardo, pergunta, resultado, posição pessoal, encerramento, pausa, reconexão, removido e "quiz encerrado" não mostram o símbolo nem o nome "QuizHiro"
  E escolher o tema pronto "QuizHiro" não muda isso (PC-07)
  E um teste automatizado confere que o símbolo do produto só aparece em screenCode

Cenário: título da aba
  Então o <title> do celular continua "Participar do quiz"
```

---

## C08 Versão 4.2.0, desempenho, segurança do payload e regressão — P (Must)
*Como investidor, quero a 4.2.0 publicada sem perder desempenho nem segurança, para usar o tema no celular num evento de 250 pessoas com tranquilidade.*

Arquivos prováveis:
- `package.json:3` e `server.test.js` (H10);
- `loadtest.js`:
  - tema com logo e fonte não padrão;
  - uma rodada com a C03 desligada e outra com ranking "Todos";
  - registro do tamanho médio e máximo do `state` do participante por fase;
  - contagem de estados com gabarito antes da revelação;
- roteiro E2E do QA.

```gherkin
Cenário: versão
  Então package.json = 4.2.0, /api/version responde { "version": "4.2.0" } e o rodapé do /admin mostra "QuizHiro 4.2.0"

Cenário: carga com tema
  Dado 250 participantes, 1 telão e 2 controles, quiz com o tema Noite, logo e fonte Montserrat, a C03 ligada e 5 perguntas
  Então o loadtest termina com 0 erros
  E a latência de entrada e de resposta (p95 e p99) não piora mais de 10% em relação à 4.1.0 na mesma máquina
  E a mesma carga com a C03 desligada e outra com o ranking "Todos os participantes" também terminam com 0 erros

Cenário: tamanho das mensagens
  Então o loadtest registra o tamanho médio e máximo do state do participante em cada fase, na 4.1.0 e na 4.2.0
  E na pergunta o aumento é de no máximo 0,5 KB por mensagem (o tema vai como texto curto e o logo como URL)
  E na classificação e no encerramento a mensagem fica menor que na 4.1.0 (sem a lista, C05)

Cenário: downloads no celular
  Então nenhum celular baixa a imagem de fundo do tema (conferido na aba Rede: nenhum /img/ da imagem de fundo)
  E logo e fonte são baixados uma vez e vêm do cache nas telas seguintes

Cenário: segurança do payload do participante (preserva a 4.1)
  Então em todas as fases o estado do participante não contém: "correct" nas alternativas, correctIds antes da revelação, liveCounts, tokens, leaderboard ou dados de outras pessoas
  E com "Mostrar a resposta correta" desligada, nem a revelação leva correctIds nem result.correct
  E o telão continua sem correctIds e sem liveCounts durante a pergunta (regressão da T02)

Cenário: regressão
  Dado quizzes, resultados e cópias de sessão da 4.1.0 no navegador
  Quando abro a 4.2.0
  Então tudo continua lá, e um quiz sem tema roda igual à 4.1.0 em duas telas e no modo simples
  E importação pela planilha, exportação Excel/CSV, restauração após reinício e QR do controle funcionam como na 4.1.0
  E npm test passa e nenhuma dependência nova foi adicionada
```

## Fora do escopo da 4.2 (candidatos a 4.2.x ou depois, decisão do PM)
- Imagem de fundo no celular (PC-03).
- Degradê nos temas prontos (DC-02).
- Estado "Prepare-se" (3·2·1).
- Avatares com a inicial.
- "Trocar meu nome".
- Sequência de acertos (🔥), "resposta mais rápida" e "% de acertos no geral".
- Medalha animada e confete.
- Pódio revelado em sequência e "Olhe para o telão!" só durante a revelação.
- Setas ▲▼ no ranking do **telão** (DC-11) e faixa "58% acertaram" no telão.
- Escala do texto fora da sala de espera.
- Aparência em abas internas, opções avançadas recolhidas e prévia ao vivo com estados (4.3, E04).
- A opção C03 na aba "Regras" (4.3, E05).

## Critérios de homologação da 4.2 (bloqueiam a publicação)

| # | Critério | Histórias |
|---|---|---|
| 1 | Quiz com tema: telão e celular com o mesmo fundo (no celular, a cor), fonte e cores do texto em **todos** os estados; alternativas com letras e cores fixas, sem formas | C01 |
| 2 | Tema com texto < 4,5:1 bloqueia "Abrir sala" no editor, no painel **e** no servidor; "Usar cor sugerida" resolve com um clique; sala aberta e restauração não são bloqueadas | C01 |
| 3 | 5 temas (Claro, Noite, Oceano, QuizHiro, Minha cor) escolhíveis; contraste do texto ≥ 4,5:1 e das alternativas ≥ 3:1 (ou contorno) **verificados por teste** | C02 |
| 4 | Quiz antigo sem tema: telão e celular idênticos à 4.1 em todos os estados, sem logo; quiz da 3.1 com capa vira "Minha cor" | C01, C02 |
| 5 | Opção C03 ligada por padrão em todos os caminhos; desligada, o celular mostra só as letras e o payload não leva os textos | C03 |
| 6 | Celular sem lista de classificação; posição, variação e "faltam X pts" corretos, inclusive com empates e com as regras de ranking e pontuação | C05 |
| 7 | Pausa, resultado (conforme "Mostrar a resposta correta"), encerramento com resumo e reconexão sem perder a resposta | C06 |
| 8 | TalkBack e VoiceOver: pergunta anunciada uma vez, "Alternativa C, 8", timer só aos 10 s e 5 s, resultado em `role="status"` | C04 |
| 9 | Logo do produto só na tela de código | C07 |
| 10 | Payload do participante sem gabarito antes da revelação; loadtest 250 com 0 erros e latência ≤ +10% da 4.1; `/api/version` = 4.2.0 | C08 |

## Verificação do investidor (pós-publicação; não bloqueia)
Em 10 min, com o notebook na TV e 2 celulares (um Android e um iPhone):
1. Escolher o tema Noite com o logo da empresa.
2. Abrir a sala e entrar pelos 2 celulares.
3. Rodar 3 perguntas e conferir que telão e celular têm a mesma cara em todos os momentos.
4. Ver no celular "Sua posição" e "Faltam X pts", sem lista.
5. Desligar "Mostrar pergunta e alternativas no celular", reabrir a sala e conferir que aparecem só as letras.

## Dúvidas em aberto da 4.2 (para o PM decidir ou encaminhar)
- **DC-01 (PM), quizzes da 3.1 que passam a ficar bloqueados:** quizzes com capa personalizada e contraste entre 3 e 4,5:1 abriam com aviso e, na 4.2, ficam bloqueados até corrigir.
  - **Recomendação do PO:** bloquear, como decidido, com o botão "Usar cor sugerida" (um clique) e o selo "⚠ Incompleto" no cartão, para o apresentador descobrir **antes** do evento.
  - **Alternativa:** bloquear só quizzes criados ou alterados na 4.2.
- **DC-02 (CX), valores dos temas prontos:** o PO propôs cores sólidas a partir da CX §F (Noite #1A1240, Oceano #0E4D64, QuizHiro #7A0F24, todos com texto branco).
  - Para o QuizHiro, o PO recomenda o **vinho #7A0F24**, e não #C8102E, para não confundir o fundo com a alternativa A (#C8303A), com a caixa "Resposta incorreta" e com o vermelho de marca da área do apresentador.
  - **Degradê:** fica fora da 4.2, ou a CX define as duas cores e o contraste passa a usar o pior caso entre elas.
- **DC-03 (CX), alternativas em temas escuros:** A e D no Oceano e A no QuizHiro ficam abaixo de 3:1 contra o fundo.
  - **Recomendação do PO:** contorno de 2 px na cor do texto do tema, só quando o bloco não alcança 3:1.
  - **Alternativa:** contorno sempre, em todos os temas.
- **DC-04 (CX/PM), interruptor "Personalizar a capa deste quiz":**
  - **Recomendação do PO:** tirar o interruptor e deixar a escolha do tema no lugar dele (Claro = padrão). Com a 4.2, a marca deixa de ser só da capa.
- **DC-05 (PM), base da variação "▲ subiu":**
  - **Recomendação do PO:** comparar com a **última classificação mostrada**, que é o que a pessoa viu.
  - **Alternativa:** comparar com a pergunta anterior, mas isso mostra saltos que a pessoa não viu.
- **DC-06 (PM), "Mostrar pontuação individual" desligada:** hoje a pontuação aparece no ranking do celular mesmo assim (`session.js:546`).
  - **Recomendação do PO:** respeitar a regra. A posição e a variação aparecem; pontos e "Faltam X pts" não.
- **DC-07 (CX), encerramento:**
  - **Recomendação do PO:** tela única com "Olhe para o telão! 👀" no topo e o resumo abaixo. Não há revelação em sequência no telão, então não há momento para esconder o resumo.
  - **Alternativa:** mostrar só "Olhe para o telão!" por alguns segundos e depois o resumo.
- **DC-08 (CX/PM), acertos no resumo final com "Mostrar a resposta correta" desligada:**
  - **Recomendação do PO:** esconder. O número de acertos revela o que a regra quer esconder.
- **DC-09 (PM), opção C03 na planilha:**
  - **Recomendação do PO:** sim, como Should. É uma linha a mais na aba "Configurações", com padrão "Sim".
- **DC-10 (CX), logo do cliente no celular:** confirmar a PC-06 (nome, aguardo, posição pessoal e final; nunca na pergunta e no resultado).
- **DC-11 (PM), setas ▲▼ no ranking do telão:** a 4.1 deixou para depois, "combinando com a 4.2".
  - **Recomendação do PO:** fora da 4.2, porque muda o palco. A C05 já calcula a posição anterior no servidor, então vira uma 4.2.x pequena.
- **DC-12 (Dev/PM), imagem de fundo no celular e textos omitidos:**
  - O PO recomenda manter a imagem de fundo **só no telão** (PC-03).
  - O Dev confirma a viabilidade de omitir os textos do payload com a C03 desligada (C03), sem quebrar a pré-visualização nem a cópia de segurança.
- **Dependências:**
  - a 4.2 não depende de nenhuma função nova do telão ou do controle da 4.1. Se algum item baixo do QA 4.1 (B1 a B8) ainda estiver aberto e mexer em `session.js` (visões), ele entra antes da C01/C05 para evitar conflito;
  - a 4.3 (E04/E05) depende da C02 (temas) e da C03 (opção).

---

# ETAPA 4 · Versão 4.3.0 "Editor em 4 abas" (resumo)

**Objetivo:** o editor deixa de ser uma página longa e passa a ter 4 abas numeradas com status. Referência: CX §E e itens 8 a 10 e 12 da CX §H.

| ID | História (resumo) | Estim. | MoSCoW |
|---|---|---|---|
| E01 | **4 abas numeradas com status** (Informações · Perguntas · Aparência · Regras; ✓ completa, ⚠ pendências), `role="tablist"` com setas; quiz novo abre em Informações, quiz existente em Perguntas. | M | Must |
| E02 | **Barra de ações fixa e salvamento automático:** cabeçalho, abas e barra fixos; "✓ Salvo automaticamente às hh:mm"; Ctrl+S; pendências e "Abrir sala" na barra. | M | Must |
| E03 | **Aba Perguntas em duas colunas:** lista à esquerda (arrastar para reordenar, ponto âmbar na incompleta) e pergunta aberta à direita; teclado e leitor de tela. | G | Must |
| E04 | **Aba Aparência em duas colunas:** temas prontos (C02) no topo; abaixo, um **seletor de abas internas "Fundo · Logo · Texto"** que mostra **um grupo de opções por vez**; selo de contraste nas cores; opções avançadas recolhidas; à direita, prévia ao vivo **fixa** do telão e do celular, com os estados Sala, Pergunta e Resultado. **Decisão do investidor + PM (11/12/2026):** abas internas, não carrossel. O carrossel foi descartado porque esconde opções e é ruim por teclado e leitor de tela. Critérios para o detalhamento: as abas internas seguem o padrão acessível `role="tablist"` (setas, Home/End, `aria-selected`, painel com `aria-labelledby`); trocar de aba interna não perde o que foi preenchido; a prévia continua visível e atualizada ao trocar de grupo; um grupo com problema mostra ⚠ no próprio rótulo da aba (ex.: contraste baixo em "Texto"). | G | Must |
| E05 | **Aba Regras:** configurações atuais (pontuação, resposta correta, pontuação individual, ranking, embaralhar) + "Mostrar pergunta e alternativas no celular" (C03). | P | Must |
| E06 | **Layout responsivo das abas** em notebook (1280 px) e tablet; em 360 px as colunas viram uma só. | M | Should |
| E07 | **Lista de quizzes:** busca, "Backup ▾" agrupando backup/restaurar e "⬇ Exportar" por quiz no menu "⋯". | M | Could |
| E08 | Versão 4.3.0 e regressão (quizzes da 3.x e 4.x abrem e salvam iguais). | P | Must |

**Ordem de entrega mantida:** 4.1 → 4.2 → 4.3.
**Dúvidas para o detalhamento:** (CX) em qual grupo interno da Aparência fica cada campo atual (ex.: "Escurecer/clarear" em Fundo; "Fundo do logo" em Logo; cor do texto, fonte e tamanho em Texto) e onde ficam as "opções avançadas"; (CX) texto e regra do status de cada aba; (Dev) salvamento automático sem botão "Salvar" (manter o botão como reserva?); (PM) E07 entra na 4.3 ou vira 4.3.x.

## 4.3 · Detalhamento (PO, 13/12/2026)

**Premissas**
- Só interface: sem mudança de dados, rotas ou servidor; quizzes e backups da 3.x/4.x abrem e salvam iguais. Versão 4.3.0.
- Abas, não wizard: o usuário vai a qualquer aba a qualquer momento. Cabeçalho, abas e barra de ações (Pré-visualizar · Salvar · Abrir sala) ficam fixos. O salvamento automático já existe e é mantido.
- Aparência: temas prontos no topo (C02); abas internas "Fundo · Logo · Texto"; "Mais opções" recolhido; prévia ao vivo fixa à direita com seletor Sala de espera / Pergunta / Resultado. Sem carrossel.
- Pendências em âmbar (4.0) aparecem no status da aba; o bloqueio de contraste (4.2) continua valendo.
- Acessibilidade AA: padrão ARIA de abas (setas, Home/End), foco visível, uso em 360 px.

**DoD:** testes citam o ID (`test('E03: ...')`); suíte anterior verde; teste manual por teclado e em 360 px; sem regressão de salvar, pré-visualizar e abrir sala; versão 4.3.0 no `package.json` e na interface.

**Ordem:** E01 → E02 → E05 → E03 → E04 → E06 → E08 (E07 só se o PM decidir).

**Mapa dos campos atuais da Aparência (proposta, confirmar com CX)**
- Fundo: cor/amostras, imagem de fundo, escurecer/clarear. Logo: imagem, fundo do logo, tamanho. Texto: cor, fonte, tamanho. "Mais opções": ajustes finos de intensidade e tamanho.

**Histórias (Gherkin enxuto)**
- **E01 · 4 abas com status** (M, Must). Arquivos: `editor.html`, `editor.js`, `app.css`.
  - Dado um quiz novo, quando abro o editor, então a aba Informações está ativa.
  - Dado um quiz existente, quando abro o editor, então a aba Perguntas está ativa.
  - Dado o foco numa aba, quando uso setas, Home ou End, então o foco e a seleção se movem (`role=tablist`, `aria-selected`, painel com `aria-labelledby`).
  - Dado que há pendência em uma aba, então ela mostra ⚠ em âmbar; sem pendência e preenchida, mostra ✓.
  - Quando troco de aba, então nada do que foi digitado se perde.
- **E02 · Barra fixa e salvamento automático** (M, Must). Arquivos: `editor.html`, `editor.js`, `app.css`.
  - Dado que rolo uma aba longa, então cabeçalho, abas e barra continuam visíveis.
  - Quando o salvamento automático conclui, então aparece "Salvo automaticamente às hh:mm"; se falhar, o erro aparece na barra e o botão Salvar permanece.
  - Quando pressiono Ctrl+S, então salva sem recarregar.
  - Dado que há pendências, então a barra mostra a contagem e "Abrir sala" segue a regra atual (bloqueio de contraste 4.2 mantido).
- **E05 · Aba Regras** (P, Must). Arquivos: `editor.html`, `editor.js`.
  - Dado a aba Regras, então estão pontuação, resposta correta, pontuação individual, ranking, embaralhar e "Mostrar pergunta e alternativas no celular".
  - Dado um quiz antigo, então os valores carregados são os mesmos de antes e salvam iguais.
- **E03 · Perguntas em duas colunas** (G, Must). Arquivos: `editor.html`, `editor.js`, `app.css`.
  - Dado a lista à esquerda, quando seleciono uma pergunta, então ela abre à direita.
  - Dado uma pergunta incompleta, então a lista mostra ponto âmbar e texto acessível "incompleta".
  - Quando arrasto (ou uso botões subir/descer por teclado), então a ordem muda e é salva.
  - Quando adiciono ou removo uma pergunta, então a seleção vai para uma pergunta válida; com zero perguntas, aparece estado vazio com "Adicionar pergunta".
  - Em tela estreita, lista e pergunta ficam empilhadas.
- **E04 · Aparência em abas internas com prévia fixa** (G, Must). Arquivos: `editor.html`, `editor.js`, `branding.js`, `app.css`.
  - Dado a aba Aparência, então os temas aparecem no topo e "Minha cor" preserva a capa personalizada da 3.1.
  - Quando escolho Fundo, Logo ou Texto, então só esse grupo aparece, com setas, Home e End; trocar de grupo não perde valores.
  - Dado contraste baixo no texto, então "Texto" mostra ⚠ e o salvar/abrir sala segue bloqueado como na 4.2.
  - Quando altero qualquer opção, então telão e celular atualizam ao vivo e a prévia continua visível ao trocar de grupo.
  - Quando escolho Sala de espera, Pergunta ou Resultado, então ambas as prévias mostram aquele estado.
  - "Mais opções" começa recolhido e abre por teclado.
- **E06 · Responsivo** (M, Should). Arquivos: `app.css`.
  - Em 1280 px e tablet, as duas colunas cabem sem rolagem horizontal; em 360 px viram uma coluna, com a prévia da Aparência acima ou em painel acessível.
  - A barra fixa não cobre campos nem o foco.
- **E08 · Versão e regressão** (P, Must). Arquivos: `package.json`, testes.
  - Dado quizzes e backups da 3.x e 4.x, então abrem, salvam e restauram idênticos (JSON igual).

**Estimativa:** E01 M, E02 M, E03 G, E04 G, E05 P, E06 M, E08 P, cerca de 8 a 10 dias (E07 +2).

**Fora de escopo:** wizard linear, carrossel, novos campos de dados, mudança de servidor, novos temas, E07 (a menos que o PM inclua), edição colaborativa.

**Critérios de homologação (PM)**
1. Abrir quiz novo (Informações) e antigo (Perguntas); navegar só por teclado nas 4 abas e nas 3 internas.
2. Quebrar o contraste e ver ⚠ em Texto e na aba, com bloqueio.
3. Reordenar perguntas, recarregar e conferir a ordem.
4. Alterar tema e ver telão e celular nos 3 estados.
5. Largura de 360 px sem rolagem horizontal; barra fixa legível.
6. Abrir um backup antigo e restaurar sem diferença.

**Dúvidas em aberto**
- PM: E07 entra na 4.3 ou vira 4.3.x? (recomendo 4.3.x)
- CX: confirmar o mapa dos campos da Aparência e o que é "Mais opções"; texto e regra do status de cada aba (✓ exige o quê?); prévia no celular em 360 px: acima, abaixo ou em painel?
- Dev: manter botão Salvar como reserva (recomendo sim, pois a barra pede "Salvar")? Viabilidade da prévia com os 3 estados reutilizando `miniTv`, `miniPhone` e `miniPhoneQ` existentes.
