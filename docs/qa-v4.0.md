# QA da versão 4.0.0: "QuizHiro + vermelho"

**Autor:** QA · **Data:** 11/12/2026 · **Base:** working tree não commitado sobre a 3.3.1 (`git status`: 20 arquivos modificados, 3 docs novos; `archive/` sem alteração)
**Referências:** `docs/backlog-v4.md` (K01 a K10, DoD, critérios de homologação), `docs/cx-proposta-kahiro.html` (seções B e D)
**Decisões do PM consideradas (não são defeitos):** DK-01 a DK-05; título da aba do editor "{título} · Editar quiz · QuizHiro"; botão "Descartar cópia"; contrastes 7,95:1 e 4,55:1; Esc fecha todos os diálogos.

## Status geral: APROVADO COM RESSALVAS

Não há defeito bloqueante nem de gravidade média introduzido pela 4.0. Os 6 critérios de homologação foram verificados: suíte automatizada, navegador real, loadtest de 250 nas duas variantes e E2E com reinício do servidor. Ficam 4 ressalvas de gravidade baixa da própria 4.0 (D2 a D5) e 3 defeitos que já existiam antes (D1, D6 e D7). Um deles, D1, ficou mais visível com o cabeçalho vermelho.

## 1. Testes executados

| Comando | Resultado |
|---|---|
| `npm test` | **145/145 passaram**, 0 falhas, 0 ignorados, ~22,5 s. Inclui 11 testes novos com prefixo K (K01 ×2, K03 ×3, K04, K05, K06, K07, K08, K09) |
| `npm run loadtest -- http://localhost:3141 250 <senha>` (marca + logo de 81,8 KB + imagem de fundo) | 250/250 entradas em 3,5 s (join p50 = 1, p95 = 2, máx. = 5 ms); 5 perguntas × 250 = 1.250 respostas (p99 = 2 ms, máx. = 3 ms); 250/250 viram "encerrado" e receberam a posição; CSV com 250 linhas; "Marca fora da capa nos celulares: 0"; **Nenhum erro** |
| `npm run loadtest -- ... --sem-marca` | 1.250 respostas (p95 = 1 ms, p99 = 2 ms); 250/250 encerrados; CSV com 250 linhas; **Nenhum erro** |
| E2E com reinício (roteiro manual no navegador) | Sala aberta → 1 celular entra → quiz iniciado → resposta registrada. **Servidor morto e reiniciado.** O telão pede login (token em memória, como na 3.3), volta sozinho para `/host/YBHKSG`, e o log mostra "sessão YBHKSG restaurada pelo apresentador: 1 participantes, fase reveal". A resposta foi mantida (1 acerto), o celular reconectou e o quiz foi encerrado com o pódio no telão e no celular. **OK** |

Servidor local: `node server.js` na porta 3141, com `ADMIN_PASSWORD` de teste de 21 caracteres gerada só para esta sessão (o arquivo foi apagado no fim) e `ENABLE_LOAD_TEST=true`. O log de início mostra `QuizHiro 4.0.0 rodando em http://localhost:3141  (apresentador: /admin)  · teste de carga ATIVADO em /teste-carga`. Servidor encerrado no fim. `GET /api/version` responde `{"version":"4.0.0"}`.

## 2. Revisão do diff

