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

# ETAPA 3 · Versão 4.2.0 "Celular com o tema do telão e com a pergunta" (resumo)

**Objetivo:** o celular do participante usa o mesmo tema do telão em todos os estados e mostra a pergunta e as alternativas. Referência: CX §F e itens 5 a 7 da CX §H; decisões 2, 3, 6, 7 e 8.

| ID | História (resumo) | Estim. | MoSCoW |
|---|---|---|---|
| C01 | **Tema vale no jogo inteiro** (revê a decisão 3.1 de "pergunta em branco e preto"): telão e celular com o tema do quiz em todos os estados; alternativas, pódio e estados mantêm as cores fixas. **Bloqueio:** "Abrir sala" bloqueado se o texto do tema ficar < 4,5:1, com sugestão automática de cor. | G | Must |
| C02 | **Temas prontos** Claro, Noite, Oceano, QuizHiro + "Minha cor", todos com contraste AA verificado por teste; quizzes antigos sem tema continuam com o visual atual (Claro). | M | Must |
| C03 | **Opção por quiz "Mostrar pergunta e alternativas no celular"**, ligada por padrão (inclusive em quizzes antigos e nos criados pela planilha); desligada, o celular mostra só os blocos A/B/C/D como hoje. | M | Must |
| C04 | **Pergunta no celular com acessibilidade:** pergunta anunciada ao chegar (`aria-live="polite"`), alternativas como botões "Alternativa C, 8", timer anunciado só nos 10 s e 5 s finais, alvos ≥ 44 px, `prefers-reduced-motion`. | M | Must |
| C05 | **Posição pessoal no celular:** "4º de 38", pontos, ▲2, "faltam 110 pts para o 3º"; ranking completo e pódio só no telão. Respeita "Mostrar pontuação individual". | M | Must |
| C06 | **Estados do celular:** "⏸ Quiz pausado · aguarde o apresentador", "Olhe para o telão! 👀" no pódio, encerramento com resumo pessoal; resposta correta no resultado segue a regra "Mostrar a resposta correta" existente; "Reconectando…" sem perder a resposta confirmada. | M | Must |
| C07 | **Logo do produto no celular só na tela de código** (regressão da L05; nunca dentro do quiz). | P | Must |
| C08 | Versão 4.2.0; loadtest 250 com o texto das perguntas indo para os celulares (conferir tamanho das mensagens e tempo de resposta). | P | Must |

**Dúvidas para o detalhamento:** (Dev) impacto de enviar texto/imagem da pergunta a 250 celulares (imagem no celular entra ou não?); (CX) valores exatos dos 4 temas prontos; (PM) a aba Configurações da planilha ganha a opção de C03?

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
