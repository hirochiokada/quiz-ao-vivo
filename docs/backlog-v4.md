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

**Objetivo:** o público vê só o telão (sem botões); o apresentador comanda por um controle no notebook ou no celular. O modo de uma tela continua como "modo simples". Referência: CX §C, §F e §G; itens 1 a 4 da CX §H.

| ID | História (resumo) | Estim. | MoSCoW |
|---|---|---|---|
| T01 | **Tela "Como você vai apresentar?"** ao clicar em "▶ Abrir sala": cartões "Duas telas" (Abrir telão ↗, Abrir controle aqui, QR do controle) e "Uma tela só (modo simples)"; o navegador lembra a última escolha ("Abrir como da última vez"). Em vermelho (área do apresentador). | M | Must |
| T02 | **Telão só exibição:** sem botões nem barra; aviso "Clique em qualquer lugar para tela cheia · ou aperte F", que some no primeiro clique; atalhos invisíveis de reserva (Espaço, P, F); se o controle cair, o telão fica no estado atual (nada muda sozinho). Gabarito, distribuição parcial e situação do telão nunca aparecem nele. | G | Must |
| T03 | **Controle no notebook:** todos os estados (sala de espera com moderação e importação, prepare-se com prévia e gabarito, pergunta com timer, respostas recebidas, **distribuição parcial só aqui**, pausar/+10 s/encerrar tempo, resultado, ranking top 10 + busca, pódio, encerramento com salvar/exportar/reiniciar); "Telão conectado" / "⚠ O telão desconectou. Os participantes continuam na sala. [Reabrir telão]". | G | Must |
| T04 | **Vários controles ao mesmo tempo:** vale o primeiro comando; o servidor ignora comandos repetidos para a mesma fase/pergunta; os outros controles atualizam na hora (sem avançar duas vezes). | M | Must |
| T05 | **QR do controle no celular:** token de uso único, válido por 10 min, que exige o login do admin; QR usado ou expirado mostra "Este QR do controle expirou. Gere outro no notebook, em Sala aberta."; token nunca vai para log nem para a URL depois do uso. | M | Must |
| T06 | **Layout do controle no celular:** botão principal com 56 px; logo QuizHiro menor; dados da sala em texto menor cortados com "…"; uso com uma mão. | M | Must |
| T07 | **Modo simples:** telão com barra de controle discreta que some após 3 s sem mexer o mouse (comportamento atual reorganizado). | M | Must |
| T08 | **Faixa "Ao vivo agora" no /admin** com "Abrir telão" e "Abrir controle" para a sala em andamento. | P | Should |
| T09 | **Restauração e ping com telas separadas:** hoje a cópia de segurança (`LiveStore`) e o ping de 5 min (X06) ficam no `host.js`. Definir e testar quem guarda a cópia e quem faz o ping quando há telão + controle (os dois? o controle?), sem perder a restauração da 3.3. | M | Must |
| T10 | Versão 4.1.0, regressão, E2E de reinício com telão + controle, loadtest 250. | P | Must |

**Dúvidas para o detalhamento:** (Dev) viabilidade de abrir o telão direto na segunda tela (Window Management API) e fallback; (Dev) modelo do token de uso único sem gravar em disco (memória do servidor, perde no reinício: o QR precisa ser gerado de novo); (CX) textos e estados completos do controle no celular.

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
| E04 | **Aba Aparência em duas colunas:** temas prontos (C02), logo, cores com selo de contraste, fonte; opções avançadas recolhidas; prévia ao vivo fixa do telão e do celular com os estados Sala, Pergunta e Resultado. | G | Must |
| E05 | **Aba Regras:** configurações atuais (pontuação, resposta correta, pontuação individual, ranking, embaralhar) + "Mostrar pergunta e alternativas no celular" (C03). | P | Must |
| E06 | **Layout responsivo das abas** em notebook (1280 px) e tablet; em 360 px as colunas viram uma só. | M | Should |
| E07 | **Lista de quizzes:** busca, "Backup ▾" agrupando backup/restaurar e "⬇ Exportar" por quiz no menu "⋯". | M | Could |
| E08 | Versão 4.3.0 e regressão (quizzes da 3.x e 4.x abrem e salvam iguais). | P | Must |

**Dúvidas para o detalhamento:** (CX) texto e regra do status de cada aba; (Dev) salvamento automático sem botão "Salvar" (manter o botão como reserva?); (PM) E07 entra na 4.3 ou vira 4.3.x.