**Palco intocado (PK-01/PK-02):**
- `host.html`: só o `<title>`. `host.js`: só os 3 `confirmDialog` (verbo + objeto e ícone: "■ Encerrar quiz", "✕ Remover participante", "↻ Reiniciar sessão"), como prevê o DK-02/DK-03.
- `play.html`, `play.css`, `play-ui.js` e `branding.js` sem nenhuma mudança (`git diff --quiet` confirmado).
- Em `app.css`, o vermelho só entra por `body.presenter-area`, e só `admin.html` e `editor.html` têm essa classe. `--color-primary` global continua #3b3fd8, e `--stage-*`, `--opt-*`, `--logo-*` e `--focus-ring-stage` não mudaram. `.mini-btn` passou a usar `--stage-cta-bg` (PK-03).
- No navegador: no telão, `--color-primary` e `--focus-ring` valem #3b3fd8 e não há logo do produto. No celular (375 px), "Entrar" e "Confirmar resposta" continuam #3b3fd8, as alternativas mantêm as cores de sempre, e nenhuma tela mostra "QuizHiro" nem wordmark. O botão de perigo dos diálogos do telão continua #c8303a (`--danger-solid` = `--danger` fora da área do apresentador), como pede o DK-02.
- O que mudou de propósito em regras globais de `app.css`: `.logo` (só preview e stress, permitido); `.errors` (ver D3, aparece na prévia); `.danger-solid`, `.danger-outline` e `.qmenu`, que são classes novas; `.modal h2`, que só existe nos diálogos com título, inexistentes no telão.

**Compatibilidade de dados (PK-04):**
- `package.json` e `package-lock.json` mantêm `"name": "quiz-ao-vivo"`. O backup continua com `app: 'quiz-ao-vivo'` (`admin.html:215`).
- As chaves `quiz_q_*`, `quiz_r_*` e `quiz_live_*` não mudaram. A única mudança em `QuizStore` foi o parâmetro opcional `quiet` em `save()`.
- No navegador, restaurei um backup no formato 3.3.1 (`app: 'quiz-ao-vivo'`, `version: 1`, 2 quizzes, um deles com marca #7a1f3d e escala 120). O toast mostrou "2 quizzes importados." e a marca, a pendência e as perguntas ficaram preservadas. O quiz rodou até o pódio.
- `modelo-quiz-ao-vivo.xlsx` antigo: o servidor não olha o nome do arquivo, e a rota de importação não mudou.

**Nome antigo:**
- `grep -ri "quiz ao vivo"` nos `.html/.js/.css/.svg/.json/.md`, fora de `archive/`, `docs/` e `node_modules/`, só encontra o que é permitido: `admin.html:200` (frase "quando um quiz ao vivo é encerrado", PK-07), `README.md:3` (menção histórica) e o próprio `design.test.js`.
- "KaHiro": nenhuma ocorrência.
- Títulos conferidos: `QuizHiro · Administração`, `Apresentação · QuizHiro` (o `host.js` troca depois para "{quiz} · {código}", como já fazia na 3.3.1), `Pré-visualização · QuizHiro`, `Teste de carga · QuizHiro`, `Participar do quiz`, e no editor "{título} · Editar quiz · QuizHiro" (aceito pelo PM).
- Arquivos gerados, abertos com ExcelJS: o modelo vem como `modelo-quizhiro.xlsx`, com `creator = QuizHiro` e passo 1 "crie o quiz no QuizHiro". O resultado exportado (`/api/export/:code.xlsx` e `POST /api/export.xlsx`) tem `creator = QuizHiro`, com as abas Resumo, Classificação e Perguntas.

**Pontos de código revisados sem defeito:**
- Esc em captura no documento com `stopPropagation`.
- Teclado do telão: o atalho de avançar ignora as teclas quando há `.modal-bg` (`host.js:400`), então Enter em "Cancelar" não avança o quiz.
- O menu "⋯" fecha antes de abrir o diálogo, e o foco volta para o "⋯".
- O cache `lastQuizHtml` impede que a atualização a cada 10 s feche o menu.
- `QuizStore.save(q, true)` silencia só o editor. Backup, duplicação e o resto continuam com toast.

## 3. Verificação no navegador (painel do navegador embutido, Chromium)

| Item | Resultado |
|---|---|
| Login com senha errada | "⛔ Senha incorreta.", `role="alert"`, cor rgb(168,32,42) = #A8202A. **OK** (K08) |
| Cabeçalho do /admin e do editor | Fundo #C8102E. "uiz" Montserrat 700 #FFD9DE, "Hiro" 900 branco, "Q" sobre placa branca. Nome acessível "QuizHiro" (o `sr-only` entra no nome e o wordmark é `aria-hidden`). Link com 44 px, rodapé "QuizHiro 4.0.0". **OK** (K02/K04) |
| Cabeçalho em 360 px | /admin: o logo fica numa linha só (1 linha de caixas, 124×44 px), e "Entrar como participante" e "Sair" vão para a 2ª linha, dentro da barra (123 px). Editor: o logo vai para a linha 1, "← Voltar aos quizzes" e o status para as linhas 2 e 3, e não há rolagem horizontal (scrollWidth 360). **OK**. Ver D1 (rolagem da tabela Resultados, que já existia) |
| Prévia e teste de carga | Cabeçalho branco, "uiz" #14142B, "Hiro" #C8102E, sem placa. Botões e selo continuam azuis (#3b3fd8). **OK** (DK-05) |
| Cartão do quiz | "▶ Abrir sala" vermelho, "Editar" e "⋯" (`aria-label` "Mais ações de Semana de Segurança", `aria-haspopup="menu"`, `aria-expanded`). A capa padrão é neutra e clara. "⚠ Incompleto: 3 pendências" em âmbar (#8A5A00 sobre #FFF3D6) e "Pronto" em verde. **OK** (K04/K06/K07) |
| Menu "⋯" por teclado | Enter abre com o foco em "👁 Pré-visualizar". As setas movem e dão a volta. End vai a "🗑 Excluir quiz…" e Espaço também abre. Esc fecha e devolve o foco ao "⋯" com `aria-expanded="false"`. Clique fora fecha. Cada item tem 44 px. "Excluir quiz…" fica em #A8202A, sem fundo sólido. **OK** |
| Excluir quiz | `role="alertdialog"`, `aria-modal="true"`. O título é "Excluir "Semana de Segurança"?" e o texto é o da CX com "As 4 perguntas…". Botões "Cancelar" e "🗑 Excluir quiz" (fundo #A8202A, texto branco). **O foco começa em Cancelar.** Enter, Esc e clique fora fecham sem apagar e devolvem o foco ao "⋯". Confirmando, o toast diz "Quiz excluído.". **OK** (K05). Ver D2 (foco não preso) |
| Outros diálogos de perigo | Excluir resultado: título "Excluir o resultado de 11/12/2026, 12:30?" e botão "🗑 Excluir resultado". Descartar cópia interrompida: "Descartar a cópia da sessão ZZZ QQQ?" e botão "🗑 Descartar cópia"; ao confirmar, a cópia sai do `localStorage`. Excluir pergunta: "Excluir a pergunta 1?" e "🗑 Excluir pergunta". No telão: "✕ Remover participante", "■ Encerrar quiz" e "↻ Reiniciar sessão". Em todos o foco começa em "Cancelar" e o diálogo é `alertdialog`. **OK** |
| Ações destrutivas fora do diálogo | Excluir resultado, Descartar e Excluir pergunta: contorno #A8202A, 🗑 e verbo, com `aria-label` específico. Remover alternativa: ✕ neutro (#5C5C75), com `aria-label` "Remover alternativa A". Remover imagem: botão neutro. **OK** (K06) |
| Pendências no editor | "⚠ 3 pendências antes de iniciar" em âmbar. A lista aberta tem fundo #FFF3D6, borda #F5A524 e texto #8A5A00. "▶ Iniciar sessão" fica desabilitado. Sem pendências, aparece "✓ Pronto para iniciar". **OK** (K07) |
| Aviso de contraste da capa | Para 3,5:1 e 4,4:1: "⚠ Contraste baixo…" em âmbar. Para 2,6:1 e 1,5:1: "⚠ Contraste muito baixo…" em #A8202A sobre #FDE3E4. Nenhum dos dois bloqueia o salvamento. **OK** |
| Faixa de erro ao salvar (armazenamento cheio simulado com `setItem` lançando `QuotaExceededError`) | Faixa `role="alert"`, fundo branco, borda esquerda de 6 px #A8202A, "⛔ Não foi possível salvar", o texto do que fazer e "Tentar de novo". O status mostra "Não salvo: veja o aviso". "Tentar de novo" ainda cheio mantém a faixa. Com espaço liberado, a faixa some, aparece o toast "Quiz salvo." e os dados são gravados. **OK** (K08). Ver D4 e D5 |
| Fluxo completo | Abrir sala → telão → celular a 375 px entra ("Você está dentro!") → 4 perguntas → pódio "Fim do quiz!" no telão e "1º lugar" no celular. O resultado é salvo sozinho em Resultados e exportado em Excel (200, xlsx válido). **OK** |
| Rede | Nenhum domínio externo (o teste "nenhum domínio externo" também passa) |

**Contrastes (calculados com `contrast.js`):**

| Par | Razão |
|---|---|
| branco/#C8102E | 5,88 |
| branco/#A30D25 | 7,95 |
| #C8102E/branco | 5,88 |
| #C8102E/#F4F4F8 | 5,36 |
| #C8102E/#FDECEE | 5,16 |
| #FFD9DE/#C8102E | 4,55 |
| #FFD9DE/#A30D25 | 6,14 |
| #A8202A/branco | 7,23 |
| branco/#A8202A | 7,23 |
| #A8202A/#FDE3E4 | 5,95 |
| #8A5A00/#FFF3D6 | 5,37 |
| #5C5C75/#F4F4F8 | 5,90 |

Todos passam no AA. Observação: 5,88 e 5,16 ficam 0,02 e 0,04 abaixo dos valores 5,9 e 5,2 escritos na tabela da CX (arredondamento da CX). O teste K09 usa 5,88 e 5,15 como mínimo e comenta isso. Não é defeito.

**Anel de foco:** em "Entrar como participante", sobre o vermelho, o contorno é #C8102E com sombra branca de 2 px e o fundo fica #A30D25 no foco. O anel branco fica visível (5,9:1 contra o vermelho). Sobre o branco, o contorno vermelho fica visível (5,9:1).

**Não verificado:** leitor de tela real (NVDA/Narrador). Também não fiz a comparação de capturas lado a lado com a 3.3.1 rodando. A equivalência do telão e do celular foi verificada pelo diff (nenhuma regra que eles usam mudou) e pelas cores calculadas no navegador.

## 4. Defeitos (por gravidade)

Nenhum defeito alta ou média introduzido pela 4.0.

**D1 · Média · já existia (D1 da QA 3.2), agora mais visível. `/admin` após o login tem rolagem horizontal de 89 px em 360 px.**
Passos: entrar no `/admin` com ao menos 1 resultado e usar viewport 360×740. Resultado: `scrollWidth` = 449. A tabela "Resultados" (`table.list`, `app.css:208`, sem contêiner com `overflow-x: auto`) passa da tela. Novidade da 4.0: com o cabeçalho sólido #C8102E, a barra vermelha cobre só os 360 px da janela, e ao rolar para o lado aparece uma faixa sem vermelho à direita do cabeçalho. O DoD pede "funciona em 360 px". PM decide se corrige agora (sugestão: envolver a tabela num contêiner com `overflow-x: auto`).

**D2 · Baixa. Diálogos com `aria-modal="true"` não prendem o foco.**
Passos: abrir "Excluir quiz…" e apertar Tab duas vezes. Esperado (padrão WAI-ARIA para diálogo modal): o foco circula entre "Cancelar" e "Excluir quiz". Obtido: o foco sai para o link do logo, atrás do fundo escuro. Arquivo: `common.js:46` (`openModal`). Provavelmente a 3.3.1 já se comportava assim. A 4.0 passou a declarar `aria-modal`, e com isso o leitor de tela trata o fundo como inerte enquanto o Tab do teclado continua indo para ele.

**D3 · Baixa. A pré-visualização mudou de cor nas pendências (vermelho → âmbar).**
`.errors` é global (`app.css:234`) e é usado em `preview.html:150` ("Pendências antes de iniciar"). PK-01 e DK-05 dizem que a prévia fica igual à 3.3.1, exceto o logo. Na prática a mudança segue a regra da K07 (pendência é âmbar). Sugiro o PM aceitar como desvio, porque deixar a prévia vermelha contradiria a K07.

**D4 · Baixa. Faixa de erro do editor: foco e visibilidade.**
- (a) A faixa fica no topo do `<main>` (`editor.html`, `#saveError`). Quem está editando a pergunta 10 não a vê. O status diz "veja o aviso", mas a página não rola nem leva o foco até a faixa. O `role="alert"` anuncia para o leitor de tela, mas a pessoa que enxerga precisa subir a página.
- (b) Depois de "Tentar de novo" com sucesso, o botão some e o foco vai para o `<body>`.

Arquivo: `editor.js:16-22`.

**D5 · Baixa · já existia. Rejeição não tratada no console ao falhar o salvamento automático.**
Com o armazenamento cheio, o salvamento automático (`setTimeout(save, 1200)`, `editor.js:12`) registra `Uncaught (in promise) Error: Sem espaço no navegador`. Não afeta o usuário, porque a faixa aparece.

**D6 · Baixa. "Reiniciar sem salvar" (telão) sem ícone.**
`host.js:448`: a escolha de perigo do `choiceDialog` continua só texto em #A8202A, sem ícone. O foco já começa em "Cancelar", o que está correto. A PK-08 cita "Reiniciar sem salvar" entre os diálogos do telão. A tabela da K05 não o lista, então pode ser só um ajuste cosmético na 4.1.

**D7 · Baixa · já existia, fora do escopo. Nome do arquivo exportado quebra palavras com acento.**
"Semana de Segurança" vira `resultado-semana-de-seguranc-a-GSRNDD.xlsx`. Causa: `export.js:78` faz `normalize('NFD')` e troca a marca combinante por "-" em vez de removê-la. O conteúdo do arquivo está correto.

## 5. Critérios de homologação

| # | Critério | Situação |
|---|---|---|
| 1 | QuizHiro em títulos, rodapé, log e arquivos; nenhum "Quiz ao Vivo" visível | OK |
| 2 | Logo correto no branco e no vermelho, sem quebrar em 360 px, nome acessível "QuizHiro" | OK |
| 3 | Admin e editor em vermelho; telão, celular e prévia iguais à 3.3.1 | OK, com a ressalva D3 (pendências da prévia em âmbar) |
| 4 | Excluir só pelo "⋯", ícone + verbo, foco em Cancelar, sólido só no diálogo | OK |
| 5 | Pendência âmbar com ⚠; erro com faixa, ícone, título e saída | OK, com as ressalvas D4 |
| 6 | Contrastes AA por teste; `npm test`, E2E e loadtest 250 com 0 erros; `/api/version` = 4.0.0 | OK (145/145; E2E OK; 2 loadtests sem erro; 4.0.0) |

## 6. Casos de teste que ainda faltam

- Leitor de tela real (NVDA ou Narrador) no menu "⋯", nos diálogos e na faixa de erro.
- Teste automatizado de comportamento (E2E/DOM) para o foco em "Cancelar" e para Enter não apagar. Hoje o K05 lê o código-fonte por regex.
- Comparação por captura de tela do telão e do celular contra a 3.3.1 (regressão visual), se o PM quiser evidência anexada.
- Firefox e Safari (anel de foco duplo com `outline` + `box-shadow`).
